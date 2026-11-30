const mongoose = require("mongoose");

const damagePhotoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    key: { type: String, trim: true },
    caption: { type: String, trim: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const damageItemSchema = new mongoose.Schema(
  {
    partCode: { type: String, required: true, trim: true },
    partName: { type: String, required: true, trim: true },
    zone: {
      type: String,
      enum: ["front", "rear", "left", "right", "top", "underbody", "interior", "other"],
      default: "other",
    },
    damageType: {
      type: String,
      enum: ["dent", "scratch", "crack", "deformation", "broken", "missing", "misaligned", "other"],
      required: true,
    },
    severity: {
      type: String,
      enum: ["minor", "moderate", "severe", "total"],
      required: true,
    },
    recommendedAction: {
      type: String,
      enum: ["repair", "replace", "paint_only", "blend", "inspect", "calibrate"],
      default: "repair",
    },
    observations: { type: String, trim: true },
    photos: [damagePhotoSchema],
  },
  { _id: true }
);

const damageAssessmentSchema = new mongoose.Schema(
  {
    quotation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quotation",
      required: true,
      unique: true,
    },
    items: [damageItemSchema],
    generalObservations: { type: String, trim: true },
    assessedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
    },
    assessedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model("DamageAssessment", damageAssessmentSchema);
