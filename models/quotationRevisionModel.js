const mongoose = require("mongoose");

const revisionLineItemSchema = new mongoose.Schema(
  {
    operation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "OperationCatalog",
    },
    operationCode: { type: String, trim: true },
    description: { type: String, required: true, trim: true },
    specialty: {
      type: String,
      enum: ["bodywork", "paint", "mechanical", "electrical", "calibration"],
      required: true,
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
    },
    hours: { type: Number, default: 0, min: 0 },
    hourlyRate: { type: Number, default: 0, min: 0 },
    laborTotal: { type: Number, default: 0, min: 0 },
    partsTotal: { type: Number, default: 0, min: 0 },
    materialsTotal: { type: Number, default: 0, min: 0 },
    externalTotal: { type: Number, default: 0, min: 0 },
    lineTotal: { type: Number, default: 0, min: 0 },
    timeReference: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TimeReference",
    },
    timeSource: { type: String, trim: true },
    timeConfidence: { type: String, trim: true },
  },
  { _id: true }
);

const quotationRevisionSchema = new mongoose.Schema(
  {
    quotation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quotation",
      required: true,
    },
    revisionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    statusAtSnapshot: {
      type: String,
      required: true,
    },
    lineItems: [revisionLineItemSchema],
    subtotalLabor: { type: Number, default: 0 },
    subtotalParts: { type: Number, default: 0 },
    subtotalMaterials: { type: Number, default: 0 },
    subtotalExternal: { type: Number, default: 0 },
    discountTotal: { type: Number, default: 0 },
    taxTotal: { type: Number, default: 0 },
    grandTotal: { type: Number, default: 0 },
    changeSummary: { type: String, trim: true },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
    },
  },
  { timestamps: true }
);

quotationRevisionSchema.index({ quotation: 1, revisionNumber: 1 }, { unique: true });

module.exports = mongoose.model("QuotationRevision", quotationRevisionSchema);
