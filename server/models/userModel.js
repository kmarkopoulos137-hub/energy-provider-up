// server/models/userModel.js
const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name:         { type: String, required: true, trim: true },
  email:        { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  isAdmin:      { type: Boolean, default: false },
  // Αποθηκευμένες προτιμήσεις για auto-prefill και εξατομικευμένες προτάσεις
  preferences: {
    consumption:       { type: Number, default: null },
    consumptionPeriod: { type: String, enum: ['monthly', 'annual'], default: 'monthly' },
    voltageType:       { type: String, enum: ['low', 'medium'], default: 'low' },
    costWeight:        { type: Number, min: 0, max: 1, default: 0.6 }
  },
  favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Program' }]
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);
