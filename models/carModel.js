// carModel.js
var mongoose = require("mongoose");
// Setup schema
var carSchema = mongoose.Schema({
  archived: {
    type: Boolean,
    default: false,
  },
  brand: {
    type: String,
    required: true,
  },
  model: {
    type: String,
    required: true,
  },
  year: {
    type: String,
    required: true,
  },
  plate: {
    type: String,
    required: true,
  },
  color: {
    type: String,
  },
  vin: {
    type: String,
    trim: true,
  },
  trim: {
    type: String,
    trim: true,
  },
  bodyType: {
    type: String,
    trim: true,
  },
  paintCode: {
    type: String,
    trim: true,
  },
  paintFinish: {
    type: String,
    trim: true,
  },
  engineType: {
    type: String,
    trim: true,
  },
  transmission: {
    type: String,
    trim: true,
  },
  equipmentNotes: {
    type: String,
    trim: true,
  },
  clients: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
    },
  ],
  created_date: {
    type: Date,
    default: Date.now,
  },
});

// Export Car model
var Car = (module.exports = mongoose.model("car", carSchema));
module.exports.get = function (callback, limit) {
  Car.find(callback).limit(limit);
};
