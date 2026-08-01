const mongoose = require('mongoose');

const SearchHistorySchema = new mongoose.Schema({
  userId:            { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  consumption:       { type: Number, required: true },
  consumptionPeriod: { type: String, enum: ['monthly', 'annual'], default: 'monthly' },
  voltageType:       { type: String, enum: ['low', 'medium'], required: true },
  costWeight:        { type: Number, default: 0.6 },
  ratingWeight:      { type: Number, default: 0.4 },
  method:            { type: String, enum: ['weighted', 'topsis', 'collaborative'], default: 'weighted' },
  results:           [{ type: mongoose.Schema.Types.ObjectId, ref: 'Program' }]
}, { timestamps: true });

module.exports = mongoose.model('SearchHistory', SearchHistorySchema);
