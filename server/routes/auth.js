// server/routes/auth.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const { requireUser } = require('../middleware/auth');

const signToken = (user) =>
  jwt.sign(
    { userId: user._id.toString(), isAdmin: !!user.isAdmin },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  isAdmin: !!user.isAdmin,
  preferences: user.preferences,
  favorites: user.favorites
});

// Εγγραφή
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash });
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Σύνδεση
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || '').toLowerCase().trim() });
    if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Τρέχων χρήστης
router.get('/me', requireUser, async (req, res) => {
  try {
    const user = await User.findById(req.userId).populate({
      path: 'favorites',
      populate: { path: 'providerId', model: 'Provider' }
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(publicUser(user));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Ενημέρωση προτιμήσεων προφίλ
router.put('/me/preferences', requireUser, async (req, res) => {
  try {
    const { consumption, consumptionPeriod, voltageType, costWeight } = req.body;
    const update = {};
    if (consumption !== undefined)       update['preferences.consumption'] = consumption === null ? null : Number(consumption);
    if (consumptionPeriod !== undefined) update['preferences.consumptionPeriod'] = consumptionPeriod;
    if (voltageType !== undefined)       update['preferences.voltageType'] = voltageType;
    if (costWeight !== undefined)        update['preferences.costWeight'] = Number(costWeight);
    const user = await User.findByIdAndUpdate(req.userId, { $set: update }, { new: true, runValidators: true });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(publicUser(user));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Προσωπικό ιστορικό αναζητήσεων του χρήστη
router.get('/me/history', requireUser, async (req, res) => {
  try {
    const SearchHistory = require('../models/searchHistoryModel');
    const limit = parseInt(req.query.limit) || 10;
    const page  = parseInt(req.query.page)  || 1;
    const [total, data] = await Promise.all([
      SearchHistory.countDocuments({ userId: req.userId }),
      SearchHistory.find({ userId: req.userId })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate({ path: 'results', populate: { path: 'providerId', model: 'Provider' } })
    ]);
    res.json({ total, page, data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
