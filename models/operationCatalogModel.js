const mongoose = require("mongoose");

const operationCatalogSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    specialty: {
      type: String,
      enum: ["bodywork", "paint", "mechanical", "electrical", "calibration"],
      required: true,
    },
    category: {
      type: String,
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
      default: "other",
    },
    defaultUnit: {
      type: String,
      enum: ["hours", "units", "panel", "fixed"],
      default: "hours",
    },
    appliesToZones: [{ type: String, trim: true }],
    active: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
    },
  },
  { timestamps: true }
);

operationCatalogSchema.index({ specialty: 1, active: 1 });
operationCatalogSchema.index({ name: "text", code: "text" });

module.exports = mongoose.model("OperationCatalog", operationCatalogSchema);
