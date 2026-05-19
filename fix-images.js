const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'data', 'lagoshomes.db');

async function fixImages() {
  const SQL = await initSqlJs();
  const buffer = fs.readFileSync(DB_PATH);
  const db = new SQL.Database(buffer);

  // Unsplash images for properties
  const propertyImages = [
    'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80',
    'https://images.unsplash.com/photo-1512917774073-16f70c008ee7?w=800&q=80',
    'https://images.unsplash.com/photo-1613490908692-50006c77d6bc?w=800&q=80',
    'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=80',
    'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&q=80',
    'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=800&q=80',
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80',
    'https://images.unsplash.com/photo-1515263487990-61b07816b324?w=800&q=80',
    'https://images.unsplash.com/photo-1582407947304-fd8a1bc425e5?w=800&q=80',
    'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=800&q=80',
    'https://images.unsplash.com/photo-1502672260266-1c1de2d9d0cb?w=800&q=80',
    'https://images.unsplash.com/photo-1484154218962-a197022b5858?w=800&q=80'
  ];

  // Update properties
  const properties = db.exec("SELECT id FROM properties");
  if (properties.length > 0) {
    const ids = properties[0].values;
    ids.forEach((val, index) => {
      const id = val[0];
      const img1 = propertyImages[index % propertyImages.length];
      const img2 = propertyImages[(index + 1) % propertyImages.length];
      const imagesArr = JSON.stringify([img1, img2]);
      db.run("UPDATE properties SET images = ? WHERE id = ?", [imagesArr, id]);
    });
    console.log("Updated property images.");
  }

  // Unsplash images for blog posts
  const blogImages = [
    'https://images.unsplash.com/photo-1449844908441-8829872d2607?w=800&q=80',
    'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800&q=80',
    'https://images.unsplash.com/photo-1558002038-1055907df827?w=800&q=80',
    'https://images.unsplash.com/photo-1503698007612-421b06606fb3?w=800&q=80'
  ];

  // Update blog posts
  const posts = db.exec("SELECT id FROM blog_posts");
  if (posts.length > 0) {
    const ids = posts[0].values;
    ids.forEach((val, index) => {
      const id = val[0];
      const img = blogImages[index % blogImages.length];
      db.run("UPDATE blog_posts SET cover_image = ? WHERE id = ?", [img, id]);
    });
    console.log("Updated blog post images.");
  }

  // Save DB
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
  console.log("Database saved.");
}

fixImages().catch(console.error);
