const express = require('express');
const router = express.Router();
const Review = require('../models/reviewModel');
const Provider = require('../models/providerModel');
const { requireUser } = require('../middleware/auth');
const { isId } = require('../utils/validators');

// Δημιουργία Αξιολόγησης — μόνο για συνδεδεμένους χρήστες
router.post('/', requireUser, async (req, res) => {
  try {
    const { providerId, comment, userName } = req.body;

    if (!isId(providerId)) return res.status(400).json({ error: 'Μη έγκυρο αναγνωριστικό παρόχου' });
    const rating = Number(req.body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Η βαθμολογία πρέπει να είναι ακέραιος από 1 έως 5' });
    }
    if (comment !== undefined && String(comment).length > 1000) {
      return res.status(400).json({ error: 'Το σχόλιο είναι πολύ μεγάλο (μέγιστο 1000 χαρακτήρες)' });
    }
    if (userName !== undefined && String(userName).length > 60) {
      return res.status(400).json({ error: 'Το όνομα χρήστη είναι πολύ μεγάλο (μέγιστο 60 χαρακτήρες)' });
    }

    const provider = await Provider.findById(providerId);
    if (!provider) {
      return res.status(404).json({ error: 'Ο πάροχος δεν βρέθηκε' });
    }

    const review = await Review.create({
      providerId,
      rating,
      comment,
      userName,
      userId: req.userId
    });

    const reviews = await Review.find({ providerId });
    const avgRating = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;

    provider.averageRating = avgRating;
    await provider.save();

    res.status(201).json(review);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Λίστα Αξιολογήσεων ενός Παρόχου
router.get('/:providerId', async (req, res) => {
  try {
    const { providerId } = req.params;
    if (!isId(providerId)) return res.status(400).json({ error: 'Μη έγκυρο αναγνωριστικό παρόχου' });
    const reviews = await Review.find({ providerId });
    res.json(reviews);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;