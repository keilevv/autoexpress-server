const mongoose = require("mongoose");

const laborRateSchema = new mongoose.Schema(
  {
    specialty: {
      type: String,
      enum: ["bodywork", "paint", "mechanical", "electrical", "calibration"],
      required: true,
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    hourlyRate: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: "USD",
      trim: true,
    },
    effectiveFrom: {
      type: Date,
      default: Date.now,
    },
    effectiveTo: {
      type: Date,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

laborRateSchema.index({ specialty: 1, active: 1, isDefault: 1 });
laborRateSchema.index({ specialty: 1, employee: 1, active: 1 });

module.exports = mongoose.model("LaborRate", laborRateSchema);
