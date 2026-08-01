const express = require('express');
const router = express.Router();
const Provider = require('../models/providerModel');
const { requireAdmin } = require('../middleware/admin');
const { isVoltage, isId } = require('../utils/validators');

// Δημιουργία Παρόχου — μόνο διαχειριστής
router.post('/', requireAdmin, async (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    const { voltageType } = req.body;
    if (!name) return res.status(400).json({ error: 'Το όνομα παρόχου είναι υποχρεωτικό' });
    if (name.length > 100) return res.status(400).json({ error: 'Το όνομα είναι πολύ μεγάλο (μέγιστο 100 χαρακτήρες)' });
    if (!isVoltage(voltageType)) return res.status(400).json({ error: 'Μη έγκυρος τύπος τάσης (low/medium)' });

    const exists = await Provider.findOne({ name });
    if (exists) return res.status(409).json({ error: 'Υπάρχει ήδη πάροχος με αυτό το όνομα' });

    const provider = await Provider.create({ name, voltageType });
    return res.status(201).json(provider);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Προβολή Όλων των Παρόχων — δημόσιο (read-only)
router.get('/', async (req, res) => {
  try {
    const providers = await Provider.find();
    res.json(providers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Ενημέρωση Παρόχου — μόνο διαχειριστής
router.put('/:providerId', requireAdmin, async (req, res) => {
  try {
    const { providerId } = req.params;
    if (!isId(providerId)) return res.status(400).json({ error: 'Μη έγκυρο αναγνωριστικό παρόχου' });

    // Ενημερώνονται μόνο τα πεδία που δόθηκαν ρητά (ώστε να μη μηδενίζονται τα υπόλοιπα)
    const update = {};
    if (req.body.name !== undefined) {
      const name = (req.body.name || '').trim();
      if (!name) return res.status(400).json({ error: 'Το όνομα δεν μπορεί να είναι κενό' });
      if (name.length > 100) return res.status(400).json({ error: 'Το όνομα είναι πολύ μεγάλο (μέγιστο 100 χαρακτήρες)' });
      update.name = name;
    }
    if (req.body.voltageType !== undefined) {
      if (!isVoltage(req.body.voltageType)) return res.status(400).json({ error: 'Μη έγκυρος τύπος τάσης (low/medium)' });
      update.voltageType = req.body.voltageType;
    }
    if (Object.keys(update).length === 0) {
      return res.status(400).json({ error: 'Δεν δόθηκαν στοιχεία προς ενημέρωση' });
    }

    const updated = await Provider.findByIdAndUpdate(providerId, update, { new: true, runValidators: true });
    if (!updated) return res.status(404).json({ error: 'Ο πάροχος δεν βρέθηκε' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
