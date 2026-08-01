// server/experiments/evaluate.js
// Πειραματική αξιολόγηση των στρατηγικών σύστασης σε συνθετικά προφίλ κατανάλωσης.
//
// Στρατηγικές: cost-only, rating-only, weighted (60/40), TOPSIS
// Μετρικές:
//   - Μέσο εκτιμώμενο ετήσιο κόστος της κορυφαίας πρότασης
//   - Μέση βαθμολογία παρόχου της κορυφαίας πρότασης
//   - Μέση εξοικονόμηση έναντι τυχαίας επιλογής (%)
//   - Συμφωνία top-1 μεταξύ weighted και TOPSIS (%)
//   - Kendall's tau μεταξύ των κατατάξεων weighted και TOPSIS
//
// Εκτέλεση: node experiments/evaluate.js [N]   (default N=200 προφίλ)
// Έξοδος: κονσόλα + experiments/results/results.json + results.csv
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
require('../models/providerModel'); // απαραίτητο για το populate('providerId')
const Program = require('../models/programModel');
const Review = require('../models/reviewModel');
const { topsis } = require('../routes/topsis');

const N = parseInt(process.argv[2]) || 200;

// ---------- βοηθητικά ----------
const annualCost = (p, annualKWh) =>
  (annualKWh * p.pricePerKWh) + ((p.monthlyFee || 0) * 12) + (p.otherAnnualCharges || 0);

const rangeOf = (monthlyKWh) =>
  monthlyKWh <= 500 ? '0-500' : monthlyKWh <= 1000 ? '500-1000' : '1000+';

// Kendall's tau-a μεταξύ δύο κατατάξεων (λίστες ids με σειρά προτίμησης)
function kendallTau(rankA, rankB) {
  const ids = rankA.filter(id => rankB.includes(id));
  if (ids.length < 2) return 1;
  const posA = new Map(ids.map(id => [id, rankA.indexOf(id)]));
  const posB = new Map(ids.map(id => [id, rankB.indexOf(id)]));
  let concordant = 0, discordant = 0;
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const dA = posA.get(ids[i]) - posA.get(ids[j]);
      const dB = posB.get(ids[i]) - posB.get(ids[j]);
      if (dA * dB > 0) concordant++;
      else if (dA * dB < 0) discordant++;
    }
  }
  const total = concordant + discordant;
  return total === 0 ? 1 : (concordant - discordant) / total;
}

// ---------- στρατηγικές: επιστρέφουν κατάταξη (λίστα programs, καλύτερο πρώτα) ----------
function rankCostOnly(rows) {
  return [...rows].sort((a, b) => a.cost - b.cost);
}
function rankRatingOnly(rows) {
  return [...rows].sort((a, b) => b.rating - a.rating || a.cost - b.cost);
}
function rankWeighted(rows, costW = 0.6) {
  const ratingW = 1 - costW;
  const costs = rows.map(r => r.cost), ratings = rows.map(r => r.rating);
  const minC = Math.min(...costs), maxC = Math.max(...costs);
  const minR = Math.min(...ratings), maxR = Math.max(...ratings);
  return rows
    .map(r => ({
      ...r,
      score: costW * (maxC === minC ? 1 : (maxC - r.cost) / (maxC - minC)) +
             ratingW * (maxR === minR ? 1 : (r.rating - minR) / (maxR - minR))
    }))
    .sort((a, b) => b.score - a.score);
}
function rankTopsis(rows, costW = 0.6) {
  const ratingW = 1 - costW;
  const matrix = rows.map(r => [r.cost, r.rating, r.reviews]);
  const closeness = topsis(matrix, [costW, ratingW * 0.75, ratingW * 0.25], [false, true, true]);
  return rows
    .map((r, i) => ({ ...r, score: closeness[i] }))
    .sort((a, b) => b.score - a.score);
}

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  const programs = await Program.find().populate('providerId');
  const counts = await Review.aggregate([{ $group: { _id: '$providerId', n: { $sum: 1 } } }]);
  const reviewCount = new Map(counts.map(c => [c._id.toString(), c.n]));
  console.log(`Προγράμματα στη βάση: ${programs.length} | Συνθετικά προφίλ: ${N}\n`);

  const strategies = {
    'cost-only':   rows => rankCostOnly(rows),
    'rating-only': rows => rankRatingOnly(rows),
    'weighted':    rows => rankWeighted(rows, 0.6),
    'topsis':      rows => rankTopsis(rows, 0.6),
  };

  const agg = {};
  for (const s of Object.keys(strategies)) {
    agg[s] = { cost: 0, rating: 0, savingsVsRandom: 0, n: 0 };
  }
  let top1Agreement = 0, tauSum = 0, comparisons = 0;

  for (let i = 0; i < N; i++) {
    // Συνθετικό προφίλ: log-uniform μηνιαία κατανάλωση 80–2500 kWh, 75% χαμηλή τάση
    const monthlyKWh = Math.round(Math.exp(Math.log(80) + Math.random() * (Math.log(2500) - Math.log(80))));
    const voltageType = Math.random() < 0.75 ? 'low' : 'medium';
    const annualKWh = monthlyKWh * 12;
    const range = rangeOf(monthlyKWh);

    const candidates = programs.filter(p => p.consumptionRange === range && p.voltageType === voltageType);
    if (candidates.length < 2) { continue; }

    const rows = candidates.map(p => ({
      id: p._id.toString(),
      cost: annualCost(p, annualKWh),
      rating: p.providerId?.averageRating || 0,
      reviews: reviewCount.get(p.providerId?._id?.toString()) || 0
    }));
    const meanCost = rows.reduce((s, r) => s + r.cost, 0) / rows.length; // «τυχαία επιλογή»

    const rankings = {};
    for (const [name, fn] of Object.entries(strategies)) {
      const ranked = fn(rows);
      rankings[name] = ranked.map(r => r.id);
      const top = ranked[0];
      agg[name].cost += top.cost;
      agg[name].rating += top.rating;
      agg[name].savingsVsRandom += (meanCost - top.cost) / meanCost;
      agg[name].n++;
    }

    if (rankings['weighted'][0] === rankings['topsis'][0]) top1Agreement++;
    tauSum += kendallTau(rankings['weighted'], rankings['topsis']);
    comparisons++;
  }

  // ---------- αποτελέσματα ----------
  const results = Object.entries(agg).map(([name, a]) => ({
    strategy: name,
    meanAnnualCost: +(a.cost / a.n).toFixed(2),
    meanProviderRating: +(a.rating / a.n).toFixed(3),
    meanSavingsVsRandomPct: +((a.savingsVsRandom / a.n) * 100).toFixed(2),
    profiles: a.n
  }));

  const comparison = {
    top1AgreementWeightedVsTopsisPct: +((top1Agreement / comparisons) * 100).toFixed(2),
    meanKendallTauWeightedVsTopsis: +(tauSum / comparisons).toFixed(4),
    comparedProfiles: comparisons
  };

  console.table(results);
  console.log('Σύγκριση weighted vs TOPSIS:', comparison);

  const outDir = path.join(__dirname, 'results');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'results.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), profiles: N, results, comparison }, null, 2));
  const csv = ['strategy,meanAnnualCost,meanProviderRating,meanSavingsVsRandomPct,profiles',
    ...results.map(r => `${r.strategy},${r.meanAnnualCost},${r.meanProviderRating},${r.meanSavingsVsRandomPct},${r.profiles}`)
  ].join('\n');
  fs.writeFileSync(path.join(outDir, 'results.csv'), csv);
  console.log(`\nΑποθηκεύτηκαν: experiments/results/results.json & results.csv`);
  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
