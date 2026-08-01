const express = require('express');
const router = express.Router();
const Provider = require('../models/providerModel');
const Program = require('../models/programModel');
const Review = require('../models/reviewModel');

router.get('/', async (req, res) => {
  try {
    const [providerCount, programCount, reviewCount, perProvider, cheapestArr] = await Promise.all([
      Provider.countDocuments(),
      Program.countDocuments(),
      Review.countDocuments(),
      Review.aggregate([
        {
          $group: {
            _id: '$providerId',
            avgRating:   { $avg: '$rating' },
            reviewCount: { $sum: 1 }
          }
        },
        {
          $lookup: {
            from: 'providers',
            localField: '_id',
            foreignField: '_id',
            as: 'provider'
          }
        },
        { $unwind: '$provider' },
        {
          $project: {
            _id: 0,
            providerName: '$provider.name',
            voltageType:  '$provider.voltageType',
            avgRating:    { $round: ['$avgRating', 2] },
            reviewCount:  1
          }
        },
        { $sort: { reviewCount: -1 } }
      ]),
      Program.aggregate([
        { $sort: { pricePerKWh: 1 } },
        { $limit: 1 },
        {
          $lookup: {
            from: 'providers',
            localField: 'providerId',
            foreignField: '_id',
            as: 'provider'
          }
        },
        { $unwind: '$provider' },
        {
          $project: {
            _id: 0,
            providerName:     '$provider.name',
            consumptionRange: 1,
            pricePerKWh:      1,
            voltageType:      1
          }
        }
      ])
    ]);

    res.json({
      counts: { providers: providerCount, programs: programCount, reviews: reviewCount },
      perProvider,
      cheapestProgram:       cheapestArr[0] || null,
      mostReviewedProvider:  perProvider[0]  || null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
