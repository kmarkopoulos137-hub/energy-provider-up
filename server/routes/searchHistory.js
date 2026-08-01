const express = require('express');
const router = express.Router();
const SearchHistory = require('../models/searchHistoryModel');

router.get('/', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const page  = parseInt(req.query.page)  || 1;
    const skip  = (page - 1) * limit;

    const [total, data] = await Promise.all([
      SearchHistory.countDocuments(),
      SearchHistory.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate({
          path: 'results',
          populate: { path: 'providerId', model: 'Provider' }
        })
    ]);

    res.json({ total, page, data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
