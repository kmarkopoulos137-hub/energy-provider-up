// server/middleware/auth.js
const jwt = require('jsonwebtoken');

// Υποχρεωτική σύνδεση χρήστη: βάζει το req.userId ή επιστρέφει 401
const requireUser = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.userId) {
      return res.status(401).json({ error: 'Invalid user token' });
    }
    req.userId = decoded.userId;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// Προαιρετική σύνδεση: αν υπάρχει έγκυρο token βάζει req.userId, αλλιώς συνεχίζει ως guest
const optionalUser = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded.userId) req.userId = decoded.userId;
    } catch (err) { /* guest */ }
  }
  next();
};

module.exports = { requireUser, optionalUser };
