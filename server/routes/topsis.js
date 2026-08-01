// server/routes/topsis.js
// Σύσταση προγράμματος με τη μέθοδο TOPSIS (Technique for Order of Preference
// by Similarity to Ideal Solution) — καθιερωμένη μέθοδος πολυκριτηριακής
// λήψης αποφάσεων (MCDM). Το βασικό GET /api/recommendation μένει άθικτο.
//
// Κριτήρια:
//   1. annualCost   (κόστους  → ελαχιστοποίηση)   βάρος: costWeight
//   2. avgRating    (οφέλους  → μεγιστοποίηση)    βάρος: ratingWeight × 0.75
//   3. reviewCount  (οφέλους  → μεγιστοποίηση)    βάρος: ratingWeight × 0.25
//      (πλήθος αξιολογήσεων ως δείκτης αξιοπιστίας της βαθμολογίας)
const express = require('express');
const router = express.Router();
const Program = require('../models/programModel');
const Review = require('../models/reviewModel');
const SearchHistory = require('../models/searchHistoryModel');
const { optionalUser } = require('../middleware/auth');
const { recoQueryError } = require('../utils/validators');

// Καθαρή υλοποίηση TOPSIS: matrix[i][j], weights[j], benefit[j] (true=όφελος)
// Επιστρέφει τον συντελεστή εγγύτητας C_i κάθε εναλλακτικής (0..1, μεγαλύτερο=καλύτερο)
function topsis(matrix, weights, benefit) {
  const m = matrix.length, n = weights.length;
  // 1. Κανονικοποίηση διανύσματος (vector normalization)
  const norms = Array(n).fill(0);
  for (let j = 0; j < n; j++) {
    norms[j] = Math.sqrt(matrix.reduce((s, row) => s + row[j] * row[j], 0)) || 1;
  }
  const V = matrix.map(row => row.map((x, j) => (x / norms[j]) * weights[j]));
  // 2. Ιδανική (A+) και αντι-ιδανική (A-) λύση
  const ideal = Array(n), anti = Array(n);
  for (let j = 0; j < n; j++) {
    const col = V.map(row => row[j]);
    ideal[j] = benefit[j] ? Math.max(...col) : Math.min(...col);
    anti[j]  = benefit[j] ? Math.min(...col) : Math.max(...col);
  }
  // 3. Ευκλείδειες αποστάσεις και συντελεστής εγγύτητας
  return V.map(row => {
    const dPlus  = Math.sqrt(row.reduce((s, v, j) => s + (v - ideal[j]) ** 2, 0));
    const dMinus = Math.sqrt(row.reduce((s, v, j) => s + (v - anti[j]) ** 2, 0));
    return (dPlus + dMinus) === 0 ? 0.5 : dMinus / (dPlus + dMinus);
  });
}

router.get('/topsis', optionalUser, async (req, res) => {
  try {
    const qErr = recoQueryError(req.query);
    if (qErr) return res.status(400).json({ error: qErr });

    const { consumption, consumptionPeriod = 'monthly', voltageType } = req.query;
    const consumptionNum = Number(consumption || 0);
    const annualKWh = consumptionPeriod === 'annual' ? consumptionNum : consumptionNum * 12;
    const monthlyKWh = annualKWh / 12;

    let consumptionRange = '1000+';
    if (monthlyKWh <= 500) consumptionRange = '0-500';
    else if (monthlyKWh <= 1000) consumptionRange = '500-1000';

    const programs = await Program.find({ consumptionRange, voltageType }).populate('providerId');
    if (!programs || programs.length === 0) {
      return res.status(404).json({ error: 'No matching programs found.' });
    }

    let costWeight   = parseFloat(req.query.costWeight)   || 0.6;
    let ratingWeight = parseFloat(req.query.ratingWeight) || 0.4;
    const total = costWeight + ratingWeight;
    costWeight /= total; ratingWeight /= total;

    // Πλήθος αξιολογήσεων ανά πάροχο (δείκτης αξιοπιστίας)
    const counts = await Review.aggregate([
      { $group: { _id: '$providerId', n: { $sum: 1 } } }
    ]);
    const reviewCount = new Map(counts.map(c => [c._id.toString(), c.n]));

    const rows = programs.map(p => ({
      program: p,
      annualCost: (annualKWh * p.pricePerKWh) + ((p.monthlyFee || 0) * 12) + (p.otherAnnualCharges || 0),
      rating: p.providerId?.averageRating || 0,
      reviews: reviewCount.get(p.providerId?._id?.toString()) || 0
    }));

    const matrix = rows.map(r => [r.annualCost, r.rating, r.reviews]);
    const weights = [costWeight, ratingWeight * 0.75, ratingWeight * 0.25];
    const benefit = [false, true, true]; // κόστος: min, βαθμολογία & πλήθος: max

    const closeness = topsis(matrix, weights, benefit);

    const scored = rows.map((r, i) => ({
      ...r.program.toObject(),
      annualCost: parseFloat(r.annualCost.toFixed(2)),
      score: parseFloat(closeness[i].toFixed(4)),
      method: 'topsis'
    }));

    const top3 = scored.sort((a, b) => b.score - a.score).slice(0, 3);

    SearchHistory.create({
      userId: req.userId || null,
      consumption: consumptionNum,
      consumptionPeriod,
      voltageType,
      costWeight: parseFloat(costWeight.toFixed(2)),
      ratingWeight: parseFloat(ratingWeight.toFixed(2)),
      method: 'topsis',
      results: top3.map(p => p._id)
    }).catch(() => {});

    return res.json(top3);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
module.exports.topsis = topsis;
