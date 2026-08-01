// server/utils/validators.js
// Κοινοί έλεγχοι εγκυρότητας για τα routes.
const mongoose = require('mongoose');

const VOLTAGES = ['low', 'medium'];
const RANGES = ['0-500', '500-1000', '1000+'];
const PERIODS = ['monthly', 'annual'];

const isVoltage = v => VOLTAGES.includes(v);
const isRange   = v => RANGES.includes(v);
const isId      = id => mongoose.isValidObjectId(id);

// Έλεγχος των query παραμέτρων ενός αιτήματος σύστασης.
// Επιστρέφει μήνυμα σφάλματος (string) ή null αν όλα είναι έγκυρα.
function recoQueryError(q) {
  if (q.consumption !== undefined && q.consumption !== '') {
    const n = Number(q.consumption);
    if (!Number.isFinite(n) || n < 0) return 'Μη έγκυρη τιμή κατανάλωσης (θετικός αριθμός)';
    if (n > 1e7) return 'Υπερβολικά μεγάλη τιμή κατανάλωσης';
  }
  if (q.voltageType !== undefined && !isVoltage(q.voltageType)) {
    return 'Μη έγκυρος τύπος τάσης (επιτρέπονται: low, medium)';
  }
  if (q.consumptionPeriod !== undefined && !PERIODS.includes(q.consumptionPeriod)) {
    return 'Μη έγκυρη περίοδος (επιτρέπονται: monthly, annual)';
  }
  for (const w of ['costWeight', 'ratingWeight']) {
    if (q[w] !== undefined && q[w] !== '') {
      const n = Number(q[w]);
      if (!Number.isFinite(n) || n < 0 || n > 1) return `Μη έγκυρο βάρος «${w}» (0–1)`;
    }
  }
  return null;
}

module.exports = { VOLTAGES, RANGES, PERIODS, isVoltage, isRange, isId, recoQueryError };
