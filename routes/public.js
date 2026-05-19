const express = require('express');
const router = express.Router();
const { queryAll, queryOne, runSql } = require('../config/database');

// Format price in Naira
function formatPrice(price) {
  if (price >= 1000000000) return '₦' + (price / 1000000000).toFixed(1) + 'B';
  if (price >= 1000000) return '₦' + (price / 1000000).toFixed(0) + 'M';
  if (price >= 1000) return '₦' + (price / 1000).toFixed(0) + 'K';
  return '₦' + price.toLocaleString();
}

// HOME
router.get('/', (req, res) => {
  const featured = queryAll("SELECT * FROM properties WHERE featured = 1 AND status = 'available' ORDER BY created_at DESC LIMIT 6");
  const latest = queryAll("SELECT * FROM properties WHERE status = 'available' ORDER BY created_at DESC LIMIT 8");
  const blogPosts = queryAll("SELECT * FROM blog_posts WHERE published = 1 ORDER BY created_at DESC LIMIT 3");
  const totalProps = queryOne("SELECT COUNT(*) as count FROM properties WHERE status = 'available'");

  res.render('pages/home', {
    title: 'LagosHomes — Premium Real Estate in Lagos, Nigeria',
    featured, latest, blogPosts, formatPrice,
    totalProps: totalProps ? totalProps.count : 0
  });
});

// PROPERTIES LISTING
router.get('/properties', (req, res) => {
  const { type, listing, neighborhood, min_price, max_price, bedrooms, search, page } = req.query;
  let where = ["status = 'available'"];
  let params = [];

  if (type) { where.push("property_type = ?"); params.push(type); }
  if (listing) { where.push("listing_type = ?"); params.push(listing); }
  if (neighborhood) { where.push("neighborhood = ?"); params.push(neighborhood); }
  if (bedrooms) { where.push("bedrooms >= ?"); params.push(parseInt(bedrooms)); }
  if (min_price) { where.push("price >= ?"); params.push(parseFloat(min_price)); }
  if (max_price) { where.push("price <= ?"); params.push(parseFloat(max_price)); }
  if (search) { where.push("(title LIKE ? OR address LIKE ? OR neighborhood LIKE ?)"); params.push(`%${search}%`, `%${search}%`, `%${search}%`); }

  const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : '';

  // Count total
  const countResult = queryOne(`SELECT COUNT(*) as count FROM properties ${whereClause}`, params);
  const total = countResult ? countResult.count : 0;

  // Pagination
  const perPage = 9;
  const currentPage = parseInt(page) || 1;
  const totalPages = Math.ceil(total / perPage);
  const offset = (currentPage - 1) * perPage;

  const properties = queryAll(
    `SELECT * FROM properties ${whereClause} ORDER BY featured DESC, created_at DESC LIMIT ${perPage} OFFSET ${offset}`,
    params
  );

  // Get unique neighborhoods for filter
  const neighborhoods = queryAll("SELECT DISTINCT neighborhood FROM properties WHERE neighborhood != '' ORDER BY neighborhood");

  res.render('pages/properties', {
    title: 'Properties — LagosHomes',
    properties, formatPrice, total,
    currentPage, totalPages, neighborhoods,
    filters: { type, listing, neighborhood, min_price, max_price, bedrooms, search }
  });
});

// PROPERTY DETAIL
router.get('/properties/:slug', (req, res) => {
  const property = queryOne("SELECT * FROM properties WHERE slug = ?", [req.params.slug]);
  if (!property) return res.status(404).render('pages/404', { title: 'Property Not Found' });

  const related = queryAll(
    "SELECT * FROM properties WHERE neighborhood = ? AND id != ? AND status = 'available' LIMIT 3",
    [property.neighborhood, property.id]
  );

  res.render('pages/property-detail', {
    title: property.title + ' — LagosHomes',
    property, related, formatPrice
  });
});

// ABOUT
router.get('/about', (req, res) => {
  const totalProps = queryOne("SELECT COUNT(*) as count FROM properties");
  res.render('pages/about', {
    title: 'About Us — LagosHomes',
    totalProps: totalProps ? totalProps.count : 0
  });
});

// BLOG
router.get('/blog', (req, res) => {
  const posts = queryAll("SELECT * FROM blog_posts WHERE published = 1 ORDER BY created_at DESC");
  res.render('pages/blog', { title: 'Blog — LagosHomes', posts });
});

router.get('/blog/:slug', (req, res) => {
  const post = queryOne("SELECT * FROM blog_posts WHERE slug = ? AND published = 1", [req.params.slug]);
  if (!post) return res.status(404).render('pages/404', { title: 'Post Not Found' });

  const related = queryAll("SELECT * FROM blog_posts WHERE published = 1 AND id != ? ORDER BY created_at DESC LIMIT 3", [post.id]);
  res.render('pages/blog-detail', { title: post.title + ' — LagosHomes', post, related });
});

// CONTACT
router.get('/contact', (req, res) => {
  res.render('pages/contact', { title: 'Contact Us — LagosHomes', success: null, error: null });
});

// SUBMIT INQUIRY
router.post('/contact', (req, res) => {
  const { name, email, phone, message } = req.body;
  if (!name || !email || !message) {
    return res.render('pages/contact', { title: 'Contact Us — LagosHomes', success: null, error: 'Please fill in all required fields.' });
  }
  runSql("INSERT INTO inquiries (name, email, phone, message, inquiry_type) VALUES (?, ?, ?, ?, 'general')", [name, email, phone || '', message]);
  res.render('pages/contact', { title: 'Contact Us — LagosHomes', success: 'Thank you! We will get back to you shortly.', error: null });
});

// PROPERTY INQUIRY
router.post('/inquire/:id', (req, res) => {
  const { name, email, phone, message } = req.body;
  const propertyId = req.params.id;
  if (!name || !email) {
    return res.redirect('back');
  }
  runSql("INSERT INTO inquiries (name, email, phone, message, property_id, inquiry_type) VALUES (?, ?, ?, ?, ?, 'property')", [name, email, phone || '', message || '', propertyId]);
  res.redirect('back');
});

module.exports = router;
