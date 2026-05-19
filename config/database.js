const initSqlJs = require('sql.js');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

let dbInstance = null;
const DB_PATH = path.join(__dirname, '..', 'data', 'lagoshomes.db');

async function initDatabase() {
  const dataDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  const uploadsDir = path.join(__dirname, '..', 'uploads');
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

  const SQL = await initSqlJs();

  // Load existing DB or create new
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    dbInstance = new SQL.Database(buffer);
  } else {
    dbInstance = new SQL.Database();
  }

  // Create tables
  dbInstance.run(`
    CREATE TABLE IF NOT EXISTS properties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT,
      property_type TEXT NOT NULL DEFAULT 'apartment',
      listing_type TEXT NOT NULL DEFAULT 'sale',
      price REAL NOT NULL,
      price_period TEXT DEFAULT '',
      bedrooms INTEGER DEFAULT 0,
      bathrooms INTEGER DEFAULT 0,
      toilets INTEGER DEFAULT 0,
      area_sqm REAL DEFAULT 0,
      address TEXT DEFAULT '',
      neighborhood TEXT DEFAULT '',
      city TEXT DEFAULT 'Lagos',
      state TEXT DEFAULT 'Lagos',
      features TEXT DEFAULT '[]',
      images TEXT DEFAULT '[]',
      featured INTEGER DEFAULT 0,
      status TEXT DEFAULT 'available',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  dbInstance.run(`
    CREATE TABLE IF NOT EXISTS blog_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      content TEXT DEFAULT '',
      excerpt TEXT DEFAULT '',
      cover_image TEXT DEFAULT '',
      author TEXT DEFAULT 'Admin',
      published INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  dbInstance.run(`
    CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT DEFAULT '',
      message TEXT DEFAULT '',
      property_id INTEGER,
      inquiry_type TEXT DEFAULT 'general',
      status TEXT DEFAULT 'new',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  dbInstance.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'admin',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  dbInstance.run(`
    CREATE TABLE IF NOT EXISTS neighborhoods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL
    )
  `);

  // Seed neighborhoods
  const neighborhoodCheck = dbInstance.exec("SELECT COUNT(*) as count FROM neighborhoods");
  if (neighborhoodCheck[0].values[0][0] === 0) {
    const defaults = ['Lekki Phase 1','Ikoyi','Victoria Island','Banana Island','Ajah','Sangotedo','Ikeja GRA','Yaba','Eko Atlantic','Ibeju-Lekki','Surulere','Gbagada','Magodo','Maryland','Festac'];
    const stmt = dbInstance.prepare("INSERT INTO neighborhoods (name) VALUES (?)");
    defaults.forEach(n => { stmt.run([n]); });
    stmt.free();
  }

  // Seed admin user
  const adminCheck = dbInstance.exec("SELECT id FROM users WHERE username = 'admin'");
  if (adminCheck.length === 0 || adminCheck[0].values.length === 0) {
    const hash = bcrypt.hashSync('admin123', 10);
    dbInstance.run("INSERT INTO users (username, password, role) VALUES (?, ?, ?)", ['admin', hash, 'admin']);
    console.log('✅ Admin user created (admin / admin123)');
  }

  // Seed properties
  const propCheck = dbInstance.exec("SELECT COUNT(*) as count FROM properties");
  if (propCheck[0].values[0][0] === 0) {
    seedProperties(dbInstance);
    console.log('✅ Sample properties seeded');
  }

  // Seed blog posts
  const blogCheck = dbInstance.exec("SELECT COUNT(*) as count FROM blog_posts");
  if (blogCheck[0].values[0][0] === 0) {
    seedBlogPosts(dbInstance);
    console.log('✅ Sample blog posts seeded');
  }

  saveDatabase();
  return dbInstance;
}

function saveDatabase() {
  if (dbInstance) {
    const data = dbInstance.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }
}

function getDb() {
  return dbInstance;
}

// Helper: run query and return array of objects
function queryAll(sql, params = []) {
  const stmt = dbInstance.prepare(sql);
  if (params.length) stmt.bind(params);
  const results = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

// Helper: run query and return single object
function queryOne(sql, params = []) {
  const results = queryAll(sql, params);
  return results.length > 0 ? results[0] : null;
}

// Helper: run insert/update/delete
function runSql(sql, params = []) {
  dbInstance.run(sql, params);
  saveDatabase();
  return dbInstance.exec("SELECT last_insert_rowid()")[0].values[0][0];
}

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function seedProperties(db) {
  const properties = [
    {
      title: '5 Bedroom Detached Duplex with BQ',
      description: '<p>This stunning 5-bedroom fully detached duplex is nestled in the serene and prestigious Lekki Phase 1 estate. The property features a contemporary architectural design with premium finishes throughout.</p><p>Key highlights include a spacious living room, modern kitchen with granite countertops, all rooms en-suite with quality bathroom fittings, a boys quarter (BQ), ample parking for 4 cars, and 24-hour security.</p>',
      property_type: 'duplex', listing_type: 'sale', price: 180000000,
      bedrooms: 5, bathrooms: 6, toilets: 7, area_sqm: 450,
      address: '12 Admiralty Way, Lekki Phase 1', neighborhood: 'Lekki Phase 1',
      features: JSON.stringify(['Swimming Pool', 'CCTV Security', 'Fitted Kitchen', 'Air Conditioning', 'Generator', 'Borehole', 'Smart Home', 'Garden']),
      images: JSON.stringify(['/images/properties/prop1.jpg', '/images/properties/prop1b.jpg']),
      featured: 1, status: 'available'
    },
    {
      title: 'Luxury 3 Bedroom Apartment in Ikoyi',
      description: '<p>Experience luxury living in this exquisite 3-bedroom apartment located in the heart of Old Ikoyi. This tastefully finished apartment offers breathtaking views of the Lagos lagoon.</p><p>Features include floor-to-ceiling windows, imported Italian marble flooring, a fully fitted Snaidero kitchen, central air conditioning, smart home automation, and access to a world-class gym, infinity pool, and concierge service.</p>',
      property_type: 'apartment', listing_type: 'sale', price: 250000000,
      bedrooms: 3, bathrooms: 4, toilets: 5, area_sqm: 280,
      address: '24 Bourdillon Road, Ikoyi', neighborhood: 'Ikoyi',
      features: JSON.stringify(['Lagoon View', 'Gym', 'Infinity Pool', 'Concierge', 'Smart Home', 'Elevator', 'Underground Parking', 'Central AC']),
      images: JSON.stringify(['/images/properties/prop2.jpg', '/images/properties/prop2b.jpg']),
      featured: 1, status: 'available'
    },
    {
      title: 'Waterfront 6 Bedroom Mansion',
      description: '<p>An extraordinary waterfront mansion on the exclusive Banana Island estate — Lagos\' most prestigious address. This 6-bedroom masterpiece sits on 1,200 sqm of prime waterfront land with private jetty access.</p>',
      property_type: 'house', listing_type: 'sale', price: 1500000000,
      bedrooms: 6, bathrooms: 8, toilets: 10, area_sqm: 1200,
      address: 'Plot 15, Banana Island Road', neighborhood: 'Banana Island',
      features: JSON.stringify(['Waterfront', 'Private Jetty', 'Wine Cellar', 'Cinema', 'Elevator', 'Staff Quarters', 'Olympic Pool', 'Gazebo']),
      images: JSON.stringify(['/images/properties/prop3.jpg', '/images/properties/prop3b.jpg']),
      featured: 1, status: 'available'
    },
    {
      title: 'Serviced 2 Bedroom Apartment - Victoria Island',
      description: '<p>A beautifully designed 2-bedroom serviced apartment in the bustling Victoria Island business district. Perfect for expatriates and business executives seeking premium city living.</p>',
      property_type: 'apartment', listing_type: 'rent', price: 8000000,
      price_period: 'per year',
      bedrooms: 2, bathrooms: 2, toilets: 3, area_sqm: 120,
      address: '5 Adeola Odeku Street, VI', neighborhood: 'Victoria Island',
      features: JSON.stringify(['Fully Furnished', '24/7 Power', 'Swimming Pool', 'Gym', 'High-speed Internet', 'DSTV', 'Serviced', 'Security']),
      images: JSON.stringify(['/images/properties/prop4.jpg', '/images/properties/prop4b.jpg']),
      featured: 1, status: 'available'
    },
    {
      title: 'Commercial Office Space - Victoria Island',
      description: '<p>Premium Grade-A office space available for lease in a newly built commercial tower on Victoria Island.</p>',
      property_type: 'commercial', listing_type: 'lease', price: 25000000,
      price_period: 'per year',
      bedrooms: 0, bathrooms: 2, toilets: 4, area_sqm: 350,
      address: '15 Idowu Taylor Street, VI', neighborhood: 'Victoria Island',
      features: JSON.stringify(['Grade-A Office', 'Fiber Internet', 'Backup Power', 'Elevators', 'Parking', 'Reception']),
      images: JSON.stringify(['/images/properties/prop5.jpg', '/images/properties/prop5b.jpg']),
      featured: 0, status: 'available'
    },
    {
      title: '4 Bedroom Semi-Detached Duplex - Ajah',
      description: '<p>Newly built 4-bedroom semi-detached duplex in a gated estate in Ajah. Excellent value for families looking for affordable luxury.</p>',
      property_type: 'duplex', listing_type: 'sale', price: 65000000,
      bedrooms: 4, bathrooms: 4, toilets: 5, area_sqm: 300,
      address: 'Lekki Gardens Estate, Ajah', neighborhood: 'Ajah',
      features: JSON.stringify(['Gated Estate', 'BQ', 'Fitted Kitchen', 'CCTV', 'Interlocked Compound', 'Estate Security']),
      images: JSON.stringify(['/images/properties/prop6.jpg', '/images/properties/prop6b.jpg']),
      featured: 0, status: 'available'
    },
    {
      title: '3 Bedroom Terrace Duplex - Sangotedo',
      description: '<p>Affordable luxury 3-bedroom terrace duplex in the fast-developing Sangotedo area along the Lekki-Epe Expressway corridor.</p>',
      property_type: 'duplex', listing_type: 'sale', price: 42000000,
      bedrooms: 3, bathrooms: 3, toilets: 4, area_sqm: 200,
      address: 'Off Lekki-Epe Expressway, Sangotedo', neighborhood: 'Sangotedo',
      features: JSON.stringify(['Gated Estate', 'Fitted Kitchen', 'Garden', 'Parking', 'Estate Security']),
      images: JSON.stringify(['/images/properties/prop7.jpg', '/images/properties/prop7b.jpg']),
      featured: 0, status: 'available'
    },
    {
      title: 'Penthouse Suite - Eko Atlantic City',
      description: '<p>Ultra-luxury penthouse suite in the iconic Eko Atlantic City — Africa\'s most ambitious urban development with 360-degree panoramic views.</p>',
      property_type: 'apartment', listing_type: 'sale', price: 850000000,
      bedrooms: 4, bathrooms: 5, toilets: 6, area_sqm: 500,
      address: 'Eko Pearl Tower, Eko Atlantic City', neighborhood: 'Eko Atlantic',
      features: JSON.stringify(['Ocean View', 'Rooftop Terrace', 'Jacuzzi', 'Private Elevator', 'Home Automation', 'Valet Parking']),
      images: JSON.stringify(['/images/properties/prop8.jpg', '/images/properties/prop8b.jpg']),
      featured: 1, status: 'available'
    },
    {
      title: 'Land - 800 sqm Plot in Ibeju-Lekki',
      description: '<p>800 square meters of dry land in the thriving Ibeju-Lekki area near the Dangote Refinery and upcoming Lekki Deep Sea Port.</p>',
      property_type: 'land', listing_type: 'sale', price: 15000000,
      bedrooms: 0, bathrooms: 0, toilets: 0, area_sqm: 800,
      address: 'Off Pan Atlantic University Road, Ibeju-Lekki', neighborhood: 'Ibeju-Lekki',
      features: JSON.stringify(['C of O', 'Dry Land', 'Good Road Access', 'Estate', 'Perimeter Fencing']),
      images: JSON.stringify(['/images/properties/prop9.jpg', '/images/properties/prop9b.jpg']),
      featured: 0, status: 'available'
    },
    {
      title: '5 Bedroom Detached House - Ikeja GRA',
      description: '<p>Spacious 5-bedroom detached house in the prestigious Ikeja GRA with large gardens and convenient airport access.</p>',
      property_type: 'house', listing_type: 'sale', price: 120000000,
      bedrooms: 5, bathrooms: 5, toilets: 6, area_sqm: 550,
      address: '8 Joel Ogunnaike Street, Ikeja GRA', neighborhood: 'Ikeja GRA',
      features: JSON.stringify(['Large Compound', 'Staff Quarters', 'Garage', 'Bore Hole', 'Inverter', 'Security Post']),
      images: JSON.stringify(['/images/properties/prop10.jpg', '/images/properties/prop10b.jpg']),
      featured: 0, status: 'available'
    },
    {
      title: '3 Bedroom Flat for Rent - Yaba',
      description: '<p>Well-maintained 3-bedroom flat in the vibrant Yaba area, close to UNILAG, tech hubs, and major transport links.</p>',
      property_type: 'apartment', listing_type: 'rent', price: 2500000,
      price_period: 'per year',
      bedrooms: 3, bathrooms: 2, toilets: 3, area_sqm: 130,
      address: '15 Murtala Muhammed Way, Yaba', neighborhood: 'Yaba',
      features: JSON.stringify(['Tiled Floors', 'Fitted Wardrobes', 'Water Heater', 'Prepaid Meter', 'Parking']),
      images: JSON.stringify(['/images/properties/prop11.jpg', '/images/properties/prop11b.jpg']),
      featured: 0, status: 'available'
    },
    {
      title: 'Luxury 4 Bedroom Maisonette - Lekki Phase 1',
      description: '<p>Exquisite 4-bedroom maisonette in Lekki Phase 1 with contemporary design, premium finishes, and estate amenities.</p>',
      property_type: 'apartment', listing_type: 'lease', price: 15000000,
      price_period: 'per year',
      bedrooms: 4, bathrooms: 4, toilets: 5, area_sqm: 320,
      address: '3A Fola Osibo Street, Lekki Phase 1', neighborhood: 'Lekki Phase 1',
      features: JSON.stringify(['Private Entrance', 'Italian Marble', 'Poggenpohl Kitchen', 'Private Garden', 'Swimming Pool', 'Gym']),
      images: JSON.stringify(['/images/properties/prop12.jpg', '/images/properties/prop12b.jpg']),
      featured: 1, status: 'available'
    }
  ];

  const stmt = db.prepare("INSERT INTO properties (title,slug,description,property_type,listing_type,price,price_period,bedrooms,bathrooms,toilets,area_sqm,address,neighborhood,features,images,featured,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
  for (const p of properties) {
    stmt.bind([p.title, slugify(p.title), p.description, p.property_type, p.listing_type, p.price, p.price_period||'', p.bedrooms, p.bathrooms, p.toilets, p.area_sqm, p.address, p.neighborhood, p.features, p.images, p.featured, p.status]);
    stmt.step();
    stmt.reset();
  }
  stmt.free();
}

function seedBlogPosts(db) {
  const posts = [
    {
      title: 'Top 5 Neighborhoods to Invest in Lagos in 2026',
      content: '<p>Lagos continues to be the epicenter of Nigeria\'s real estate boom. Here are the top 5 neighborhoods to watch in 2026:</p><h3>1. Ibeju-Lekki</h3><p>With the Dangote Refinery now operational, land values have appreciated by over 300% in 5 years.</p><h3>2. Sangotedo</h3><p>Affordable yet strategic along the Lekki-Epe Expressway corridor.</p><h3>3. Eko Atlantic City</h3><p>Africa\'s most ambitious urban project with premium real estate.</p><h3>4. Yaba</h3><p>The "Silicon Valley of Nigeria" driving demand for properties.</p><h3>5. Lekki Phase 1</h3><p>Strong and stable property values with great amenities.</p>',
      excerpt: 'Discover the hottest real estate investment locations in Lagos for 2026.',
      cover_image: '/images/blog/blog1.jpg', published: 1
    },
    {
      title: 'Understanding Land Documentation in Lagos',
      content: '<p>Navigating land documentation in Lagos is essential for protecting your investment.</p><h3>Certificate of Occupancy (C of O)</h3><p>The most powerful land document granting 99-year statutory right of occupancy.</p><h3>Governor\'s Consent</h3><p>Required to make property transfers legally binding under the Land Use Act.</p><h3>Survey Plan</h3><p>Confirms boundaries and coordinates from a licensed surveyor.</p>',
      excerpt: 'A guide to C of O, Governor\'s Consent, and other critical land documents.',
      cover_image: '/images/blog/blog2.jpg', published: 1
    },
    {
      title: 'Renting vs Buying Property in Lagos: 2026 Guide',
      content: '<p>The renting vs buying debate takes on a unique dimension in Lagos.</p><h3>The Case for Buying</h3><p>Lagos property appreciates at 10-15% annually. A ₦50M property from 5 years ago could be worth ₦100M today.</p><h3>The Case for Renting</h3><p>With mortgage rates at 18-22%, renting allows flexibility and capital preservation.</p><h3>Our Recommendation</h3><p>If you can afford it without a mortgage, buying in Lagos is almost always smart.</p>',
      excerpt: 'Should you rent or buy in Lagos? We break down the financial considerations.',
      cover_image: '/images/blog/blog3.jpg', published: 1
    },
    {
      title: 'The Rise of Smart Homes in Lagos',
      content: '<p>Smart home technology is transforming Lagos real estate.</p><h3>Most Requested Features</h3><ul><li>Automated Lighting & Climate Control</li><li>Smart Security Systems with mobile access</li><li>Solar Power Integration</li><li>Smart Water Management</li></ul><h3>Cost Impact</h3><p>Smart features add 5-10% to construction costs but increase value by 15-20%.</p>',
      excerpt: 'How smart home technology is transforming Lagos real estate.',
      cover_image: '/images/blog/blog4.jpg', published: 1
    }
  ];

  const stmt = db.prepare('INSERT INTO blog_posts (title,slug,content,excerpt,cover_image,published) VALUES (?,?,?,?,?,?)');
  for (const p of posts) {
    stmt.bind([p.title, slugify(p.title), p.content, p.excerpt, p.cover_image, p.published]);
    stmt.step();
    stmt.reset();
  }
  stmt.free();
}

module.exports = { initDatabase, getDb, queryAll, queryOne, runSql, saveDatabase, slugify };
