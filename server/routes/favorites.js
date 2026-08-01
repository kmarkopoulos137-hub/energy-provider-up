// server/routes/favorites.js
const express = require('express');
const router = express.Router();
const User = require('../models/userModel');
const Program = require('../models/programModel');
const { requireUser } = require('../middleware/auth');

// Λίστα αγαπημένων του χρήστη
router.get('/', requireUser, async (req, res) => {
  try {
    const user = await User.findById(req.userId).populate({
      path: 'favorites',
      populate: { path: 'providerId', model: 'Provider' }
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user.favorites);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Προσθήκη αγαπημένου
router.post('/:programId', requireUser, async (req, res) => {
  try {
    const { programId } = req.params;
    const program = await Program.findById(programId);
    if (!program) return res.status(404).json({ error: 'Program not found' });
    await User.findByIdAndUpdate(req.userId, { $addToSet: { favorites: programId } });
    res.status(201).json({ ok: true, programId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Αφαίρεση αγαπημένου
router.delete('/:programId', requireUser, async (req, res) => {
  try {
    const { programId } = req.params;
    await User.findByIdAndUpdate(req.userId, { $pull: { favorites: programId } });
    res.json({ ok: true, programId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
