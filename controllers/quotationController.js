const quotationService = require("../modules/quotations/quotationService");
const User = require("../models/userModel");

exports.index = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) {
      filter.status = req.query.status;
    }
    const quotations = await quotationService.listQuotations(filter);
    res.status(200).json({ status: "success", data: quotations });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
};

exports.get = async (req, res) => {
  try {
    const quotation = await quotationService.getQuotationById(req.params.id);
    if (!quotation) {
      return res.status(404).json({ status: "error", message: "Quotation not found" });
    }
    res.status(200).json({ status: "success", data: quotation });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
};

exports.create = async (req, res) => {
  try {
    const { clientId, carId, vehicleSnapshot, currency, validUntil, notes, internalNotes } = req.body;
    if (!clientId || !carId) {
      return res.status(400).json({ status: "error", message: "clientId and carId are required" });
    }
    const quotation = await quotationService.createQuotation({
      clientId,
      carId,
      vehicleSnapshot,
      currency,
      validUntil,
      notes,
      internalNotes,
      userId: req.userId,
    });
    res.status(201).json({ status: "success", data: quotation });
  } catch (err) {
    res.status(400).json({ status: "error", message: err.message });
  }
};

exports.saveDamageAssessment = async (req, res) => {
  try {
    const { items, generalObservations } = req.body;
    const assessment = await quotationService.upsertDamageAssessment(req.params.id, {
      items,
      generalObservations,
      userId: req.userId,
    });
    res.status(200).json({ status: "success", data: assessment });
  } catch (err) {
    res.status(400).json({ status: "error", message: err.message });
  }
};

exports.suggestOperations = async (req, res) => {
  try {
    const suggestions = await quotationService.suggestOperationsFromDamage(req.params.id);
    res.status(200).json({ status: "success", data: suggestions });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
};

exports.saveRevision = async (req, res) => {
  try {
    const { lineItems, discountTotal, taxRate, changeSummary } = req.body;
    const revision = await quotationService.saveQuotationRevision(req.params.id, {
      lineItems,
      discountTotal,
      taxRate,
      changeSummary,
      userId: req.userId,
    });
    res.status(201).json({ status: "success", data: revision });
  } catch (err) {
    res.status(400).json({ status: "error", message: err.message });
  }
};

exports.updateStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({ status: "error", message: "status is required" });
    }
    const quotation = await quotationService.transitionQuotationStatus(req.params.id, {
      toStatus: status,
      userId: req.userId,
    });
    res.status(200).json({ status: "success", data: quotation });
  } catch (err) {
    res.status(400).json({ status: "error", message: err.message });
  }
};
