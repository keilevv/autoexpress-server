const mongoose = require("mongoose");

const vehicleSnapshotSchema = new mongoose.Schema(
  {
    brand: { type: String, required: true, trim: true },
    model: { type: String, required: true, trim: true },
    year: { type: String, required: true, trim: true },
    plate: { type: String, required: true, trim: true },
    color: { type: String, trim: true },
    vin: { type: String, trim: true },
    trim: { type: String, trim: true },
    bodyType: { type: String, trim: true },
    paintCode: { type: String, trim: true },
    paintFinish: { type: String, trim: true },
    engineType: { type: String, trim: true },
    transmission: { type: String, trim: true },
    equipmentNotes: { type: String, trim: true },
  },
  { _id: false }
);

const quotationSchema = new mongoose.Schema(
  {
    quotationNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "client",
      required: true,
    },
    car: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "car",
      required: true,
    },
    vehicleSnapshot: {
      type: vehicleSnapshotSchema,
      required: true,
    },
    status: {
      type: String,
      enum: [
        "draft",
        "in_review",
        "approved",
        "sent",
        "accepted",
        "rejected",
        "expired",
        "converted",
        "cancelled",
      ],
      default: "draft",
    },
    currentRevision: {
      type: Number,
      default: 1,
    },
    currency: {
      type: String,
      default: "USD",
      trim: true,
    },
    subtotalLabor: { type: Number, default: 0 },
    subtotalParts: { type: Number, default: 0 },
    subtotalMaterials: { type: Number, default: 0 },
    subtotalExternal: { type: Number, default: 0 },
    discountTotal: { type: Number, default: 0 },
    taxTotal: { type: Number, default: 0 },
    grandTotal: { type: Number, default: 0 },
    validUntil: { type: Date },
    notes: { type: String, trim: true },
    internalNotes: { type: String, trim: true },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
    },
    approvedAt: { type: Date },
    jobOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "JobOrder",
    },
    archived: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

quotationSchema.index({ client: 1, createdAt: -1 });
quotationSchema.index({ car: 1, createdAt: -1 });
quotationSchema.index({ status: 1, archived: 1, createdAt: -1 });
quotationSchema.index({ createdBy: 1, status: 1 });

module.exports = mongoose.model("Quotation", quotationSchema);
