const { helpers } = require('../utils/helpers');
const StorageMaterial = require('../models/storageMaterialModel');
const fs = require('fs');
const path = require('path');

exports.resetStorageMaterialsQuantities = async (req, res) => {
    try {
        const owner = req.body.owner || "autodetailing";
        const result = await helpers.resetStorageMaterialsQuantities(owner);
        return res.status(200).send({ message: "Stock resources reset", result });
    } catch (err) {
        console.error("Error resetting storage materials quantities:", err);
        return res.status(500).send({ message: "Internal server error", description: err.message });
    }
};

exports.deleteMaterialsWithZeroQuantity = async (req, res) => {
    try {
        const owner = "autodetailing";
        const result = await helpers.deleteMaterialsWithZeroQuantity(owner);
        return res.status(200).send({ message: "Storage materials quantities reset", result });
    } catch (err) {
        console.error("Error deleting storage materials with zero quantity:", err);
        return res.status(500).send({ message: "Internal server error", description: err.message });
    }
};

exports.updateMaterialFromCSV = async (req, res) => {
    try {
        const owner = "autodetailing";
        const result = await helpers.updateMaterialFromCSV(owner);
        return res.status(200).send({ message: "Storage materials quantities reset", result });
    } catch (err) {
        console.error("Error deleting storage materials with zero quantity:", err);
        return res.status(500).send({ message: "Internal server error", description: err.message });
    }
};

exports.updateMaterial = async (req, res) => {
    try {
        const filePath = path.join(__dirname, '../utils/uploads/update-price.csv');
        const fileContent = fs.readFileSync(filePath, 'utf8');
        const lines = fileContent.split('\n');
        
        let updatedCount = 0;
        
        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;
            
            const firstComma = line.indexOf(',');
            const lastComma = line.lastIndexOf(',');
            
            if (firstComma === -1 || lastComma === -1 || firstComma === lastComma) continue;
            
            const idPart = line.substring(0, firstComma);
            const namePart = line.substring(firstComma + 1, lastComma);
            const pricePart = line.substring(lastComma + 1);
            
            const idMatch = idPart.match(/ObjectId\(([^)]+)\)/);
            if (!idMatch) continue;
            
            const _id = idMatch[1];
            const price = parseFloat(pricePart) || 0;
            
            await StorageMaterial.updateOne({ _id: _id }, { $set: { price: price, name: namePart } });
            updatedCount++;
        }
        
        return res.status(200).send({ message: "Materials updated from CSV", updatedCount });
    } catch (err) {
        console.error("Error updating materials from CSV:", err);
        return res.status(500).send({ message: "Internal server error", description: err.message });
    }
};