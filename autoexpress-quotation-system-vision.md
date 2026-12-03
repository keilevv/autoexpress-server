# AutoExpress — Intelligent Automotive Repair Quotation System

> **Project vision and technical direction**
>
> Status: Product/architecture definition  
> Last reviewed: 2026-11-29  
> Repositories reviewed: `main` branches of `autoexpress-server` and `autoexpress-client`  
> Scope: Define the quotation product and its integration with the existing AutoExpress application. The quotation workflow described here is a proposed design; it is not assumed to exist in the current implementation.

---

## 1. Purpose of this document

This document is the durable product and engineering reference for the **Intelligent Automotive Repair Quotation System** inside AutoExpress.

It records:

- The product problem, goals, boundaries, and guiding principles.
- The current application architecture and the existing entities the quotation module must reuse.
- The proposed quotation workflow, designed as a new business process.
- The proposed data model and relationships with existing MongoDB/Mongoose models.
- Backend and frontend architecture.
- Calculation, rules, AI, security, and integration responsibilities.
- A staged roadmap and the first implementation tasks.

This is a living document. Update it when a decision is validated, an existing model changes, or implementation differs from the proposal.

### 1.1 Repository baseline

The current-state notes below were prepared by inspecting selected files in the repositories on 2026-11-29. They are a snapshot, not a guarantee that the code has not changed since then.

- Backend: [keilevv/autoexpress-server](https://github.com/keilevv/autoexpress-server)
- Frontend: [keilevv/autoexpress-client](https://github.com/keilevv/autoexpress-client)

Relevant files reviewed:

**Backend**
- `package.json`
- `app.js`
- `config/index.js`
- `config/passport.js`
- `models/carModel.js`
- `models/clientModel.js`
- `models/employeeModel.js`
- `models/jobOrderModel.js`
- `models/serviceModel.js`
- `models/storageMaterialModel.js`
- `models/consumptionMaterialModel.js`
- `routes/car.js`
- `routes/production.js`

**Frontend**
- `package.json`
- `src/App.jsx`
- `src/containers/Operations/Cars/index.jsx`
- `src/containers/Operations/Production/index.jsx`

Before implementation, re-check these files and inspect the related controllers, hooks, middleware, API services, navigation/menu configuration, and model registration conventions.

---

## 2. Product vision

### 2.1 The problem

Collision-repair quotations require more than listing damaged parts and assigning prices. A reliable estimate must translate the vehicle's condition into a coherent set of repair operations, account for dependencies and duplicated work, use defensible labor-time references, and calculate a transparent price.

Today, this reasoning can be manual, inconsistent, difficult to audit, and hard to compare with the actual work performed by the workshop.

### 2.2 The vision

Build a quotation workspace inside AutoExpress that helps an evaluator turn vehicle and damage information into a structured, reviewable, and traceable repair estimate.

The system should:

1. Identify the customer and vehicle using existing AutoExpress records.
2. Record the vehicle configuration and the observed damage.
3. Propose or allow the evaluator to select repair operations.
4. Organize work by specialty.
5. Resolve dependencies, included work, alternatives, and overlapping labor.
6. Calculate labor, parts, materials, external services, taxes, and discounts using explicit rules.
7. Show the origin and confidence of labor-time references.
8. Produce a clear quotation document for the customer.
9. Preserve the approved estimate as a versioned snapshot.
10. When the customer accepts, create or link a production job order.
11. Later compare estimated operations and times with actual workshop execution to improve internal references.

### 2.3 Product principles

- **Human ownership:** the evaluator is responsible for the final scope and approval.
- **Deterministic calculations:** the same validated inputs and rule versions must produce the same result.
- **Traceability:** every suggested or selected operation and every time value must have an explainable origin.
- **No fabricated references:** AI must never invent labor times, source documents, part prices, or technical facts.
- **Separation of concerns:** quotation is a pre-production commercial process; a job order is a production process.
- **Reuse before duplication:** link to existing customers, cars, employees, materials, and job orders.
- **Progressive sophistication:** start with a useful manual workflow; add AI only after the catalog and rules are reliable.
- **Modular monolith:** extend the current backend rather than introducing a separate service/database for the MVP.
- **Client-side language:** all user-facing text in `autoexpress-client` (labels, buttons, statuses, messages, tables, and modals) must be in Spanish.

---

## 3. Scope and non-goals

### 3.1 MVP scope

The first usable release should support:

- Create and manage quotations.
- Select an existing client and vehicle, with a controlled path to register missing information.
- Capture a vehicle snapshot for the quotation.
- Record damaged vehicle parts, damage type, severity, observations, and photos.
- Select repair operations from an editable catalog.
- Organize operations by specialty.
- Configure labor rates and operation time references.
- Apply operation dependencies and overlap/inclusion rules.
- Calculate a transparent cost breakdown.
- Review, edit, approve, reject, and issue quotation revisions.
- Generate a PDF quotation.
- Convert an accepted quotation into a production job order without duplicating customer/vehicle records.
- Record the relationship between estimated work and the resulting job order.

**Pilot scenario:** Toyota Prado 2025, front bumper replacement, with the exact trim/equipment and repair scope confirmed by the evaluator. This is a workflow test case, not a pre-approved source of labor times or prices.

### 3.2 Initial specialties

The catalog should be capable of representing all relevant specialties, but the initial operational scope should be deliberately narrow:

1. Bodywork / panel beating (`bodywork`).
2. Paint (`paint`).

The data model should leave room for:

- Mechanical (`mechanical`).
- Electrical (`electrical`).
- Calibration (`calibration`).

Do not attempt to fully model every specialty before validating the first end-to-end quotation.

### 3.3 Explicitly out of scope for the first release

- Automatic 3D vehicle reconstruction from photos.
- Automatic damage detection as the only way to create an assessment.
- A complete OEM vehicle/parts database.
- Unlicensed scraping or redistribution of commercial repair-time databases.
- Automatic insurance claim submission.
- Advanced workshop scheduling and capacity optimization.
- AI-generated labor prices or unverified time values.
- Automatic updates to reference times from unreviewed execution data.
- Full repair execution management replacement; existing production/job-order workflows remain the system of record for workshop execution.

The future 3D damage-highlighting idea can consume the same damage-assessment and vehicle-part identifiers. It should not dictate the MVP data model or block the quotation workflow.

---

## 4. Current implementation: what already exists

### 4.1 Backend stack and structure

The server currently uses:

- Node.js (engine requirement `>=18`).
- Express 5.
- MongoDB with Mongoose 9.
- JWT-related dependencies and Passport initialization.
- Existing S3-compatible storage support through AWS SDK v3.
- Existing REST routes mounted in `app.js`.

The application is structured around conventional directories such as:

- `models/`
- `controllers/`
- `routes/`
- `middlewares/`
- `config/`

The server mounts routes for users, authentication, clients, cars, appointments, messages, inventory, settings, production, dashboard, notifications, and services.

**Architectural decision:** implement quotations as a new module within this backend. Do not create a separate quotation database, microservice, or Python API for the MVP.

### 4.2 Frontend stack and structure

The client currently uses:

- React 18 and Vite.
- React Router 6.
- Ant Design 5.
- Tailwind CSS.
- Redux Toolkit / React Redux.
- Axios.
- Existing authenticated operations layout and protected routes.

The application already has operational screens for dashboard, cars, clients, inventory, production/job orders, agenda, and settings.

**Architectural decision:** add quotation screens under the existing operations experience and reuse its layout, route protection, visual components, API conventions, and authentication state.

### 4.3 Existing data entities and integration points

| Existing model | Current relevant fields/relationships | How quotations should use it |
|---|---|---|
| `Client` (`models/clientModel.js`) | Customer identity/contact fields; `cars[]` references `Car` | Reference the customer. Do not copy or create a second customer entity. |
| `Car` (`models/carModel.js`) | `brand`, `model`, `year`, `plate`, `color`, `clients[]`, `archived` | Reference the vehicle and store a vehicle snapshot on each quotation. Extend this model carefully for missing technical configuration. |
| `Employee` (`models/employeeModel.js`) | `name`, `roles`, `owner`, `archived` | Reuse as the assigned evaluator/approver where appropriate. |
| `User` (`models/userModel.js`) | `username`, `name`, `email`, `roles`, password hash field | Use the authenticated application user for created/updated/approved audit fields. Clarify the distinction between User and Employee before assigning responsibilities. |
| `JobOrder` (`models/jobOrderModel.js`) | `number`, `description`, `due_date`, required `employee`, vehicle plate/brand/model snapshots, status, consumed materials/colors, owner | Link a converted quotation to a job order. Do not turn a draft quotation into a job order. |
| `Service` (`models/serviceModel.js`) | Service name/description, owner, vehicle-size price fields, material consumption quantities | Existing service/pricing concept may be useful for detailing or standardized services, but it is not a repair-operation/time-reference catalog. Do not overload it. |
| `StorageMaterial` (`models/storageMaterialModel.js`) | Material reference, unit, quantity, price, owner, color flag | Use as a possible source for material pricing/availability when a quotation line truly maps to an existing stock material. Snapshot the quoted price and unit. |
| `ConsumptionMaterial` (`models/consumptionMaterialModel.js`) | Quantity and reference to `StorageMaterial` | This is an inventory/consumption concept. Do not create consumption records when a quotation is merely drafted or approved. |

### 4.4 Existing API and UI integration points

- `app.js` mounts `/api/production` and `/api/cars`.
- `routes/production.js` protects job-order endpoints with `authJwt.verifyToken`.
- `routes/car.js` has mixed authentication coverage: some operations are protected while other routes (including register/update and plate lookup variants) are not consistently protected in the current route file. Review and fix access rules before exposing quotation workflows that depend on these resources.
- `src/App.jsx` registers protected `/operations/...` routes and wraps them in `MainLayout`.
- `src/containers/Operations/Production/index.jsx` is the existing production entry point.
- `src/containers/Operations/Cars/index.jsx` is the existing car-list pattern.

The quotation UI should be a separate operations section, not a new tab buried inside production. A quotation is created before production starts.

### 4.5 Existing technical risks to address

The reviewed baseline exposed issues that should be resolved as part of the security/foundation work:

1. `config/index.js` contains a hardcoded JWT secret. Move secrets to environment variables and rotate the exposed value.
2. `app.js` currently allows any request origin through its CORS callback. Replace this with an environment-based allowlist.
3. Route-level authentication is inconsistent in the car routes. Audit all endpoints involved in quotation creation and conversion.
4. Confirm that request validation, ownership checks, and role/permission checks are enforced server-side, not only in the UI.
5. The current application has both `User` and `Employee` models. Define their distinct responsibilities and avoid assuming they are interchangeable.
6. Existing models use mixed naming conventions and some financial/quantity fields use JavaScript `Number`. New quotation code should establish consistent naming and safe money arithmetic without requiring a disruptive rewrite of legacy models.

---

## 5. Proposed quotation workflow

> This section defines a new business workflow. It is a product proposal to validate with AutoExpress evaluators, management, and workshop staff before implementation.

### 5.1 Workflow overview

```mermaid
flowchart TD
    A[Create quotation] --> B[Select customer]
    B --> C[Select or register vehicle]
    C --> D[Confirm vehicle configuration]
    D --> E[Inspect and record damage]
    E --> F[Attach photos and observations]
    F --> G[Build repair scope]
    G --> H[Select/propose operations by specialty]
    H --> I[Resolve dependencies and overlapping work]
    I --> J[Resolve time references and labor rates]
    J --> K[Calculate labor, materials, parts and taxes]
    K --> L[Evaluator review]
    L -->|Needs changes| G
    L -->|Approve| M[Issue immutable quotation revision]
    M --> N[Generate/share PDF]
    N --> O{Customer decision}
    O -->|Accepted| P[Convert to production job order]
    O -->|Rejected| Q[Mark rejected/closed]
    O -->|No decision| R[Keep pending until expiry/follow-up]
    P --> S[Workshop execution]
    S --> T[Capture actual operations and time]
    T --> U[Compare estimate vs actual]
```

### 5.2 Detailed stages

#### Stage 1 — Create quotation

The evaluator creates a quotation draft. The system assigns a unique human-readable quotation number and records who created it.

Initial fields:
- Customer.
- Vehicle.
- Owner/business unit, if the existing AutoExpress/Autodetailing distinction applies.
- Evaluator.
- Date and optional validity period.
- Internal notes.

A quotation may begin as a draft even if some vehicle information is incomplete. It cannot be approved until required information is present.

#### Stage 2 — Identify and snapshot the vehicle

The evaluator selects a vehicle from the existing `Car` collection. The quotation stores both:

- A reference to the existing `Car` document.
- A snapshot of the technical/identification fields used when preparing the estimate.

The snapshot protects the quotation if the customer's vehicle record changes later.

Vehicle details to confirm for repair compatibility:
- Brand, model, year, plate, color.
- Trim/version.
- Body style.
- Engine and transmission where relevant.
- VIN where available.
- Relevant equipment: parking sensors, radar, cameras, fog lamps, headlight washers, adaptive cruise components, etc.

Do not require VIN for the MVP if it is unavailable, but do not pretend that model/year alone uniquely identifies every repair configuration.

#### Stage 3 — Damage assessment

The evaluator adds one or more damaged vehicle parts. Each damage item should capture:

- Vehicle part identifier/name and location.
- Damage type: deformation, scratch, crack, broken mounting point, corrosion, missing component, or other.
- Severity.
- Repairability decision: repair, replace, inspect further, or undecided.
- Notes and measurements where applicable.
- One or more photo references.
- Evaluator and timestamp.

Damage assessment describes the observed condition. It does not itself calculate the repair price.

#### Stage 4 — Build repair scope

The evaluator selects operations from a controlled operation catalog. Each operation is a distinct unit of work, not merely a damaged part.

Examples of operation categories:
- Remove/install.
- Repair/straighten.
- Prepare.
- Mask.
- Paint.
- Blend adjacent panel.
- Transfer/reinstall component.
- Electrical diagnosis.
- Calibration.

The catalog should identify the specialty and applicability conditions. Operations can be proposed by AI later, but the evaluator selects and confirms the actual scope.

#### Stage 5 — Resolve dependencies and overlapping work

The system evaluates configurable relationships such as:

- `requires`: operation A requires operation B.
- `included_in`: the labor for B is already included in A.
- `alternative_to`: choose one of multiple valid repair paths.
- `requires_condition`: operation applies only when a condition is true.
- `excludes`: two operations must not be selected together.
- `shared_work`: two operations share a defined portion of labor.

Example: a replacement operation may include removal/installation labor. Adding a separate removal operation must not silently charge the same labor twice.

The evaluator must be able to see why an operation was included, excluded, or flagged. Rules must be versioned and auditable.

#### Stage 6 — Resolve time and price inputs

Each selected operation needs an explicit labor-time resolution:

1. Use a validated reference matching the vehicle/operation/conditions.
2. If no valid reference exists, allow an evaluator-entered estimate, clearly marked as an internal estimate.
3. If neither exists, mark the operation as unresolved and prevent final approval until resolved or explicitly waived under a controlled policy.

Never allow an AI response to become an authoritative time reference.

The system applies a configurable labor rate for the relevant specialty. Parts, consumables, paint materials, external services, discounts, and taxes are calculated separately.

#### Stage 7 — Review and approve

The evaluator reviews:
- Damage items and photos.
- Selected operations by specialty.
- Dependencies and overlap decisions.
- Time reference and source.
- Labor and materials breakdown.
- Manual adjustments and reasons.
- Final total and quotation notes.

Approval creates an immutable revision snapshot. Any subsequent change to scope or price creates a new revision; it must not silently mutate the approved document.

#### Stage 8 — Customer decision and production conversion

A quotation can be pending, accepted, rejected, or expired.

Only an accepted quotation can be converted into a production job order, subject to an authorized user action.

Conversion should:
- Create a `JobOrder` using the existing production workflow.
- Link the job order to the quotation and approved revision.
- Copy the agreed repair scope into a stable production snapshot or associated job-order operation records.
- Preserve the customer and vehicle references.
- Avoid duplicate client/car records.
- Avoid deducting stock at quotation time.

Inventory consumption remains a production event. A quotation can show expected material needs, but must not create actual `ConsumptionMaterial` records or decrement stock.

#### Stage 9 — Capture actual execution

After conversion, capture the actual work performed:
- Operation.
- Technician/employee.
- Start/end timestamps.
- Active labor time.
- Interruptions and reason.
- Rework or additional work.
- Actual materials consumed.
- Deviation reason.

Waiting for parts, customer authorization, or a work bay is elapsed time, not technician labor time. Keep those measurements separate.

Use validated historical execution data to review and improve internal time references. Do not automatically rewrite catalog times from a small or unreviewed sample.

---

## 6. Proposed domain model and relationships

### 6.1 Modeling strategy

Use MongoDB/Mongoose and reuse the existing collections. The quotation is the aggregate root for a commercial estimate, with embedded subdocuments for data that belongs to one quotation revision and separate collections for reusable knowledge/configuration.

**Reuse existing records by reference; snapshot values that must remain historically stable.**

Do not duplicate `Client`, `Car`, `User`, `Employee`, or inventory material records inside new top-level collections.

### 6.2 Relationship map

```mermaid
erDiagram
    CLIENT ||--o{ CAR : owns_or_uses
    CLIENT ||--o{ QUOTATION : requests
    CAR ||--o{ QUOTATION : estimated_for
    USER ||--o{ QUOTATION : creates_or_approves
    EMPLOYEE ||--o{ QUOTATION : evaluates
    QUOTATION ||--o{ QUOTATION_REVISION : has
    QUOTATION ||--|| DAMAGE_ASSESSMENT : describes
    DAMAGE_ASSESSMENT ||--o{ DAMAGE_ITEM : contains
    DAMAGE_ITEM }o--o{ OPERATION_CATALOG : suggests
    QUOTATION_REVISION ||--o{ QUOTATION_OPERATION : snapshots
    OPERATION_CATALOG ||--o{ TIME_REFERENCE : has
    OPERATION_CATALOG ||--o{ OPERATION_RULE : participates
    QUOTATION ||--o| JOB_ORDER : converts_to
    JOB_ORDER ||--o{ REPAIR_EXECUTION : records
    EMPLOYEE ||--o{ REPAIR_EXECUTION : performs
    STORAGE_MATERIAL ||--o{ QUOTATION_MATERIAL : priced_as
```

This is a conceptual relationship diagram. The implementation can embed quotation line items and damage items where that simplifies atomic updates and keeps the aggregate coherent.

### 6.3 Existing models: recommended changes

#### `Car` — extend, do not replace

Current model: `models/carModel.js`

Existing fields include `brand`, `model`, `year`, `plate`, `color`, `clients[]`, `archived`, and `created_date`.

Recommended optional additions:

```js
vehicleDetails: {
  trim: String,
  version: String,
  bodyType: String,
  engine: String,
  transmission: String,
  vin: String,
  equipment: [String]
}
```

Implementation notes:
- Confirm whether any current registration flow or integration depends on exact schema shape before adding fields.
- Keep existing fields compatible.
- VIN should be optional and indexed only after deciding uniqueness/normalization rules.
- Do not create a second vehicle collection solely for quotations.
- Store a `vehicleSnapshot` on the quotation/revision so approved documents remain stable.

#### `JobOrder` — add quotation linkage

Current model: `models/jobOrderModel.js`

Recommended additions:

```js
quotation: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "Quotation"
},
quotationRevision: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "QuotationRevision"
}
```

Also consider a stable `vehicle` reference to `Car` if the existing job-order flow can adopt it safely. The current job-order model stores plate/brand/model values directly, so do not remove those fields as part of this feature. During conversion, preserve the existing snapshots and add references.

A future `operations[]` or dedicated job-order operation collection may be needed for actual execution tracking. Design that against the current production controller/UI before changing its schema.

#### `Client`, `Employee`, `User`, inventory models

Do not duplicate these entities. Use ObjectId references and snapshot display values only where historical stability or PDF rendering requires it.

Clarify:
- `User` is an application login identity.
- `Employee` represents a workshop/business employee.
- A quotation's `createdBy`/`approvedBy` should normally reference `User`.
- An evaluator assignment can reference `Employee`, if that is how AutoExpress manages operational staff.
- Do not assume every user is an employee or vice versa.

### 6.4 New collections

Recommended first design:

| Collection / model | Responsibility | Data strategy |
|---|---|---|
| `Quotation` | Main quotation aggregate, customer/vehicle refs, current status and current revision | Separate document |
| `QuotationRevision` | Immutable approved/issued calculation snapshot | Separate document |
| `DamageAssessment` | Inspection session for a quotation | Separate document or embedded if only one assessment and simple lifecycle |
| `OperationCatalog` | Reusable operation definitions | Separate document |
| `TimeReference` | Source-backed labor-time references | Separate document |
| `OperationRule` | Dependencies, inclusion, exclusion, alternatives, shared labor | Separate document |
| `LaborRate` | Effective-dated labor rates by specialty/business unit | Separate document |
| `RepairExecution` | Actual workshop time and work records tied to a job order | Separate document; implement after conversion |
| `QuotationAuditLog` | Important state transitions and manual overrides | Separate document or append-only event records |

Do not create all collections at once. Implement the minimum needed for the first quotation workflow, while keeping the boundaries clear.

### 6.5 Suggested schema shapes

These are conceptual Mongoose field plans, not drop-in code. Confirm naming conventions and existing controller expectations before implementation.

#### `Quotation`

```js
{
  number: String,                 // unique, human-readable
  client: ObjectId,               // ref: "client"
  car: ObjectId,                  // ref: "car"
  evaluator: ObjectId,            // ref: "Employee", optional if workflow permits
  createdBy: ObjectId,            // ref: "user"
  owner: String,                  // align with existing owner values if applicable
  status: String,                 // draft, assessing, estimating, review,
                                  // approved, sent, accepted, rejected,
                                  // expired, converted, cancelled
  vehicleSnapshot: {
    brand: String,
    model: String,
    year: String,
    plate: String,
    color: String,
    trim: String,
    version: String,
    bodyType: String,
    engine: String,
    transmission: String,
    vin: String,
    equipment: [String]
  },
  damageAssessment: ObjectId,     // ref: "DamageAssessment"
  currentRevision: ObjectId,      // ref: "QuotationRevision"
  jobOrder: ObjectId,             // ref: "jobOrder", set after conversion
  validUntil: Date,
  createdAt: Date,
  updatedAt: Date
}
```

Use the actual Mongoose model names registered in the codebase when defining `ref`; the existing model names have mixed capitalization/singularization.

#### `DamageAssessment`

```js
{
  quotation: ObjectId,            // ref: "Quotation"
  status: String,                  // draft, completed, needs_more_information
  items: [{
    partCode: String,              // controlled identifier when available
    partName: String,
    vehicleLocation: String,       // e.g. front-left, front-center
    damageType: String,            // deformation, scratch, crack, broken_mount...
    severity: String,              // minor, moderate, severe, unknown
    repairability: String,         // repair, replace, inspect, undecided
    observations: String,
    measurements: Object,
    photos: [{
      storageKey: String,
      url: String,
      caption: String,
      uploadedBy: ObjectId,
      uploadedAt: Date
    }]
  }],
  assessedBy: ObjectId,            // ref: "user"
  assessedAt: Date
}
```

Prefer storage keys over public permanent URLs where the existing S3-compatible storage integration supports controlled access. Confirm the current upload conventions before implementing.

#### `OperationCatalog`

```js
{
  code: String,                    // stable unique operation code
  name: String,
  description: String,
  specialty: String,               // bodywork, paint, mechanical, electrical, calibration
  category: String,                // remove_install, repair, prepare, paint, etc.
  applicableParts: [String],
  applicableConditions: [String],
  unit: String,                    // per_operation, per_panel, per_hour, etc.
  active: Boolean,
  version: Number,
  createdAt: Date,
  updatedAt: Date
}
```

Catalog operation definitions should be reusable and versionable. Do not store vehicle-specific labor times directly in this document.

#### `TimeReference`

```js
{
  operation: ObjectId,             // ref: "OperationCatalog"
  vehicleCriteria: {
    brand: String,
    model: String,
    yearFrom: Number,
    yearTo: Number,
    trim: String,
    bodyType: String,
    conditions: [String]
  },
  value: Number,
  unit: String,                    // labor_hour, minute
  source: {
    type: String,                  // licensed, published, internal_estimate, measured
    name: String,
    reference: String,
    documentKey: String
  },
  confidence: String,               // high, medium, low
  validationStatus: String,         // pending, validated, rejected, expired
  validFrom: Date,
  validUntil: Date,
  version: Number,
  validatedBy: ObjectId,
  validatedAt: Date
}
```

`confidence` and `validationStatus` are different concepts. A reference can have a high-confidence source but still be pending validation.

Never store an AI-generated guess as a validated time reference. `internal_estimate` must be explicitly labeled and attributed to a human evaluator.

#### `OperationRule`

```js
{
  code: String,
  type: String,                     // requires, included_in, alternative_to,
                                    // requires_condition, excludes, shared_work
  operationA: ObjectId,             // ref: "OperationCatalog"
  operationB: ObjectId,             // ref: "OperationCatalog"
  condition: Object,                // structured condition, not arbitrary executable code
  laborAdjustment: Object,          // only for explicit shared-work rules
  explanation: String,
  active: Boolean,
  version: Number,
  effectiveFrom: Date,
  effectiveUntil: Date
}
```

Rules must be declarative and validated. Do not store arbitrary JavaScript to execute from MongoDB.

#### `LaborRate`

```js
{
  specialty: String,
  employee: ObjectId,               // optional; employee-specific override
  owner: String,
  currency: String,                 // COP for initial deployment, configurable
  ratePerHour: Number,              // use safe money representation in implementation
  validFrom: Date,
  validUntil: Date,
  active: Boolean,
  version: Number
}
```

Employee-specific rates override the default rate for the same specialty when an employee is assigned to a quotation line. Otherwise, the specialty default applies. Configure these values under **Settings > Company > Tarifas por Hora**.

Use a safe money strategy. Preferred options are integer minor units where practical or MongoDB `Decimal128`; avoid uncontrolled floating-point arithmetic for totals. Confirm currency precision and rounding rules before implementation.

#### `QuotationRevision`

```js
{
  quotation: ObjectId,              // ref: "Quotation"
  revisionNumber: Number,
  status: String,                   // review, approved, sent, superseded
  vehicleSnapshot: Object,
  damageSnapshot: Object,
  operations: [{
    operation: ObjectId,            // ref: "OperationCatalog"
    operationCode: String,
    operationName: String,
    specialty: String,
    description: String,
    selected: Boolean,
    quantity: Number,
    laborHours: Number,
    timeReferenceSnapshot: Object,
    laborRateSnapshot: Object,
    laborSubtotal: Number,
    materialLines: [Object],
    partsLines: [Object],
    externalServiceLines: [Object],
    adjustments: [Object],
    ruleResolutionSnapshot: [Object]
  }],
  totals: {
    labor: Number,
    parts: Number,
    materials: Number,
    externalServices: Number,
    discounts: Number,
    taxes: Number,
    grandTotal: Number,
    currency: String
  },
  calculationSnapshot: {
    catalogVersions: Object,
    ruleVersions: Object,
    rateVersions: Object,
    taxConfiguration: Object,
    calculationVersion: String
  },
  createdBy: ObjectId,
  approvedBy: ObjectId,
  approvedAt: Date,
  createdAt: Date
}
```

A revision is a historical record. After approval/issue, do not mutate its scope or totals. Create a new revision when the quote changes.

### 6.6 Relationship summary

- One `Client` can have many `Car` records and many `Quotation` records.
- One `Car` can have many quotations over time.
- One `Quotation` has one current `DamageAssessment` (or a controlled set of assessment versions if later required).
- One `Quotation` has many `QuotationRevision` documents.
- One revision contains a snapshot of the operations, references, rates, rules, and totals used.
- Many `OperationCatalog` entries can have many `TimeReference` records over different vehicle criteria and effective periods.
- `OperationRule` documents relate pairs or groups of catalog operations.
- An accepted `Quotation` can convert to one `JobOrder` (enforce idempotency to prevent duplicate conversion).
- A `JobOrder` can have many `RepairExecution` records.
- Actual material consumption should continue to use the existing inventory/production process.

### 6.7 Indexes and integrity constraints

Plan indexes before production use:

- `Quotation.number`: unique.
- `Quotation.status`, `createdAt`, `owner`: list/filter performance.
- `Quotation.client`, `Quotation.car`: customer and vehicle history.
- `Quotation.jobOrder`: conversion lookup; unique/partial constraint if the business rule is one quotation per job order.
- `QuotationRevision`: `{ quotation: 1, revisionNumber: 1 }` unique.
- `OperationCatalog.code`: unique.
- `TimeReference`: operation + vehicle criteria + validation status + effective dates.
- `OperationRule.code`: unique; indexes on `operationA`, `operationB`, `active`.
- `LaborRate`: specialty + owner + effective dates.
- `RepairExecution`: job order + operation + employee + timestamps.

Use transactions where supported by the MongoDB deployment for multi-document operations such as approval/revision creation and quotation conversion. If transactions are unavailable, design explicit idempotency and compensating behavior.

---

## 7. Calculation and business rules

### 7.1 Calculation pipeline

The calculation engine must be a pure domain service as much as possible. It should not depend on Express request/response objects, React, or AI providers.

Proposed sequence:

1. Validate quotation inputs.
2. Resolve selected catalog operations.
3. Expand required operations.
4. Apply inclusion/exclusion/alternative/shared-work rules.
5. Resolve valid time references for each operation.
6. Resolve applicable labor rates.
7. Calculate labor subtotals.
8. Add parts, materials, external services, discounts, and tax treatment.
9. Apply documented rounding rules.
10. Produce a calculation result and an immutable snapshot of the inputs/rule versions.

### 7.2 Cost categories

Keep these categories separate in the calculation and customer-facing breakdown:

- Labor.
- Replacement parts.
- Consumables.
- Paint and refinishing materials.
- External services.
- Discounts.
- Taxes.
- Total.

Do not assume all lines have identical tax treatment. Tax rules should be explicit, configurable, and reviewed for the applicable Colombian accounting/tax requirements before production.

### 7.3 Labor time versus elapsed duration

Labor hours represent active work effort. Elapsed duration represents calendar time between start and completion. They are not interchangeable.

Two operations can overlap in elapsed time when performed by different people or in parallel. Do not calculate workshop completion duration by blindly summing labor hours.

### 7.4 Manual overrides

Allow authorized manual changes to operation quantity, labor time, or price only with:
- Previous value.
- New value.
- Reason.
- User.
- Timestamp.
- Whether the override is internal-only or customer-visible.

The calculation snapshot must preserve the overridden values and the underlying reference for auditability.

---

## 8. AI architecture — optional assistant, not the source of truth

AI should be introduced only after the manual quotation workflow, operation catalog, time references, and rules engine are useful.

### 8.1 Appropriate AI responsibilities

- Interpret evaluator notes and classify damage descriptions.
- Suggest possible operation codes from the existing catalog.
- Identify missing vehicle configuration or damage details.
- Flag potentially overlapping or contradictory operations for review.
- Summarize the quotation in clear language.
- Later, assist with photo-based damage observations.

### 8.2 Responsibilities AI must not own

- Invent labor times or claim an unsupported source.
- Decide final operation scope without evaluator approval.
- Set authoritative labor rates, part prices, taxes, or totals.
- Write directly to approved quotations or catalog references.
- Override the deterministic calculation engine.

### 8.3 Provider abstraction

Create a provider interface behind the backend module:

```js
class AIProvider {
  async analyzeDamage(input) {}
  async suggestOperations(input) {}
  async generateSummary(input) {}
}
```

Possible implementations:
- `MockAIProvider` for local development and automated tests.
- A hosted provider adapter if/when approved.
- A local model adapter if the hardware and quality are sufficient.

AI should return structured JSON containing catalog operation codes and reasoning. The backend validates every code against the active catalog, then passes the proposed selection through the deterministic rules/calculation pipeline.

AI failure, timeout, or unavailable credentials must not block manual quotation creation.

### 8.4 Technical knowledge sources

Only ingest technical references that AutoExpress has permission to use. Public accessibility does not automatically grant rights to commercial reuse or redistribution. Store source metadata, document identity, version, and applicable vehicle criteria. Never present retrieved text as a labor-time source unless the source actually supports that value.

---

## 9. Backend architecture

### 9.1 Module boundary

Add a quotation module to the existing Express application.

Suggested structure (adapt names to the actual repository conventions):

```text
autoexpress-server/
├── app.js
├── routes/
│   └── quotation.js
├── controllers/
│   └── quotationController.js
├── models/
│   ├── quotationModel.js
│   ├── quotationRevisionModel.js
│   ├── damageAssessmentModel.js
│   ├── operationCatalogModel.js
│   ├── timeReferenceModel.js
│   ├── operationRuleModel.js
│   └── laborRateModel.js
└── modules/
    └── quotations/
        ├── services/
        │   ├── quotationService.js
        │   ├── calculationService.js
        │   ├── operationResolver.js
        │   ├── overlapResolver.js
        │   ├── revisionService.js
        │   └── conversionService.js
        ├── validators/
        │   └── quotationValidators.js
        ├── ai/
        │   ├── AIProvider.js
        │   ├── MockAIProvider.js
        │   ├── aiOrchestrator.js
        │   └── responseValidator.js
        └── utils/
            ├── money.js
            └── quotationNumber.js
```

Keep model files in `models/` initially if that matches existing project conventions. The `modules/quotations/` directory should contain domain logic, not a second application framework.

### 9.2 Responsibilities

- **Routes:** URL definitions, middleware, HTTP-level validation.
- **Controllers:** translate HTTP requests into service calls and responses.
- **Domain services:** lifecycle, operation resolution, calculation, revision, conversion.
- **Models:** persistence schema and indexes.
- **Validators:** validate client inputs and AI structured output.
- **AI adapter:** provider-specific integration only; no pricing authority.

### 9.3 Proposed API surface

Use the current API prefix and authentication conventions. Exact response shapes should follow the existing server style after inspecting neighboring controllers.

```http
GET    /api/quotations
POST   /api/quotations
GET    /api/quotations/:quotationId
PATCH  /api/quotations/:quotationId

PUT    /api/quotations/:quotationId/damage-assessment
POST   /api/quotations/:quotationId/damage-assessment/photos

GET    /api/quotations/catalog/operations
GET    /api/quotations/catalog/time-references
GET    /api/quotations/catalog/rules
GET    /api/quotation-catalog/labor-rates
POST   /api/quotation-catalog/labor-rates
PUT    /api/quotation-catalog/labor-rates/:id

POST   /api/quotations/:quotationId/operations
PATCH  /api/quotations/:quotationId/operations/:lineId
DELETE /api/quotations/:quotationId/operations/:lineId

POST   /api/quotations/:quotationId/recalculate
POST   /api/quotations/:quotationId/submit-for-review
POST   /api/quotations/:quotationId/approve
POST   /api/quotations/:quotationId/revisions
POST   /api/quotations/:quotationId/send
POST   /api/quotations/:quotationId/accept
POST   /api/quotations/:quotationId/reject
POST   /api/quotations/:quotationId/convert
GET    /api/quotations/:quotationId/pdf

POST   /api/quotations/:quotationId/ai/suggest-operations
POST   /api/quotations/:quotationId/ai/analyze-damage
```

Catalog write endpoints should be separate and restricted to authorized administrators. Avoid exposing generic CRUD for approved quotation revisions.

### 9.4 Lifecycle state machine

Suggested initial statuses:

```text
draft
  -> assessing
  -> estimating
  -> review
  -> approved
  -> sent
  -> accepted
  -> converted

review -> estimating       (changes requested)
sent -> rejected
sent -> expired
draft/assessing/estimating -> cancelled
approved/sent -> new revision (do not mutate the approved revision)
```

Validate allowed transitions on the server. A UI button is not a security boundary.

### 9.5 Conversion requirements

Conversion must be idempotent:
- If the quotation already has a linked job order, return that job order instead of creating another.
- Require an accepted/eligible quotation and an authorized user.
- Use the approved revision as the source of truth.
- Link the new job order back to the quotation/revision.
- Preserve the current job-order fields needed by production.
- Do not consume inventory during conversion.

---

## 10. Frontend architecture

### 10.1 Placement in the application

Add a top-level operations section:

```text
/operations/quotations
/operations/quotations/new
/operations/quotations/:quotationId
/operations/quotations/:quotationId/revisions/:revisionId
/operations/quotations/catalog
```

Register routes in `src/App.jsx` using the existing `ProtectedRoute` and `MainLayout` pattern.

Add the navigation entry through the existing menu configuration (`useMenu` and related menu components); inspect the current menu implementation before editing.

### 10.2 Suggested frontend structure

```text
src/
├── containers/Operations/Quotations/
│   ├── index.jsx
│   ├── Create/
│   │   └── index.jsx
│   ├── Single/
│   │   └── index.jsx
│   ├── Revisions/
│   │   └── index.jsx
│   └── Catalog/
│       └── index.jsx
├── components/operations/Quotations/
│   ├── QuotationsTable.jsx
│   ├── QuotationWizard.jsx
│   ├── ClientSelector.jsx
│   ├── VehicleSelector.jsx
│   ├── VehicleDetailsForm.jsx
│   ├── DamageAssessmentForm.jsx
│   ├── DamagePhotoUploader.jsx
│   ├── OperationSelector.jsx
│   ├── OperationGroup.jsx
│   ├── RuleResolutionPanel.jsx
│   ├── TimeReferencePanel.jsx
│   ├── CostBreakdown.jsx
│   ├── QuotationReview.jsx
│   └── QuotationTimeline.jsx
├── hooks/
│   └── useQuotations.js
├── services/
│   └── quotations.js
└── redux/
    └── reducers/
        └── quotationSlice.js
```

This is a proposed organization. Match the repository's actual service/hook/reducer paths after inspection.

### 10.3 Workflow screens

1. **Quotation dashboard:** status, number, customer, vehicle, evaluator, created date, total, search and filters.
2. **Create quotation:** select customer and existing vehicle.
3. **Vehicle confirmation:** confirm trim/version/equipment relevant to the repair.
4. **Damage assessment:** add damaged parts, observations, photos, repairability.
5. **Repair scope:** add and group operations by specialty.
6. **Operation resolution:** show required, included, alternative, and conflicting operations with explanations.
7. **Cost review:** labor-time source, rate, material/parts, tax, discounts, total.
8. **Approval and issue:** reviewer, revision, customer PDF.
9. **Quotation detail:** timeline, status, revisions, linked job order.
10. **Catalog administration:** operations, rules, time references, labor rates.

Do not build a large visual workflow before agreeing on the business rules. First make the workflow usable with a small catalog and manual input.

---

## 11. Security, permissions, and auditability

Proposed permissions (map these to the current `User.roles` and/or existing authorization model after inspecting middleware):

| Capability | Evaluator | Supervisor | Administrator | Technician |
|---|---:|---:|---:|---:|
| Create/edit draft quotation | Yes | Yes | Yes | No |
| Add damage assessment/photos | Yes | Yes | Yes | No |
| Select operations/recalculate | Yes | Yes | Yes | No |
| Approve quotation | No | Yes | Yes | No |
| Manage catalog/rules/rates | No | Optional | Yes | No |
| Convert accepted quote | Optional | Yes | Yes | No |
| Record actual execution | No | Optional | Yes | Yes |
| View quotations | Assigned/allowed | Yes | Yes | Limited |

Security requirements:
- JWT authentication on all quotation endpoints.
- Server-side role and ownership checks.
- Environment-based secrets; rotate the currently hardcoded JWT secret.
- CORS allowlist by environment.
- Validate all IDs, enums, numeric ranges, dates, and nested payloads.
- Validate uploaded file types/size and use controlled storage access.
- Do not trust prices, totals, operation codes, or role claims supplied by the browser.
- Log approval, revision, conversion, and manual overrides.
- Avoid sending unnecessary customer-identifying data to external AI providers.
- Ensure a provider outage cannot block manual workflows.

---

## 12. Roadmap and implementation sequence

The roadmap is intentionally staged. Each phase should end with a working, testable increment.

### Phase 0 — Discovery and workflow validation

**Goal:** agree on how AutoExpress actually prepares a repair quotation.

Tasks:
- Interview the evaluator(s), workshop supervisor, and person approving prices.
- Walk through at least one real collision-repair quotation from intake to customer approval.
- Validate the proposed workflow stages and statuses.
- Agree on the meaning of operation, damage item, labor time, elapsed time, and material cost.
- Collect the Toyota Prado 2025 front bumper pilot scenario and confirm trim/equipment.
- Identify legitimate sources for repair-time references and licensing constraints.
- Decide the first version of the customer-facing quotation PDF.

**Deliverable:** approved workflow specification, initial operation list, and example quotation with human-validated assumptions.

### Phase 1 — Repository foundations and data design

**Goal:** establish safe integration points before building UI.

Tasks:
- Re-read current models, controllers, routes, middleware, menu config, hooks, and API service patterns.
- Document exact model names/refs and existing `owner` conventions.
- Clarify User vs Employee responsibilities.
- Extend `Car` with optional vehicle technical details.
- Define Mongoose schemas and indexes for `Quotation`, `DamageAssessment`, `OperationCatalog`, `TimeReference`, `OperationRule`, `LaborRate`, and `QuotationRevision`.
- Define quotation lifecycle transitions and permissions.
- Add authenticated quotation route/controller/service skeleton.
- Fix JWT secret configuration, CORS allowlist, and relevant endpoint authorization.

**Deliverable:** schema specification, migration/compatibility plan, route skeleton, security baseline.

### Phase 2 — Manual quotation vertical slice

**Goal:** create a quotation end-to-end without AI.

Tasks:
- Create quotation from existing client and car.
- Snapshot vehicle data.
- Add damage items and photos.
- Add a small manually curated operation catalog for bodywork and paint.
- Add manually validated time references or evaluator-entered estimates.
- Configure initial labor rates.
- Implement operation dependency/inclusion rules.
- Implement deterministic calculation and cost breakdown.
- Add quotation dashboard and wizard/detail screens.
- Add server-generated PDF.
- Add review/approval and immutable revisions.

**Deliverable:** a real evaluator can prepare, review, approve, and issue a quotation for the pilot scenario.

### Phase 3 — Production conversion

**Goal:** connect accepted quotations to the existing production process.

Tasks:
- Add quotation/revision references to `JobOrder`.
- Implement idempotent conversion.
- Map approved operations to the production work scope.
- Preserve current job-order fields and UI compatibility.
- Ensure quotation creation/approval does not consume stock.
- Add a clear link from quotation to job order and vice versa.

**Deliverable:** an accepted quotation can become a production job order without duplicate customer/vehicle data or duplicate conversion.

### Phase 4 — Actual execution feedback

**Goal:** compare estimates with workshop reality.

Tasks:
- Define operation-level execution tracking.
- Capture technician, active time, interruption, rework, and material consumption.
- Distinguish labor time from waiting/elapsed duration.
- Compare estimated versus actual time/cost.
- Build a supervisor review process for proposed reference updates.

**Deliverable:** reliable estimate-versus-actual data for completed jobs.

### Phase 5 — AI assistance

**Goal:** reduce evaluator effort without weakening reliability.

Tasks:
- Add provider abstraction and mock provider.
- Define JSON schema for damage analysis and operation suggestions.
- Validate AI output against catalog and vehicle configuration.
- Show suggestions with confidence/reasoning and require human selection.
- Add controlled photo analysis only after the manual photo workflow is stable.
- Add provider monitoring, timeout, fallback, and cost controls.

**Deliverable:** optional AI suggestions that never bypass the catalog, rules engine, or evaluator approval.

### Phase 6 — Expansion and advanced capabilities

Potential additions:
- Mechanical, electrical, and calibration specialties.
- More detailed vehicle catalog/trim/equipment support.
- Licensed technical-reference ingestion and retrieval.
- Historical labor-time analytics.
- 3D vehicle visualization and damage highlighting.
- More advanced insurance and workshop integrations.

**Deliverable:** incremental capability backed by real usage data and validated requirements.

---

## 13. First implementation sprint

Do not begin with AI or a large UI. Start with the business workflow and the smallest vertical slice.

### Sprint checklist

- [ ] Inspect current client/server branch and confirm the baseline has not changed.
- [ ] Inspect `Car`, `Client`, `JobOrder`, `User`, `Employee`, and inventory controllers/services.
- [ ] Inspect current auth middleware and role model.
- [ ] Confirm quotation lifecycle with AutoExpress stakeholders.
- [ ] Confirm vehicle details required for the Toyota Prado pilot.
- [ ] Define the first 10–20 operation catalog entries for bodywork and paint.
- [ ] Define the initial dependency/inclusion/overlap rules.
- [ ] Confirm legitimate labor-time source(s), or label pilot values as internal estimates.
- [ ] Agree labor rates, material pricing inputs, and tax treatment with the business.
- [ ] Write Mongoose schema definitions and indexes.
- [ ] Implement quotation create/read/update and damage assessment endpoints.
- [ ] Implement operation selection and deterministic calculation service.
- [ ] Add unit tests for dependencies, duplicate labor, time resolution, and totals.
- [ ] Build the minimum React wizard and quotation detail screen.
- [ ] Generate a PDF and review it with the evaluator.
- [ ] Validate the pilot quotation end-to-end before connecting job orders.

### Minimum acceptance criteria for the first vertical slice

A user with the correct permission can:
1. Create a quotation for an existing customer and car.
2. Confirm the relevant vehicle configuration.
3. Record one or more damaged parts and observations.
4. Select repair operations from the catalog.
5. See dependencies and duplicated/included work resolved transparently.
6. See labor time, source, rate, and cost breakdown for every operation.
7. Save and reopen the quotation without losing data.
8. Submit it for review and create an approved revision.
9. Generate a PDF matching the approved revision.
10. Verify that no production job order or inventory consumption is created before customer acceptance.

---

## 14. Testing strategy

### Unit tests

Prioritize domain logic:
- Operation dependency expansion.
- Inclusion/exclusion/alternative rules.
- Shared labor and overlap resolution.
- Time-reference matching and expiry.
- Internal estimate labeling.
- Labor rate selection.
- Currency arithmetic and rounding.
- Tax/discount calculation.
- Revision immutability.
- State transition validation.
- Idempotent conversion.

### Integration tests

- Create quotation with existing Client and Car references.
- Update damage assessment and photo metadata.
- Add operations and recalculate.
- Approve and issue a revision.
- Generate PDF from a revision snapshot.
- Convert accepted quotation into one JobOrder.
- Confirm no inventory consumption occurs at quotation time.
- Confirm unauthorized users cannot access or mutate restricted resources.

### End-to-end test

Use the Toyota Prado 2025 front bumper replacement as the pilot fixture. The fixture must contain clearly marked assumptions and validated values; it must not be treated as an authoritative repair-time dataset.

---

## 15. Important technical decisions

| Decision | Direction | Reason |
|---|---|---|
| Backend | Existing Express/Mongoose application | Reuse deployed infrastructure and current domain entities |
| Frontend | Existing React/Vite application | Reuse authenticated operations shell and UI stack |
| Database | Existing MongoDB | Avoid split persistence and synchronization complexity |
| Architecture | Modular monolith | Appropriate for a solo developer and MVP scope |
| Quotation vs job order | Separate entities linked at conversion | Commercial estimate precedes workshop execution |
| Vehicle | Extend existing `Car` model | Avoid duplicate vehicle identities |
| Customer | Reference existing `Client` | Preserve customer history |
| Operation catalog | New domain collection | Existing `Service` model has a different pricing/material purpose |
| Labor-time references | Separate versioned collection | Traceability and vehicle-specific applicability |
| Rules | Declarative, versioned records | Avoid hardcoded overlap logic |
| Calculation | Deterministic backend service | Reproducible totals and auditable results |
| AI | Optional provider adapter | Replaceable and non-authoritative |
| Photos | Existing object-storage integration, after review | Avoid new storage infrastructure |
| PDF | Server-generated from approved revision | Consistency with approved snapshot |
| Inventory | Existing production/consumption workflow | Do not consume stock from a quotation |

---

## 16. Open decisions to resolve with AutoExpress

These questions should be answered during Phase 0 rather than guessed in code:

1. Who creates a quotation, who reviews it, and who can approve/send it?
2. Does the business need one quotation per vehicle visit, or can one visit contain multiple quotations?
3. Can a quotation include both collision repair and detailing?
4. Are labor rates different by specialty, vehicle class, business unit, or customer?
5. Which costs are itemized for customers and which remain internal?
6. What tax treatment applies to labor, parts, materials, and external services?
7. Which repair-time references can AutoExpress legally use?
8. Is an evaluator-entered internal time acceptable when no reference exists? Who can approve it?
9. What is the required quotation validity period?
10. Can a customer accept only part of a quotation, or must acceptance apply to the entire revision?
11. What is the desired process for supplements/additional damage discovered after work begins?
12. Which fields must be present before a quotation can be approved?
13. How should AutoExpress and Autodetailing ownership/business-unit rules apply?
14. Which existing `JobOrder` fields and production screens must remain unchanged for compatibility?

---

## 17. Maintenance rules for this document

When implementation progresses:

- Update **Current implementation** with actual file paths and behavior, not intended behavior.
- Move completed roadmap tasks into a short implementation history section or link to PRs.
- Record decisions and the reason behind them.
- Keep proposed schema examples aligned with actual Mongoose schemas.
- Document any deviations from the workflow and why they were necessary.
- Never mark a feature as implemented just because its model or route exists; record whether the complete user journey works.
- Keep external data-source licensing and provenance explicit.
- Update the repository baseline date whenever the current code is re-audited.

### Implementation status

| Area | Status |
|---|---|
| Existing AutoExpress application baseline | Reviewed selectively on 2026-11-29 |
| Quotation business workflow | Proposed; requires stakeholder validation |
| Data model | Proposed; not implemented |
| Calculation/rules engine | Proposed; not implemented |
| Quotation API | Not implemented in reviewed baseline |
| Quotation frontend | Not implemented in reviewed baseline |
| PDF quotation | Not implemented in reviewed baseline |
| Job-order conversion | Proposed; not implemented |
| AI assistance | Future phase; not implemented |
| Actual-time feedback | Future phase; not implemented |

---

## 18. Recommended next step

Before writing production code, produce and validate two short companion specifications:

1. **Quotation workflow specification:** screen-by-screen evaluator journey, lifecycle transitions, permissions, required fields, and exception paths.
2. **Data model specification:** final Mongoose schemas, model refs, indexes, snapshots, and compatibility changes to `Car` and `JobOrder`.

Then implement the manual Toyota Prado pilot from quotation creation through PDF approval. Keep AI, 3D visualization, and automated time sourcing out of that first vertical slice.
