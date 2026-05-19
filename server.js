require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');
const multer = require('multer');
const { initDatabase } = require('./config/database');

const app = express();
const PORT = process.env.PORT || 3000;

// View engine
const engine = require('ejs-mate');
app.engine('ejs', engine);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Session
app.use(session({
  secret: process.env.SESSION_SECRET || 'lagoshomes-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// Global template variables
app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  res.locals.isAdmin = req.session && req.session.isAdmin;
  res.locals.adminUser = req.session && req.session.adminUser;
  next();
});

// File upload config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, 'uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });
app.locals.upload = upload;

// Start app
async function startApp() {
  await initDatabase();

  // Routes (loaded after DB init so they can use getDb)
  const publicRoutes = require('./routes/public');
  const adminRoutes = require('./routes/admin');

  app.use('/', publicRoutes);
  app.use('/admin', adminRoutes);

  // 404
  app.use((req, res) => {
    res.status(404).render('pages/404', { title: 'Page Not Found' });
  });

  app.listen(PORT, () => {
    console.log(`\n🏠 LagosHomes is running at http://localhost:${PORT}\n`);
    console.log(`📋 Admin panel: http://localhost:${PORT}/admin`);
    console.log(`   Login: admin / admin123\n`);
  });
}

startApp().catch(err => {
  console.error('Failed to start:', err);
  process.exit(1);
});
