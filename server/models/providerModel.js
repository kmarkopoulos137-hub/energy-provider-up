// server/models/providerModel.js
const mongoose = require('mongoose');

const ProviderSchema = new mongoose.Schema({
  name: { type: String, required: true },
  voltageType: { type: String, enum: ['low', 'medium'], required: true },
  averageRating: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Provider', ProviderSchema);
