const mongoose = require("mongoose");

const timeReferenceSchema = new mongoose.Schema(
  {
    operation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "OperationCatalog",
      required: true,
    },
    vehicleBrand: { type: String, trim: true },
    vehicleModel: { type: String, trim: true },
    yearFrom: { type: Number },
    yearTo: { type: Number },
    trim: { type: String, trim: true },
    bodyType: { type: String, trim: true },
    standardHours: {
      type: Number,
      required: true,
      min: 0,
    },
    sourceType: {
      type: String,
      enum: ["manual_internal", "oem_reference", "licensed_guide", "historical_validated"],
      required: true,
      default: "manual_internal",
    },
    sourceName: {
      type: String,
      trim: true,
    },
    confidence: {
      type: String,
      enum: ["high", "medium", "low"],
      default: "medium",
    },
    notes: { type: String, trim: true },
    active: {
      type: Boolean,
      default: true,
    },
    validatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    validatedAt: { type: Date },
  },
  { timestamps: true }
);

timeReferenceSchema.index({ operation: 1, vehicleBrand: 1, vehicleModel: 1, active: 1 });

module.exports = mongoose.model("TimeReference", timeReferenceSchema);
