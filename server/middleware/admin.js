// server/middleware/admin.js
// Έλεγχος πρόσβασης διαχειριστή: απαιτεί έγκυρο JWT με isAdmin === true.
const jwt = require('jsonwebtoken');

const requireAdmin = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1]; // "Bearer <token>"
  if (!token) {
    return res.status(401).json({ error: 'Απαιτείται σύνδεση διαχειριστή' });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.isAdmin) {
      return res.status(403).json({ error: 'Απαιτούνται δικαιώματα διαχειριστή' });
    }
    req.isAdmin = true;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Μη έγκυρο ή ληγμένο token' });
  }
};

module.exports = { requireAdmin };
