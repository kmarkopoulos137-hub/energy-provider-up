// server/routes/personalized.js
// Εξατομικευμένες προτάσεις για συνδεδεμένους χρήστες.
// Το βασικό GET /api/recommendation παραμένει άθικτο — εδώ ζει μόνο το /personalized.
const express = require('express');
const router = express.Router();
const Program = require('../models/programModel');
const Review = require('../models/reviewModel');
const SearchHistory = require('../models/searchHistoryModel');
const User = require('../models/userModel');
const { requireUser } = require('../middleware/auth');
const { recoQueryError } = require('../utils/validators');

router.get('/personalized', requireUser, async (req, res) => {
  try {
    const qErr = recoQueryError(req.query);
    if (qErr) return res.status(400).json({ error: qErr });

    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Smart defaults: ό,τι λείπει από το query συμπληρώνεται από το προφίλ
    const prefs = user.preferences || {};
    const consumptionNum = req.query.consumption !== undefined && req.query.consumption !== ''
      ? Number(req.query.consumption)
      : (prefs.consumption ?? 0);
    const consumptionPeriod = req.query.consumptionPeriod || prefs.consumptionPeriod || 'monthly';
    const voltageType = req.query.voltageType || prefs.voltageType || 'low';

    const annualKWh = consumptionPeriod === 'annual' ? consumptionNum : consumptionNum * 12;
    const monthlyKWh = annualKWh / 12;

    let consumptionRange = '1000+';
    if (monthlyKWh <= 500) consumptionRange = '0-500';
    else if (monthlyKWh <= 1000) consumptionRange = '500-1000';

    const programs = await Program.find({ consumptionRange, voltageType }).populate('providerId');
    if (!programs || programs.length === 0) {
      return res.status(404).json({ error: 'No matching programs found.' });
    }

    let costWeight   = parseFloat(req.query.costWeight)   || prefs.costWeight || 0.6;
    let ratingWeight = parseFloat(req.query.ratingWeight) || (1 - costWeight);
    const total = costWeight + ratingWeight;
    costWeight /= total; ratingWeight /= total;

    // --- Affinity: μέση προσωπική βαθμολογία ανά πάροχο από τα δικά του reviews ---
    const myReviews = await Review.aggregate([
      { $match: { userId: user._id } },
      { $group: { _id: '$providerId', avg: { $avg: '$rating' } } }
    ]);
    const affinity = new Map(myReviews.map(r => [r._id.toString(), r.avg]));
    const favoriteSet = new Set((user.favorites || []).map(f => f.toString()));

    // --- «Χρήστες σαν εσένα»: δημοφιλέστερο κορυφαίο αποτέλεσμα σε παρόμοιες αναζητήσεις ---
    const similar = await SearchHistory.find({
      userId: { $ne: null, $exists: true },
      voltageType,
      consumption: { $gte: consumptionNum * 0.8, $lte: consumptionNum * 1.2 }
    }).sort({ createdAt: -1 }).limit(100).select('userId results');
    const counts = new Map();
    for (const s of similar) {
      if (s.userId?.toString() === req.userId) continue;
      const top = s.results?.[0];
      if (top) counts.set(top.toString(), (counts.get(top.toString()) || 0) + 1);
    }
    let popularId = null, popularCount = 0;
    for (const [id, c] of counts) if (c > popularCount) { popularId = id; popularCount = c; }

    // --- Βασικό σκορ (ίδια λογική με το γενικό endpoint) + personalization boosts ---
    const withCosts = programs.map(p => ({
      program: p,
      annualCost: (annualKWh * p.pricePerKWh) + ((p.monthlyFee || 0) * 12) + (p.otherAnnualCharges || 0),
      rating: p.providerId?.averageRating || 0
    }));
    const costs = withCosts.map(x => x.annualCost), ratings = withCosts.map(x => x.rating);
    const minCost = Math.min(...costs), maxCost = Math.max(...costs);
    const minRating = Math.min(...ratings), maxRating = Math.max(...ratings);

    const scored = withCosts.map(x => {
      const costScore   = (maxCost === minCost)     ? 1 : (maxCost - x.annualCost) / (maxCost - minCost);
      const ratingScore = (maxRating === minRating) ? 1 : (x.rating - minRating) / (maxRating - minRating);
      const baseScore = costWeight * costScore + ratingWeight * ratingScore;

      const pid = x.program._id.toString();
      const provId = x.program.providerId?._id?.toString();
      // boost από προσωπικά reviews: -0.05 έως +0.05 (rating 1 → -0.05, rating 5 → +0.05)
      const myAvg = provId ? affinity.get(provId) : undefined;
      const affinityBoost = myAvg !== undefined ? ((myAvg - 3) / 2) * 0.05 : 0;
      const favoriteBoost = favoriteSet.has(pid) ? 0.05 : 0;

      return {
        ...x.program.toObject(),
        annualCost: parseFloat(x.annualCost.toFixed(2)),
        score: parseFloat((baseScore + affinityBoost + favoriteBoost).toFixed(4)),
        isFavorite: favoriteSet.has(pid),
        personalBoost: parseFloat((affinityBoost + favoriteBoost).toFixed(4)),
        popularWithSimilarUsers: pid === popularId && popularCount >= 2
      };
    });

    const top3 = scored.sort((a, b) => b.score - a.score).slice(0, 3);

    SearchHistory.create({
      userId: user._id,
      consumption: consumptionNum,
      consumptionPeriod,
      voltageType,
      costWeight: parseFloat(costWeight.toFixed(2)),
      ratingWeight: parseFloat(ratingWeight.toFixed(2)),
      results: top3.map(p => p._id)
    }).catch(() => {});

    return res.json({
      results: top3,
      applied: { consumption: consumptionNum, consumptionPeriod, voltageType, costWeight, ratingWeight }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
