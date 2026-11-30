const mongoose = require('mongoose');
const fs = require('fs');

const DATABASE_URI = "mongodb+srv://autoexpress:SanauTos2022@cluster0.v4hgi.mongodb.net/autoexpressProd?retryWrites=true&w=majority";

mongoose.connect(DATABASE_URI)
  .then(async () => {
    console.log("Connected to MongoDB.");
    
    const StorageMaterial = require('./models/storageMaterialModel');
    
    const materials = await StorageMaterial.find({
        owner: 'autodetailing',
        $or: [
            { price: 0 },
            { price: { $exists: false } },
            { price: null }
        ]
    }).lean();

    console.log(`Found ${materials.length} matching materials.`);

    if (materials.length > 0) {
        // Get all unique keys for header
        const headersSet = new Set();
        materials.forEach(m => Object.keys(m).forEach(k => headersSet.add(k)));
        const headers = Array.from(headersSet).filter(k => k !== '__v');
        
        let csv = headers.join(',') + '\n';
        
        for (const mat of materials) {
            const row = headers.map(header => {
                let val = mat[header];
                if (val === undefined || val === null) val = '';
                if (typeof val === 'string') {
                    val = `"${val.replace(/"/g, '""')}"`;
                }
                return val;
            });
            csv += row.join(',') + '\n';
        }
        
        fs.writeFileSync('exported_materials.csv', csv);
        console.log("Successfully wrote to exported_materials.csv");
    } else {
        console.log("No data to export.");
    }
    
    process.exit(0);
  })
  .catch(err => {
    console.error("Connection error:", err);
    process.exit(1);
  });
