/**
 * aiService.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Maintainable wrapper around Google Gemini for AutoExpress.
 *
 * Design principles
 * -----------------
 *  • Single responsibility: this file owns ALL Gemini interactions.
 *  • Deterministic output: temperature=0, JSON schema enforced via
 *    responseMimeType + responseSchema so the LLM cannot freestyle.
 *  • Graceful degradation: every public function returns a typed result
 *    or throws a descriptive Error — callers never see raw SDK errors.
 *  • No side-effects: this service is pure; persistence lives in callers.
 *
 * Adding a new AI task
 * --------------------
 *  1. Write a focused `buildXxxPrompt(ctx)` → string.
 *  2. Define a `xxxSchema` using the Gemini JSON-schema format.
 *  3. Add `async suggestXxx(ctx)` that calls `_generate(prompt, schema)`.
 *  4. Export the new function at the bottom.
 */

const { GoogleGenerativeAI, SchemaType } = require("@google/generative-ai");

// ── Initialisation ────────────────────────────────────────────────────────────

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
  console.warn("[aiService] GEMINI_API_KEY is not set — AI features will be disabled.");
}

let _client = null;
function getClient() {
  if (!_client) _client = new GoogleGenerativeAI(API_KEY);
  return _client;
}

// ── Low-level helper ──────────────────────────────────────────────────────────

/**
 * Call Gemini with structured output enforced via JSON schema.
 * Returns the parsed JS object; throws on failure.
 *
 * @param {string}  prompt       The user/system prompt text.
 * @param {object}  schema       Gemini responseSchema object (SchemaType format).
 * @param {object}  [opts]       Optional overrides.
 * @param {number}  [opts.temperature=0]  0 = fully deterministic.
 * @param {string}  [opts.model="gemini-3.5-flash-lite"]  Model name.
 */
async function _generate(prompt, schema, opts = {}) {
  if (!API_KEY) throw new Error("GEMINI_API_KEY not configured");

  const modelName = opts.model || process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const model = getClient().getGenerativeModel({
    model: modelName,
    generationConfig: {
      temperature: opts.temperature ?? 0,
      responseMimeType: "application/json",
      responseSchema: schema,
    },
  });

  const timeoutMs = opts.timeoutMs ?? 30000;
  const result = await Promise.race([
    model.generateContent(prompt),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`Gemini request timed out after ${timeoutMs}ms`)), timeoutMs)
    ),
  ]);
  const text = result.response.text();

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`AI returned invalid JSON: ${text.slice(0, 200)}`);
  }
}

// ── Operation suggestion ──────────────────────────────────────────────────────

/**
 * JSON schema for a list of suggested repair operations.
 * Each element maps 1-to-1 with the OperationCatalog model fields plus
 * estimatedHours/estimatedPartsUsd which are line-item defaults.
 */
const suggestOperationsSchema = {
  type: SchemaType.ARRAY,
  items: {
    type: SchemaType.OBJECT,
    properties: {
      code: {
        type: SchemaType.STRING,
        description:
          "Short uppercase code, max 12 chars. E.g. BW-HOOD-REP, PT-HOOD-REF",
      },
      name: {
        type: SchemaType.STRING,
        description: "Human-readable operation name in Spanish",
      },
      description: {
        type: SchemaType.STRING,
        description: "One-sentence description in Spanish",
      },
      specialty: {
        type: SchemaType.STRING,
        enum: ["bodywork", "paint", "mechanical", "electrical", "calibration"],
      },
      category: {
        type: SchemaType.STRING,
        enum: [
          "remove_install",
          "replace",
          "repair",
          "straighten",
          "prep",
          "refinish",
          "blend",
          "diagnostic",
          "calibration",
          "other",
        ],
      },
      appliesToZone: {
        type: SchemaType.STRING,
        description: "Vehicle zone this operation applies to",
        enum: ["front", "rear", "left", "right", "top", "other"],
      },
      estimatedHours: {
        type: SchemaType.NUMBER,
        description:
          "Conservative labour-hours estimate for this single operation",
      },
      estimatedPartsCop: {
        type: SchemaType.NUMBER,
        description:
          "Estimated parts/materials cost in COP (Colombian Pesos). 0 if no parts needed.",
      },
      rationale: {
        type: SchemaType.STRING,
        description:
          "One sentence explaining WHY this operation is recommended (shown as a tooltip)",
      },
    },
    required: [
      "code",
      "name",
      "specialty",
      "category",
      "appliesToZone",
      "estimatedHours",
      "estimatedPartsCop",
      "rationale",
    ],
  },
};

/**
 * Build the prompt for operation suggestion.
 * @param {object} ctx
 * @param {object} ctx.vehicle   vehicleSnapshot fields (brand, model, year, bodyType, paintFinish…)
 * @param {Array}  ctx.damages   damageAssessment items [{partName, zone, damageType, severity, recommendedAction}]
 * @param {string} [ctx.generalObservations]
 */
function _buildSuggestOperationsPrompt({ vehicle, damages, generalObservations }) {
  const vehicleStr = [
    vehicle.year,
    vehicle.brand,
    vehicle.model,
    vehicle.trim ? `(${vehicle.trim})` : "",
    vehicle.bodyType ? `· carrocería: ${vehicle.bodyType}` : "",
    vehicle.paintFinish ? `· acabado: ${vehicle.paintFinish}` : "",
    vehicle.paintCode ? `· código pintura: ${vehicle.paintCode}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const damageLines = damages
    .map(
      (d, i) =>
        `  ${i + 1}. ${d.partName || "Pieza sin nombre"} | Zona: ${d.zone} | Daño: ${d.damageType} | Severidad: ${d.severity} | Acción sugerida: ${d.recommendedAction}`
    )
    .join("\n");

  return `
Eres un experto técnico de taller de colisión y pintura automotriz.
Tu tarea es generar la lista de OPERACIONES DE REPARACIÓN requeridas para reparar los daños descritos.

VEHÍCULO
--------
${vehicleStr}

DAÑOS EVALUADOS
---------------
${damageLines || "Sin daños registrados"}

${generalObservations ? `OBSERVACIONES GENERALES\n-----------------------\n${generalObservations}` : ""}

INSTRUCCIONES
-------------
- Incluye TODAS las operaciones necesarias: latonería, pintura, remoción/instalación de piezas, preparación, calibración ADAS si aplica, etc.
- Si una pieza debe remplazarse, no incluyas operación de latonería; sólo remoción/instalación + pintura si aplica.
- Para cada panel pintado incluye siempre: preparación (prep), aplicación de pintura (refinish) y si el panel colinda con otros paneles, difuminado (blend).
- Las horas deben ser conservadoras y realistas para un taller profesional.
- Responde únicamente con el JSON estructurado. Sin texto adicional.
- Los precios las tarifas de mano de obra y de repuestos y partes deben ser estimados en COP y deben ser conservadores y realistas para un taller profesional.
`.trim();
}

/**
 * Suggest repair operations for a given damage assessment.
 *
 * @param {object} ctx  See _buildSuggestOperationsPrompt for shape.
 * @returns {Promise<Array>}  Array of suggested operation objects.
 */
async function suggestOperations(ctx) {
  if (!ctx.damages || ctx.damages.length === 0) {
    return [];
  }
  const prompt = _buildSuggestOperationsPrompt(ctx);
  return _generate(prompt, suggestOperationsSchema);
}

// ── Exports ───────────────────────────────────────────────────────────────────

module.exports = {
  suggestOperations,
};
