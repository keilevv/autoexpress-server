const Quotation = require("../../models/quotationModel");
const DamageAssessment = require("../../models/damageAssessmentModel");
const QuotationRevision = require("../../models/quotationRevisionModel");
const OperationCatalog = require("../../models/operationCatalogModel");
const LaborRate = require("../../models/laborRateModel");
const Car = require("../../models/carModel");
const Client = require("../../models/clientModel");
const aiService = require("../../services/aiService");

const ALLOWED_TRANSITIONS = {
  draft: ["in_review", "cancelled"],
  in_review: ["draft", "approved", "rejected", "cancelled"],
  approved: ["sent", "in_review", "cancelled"],
  sent: ["accepted", "rejected", "expired", "cancelled"],
  accepted: ["converted", "cancelled"],
  rejected: ["draft"],
  expired: ["draft"],
  converted: [],
  cancelled: [],
};

function canTransitionStatus(fromStatus, toStatus) {
  const allowed = ALLOWED_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

async function generateQuotationNumber() {
  const year = new Date().getFullYear();
  const prefix = `QT-${year}-`;
  const latest = await Quotation.findOne({ quotationNumber: new RegExp(`^${prefix}`) })
    .sort({ createdAt: -1 })
    .select("quotationNumber")
    .lean();

  let nextSeq = 1;
  if (latest?.quotationNumber) {
    const parts = latest.quotationNumber.split("-");
    const parsed = parseInt(parts[2], 10);
    if (!Number.isNaN(parsed)) nextSeq = parsed + 1;
  }
  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

function buildVehicleSnapshot(car, overrides = {}) {
  return {
    brand: overrides.brand ?? car.brand,
    model: overrides.model ?? car.model,
    year: overrides.year ?? car.year,
    plate: overrides.plate ?? car.plate,
    color: overrides.color ?? car.color,
    vin: overrides.vin ?? car.vin,
    trim: overrides.trim ?? car.trim,
    bodyType: overrides.bodyType ?? car.bodyType,
    paintCode: overrides.paintCode ?? car.paintCode,
    paintFinish: overrides.paintFinish ?? car.paintFinish,
    engineType: overrides.engineType ?? car.engineType,
    transmission: overrides.transmission ?? car.transmission,
    equipmentNotes: overrides.equipmentNotes ?? car.equipmentNotes,
  };
}

function calculateTotals(lineItems = [], discountTotal = 0, taxRate = 0.13) {
  let subtotalLabor = 0;
  let subtotalParts = 0;
  let subtotalMaterials = 0;
  let subtotalExternal = 0;

  const normalizedItems = lineItems.map((item) => {
    const hours = Number(item.hours || 0);
    const hourlyRate = Number(item.hourlyRate || 0);
    const laborTotal = Number((hours * hourlyRate).toFixed(2));
    const partsTotal = Number(Number(item.partsTotal || 0).toFixed(2));
    const materialsTotal = Number(Number(item.materialsTotal || 0).toFixed(2));
    const externalTotal = Number(Number(item.externalTotal || 0).toFixed(2));
    const lineTotal = Number((laborTotal + partsTotal + materialsTotal + externalTotal).toFixed(2));

    subtotalLabor += laborTotal;
    subtotalParts += partsTotal;
    subtotalMaterials += materialsTotal;
    subtotalExternal += externalTotal;

    return {
      ...item,
      hours,
      hourlyRate,
      laborTotal,
      partsTotal,
      materialsTotal,
      externalTotal,
      lineTotal,
    };
  });

  const grossSubtotal = subtotalLabor + subtotalParts + subtotalMaterials + subtotalExternal;
  const safeDiscount = Math.max(0, Number(discountTotal || 0));
  const taxableBase = Math.max(0, grossSubtotal - safeDiscount);
  const taxTotal = Number((taxableBase * Number(taxRate || 0)).toFixed(2));
  const grandTotal = Number((taxableBase + taxTotal).toFixed(2));

  return {
    lineItems: normalizedItems,
    subtotalLabor: Number(subtotalLabor.toFixed(2)),
    subtotalParts: Number(subtotalParts.toFixed(2)),
    subtotalMaterials: Number(subtotalMaterials.toFixed(2)),
    subtotalExternal: Number(subtotalExternal.toFixed(2)),
    discountTotal: Number(safeDiscount.toFixed(2)),
    taxTotal,
    grandTotal,
  };
}

async function listQuotations(filter = {}, options = {}) {
  const { limit = 50, skip = 0 } = options;
  return Quotation.find({ archived: false, ...filter })
    .populate("client", "name surname lastname email telephone_number")
    .populate("car", "brand model year plate color vin trim")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);
}

async function getQuotationById(id) {
  const quotation = await Quotation.findById(id)
    .populate("client", "name surname lastname email telephone_number")
    .populate("car", "brand model year plate color vin trim bodyType paintCode paintFinish")
    .populate("createdBy", "username email")
    .populate("approvedBy", "username email");

  if (!quotation) return null;

  const [damageAssessment, revisions] = await Promise.all([
    DamageAssessment.findOne({ quotation: id }).lean(),
    QuotationRevision.find({ quotation: id }).sort({ revisionNumber: -1 }).lean(),
  ]);

  return {
    ...quotation.toObject(),
    damageAssessment: damageAssessment || null,
    revisions: revisions || [],
  };
}

async function createQuotation({
  clientId,
  carId,
  vehicleSnapshot,
  currency = "COP",
  validUntil,
  notes,
  internalNotes,
  userId,
}) {
  const [client, car] = await Promise.all([
    Client.findById(clientId).lean(),
    Car.findById(carId).lean(),
  ]);
  if (!client) throw new Error("Client not found");
  if (!car) throw new Error("Car not found");

  const quotationNumber = await generateQuotationNumber();
  const snapshot = buildVehicleSnapshot(car, vehicleSnapshot);

  const quotation = await Quotation.create({
    quotationNumber,
    client: clientId,
    car: carId,
    vehicleSnapshot: snapshot,
    currency,
    validUntil,
    notes,
    internalNotes,
    createdBy: userId,
  });

  return getQuotationById(quotation._id);
}

async function upsertDamageAssessment(quotationId, { items = [], generalObservations, userId }) {
  const quotation = await Quotation.findById(quotationId);
  if (!quotation) throw new Error("Quotation not found");

  return DamageAssessment.findOneAndUpdate(
    { quotation: quotationId },
    {
      quotation: quotationId,
      items,
      generalObservations,
      assessedBy: userId,
      assessedAt: new Date(),
    },
    { new: true, upsert: true, runValidators: true }
  );
}

async function ensureOperationsInCatalog(lineItems = [], userId) {
  const resolved = [];
  for (let i = 0; i < lineItems.length; i++) {
    const item = { ...lineItems[i] };
    if (!item.operation && item.description) {
      const code = (item.operationCode || "").trim().toUpperCase();
      let existing = null;
      if (code) {
        existing = await OperationCatalog.findOne({ code }).lean();
      }
      if (!existing) {
        existing = await OperationCatalog.findOne({
          name: new RegExp(`^${item.description.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
        }).lean();
      }
      if (existing) {
        item.operation = existing._id;
        item.operationCode = existing.code;
      } else {
        const generatedCode =
          code ||
          `OP-${(item.specialty || "GEN").slice(0, 3).toUpperCase()}-${Date.now().toString(36).toUpperCase().slice(-4)}${i}`;
        try {
          const created = await OperationCatalog.create({
            code: generatedCode,
            name: item.description.trim(),
            description: item.rationale || item.description.trim(),
            specialty: item.specialty || "bodywork",
            category: item.category || "other",
            appliesToZones: item.appliesToZone ? [item.appliesToZone] : [],
            createdBy: userId,
          });
          item.operation = created._id;
          item.operationCode = created.code;
        } catch (err) {
          // Ignore duplicate code race conditions and continue saving revision
        }
      }
    }
    resolved.push(item);
  }
  return resolved;
}

async function suggestOperationsFromDamage(quotationId) {
  const [quotation, assessment, laborRates] = await Promise.all([
    Quotation.findById(quotationId).lean(),
    DamageAssessment.findOne({ quotation: quotationId }).lean(),
    LaborRate.find({ active: true, employee: null })
      .sort({ specialty: 1, isDefault: -1, updatedAt: -1 })
      .lean(),
  ]);

  if (!quotation) throw new Error("Quotation not found");
  if (!assessment || !assessment.items?.length) {
    return [];
  }

  const rateMap = {};
  laborRates.forEach((r) => {
    if (rateMap[r.specialty] === undefined) {
      rateMap[r.specialty] = r.hourlyRate;
    }
  });

  const suggestions = await aiService.suggestOperations({
    vehicle: quotation.vehicleSnapshot || {},
    damages: assessment.items,
    generalObservations: assessment.generalObservations,
  });

  return suggestions.map((op) => ({
    operationCode: op.code,
    description: op.name,
    specialty: op.specialty || "bodywork",
    category: op.category || "other",
    appliesToZone: op.appliesToZone,
    hours: Number(op.estimatedHours || 1),
    hourlyRate: rateMap[op.specialty] ?? 45000,
    partsTotal: Number(op.estimatedPartsCop || 0),
    materialsTotal: 0,
    externalTotal: 0,
    timeSource: "ai_gemini",
    rationale: op.rationale,
  }));
}

async function saveQuotationRevision(quotationId, { lineItems = [], discountTotal = 0, taxRate = 0.13, changeSummary, userId }) {
  const quotation = await Quotation.findById(quotationId);
  if (!quotation) throw new Error("Quotation not found");

  const catalogLinkedItems = await ensureOperationsInCatalog(lineItems, userId);
  const totals = calculateTotals(catalogLinkedItems, discountTotal, taxRate);
  const latestRevision = await QuotationRevision.findOne({ quotation: quotationId })
    .sort({ revisionNumber: -1 })
    .select("revisionNumber")
    .lean();

  const nextRevisionNumber = latestRevision ? latestRevision.revisionNumber + 1 : 1;

  const revision = await QuotationRevision.create({
    quotation: quotationId,
    revisionNumber: nextRevisionNumber,
    statusAtSnapshot: quotation.status,
    lineItems: totals.lineItems,
    subtotalLabor: totals.subtotalLabor,
    subtotalParts: totals.subtotalParts,
    subtotalMaterials: totals.subtotalMaterials,
    subtotalExternal: totals.subtotalExternal,
    discountTotal: totals.discountTotal,
    taxTotal: totals.taxTotal,
    grandTotal: totals.grandTotal,
    changeSummary,
    createdBy: userId,
  });

  quotation.currentRevision = nextRevisionNumber;
  quotation.subtotalLabor = totals.subtotalLabor;
  quotation.subtotalParts = totals.subtotalParts;
  quotation.subtotalMaterials = totals.subtotalMaterials;
  quotation.subtotalExternal = totals.subtotalExternal;
  quotation.discountTotal = totals.discountTotal;
  quotation.taxTotal = totals.taxTotal;
  quotation.grandTotal = totals.grandTotal;
  await quotation.save();

  return revision;
}

async function transitionQuotationStatus(quotationId, { toStatus, userId }) {
  const quotation = await Quotation.findById(quotationId);
  if (!quotation) throw new Error("Quotation not found");

  if (!canTransitionStatus(quotation.status, toStatus)) {
    throw new Error(`Invalid status transition from ${quotation.status} to ${toStatus}`);
  }

  quotation.status = toStatus;
  if (toStatus === "approved") {
    quotation.approvedBy = userId;
    quotation.approvedAt = new Date();
  }
  await quotation.save();
  return getQuotationById(quotationId);
}

module.exports = {
  ALLOWED_TRANSITIONS,
  canTransitionStatus,
  calculateTotals,
  listQuotations,
  getQuotationById,
  createQuotation,
  upsertDamageAssessment,
  suggestOperationsFromDamage,
  saveQuotationRevision,
  transitionQuotationStatus,
};
