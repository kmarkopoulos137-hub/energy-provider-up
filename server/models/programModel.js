// server/models/programModel.js
const mongoose = require('mongoose');

const ProgramSchema = new mongoose.Schema({
  providerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Provider',
    required: true
  },
  consumptionRange: { type: String, required: true },  // "0-500", "500-1000", "1000+"
  pricePerKWh: { type: Number, required: true },
  voltageType: { type: String, enum: ['low', 'medium'], required: true },
  monthlyFee: { type: Number, default: 0 },
  otherAnnualCharges: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Program', ProgramSchema);
