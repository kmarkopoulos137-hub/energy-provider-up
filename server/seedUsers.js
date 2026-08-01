// server/seedUsers.js
// Δημιουργεί demo χρήστες με βαθμολογίες ώστε το collaborative filtering να έχει δεδομένα.
// Εκτέλεση: node seedUsers.js   (ασφαλές να τρέξει πολλές φορές — κάνει skip όσους υπάρχουν)
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/userModel');
const Provider = require('./models/providerModel');
const Review = require('./models/reviewModel');

// Προφίλ demo χρηστών: [όνομα, ratings ανά πάροχο (index στη λίστα παρόχων)]
// Δύο «σχολές»: οι μισοί προτιμούν τον 1ο πάροχο, οι άλλοι τον 3ο — ώστε το k-NN να βρίσκει γειτονιές.
const PROFILES = [
  { name: 'Demo Άννα',      ratings: { 0: 5, 1: 2 } },
  { name: 'Demo Βασίλης',   ratings: { 0: 5, 2: 3 } },
  { name: 'Demo Γιώργος',   ratings: { 0: 4, 1: 2, 2: 3 } },
  { name: 'Demo Δανάη',     ratings: { 0: 5, 2: 2 } },
  { name: 'Demo Ελένη',     ratings: { 2: 5, 0: 2 } },
  { name: 'Demo Ζωή',       ratings: { 2: 5, 1: 3 } },
  { name: 'Demo Ηλίας',     ratings: { 2: 4, 0: 3, 1: 2 } },
  { name: 'Demo Θάνος',     ratings: { 2: 5, 1: 2 } },
  { name: 'Demo Ισμήνη',    ratings: { 1: 4, 0: 3 } },
  { name: 'Demo Κώστας',    ratings: { 1: 5, 2: 3 } },
];

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  const providers = await Provider.find().sort({ createdAt: 1 });
  if (providers.length === 0) {
    console.error('Δεν υπάρχουν πάροχοι — τρέξε πρώτα το data.sh');
    process.exit(1);
  }
  console.log('Πάροχοι:', providers.map(p => p.name).join(', '));

  // Δημιουργία λογαριασμού διαχειριστή (η μόνη οδός για admin δικαιώματα)
  const adminEmail = 'admin@energy.gr';
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    await User.create({
      name: 'Διαχειριστής',
      email: adminEmail,
      passwordHash: await bcrypt.hash('admin1234', 10),
      isAdmin: true
    });
    console.log('✔ Admin: admin@energy.gr / admin1234');
  } else if (!admin.isAdmin) {
    admin.isAdmin = true; await admin.save();
    console.log('✔ Ο υπάρχων admin@energy.gr έγινε διαχειριστής');
  } else {
    console.log('• Admin υπάρχει ήδη: admin@energy.gr');
  }

  const passwordHash = await bcrypt.hash('demo1234', 10);
  let created = 0, skipped = 0;

  for (let i = 0; i < PROFILES.length; i++) {
    const prof = PROFILES[i];
    const email = `demo${i + 1}@energy.gr`;
    let user = await User.findOne({ email });
    if (user) { skipped++; continue; }

    user = await User.create({ name: prof.name, email, passwordHash });
    for (const [idx, rating] of Object.entries(prof.ratings)) {
      const provider = providers[Number(idx) % providers.length];
      await Review.create({
        providerId: provider._id,
        userId: user._id,
        rating,
        comment: `Demo αξιολόγηση (${rating}/5)`,
        userName: prof.name
      });
    }
    created++;
  }

  // Επανυπολογισμός averageRating κάθε παρόχου (όπως κάνει το POST /api/reviews)
  for (const p of providers) {
    const reviews = await Review.find({ providerId: p._id });
    if (reviews.length) {
      p.averageRating = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
      await p.save();
    }
  }

  console.log(`Δημιουργήθηκαν ${created} demo χρήστες (skip: ${skipped}).`);
  console.log('Σύνδεση: demo1@energy.gr … demo10@energy.gr / κωδικός: demo1234');
  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
