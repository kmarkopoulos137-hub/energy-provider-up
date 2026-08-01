// server/routes/collaborative.js
// Συνεργατικό φιλτράρισμα (user-based k-NN) πάνω στις βαθμολογίες χρηστών.
// «Χρήστες με παρόμοιες προτιμήσεις με εσένα βαθμολόγησαν ψηλά τον πάροχο Χ».
// Απαιτεί συνδεδεμένο χρήστη με τουλάχιστον μία δική του αξιολόγηση (cold start αλλιώς).
const express = require('express');
const router = express.Router();
const Program = require('../models/programModel');
const Review = require('../models/reviewModel');
const SearchHistory = require('../models/searchHistoryModel');
const { requireUser } = require('../middleware/auth');
const { recoQueryError } = require('../utils/validators');

const K_NEIGHBORS = 5;

// Pearson correlation πάνω στους κοινά βαθμολογημένους παρόχους
function pearson(a, b) {
  const common = [...a.keys()].filter(k => b.has(k));
  if (common.length === 0) return null;
  if (common.length === 1) {
    // Με 1 κοινό στοιχείο η Pearson δεν ορίζεται — ήπια ομοιότητα βάσει συμφωνίας
    const diff = Math.abs(a.get(common[0]) - b.get(common[0]));
    return 1 - diff / 4; // ratings 1..5 → diff 0..4
  }
  const av = common.reduce((s, k) => s + a.get(k), 0) / common.length;
  const bv = common.reduce((s, k) => s + b.get(k), 0) / common.length;
  let num = 0, da = 0, db = 0;
  for (const k of common) {
    const x = a.get(k) - av, y = b.get(k) - bv;
    num += x * y; da += x * x; db += y * y;
  }
  if (da === 0 || db === 0) return 0;
  return num / Math.sqrt(da * db);
}

router.get('/collaborative', requireUser, async (req, res) => {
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

    // Πίνακας χρηστών-παρόχων από reviews συνδεδεμένων χρηστών
    const reviews = await Review.find({ userId: { $ne: null } }).select('userId providerId rating');
    const byUser = new Map(); // userId -> Map(providerId -> mean rating)
    for (const r of reviews) {
      const u = r.userId.toString(), p = r.providerId.toString();
      if (!byUser.has(u)) byUser.set(u, new Map());
      const m = byUser.get(u);
      // αν έχει πολλαπλά reviews στον ίδιο πάροχο, κρατάμε μέσο όρο
      m.set(p, m.has(p) ? (m.get(p) + r.rating) / 2 : r.rating);
    }

    const mine = byUser.get(req.userId);
    if (!mine || mine.size === 0) {
      return res.json({
        coldStart: true,
        message: 'Δεν έχεις ακόμα αξιολογήσεις — βαθμολόγησε 1-2 παρόχους για συνεργατικές προτάσεις.',
        results: []
      });
    }

    // Ομοιότητα με όλους τους άλλους χρήστες → top-k γείτονες
    const neighbors = [];
    for (const [uid, ratings] of byUser) {
      if (uid === req.userId) continue;
      const sim = pearson(mine, ratings);
      if (sim !== null && sim > 0) neighbors.push({ uid, sim, ratings });
    }
    neighbors.sort((a, b) => b.sim - a.sim);
    const topK = neighbors.slice(0, K_NEIGHBORS);

    if (topK.length === 0) {
      return res.json({
        coldStart: true,
        message: 'Δεν βρέθηκαν χρήστες με παρόμοιες προτιμήσεις ακόμα.',
        results: []
      });
    }

    // Πρόβλεψη βαθμολογίας ανά πάροχο: mean-centered weighted average
    const myMean = [...mine.values()].reduce((s, v) => s + v, 0) / mine.size;
    const allProviders = new Set();
    topK.forEach(n => [...n.ratings.keys()].forEach(p => allProviders.add(p)));

    const predicted = new Map();
    for (const pid of allProviders) {
      let num = 0, den = 0;
      for (const n of topK) {
        if (!n.ratings.has(pid)) continue;
        const nMean = [...n.ratings.values()].reduce((s, v) => s + v, 0) / n.ratings.size;
        num += n.sim * (n.ratings.get(pid) - nMean);
        den += Math.abs(n.sim);
      }
      if (den > 0) {
        predicted.set(pid, Math.max(1, Math.min(5, myMean + num / den)));
      }
    }

    // Προγράμματα που ταιριάζουν στο προφίλ κατανάλωσης, καταταγμένα κατά προβλεπόμενη βαθμολογία
    const programs = await Program.find({ consumptionRange, voltageType }).populate('providerId');
    if (!programs || programs.length === 0) {
      return res.status(404).json({ error: 'No matching programs found.' });
    }

    const scored = programs
      .map(p => {
        const pid = p.providerId?._id?.toString();
        const pred = predicted.get(pid);
        const annualCost = (annualKWh * p.pricePerKWh) + ((p.monthlyFee || 0) * 12) + (p.otherAnnualCharges || 0);
        return {
          ...p.toObject(),
          annualCost: parseFloat(annualCost.toFixed(2)),
          predictedRating: pred !== undefined ? parseFloat(pred.toFixed(2)) : null,
          method: 'collaborative'
        };
      })
      .sort((a, b) => {
        // πρώτα όσα έχουν πρόβλεψη (φθίνουσα), tie-break στο κόστος (αύξουσα)
        if (a.predictedRating !== null && b.predictedRating !== null) {
          if (b.predictedRating !== a.predictedRating) return b.predictedRating - a.predictedRating;
          return a.annualCost - b.annualCost;
        }
        if (a.predictedRating !== null) return -1;
        if (b.predictedRating !== null) return 1;
        return a.annualCost - b.annualCost;
      });

    const top3 = scored.slice(0, 3).map(p => ({ ...p, score: p.predictedRating }));

    SearchHistory.create({
      userId: req.userId,
      consumption: consumptionNum,
      consumptionPeriod,
      voltageType,
      method: 'collaborative',
      results: top3.map(p => p._id)
    }).catch(() => {});

    return res.json({
      coldStart: false,
      neighborsUsed: topK.length,
      results: top3
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
