require('dotenv').config();
console.log("MONGO_URI =", process.env.MONGO_URI);
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken'); // Added for token generation

const providersRoute = require('./routes/providers');
const programsRoute = require('./routes/programs');
const reviewsRoute = require('./routes/reviews');
const recommendationRoute = require('./routes/recommendation');
const dashboardRoute = require('./routes/dashboard');
const searchHistoryRoute = require('./routes/searchHistory');
const authRoute = require('./routes/auth');
const favoritesRoute = require('./routes/favorites');
const personalizedRoute = require('./routes/personalized');
const topsisRoute = require('./routes/topsis');
const collaborativeRoute = require('./routes/collaborative');

const app = express();
app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => {
  console.log('Connected to MongoDB');
}).catch(err => {
  console.error('Error connecting to MongoDB', err);
});

// Routes
app.use('/api/providers', providersRoute);
app.use('/api/programs', programsRoute);
app.use('/api/reviews', reviewsRoute);
app.use('/api/recommendation', recommendationRoute);
app.use('/api/dashboard', dashboardRoute);
app.use('/api/search-history', searchHistoryRoute);
app.use('/api/auth', authRoute);
app.use('/api/favorites', favoritesRoute);
app.use('/api/recommendation', personalizedRoute); // μόνο το /personalized — το βασικό '/' μένει στο recommendationRoute
app.use('/api/recommendation', topsisRoute);        // μόνο το /topsis
app.use('/api/recommendation', collaborativeRoute); // μόνο το /collaborative

app.get('/', (req, res) => {
  res.send('Welcome to Energy App Backend!');
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});