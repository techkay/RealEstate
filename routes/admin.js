const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const path = require('path');
const multer = require('multer');
const { queryAll, queryOne, runSql, slugify, saveDatabase } = require('../config/database');
const { requireAdmin } = require('../middleware/auth');

// Upload config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '..', 'uploads')),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// Format price
function formatPrice(price) {
  if (price >= 1000000000) return '₦' + (price / 1000000000).toFixed(1) + 'B';
  if (price >= 1000000) return '₦' + (price / 1000000).toFixed(0) + 'M';
  return '₦' + Number(price).toLocaleString();
}

// LOGIN
router.get('/login', (req, res) => {
  if (req.session.isAdmin) return res.redirect('/admin');
  res.render('admin/login', { title: 'Admin Login', error: null });
});

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  const user = queryOne("SELECT * FROM users WHERE username = ?", [username]);
  if (user && bcrypt.compareSync(password, user.password)) {
    req.session.isAdmin = true;
    req.session.adminUser = user.username;
    return res.redirect('/admin');
  }
  res.render('admin/login', { title: 'Admin Login', error: 'Invalid username or password' });
});

router.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/admin/login');
});

// DASHBOARD
router.get('/', requireAdmin, (req, res) => {
  const totalProperties = queryOne("SELECT COUNT(*) as count FROM properties");
  const activeListings = queryOne("SELECT COUNT(*) as count FROM properties WHERE status = 'available'");
  const totalInquiries = queryOne("SELECT COUNT(*) as count FROM inquiries");
  const newInquiries = queryOne("SELECT COUNT(*) as count FROM inquiries WHERE status = 'new'");
  const totalPosts = queryOne("SELECT COUNT(*) as count FROM blog_posts");
  const recentInquiries = queryAll("SELECT i.*, p.title as property_title FROM inquiries i LEFT JOIN properties p ON i.property_id = p.id ORDER BY i.created_at DESC LIMIT 10");
  const recentProperties = queryAll("SELECT * FROM properties ORDER BY created_at DESC LIMIT 5");

  res.render('admin/dashboard', {
    title: 'Dashboard — Admin',
    stats: {
      totalProperties: totalProperties ? totalProperties.count : 0,
      activeListings: activeListings ? activeListings.count : 0,
      totalInquiries: totalInquiries ? totalInquiries.count : 0,
      newInquiries: newInquiries ? newInquiries.count : 0,
      totalPosts: totalPosts ? totalPosts.count : 0
    },
    recentInquiries, recentProperties, formatPrice
  });
});

// ===================== PROPERTIES =====================
router.get('/properties', requireAdmin, (req, res) => {
  const properties = queryAll("SELECT * FROM properties ORDER BY created_at DESC");
  res.render('admin/properties/index', { title: 'Manage Properties — Admin', properties, formatPrice });
});

router.get('/properties/new', requireAdmin, (req, res) => {
  const neighborhoods = queryAll("SELECT * FROM neighborhoods ORDER BY name ASC");
  res.render('admin/properties/form', { title: 'Add Property — Admin', property: null, error: null, neighborhoods });
});

router.post('/properties/new', requireAdmin, upload.array('property_images', 10), (req, res) => {
  try {
    const { title, description, property_type, listing_type, price, price_period, bedrooms, bathrooms, toilets, area_sqm, address, neighborhood, features, featured, status } = req.body;
    const images = req.files ? req.files.map(f => '/uploads/' + f.filename) : [];
    const featuresArr = features ? (Array.isArray(features) ? features : [features]) : [];

    runSql(
      "INSERT INTO properties (title,slug,description,property_type,listing_type,price,price_period,bedrooms,bathrooms,toilets,area_sqm,address,neighborhood,features,images,featured,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      [title, slugify(title), description || '', property_type, listing_type, parseFloat(price) || 0, price_period || '', parseInt(bedrooms) || 0, parseInt(bathrooms) || 0, parseInt(toilets) || 0, parseFloat(area_sqm) || 0, address || '', neighborhood || '', JSON.stringify(featuresArr), JSON.stringify(images), featured ? 1 : 0, status || 'available']
    );
    res.redirect('/admin/properties');
  } catch (err) {
    const neighborhoods = queryAll("SELECT * FROM neighborhoods ORDER BY name ASC");
    res.render('admin/properties/form', { title: 'Add Property — Admin', property: null, error: err.message, neighborhoods });
  }
});

router.get('/properties/edit/:id', requireAdmin, (req, res) => {
  const property = queryOne("SELECT * FROM properties WHERE id = ?", [req.params.id]);
  if (!property) return res.redirect('/admin/properties');
  const neighborhoods = queryAll("SELECT * FROM neighborhoods ORDER BY name ASC");
  res.render('admin/properties/form', { title: 'Edit Property — Admin', property, error: null, neighborhoods });
});

router.post('/properties/edit/:id', requireAdmin, upload.array('property_images', 10), (req, res) => {
  try {
    const { title, description, property_type, listing_type, price, price_period, bedrooms, bathrooms, toilets, area_sqm, address, neighborhood, features, featured, status, existing_images } = req.body;
    const newImages = req.files ? req.files.map(f => '/uploads/' + f.filename) : [];
    let existingImgs = [];
    if (existing_images) {
      existingImgs = Array.isArray(existing_images) ? existing_images : [existing_images];
    }
    const allImages = [...existingImgs, ...newImages];
    const featuresArr = features ? (Array.isArray(features) ? features : [features]) : [];

    runSql(
      "UPDATE properties SET title=?,slug=?,description=?,property_type=?,listing_type=?,price=?,price_period=?,bedrooms=?,bathrooms=?,toilets=?,area_sqm=?,address=?,neighborhood=?,features=?,images=?,featured=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",
      [title, slugify(title), description || '', property_type, listing_type, parseFloat(price) || 0, price_period || '', parseInt(bedrooms) || 0, parseInt(bathrooms) || 0, parseInt(toilets) || 0, parseFloat(area_sqm) || 0, address || '', neighborhood || '', JSON.stringify(featuresArr), JSON.stringify(allImages), featured ? 1 : 0, status || 'available', req.params.id]
    );
    res.redirect('/admin/properties');
  } catch (err) {
    const property = queryOne("SELECT * FROM properties WHERE id = ?", [req.params.id]);
    const neighborhoods = queryAll("SELECT * FROM neighborhoods ORDER BY name ASC");
    res.render('admin/properties/form', { title: 'Edit Property — Admin', property, error: err.message, neighborhoods });
  }
});

router.post('/properties/delete/:id', requireAdmin, (req, res) => {
  runSql("DELETE FROM properties WHERE id = ?", [req.params.id]);
  res.redirect('/admin/properties');
});

// ===================== NEIGHBORHOODS =====================
router.get('/neighborhoods', requireAdmin, (req, res) => {
  const neighborhoods = queryAll("SELECT * FROM neighborhoods ORDER BY name ASC");
  res.render('admin/neighborhoods/index', { title: 'Manage Areas — Admin', neighborhoods });
});

router.post('/neighborhoods/new', requireAdmin, (req, res) => {
  const { name } = req.body;
  if (name) {
    try {
      runSql("INSERT INTO neighborhoods (name) VALUES (?)", [name.trim()]);
    } catch(e) {} // ignore duplicates
  }
  res.redirect('/admin/neighborhoods');
});

router.post('/neighborhoods/delete/:id', requireAdmin, (req, res) => {
  runSql("DELETE FROM neighborhoods WHERE id = ?", [req.params.id]);
  res.redirect('/admin/neighborhoods');
});

// ===================== BLOG POSTS =====================
router.get('/blog', requireAdmin, (req, res) => {
  const posts = queryAll("SELECT * FROM blog_posts ORDER BY created_at DESC");
  res.render('admin/blog/index', { title: 'Manage Blog — Admin', posts });
});

router.get('/blog/new', requireAdmin, (req, res) => {
  res.render('admin/blog/form', { title: 'New Post — Admin', post: null, error: null });
});

router.post('/blog/new', requireAdmin, upload.single('cover_image'), (req, res) => {
  try {
    const { title, content, excerpt, published } = req.body;
    const cover_image = req.file ? '/uploads/' + req.file.filename : '';
    runSql(
      "INSERT INTO blog_posts (title,slug,content,excerpt,cover_image,published) VALUES (?,?,?,?,?,?)",
      [title, slugify(title), content || '', excerpt || '', cover_image, published ? 1 : 0]
    );
    res.redirect('/admin/blog');
  } catch (err) {
    res.render('admin/blog/form', { title: 'New Post — Admin', post: null, error: err.message });
  }
});

router.get('/blog/edit/:id', requireAdmin, (req, res) => {
  const post = queryOne("SELECT * FROM blog_posts WHERE id = ?", [req.params.id]);
  if (!post) return res.redirect('/admin/blog');
  res.render('admin/blog/form', { title: 'Edit Post — Admin', post, error: null });
});

router.post('/blog/edit/:id', requireAdmin, upload.single('cover_image'), (req, res) => {
  try {
    const { title, content, excerpt, published, existing_cover } = req.body;
    const cover_image = req.file ? '/uploads/' + req.file.filename : (existing_cover || '');
    runSql(
      "UPDATE blog_posts SET title=?,slug=?,content=?,excerpt=?,cover_image=?,published=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",
      [title, slugify(title), content || '', excerpt || '', cover_image, published ? 1 : 0, req.params.id]
    );
    res.redirect('/admin/blog');
  } catch (err) {
    const post = queryOne("SELECT * FROM blog_posts WHERE id = ?", [req.params.id]);
    res.render('admin/blog/form', { title: 'Edit Post — Admin', post, error: err.message });
  }
});

router.post('/blog/delete/:id', requireAdmin, (req, res) => {
  runSql("DELETE FROM blog_posts WHERE id = ?", [req.params.id]);
  res.redirect('/admin/blog');
});

// ===================== INQUIRIES =====================
router.get('/inquiries', requireAdmin, (req, res) => {
  const inquiries = queryAll("SELECT i.*, p.title as property_title FROM inquiries i LEFT JOIN properties p ON i.property_id = p.id ORDER BY i.created_at DESC");
  res.render('admin/inquiries/index', { title: 'Inquiries — Admin', inquiries });
});

router.post('/inquiries/status/:id', requireAdmin, (req, res) => {
  const { status } = req.body;
  runSql("UPDATE inquiries SET status = ? WHERE id = ?", [status, req.params.id]);
  res.redirect('/admin/inquiries');
});

router.post('/inquiries/delete/:id', requireAdmin, (req, res) => {
  runSql("DELETE FROM inquiries WHERE id = ?", [req.params.id]);
  res.redirect('/admin/inquiries');
});

module.exports = router;
