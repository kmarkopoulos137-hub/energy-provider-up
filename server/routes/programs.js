const express = require('express');
const router = express.Router();
const Program = require('../models/programModel');
const Provider = require('../models/providerModel');
const { requireAdmin } = require('../middleware/admin');
const { isVoltage, isRange, isId } = require('../utils/validators');

// Δημιουργία Προγράμματος — μόνο διαχειριστής
router.post('/', requireAdmin, async (req, res) => {
  try {
    const { providerId, consumptionRange, pricePerKWh, voltageType, monthlyFee, otherAnnualCharges } = req.body;

    if (!isId(providerId)) return res.status(400).json({ error: 'Μη έγκυρο αναγνωριστικό παρόχου' });
    if (!isRange(consumptionRange)) return res.status(400).json({ error: 'Μη έγκυρη κατηγορία κατανάλωσης (0-500, 500-1000, 1000+)' });
    if (!isVoltage(voltageType)) return res.status(400).json({ error: 'Μη έγκυρος τύπος τάσης (low/medium)' });

    const price = Number(pricePerKWh);
    if (!Number.isFinite(price) || price <= 0) return res.status(400).json({ error: 'Η τιμή ανά kWh πρέπει να είναι θετικός αριθμός' });

    const fee = monthlyFee === undefined || monthlyFee === '' ? 0 : Number(monthlyFee);
    const other = otherAnnualCharges === undefined || otherAnnualCharges === '' ? 0 : Number(otherAnnualCharges);
    if (!Number.isFinite(fee) || fee < 0) return res.status(400).json({ error: 'Το πάγιο δεν μπορεί να είναι αρνητικό' });
    if (!Number.isFinite(other) || other < 0) return res.status(400).json({ error: 'Οι λοιπές χρεώσεις δεν μπορούν να είναι αρνητικές' });

    const provider = await Provider.findById(providerId);
    if (!provider) return res.status(404).json({ error: 'Ο πάροχος δεν βρέθηκε' });

    const program = await Program.create({
      providerId, consumptionRange, pricePerKWh: price, voltageType,
      monthlyFee: fee, otherAnnualCharges: other
    });
    res.status(201).json(program);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Λίστα Προγραμμάτων — δημόσιο
router.get('/', async (req, res) => {
  try {
    const programs = await Program.find().populate('providerId');
    res.json(programs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
