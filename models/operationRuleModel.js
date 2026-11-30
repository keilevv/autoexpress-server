const mongoose = require("mongoose");

const operationRuleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    ruleType: {
      type: String,
      enum: ["requires", "includes", "overlaps", "excludes"],
      required: true,
    },
    sourceOperation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "OperationCatalog",
      required: true,
    },
    targetOperation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "OperationCatalog",
      required: true,
    },
    overlapAdjustmentHours: {
      type: Number,
      default: 0,
    },
    overlapAdjustmentPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    description: { type: String, trim: true },
    active: {
      type: Boolean,
      default: true,
    },
    version: {
      type: Number,
      default: 1,
    },
  },
  { timestamps: true }
);

operationRuleSchema.index({ sourceOperation: 1, ruleType: 1, active: 1 });
operationRuleSchema.index({ targetOperation: 1, active: 1 });

module.exports = mongoose.model("OperationRule", operationRuleSchema);
