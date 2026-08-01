// server/models/reviewModel.js
const mongoose = require('mongoose');

const ReviewSchema = new mongoose.Schema({
  providerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Provider',
    required: true
  },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  rating: { type: Number, min: 1, max: 5, required: true },
  comment: { type: String },
  userName: { type: String } // αν θέλουμε να αποθηκεύουμε το όνομα του χρήστη
}, { timestamps: true });

module.exports = mongoose.model('Review', ReviewSchema);
