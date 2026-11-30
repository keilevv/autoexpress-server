const OperationCatalog = require("../models/operationCatalogModel");
const LaborRate = require("../models/laborRateModel");
const TimeReference = require("../models/timeReferenceModel");
const OperationRule = require("../models/operationRuleModel");

exports.listOperations = async (req, res) => {
  try {
    const filter = { active: true };
    if (req.query.specialty) filter.specialty = req.query.specialty;
    const operations = await OperationCatalog.find(filter).sort({ specialty: 1, name: 1 });
    res.status(200).json({ status: "success", data: operations });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
};

exports.createOperation = async (req, res) => {
  try {
    const operation = await OperationCatalog.create({ ...req.body, createdBy: req.userId });
    res.status(201).json({ status: "success", data: operation });
  } catch (err) {
    res.status(400).json({ status: "error", message: err.message });
  }
};

exports.listLaborRates = async (req, res) => {
  try {
    const rates = await LaborRate.find({ active: true }).sort({ specialty: 1, isDefault: -1 });
    res.status(200).json({ status: "success", data: rates });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
};

exports.createLaborRate = async (req, res) => {
  try {
    const rate = await LaborRate.create(req.body);
    res.status(201).json({ status: "success", data: rate });
  } catch (err) {
    res.status(400).json({ status: "error", message: err.message });
  }
};

exports.listTimeReferences = async (req, res) => {
  try {
    const filter = { active: true };
    if (req.query.operation) filter.operation = req.query.operation;
    const refs = await TimeReference.find(filter).populate("operation", "code name specialty");
    res.status(200).json({ status: "success", data: refs });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
};

exports.createTimeReference = async (req, res) => {
  try {
    const ref = await TimeReference.create({
      ...req.body,
      validatedBy: req.userId,
      validatedAt: new Date(),
    });
    res.status(201).json({ status: "success", data: ref });
  } catch (err) {
    res.status(400).json({ status: "error", message: err.message });
  }
};

exports.listRules = async (req, res) => {
  try {
    const rules = await OperationRule.find({ active: true })
      .populate("sourceOperation", "code name specialty")
      .populate("targetOperation", "code name specialty");
    res.status(200).json({ status: "success", data: rules });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
};

exports.createRule = async (req, res) => {
  try {
    const rule = await OperationRule.create(req.body);
    res.status(201).json({ status: "success", data: rule });
  } catch (err) {
    res.status(400).json({ status: "error", message: err.message });
  }
};
