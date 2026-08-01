const express = require('express');
const router = express.Router();
const Program = require('../models/programModel');
const SearchHistory = require('../models/searchHistoryModel');
const { recoQueryError } = require('../utils/validators');

router.get('/', async (req, res) => {
  try {
    const qErr = recoQueryError(req.query);
    if (qErr) return res.status(400).json({ error: qErr });

    const { consumption, consumptionPeriod = 'monthly', voltageType } = req.query;

    const consumptionNum = Number(consumption || 0);
    const annualKWh = consumptionPeriod === 'annual' ? consumptionNum : consumptionNum * 12;
    const monthlyKWh = annualKWh / 12;

    let consumptionRange = '1000+';
    if (monthlyKWh <= 500) {
      consumptionRange = '0-500';
    } else if (monthlyKWh <= 1000) {
      consumptionRange = '500-1000';
    }

    const programs = await Program.find({ consumptionRange, voltageType }).populate('providerId');

    if (!programs || programs.length === 0) {
      return res.status(404).json({ error: 'No matching programs found.' });
    }

    // Parse and normalize weights
    let costWeight   = parseFloat(req.query.costWeight)   || 0.6;
    let ratingWeight = parseFloat(req.query.ratingWeight) || 0.4;
    const total = costWeight + ratingWeight;
    costWeight   = costWeight / total;
    ratingWeight = ratingWeight / total;

    // Calculate annual cost per program
    const withCosts = programs.map(p => ({
      program: p,
      annualCost: (annualKWh * p.pricePerKWh) + ((p.monthlyFee || 0) * 12) + (p.otherAnnualCharges || 0),
      rating: p.providerId?.averageRating || 0
    }));

    // Normalize scores
    const costs   = withCosts.map(x => x.annualCost);
    const ratings = withCosts.map(x => x.rating);
    const minCost = Math.min(...costs),   maxCost = Math.max(...costs);
    const minRating = Math.min(...ratings), maxRating = Math.max(...ratings);

    const scored = withCosts.map(x => {
      const costScore   = (maxCost === minCost)     ? 1 : (maxCost - x.annualCost) / (maxCost - minCost);
      const ratingScore = (maxRating === minRating) ? 1 : (x.rating - minRating) / (maxRating - minRating);
      return {
        ...x.program.toObject(),
        annualCost: parseFloat(x.annualCost.toFixed(2)),
        score: parseFloat((costWeight * costScore + ratingWeight * ratingScore).toFixed(4))
      };
    });

    const top3 = scored.sort((a, b) => b.score - a.score).slice(0, 3);

    // Save search history (fire-and-forget)
    SearchHistory.create({
      consumption: consumptionNum,
      consumptionPeriod,
      voltageType,
      costWeight: parseFloat(costWeight.toFixed(2)),
      ratingWeight: parseFloat(ratingWeight.toFixed(2)),
      results: top3.map(p => p._id)
    }).catch(() => {});

    return res.json(top3);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
