const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const esbuild = require('esbuild');

const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Bundle menuData.ts to CJS in memory
const menuFile = path.join(__dirname, '..', 'src', 'data', 'menuData.ts');
const bundled = esbuild.buildSync({
  entryPoints: [menuFile],
  bundle: true,
  format: 'cjs',
  write: false,
});

const code = bundled.outputFiles[0].text;
const m = { exports: {} };
const fn = new Function('module', 'exports', 'require', code);
fn(m, m.exports, require);

const { categories, menuItems, extraItems, takeAwayItems, branchContacts } = m.exports;

// Ensure every item has available: true by default if not set
const itemsWithAvailability = menuItems.map(item => ({
  ...item,
  available: item.available !== undefined ? item.available : true,
  image: item.image || (categories.find(c => c.id === item.categoryId)?.image || ''),
}));

// Save menu.json
fs.writeFileSync(
  path.join(dataDir, 'menu.json'),
  JSON.stringify(itemsWithAvailability, null, 2),
  'utf8'
);

// Save categories.json
fs.writeFileSync(
  path.join(dataDir, 'categories.json'),
  JSON.stringify(categories, null, 2),
  'utf8'
);

// Save admin.json with secure salted hash
const salt = crypto.randomBytes(16).toString('hex');
const defaultPassword = process.env.ADMIN_PASSWORD || 'wina_admin_2026';
const hash = crypto.pbkdf2Sync(defaultPassword, salt, 10000, 64, 'sha512').toString('hex');

const adminData = {
  username: process.env.ADMIN_USERNAME || 'admin',
  passwordHash: `${salt}:${hash}`,
  role: 'admin',
  updatedAt: new Date().toISOString()
};

fs.writeFileSync(
  path.join(dataDir, 'admin.json'),
  JSON.stringify(adminData, null, 2),
  'utf8'
);

console.log(`Seeded successfully:`);
console.log(`- ${itemsWithAvailability.length} menu items written to data/menu.json`);
console.log(`- ${categories.length} categories written to data/categories.json`);
console.log(`- Admin account written to data/admin.json`);
