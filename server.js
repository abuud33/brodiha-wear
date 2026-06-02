require('dotenv').config({ path: __dirname + '/.env' });
const express = require('express');
const multer = require('multer');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');
const https = require('https');
const crypto = require('crypto');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@MCA2026';
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || '';
const PUBLIC_URL = (process.env.PUBLIC_URL && !process.env.PUBLIC_URL.includes('your-app')) ? process.env.PUBLIC_URL : `http://localhost:${PORT}`;

function asyncHandler(fn) {
  return (req, res, next) => {
    const timeout = setTimeout(() => {
      console.error('ASYNC_HANDLER_TIMEOUT:', req.method, req.url);
      res.status(500).json({ error: 'الخادم مشغول، حاول مرة أخرى' });
    }, 15000);
    Promise.resolve(fn(req, res, next)).then(() => clearTimeout(timeout)).catch(err => { clearTimeout(timeout); next(err); });
  };
}

const DATA_DIR = path.join(__dirname, 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const PRODUCTS_FILE = path.join(DATA_DIR, 'products.json');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

let memoryOrders = [];
try {
  if (fs.existsSync(ORDERS_FILE)) {
    memoryOrders = JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'));
  }
} catch (e) { memoryOrders = []; }

let memoryProducts = [];
try {
  if (fs.existsSync(PRODUCTS_FILE)) {
    memoryProducts = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf8'));
  }
} catch (e) { memoryProducts = []; }
if (memoryProducts.length === 0) {
  memoryProducts = [
    { id: 'polo-mca', name: 'تيشيرت بولو MCA مطرز', slug: 'polo-mca', price: 3400, oldPrice: 4500, description: 'قماش قطني ممتاز مع شعار MCA مطرز بالكامل. مناسب للملاعب، العمل، والخروجات. متوفر ب 5 مقاسات.', sizes: ['S','M','L','XL','XXL'], category: 'بولو', badge: 'جديد 2026', stock: 23, soldCount: 1247, rating: 5, reviewsCount: 128, image: '👕', images: { front: null, back: null, detail: null, model: null }, features: ['قماش قطني فاخر','شعار مطرز بإحترافية','قصّة عصرية مريحة','ألوان ثابتة','تصميم حصري','هدية مثالية'], featureDescriptions: ['نسيج قطني ممتاز 100% ناعم على البشرة','تطريز عالي الدقة يدوم طويلاً','تصميم عصري يناسب الجميع','ألوان لا تتلاشى بعد الغسيل','تصميم خاص لمشجعي MCA','هدية رائعة لأصدقائك' ], price2: 6200, price2Label: '2 قطعة', active: true },
    { id: 'hoodie-mca', name: 'هودي MCA فاخر', slug: 'hoodie-mca', price: 5200, oldPrice: 6500, description: 'هودي قطني فاخر بشعار MCA مطرز. مناسب للأجواء الباردة.', sizes: ['M','L','XL','XXL'], category: 'هودي', badge: 'تشكيلة جديدة', stock: 15, soldCount: 386, rating: 4.5, reviewsCount: 47, image: '🧥', images: { front: null, back: null, detail: null, model: null }, features: ['قطن ثقيل الوزن','شعار مطرز','جيب أمامي','قلنسوة قابلة للتعديل' ], featureDescriptions: ['جودة عالية تدوم طويلاً','تطريز احترافي لا يتأثر بالغسيل','جيب واسع أمامي','رباط قلنسوة متين' ], active: true },
    { id: 'cap-mca', name: 'كاب MCA رياضي', slug: 'cap-mca', price: 1800, oldPrice: 2500, description: 'كاب رياضي أنيق بشعار MCA مطرز. مناسب للملاعب والحماية من الشمس.', sizes: ['One Size'], category: 'إكسسوارات', badge: 'أفضل سعر', stock: 30, soldCount: 512, rating: 4.3, reviewsCount: 34, image: '🧢', images: { front: null, back: null, detail: null, model: null }, features: ['تطريز مطرز','قابل للتعديل','قماش فاخر' ], featureDescriptions: ['شعار MCA مطرز بدقة','مشبك تعديل خلفي','قطن مخلوط عالي الجودة' ], active: true },
    { id: 'mug-mca', name: 'كوب MCA سيراميك', slug: 'mug-mca', price: 1200, oldPrice: 1800, description: 'كوب سيراميك فاخر بشعار MCA. سعة 350 مل.', sizes: [], category: 'هدايا', badge: 'هدية مثالية', stock: 50, soldCount: 203, rating: 4.7, reviewsCount: 19, image: '☕', images: { front: null, back: null, detail: null, model: null }, features: ['سيراميك فاخر','سعة 350 مل','طباعة ثابتة' ], featureDescriptions: ['خزف عالي الجودة','مناسب للمشروبات الساخنة والباردة','طبعة لا تتلاشى' ], active: true },
    { id: 'scarf-mca', name: 'وشاح MCA مشجع', slug: 'scarf-mca', price: 2200, oldPrice: 3000, description: 'وشاح طويل بمقاسات كبيرة بشعار MCA مطبوع على الوجهين.', sizes: [], category: 'إكسسوارات', badge: 'الأكثر مبيعاً', stock: 40, soldCount: 678, rating: 4.8, reviewsCount: 56, image: '🧣', images: { front: null, back: null, detail: null, model: null }, features: ['طويل وعريض','طباعة على الوجهين','قطن ناعم' ], featureDescriptions: ['مقاس 180×30 سم','تصميم حصري MCA','مادة مريحة للبشرة' ], active: true }
  ];
  saveProductsToFile();
}

function saveOrdersToFile() {
  try { fs.writeFileSync(ORDERS_FILE, JSON.stringify(memoryOrders, null, 2), 'utf8'); } catch (e) {}
}

function saveProductsToFile() {
  try { fs.writeFileSync(PRODUCTS_FILE, JSON.stringify(memoryProducts, null, 2), 'utf8'); } catch (e) {}
}

const poolConfig = { max: 10, idleTimeoutMillis: 30000, connectionTimeoutMillis: 10000 };
if (process.env.DATABASE_URL) {
  poolConfig.connectionString = process.env.DATABASE_URL;
  if (process.env.DATABASE_URL.includes('railway') || process.env.DATABASE_URL.includes('rlwy'))
    poolConfig.ssl = { rejectUnauthorized: false };
  else
    poolConfig.ssl = process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false;
}
const pool = new Pool(poolConfig);

async function migrate() {
  if (!process.env.DATABASE_URL) { console.log('No DATABASE_URL set, skipping migration'); return; }
  let client;
  try {
    client = await pool.connect();
    await client.query(`
      CREATE TABLE IF NOT EXISTS site_data (
        key VARCHAR(50) PRIMARY KEY,
        value JSONB NOT NULL DEFAULT '{}',
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        order_id VARCHAR(20) UNIQUE NOT NULL,
        product_id VARCHAR(50) DEFAULT 'polo-mca',
        product_name VARCHAR(255) DEFAULT '',
        customer VARCHAR(255) NOT NULL,
        phone VARCHAR(50) NOT NULL,
        wilaya VARCHAR(100) DEFAULT '',
        commune VARCHAR(255) DEFAULT '',
        size VARCHAR(10) DEFAULT '',
        quantity INTEGER DEFAULT 1,
        price INTEGER DEFAULT 3400,
        total INTEGER DEFAULT 3400,
        status VARCHAR(20) DEFAULT 'pending',
        notes TEXT DEFAULT '',
        date TIMESTAMP DEFAULT NOW(),
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
    await client.query(`INSERT INTO site_data (key,value) VALUES ('product','{}') ON CONFLICT (key) DO NOTHING;`);
    await client.query(`INSERT INTO site_data (key,value) VALUES ('content','{}') ON CONFLICT (key) DO NOTHING;`);
    console.log('Database migration complete');
  } catch (e) {
    console.error('Migration error:', e.message);
  } finally {
    if (client) try { client.release(); } catch(e) {}
  }
}

pool.on('error', (err) => {
  console.error('Unexpected pool error:', err.message);
});

const SITE_DATA_FILE = path.join(DATA_DIR, 'site_data.json');
let memorySiteData = {};
try {
  if (fs.existsSync(SITE_DATA_FILE)) {
    memorySiteData = JSON.parse(fs.readFileSync(SITE_DATA_FILE, 'utf8'));
  }
} catch (e) { memorySiteData = {}; }

function saveSiteDataToFile() {
  try { fs.writeFileSync(SITE_DATA_FILE, JSON.stringify(memorySiteData, null, 2), 'utf8'); } catch (e) {}
}

async function getSiteData(key) {
  if (dbAvailable) {
    try {
      const result = await pool.query('SELECT value FROM site_data WHERE key = $1', [key]);
      return result.rows.length > 0 ? result.rows[0].value : {};
    } catch (e) {
      console.error('getSiteData error:', e.message);
    }
  }
  try {
    return memorySiteData[key] || {};
  } catch (e) {
    console.error('getSiteData memory error:', e.message);
    return {};
  }
}

async function setSiteData(key, value) {
  if (dbAvailable) {
    try {
      await pool.query(
        'INSERT INTO site_data (key, value, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (key) DO UPDATE SET value = $2::jsonb, updated_at = NOW()',
        [key, JSON.stringify(value)]
      );
      return;
    } catch (e) {
      console.error('setSiteData error:', e.message);
    }
  }
  memorySiteData[key] = value;
  saveSiteDataToFile();
}

function getNextOrderId() {
  const orders = listLocalOrders();
  const max = orders.reduce((m, o) => {
    const n = parseInt(o.order_id?.replace('ORD-', '')) || 0;
    return n > m ? n : m;
  }, 0);
  return 'ORD-' + String(max + 1).padStart(3, '0');
}

function listLocalOrders() {
  return [...memoryOrders].sort((a, b) => new Date(b.created_at || b.date) - new Date(a.created_at || a.date));
}

function saveLocalOrder(data) {
  const productPrice = parseInt(data.price) || 3400;
  const productQty = parseInt(data.quantity) || 1;
  const deliveryFee = parseInt(data.deliveryPrice) || 0;
  const order = {
    order_id: getNextOrderId(),
    productId: data.productId || 'polo-mca',
    productName: data.productName || '',
    customer: data.customer,
    phone: data.phone,
    wilaya: data.wilaya || '',
    commune: data.commune || '',
    deliveryType: data.deliveryType || 'home',
    deliveryPrice: deliveryFee,
    size: data.size || '',
    quantity: productQty,
    price: productPrice,
    total: productQty * productPrice + deliveryFee,
    status: 'pending',
    notes: '',
    offerKey: data.offerKey || '',
    offerLabel: data.offerLabel || '',
    date: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  memoryOrders.push(order);
  saveOrdersToFile();
  return order;
}

function updateLocalOrder(id, fields) {
  const idx = memoryOrders.findIndex(o => o.order_id === id);
  if (idx === -1) return null;
  const allowed = ['customer', 'phone', 'wilaya', 'commune', 'deliveryType', 'size', 'quantity', 'price', 'total', 'status', 'notes'];
  for (const [key, value] of Object.entries(fields)) {
    if (allowed.includes(key)) {
      memoryOrders[idx][key] = ['quantity', 'price', 'total'].includes(key) ? parseInt(value) : value;
    }
  }
  memoryOrders[idx].updated_at = new Date().toISOString();
  saveOrdersToFile();
  return memoryOrders[idx];
}

function deleteLocalOrder(id) {
  memoryOrders = memoryOrders.filter(o => o.order_id !== id);
  saveOrdersToFile();
}

function getLocalStats() {
  const orders = memoryOrders;
  const totalOrders = orders.length;
  const delivered = orders.filter(o => o.status === 'delivered');
  const totalRevenue = delivered.reduce((s, o) => s + (parseInt(o.total) || 0), 0);
  const pendingOrders = orders.filter(o => o.status === 'pending').length;
  const confirmedOrders = orders.filter(o => o.status === 'confirmed').length;
  const cancelledOrders = orders.filter(o => o.status === 'cancelled').length;
  const deliveredOrders = delivered.length;
  return { totalOrders, totalRevenue, pendingOrders, confirmedOrders, deliveredOrders, cancelledOrders };
}

let dbAvailable = false;

async function getAllOrders() {
  if (dbAvailable) {
    try {
      const result = await pool.query('SELECT * FROM orders ORDER BY created_at DESC');
      return result.rows;
    } catch (e) {
      console.error('DB getAllOrders failed, using local fallback:', e.message);
    }
  }
  return listLocalOrders();
}

async function getOrderById(id) {
  if (dbAvailable) {
    try {
      const result = await pool.query('SELECT * FROM orders WHERE order_id = $1', [id]);
      if (result.rows[0]) return result.rows[0];
    } catch (e) {
      console.error('DB getOrderById failed, using local fallback:', e.message);
    }
  }
  return memoryOrders.find(o => o.order_id === id) || null;
}

async function createOrder(data) {
  if (dbAvailable) {
    try {
      const countResult = await pool.query('SELECT COUNT(*) FROM orders');
      const count = parseInt(countResult.rows[0].count);
      const orderId = 'ORD-' + String(count + 1).padStart(3, '0');
      const productPrice = parseInt(data.price) || 3400;
      const productQty = parseInt(data.quantity) || 1;
      const deliveryFee = parseInt(data.deliveryPrice) || 0;
      const result = await pool.query(
        `INSERT INTO orders (order_id, product_id, product_name, customer, phone, wilaya, commune, delivery_type, delivery_price, size, quantity, price, total, status, date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'pending', NOW())
         RETURNING *`,
        [orderId, data.productId || 'polo-mca', data.productName || '', data.customer, data.phone, data.wilaya || '', data.commune || '', data.deliveryType || 'home', deliveryFee, data.size || '', productQty, productPrice, productQty * productPrice + deliveryFee]
      );
      return result.rows[0];
    } catch (e) {
      console.error('DB createOrder failed, using local fallback:', e.message);
    }
  }
  return saveLocalOrder(data);
}

async function updateOrder(id, fields) {
  if (dbAvailable) {
    try {
      const setClauses = [];
      const values = [];
      let idx = 1;
      for (const [key, value] of Object.entries(fields)) {
        if (['customer', 'phone', 'wilaya', 'commune', 'deliveryType', 'size', 'quantity', 'price', 'total', 'status', 'notes'].includes(key)) {
          setClauses.push(`${key} = $${idx}`);
          values.push(key === 'quantity' || key === 'price' || key === 'total' ? parseInt(value) : value);
          idx++;
        }
      }
      if (setClauses.length === 0) return null;
      setClauses.push(`updated_at = NOW()`);
      values.push(id);
      const result = await pool.query(
        `UPDATE orders SET ${setClauses.join(', ')} WHERE order_id = $${idx} RETURNING *`,
        values
      );
      if (result.rows[0]) return result.rows[0];
    } catch (e) {
      console.error('DB updateOrder failed, using local fallback:', e.message);
    }
  }
  return updateLocalOrder(id, fields);
}

async function deleteOrder(id) {
  if (dbAvailable) {
    try {
      await pool.query('DELETE FROM orders WHERE order_id = $1', [id]);
      return;
    } catch (e) {
      console.error('DB deleteOrder failed, using local fallback:', e.message);
    }
  }
  deleteLocalOrder(id);
}

async function getStats() {
  if (dbAvailable) {
    try {
      const result = await pool.query(`
        SELECT
          COUNT(*)::int AS total_orders,
          COALESCE(SUM(CASE WHEN status = 'delivered' THEN total ELSE 0 END), 0)::int AS total_revenue,
          COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0)::int AS pending_orders,
          COALESCE(SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END), 0)::int AS confirmed_orders,
          COALESCE(SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END), 0)::int AS delivered_orders,
          COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0)::int AS cancelled_orders
        FROM orders
      `);
      const product = await getSiteData('product');
      return {
        totalOrders: result.rows[0].total_orders,
        totalRevenue: result.rows[0].total_revenue,
        pendingOrders: result.rows[0].pending_orders,
        confirmedOrders: result.rows[0].confirmed_orders,
        deliveredOrders: result.rows[0].delivered_orders,
        cancelledOrders: result.rows[0].cancelled_orders,
        stock: product.stock || 0,
        soldCount: product.soldCount || 0,
        productsCount: memoryProducts.filter(p => p.active !== false).length,
      };
    } catch (e) {
      console.error('DB getStats failed, using local fallback:', e.message);
    }
  }
  const stats = getLocalStats();
  const product = await getSiteData('product');
  return { ...stats, cancelledOrders: stats.cancelledOrders || 0, stock: product.stock || 0, soldCount: product.soldCount || 0, productsCount: memoryProducts.filter(p => p.active !== false).length };
}

async function testDbConnection() {
  if (!process.env.DATABASE_URL) return false;
  try {
    const client = await pool.connect();
    client.release();
    return true;
  } catch (e) {
    console.error('DB connection test failed:', e.message);
    return false;
  }
}

function sendTelegramNotification(order) {
  return new Promise((resolve) => {
    if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) { resolve(); return; }
    const adminUrl = PUBLIC_URL.replace(/\/+$/, '') + '/admin';
    const offerLine = order.offerLabel ? `🏷️ ${order.offerLabel}` : `🔢 ${order.quantity} قطعة`;
    const deliveryLabel = order.deliveryType === 'office' ? '🏢 مكتب' : '🏠 منزل';
    const deliveryFeeLine = order.deliveryPrice ? `🚚 توصيل: ${Number(order.deliveryPrice).toLocaleString()} د.ج` : '';
    const text = `🆕 طلب جديد ${order.order_id}
👤 ${order.customer}
📞 ${order.phone}
📍 ${order.wilaya}${order.commune ? ' - ' + order.commune : ''}
🚚 ${deliveryLabel}
👕 ${order.size || 'مقاس واحد'} | ${offerLine}
💰 ${Number(order.total).toLocaleString()} د.ج${deliveryFeeLine ? '\n' + deliveryFeeLine : ''}
📅 ${new Date(order.date || order.created_at).toLocaleString('ar-DZ')}

${adminUrl}`;
    const body = JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text });
    const doSend = (attempt) => {
      const req = https.request({
        hostname: 'api.telegram.org',
        path: '/bot' + TELEGRAM_BOT_TOKEN + '/sendMessage',
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
        timeout: 5000
      }, (res) => {
        let data = '';
        res.on('data', c => data += c);
        res.on('end', () => { try { const j = JSON.parse(data); if (!j.ok) console.error('Telegram API:', j.description); } catch(e){} resolve(); });
      });
      req.on('error', (e) => {
        if (attempt < 2) setTimeout(() => doSend(attempt + 1), 1000);
        else console.error('Telegram failed after 2 retries:', e.message);
        resolve();
      });
      req.on('timeout', () => { req.destroy(); if (attempt < 2) setTimeout(() => doSend(attempt + 1), 1000); else { console.error('Telegram timeout'); resolve(); } });
      req.write(body);
      req.end();
    };
    doSend(0);
  });
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));
app.use('/admin', express.static(path.join(__dirname, 'public', 'admin')));
app.use(express.static(path.join(__dirname, 'public')));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: { error: 'محاولات تسجيل دخول كثيرة. حاول بعد 15 دقيقة.' },
  skipSuccessfulRequests: true
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  message: { error: 'طلبات كثيرة. حاول بعد دقيقة.' }
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + ext);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp|svg/;
    const extOk = allowed.test(path.extname(file.originalname).toLowerCase());
    const mimeOk = allowed.test((file.mimetype || '').split('/')[1]);
    if (extOk && mimeOk) return cb(null, true);
    cb(new Error('الامتدادات المسموحة: jpg, png, gif, webp, svg'));
  }
});

function generateToken() {
  return jwt.sign({ username: ADMIN_USERNAME, role: 'admin' }, JWT_SECRET, { expiresIn: '24h' });
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'غير مصرح. يرجى تسجيل الدخول.' });
  }
  try {
    req.user = jwt.verify(header.split(' ')[1], JWT_SECRET);
    next();
  } catch (e) {
    return res.status(401).json({ error: 'التوك منتهي. يرجى تسجيل الدخول مرة أخرى.' });
  }
}

app.post('/api/login', loginLimiter, asyncHandler(async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور.' });
  }
  if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' });
  }
  const token = generateToken();
  res.json({ token, message: 'تم تسجيل الدخول بنجاح' });
}));

app.get('/api/verify', authMiddleware, (req, res) => {
  res.json({ valid: true, username: req.user.username });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    db: dbAvailable ? 'postgresql' : 'file-fallback',
    telegram: !!TELEGRAM_BOT_TOKEN,
    telegramChatId: !!TELEGRAM_CHAT_ID,
    publicUrl: PUBLIC_URL,
    ordersCount: memoryOrders.length,
    siteDataKeys: Object.keys(memorySiteData),
  });
});

app.get('/api/product', asyncHandler(async (req, res) => {
  const data = await getSiteData('product');
  res.json(data);
}));

app.put('/api/product', authMiddleware, asyncHandler(async (req, res) => {
  const current = await getSiteData('product');
  const updated = { ...current, ...req.body };
  await setSiteData('product', updated);
  res.json({ message: 'تم حفظ المنتج بنجاح', product: updated });
}));

app.get('/api/products', asyncHandler(async (req, res) => {
  const active = req.query.all !== 'true';
  const products = active ? memoryProducts.filter(p => p.active !== false) : memoryProducts;
  res.json(products);
}));

app.post('/api/products', authMiddleware, asyncHandler(async (req, res) => {
  const product = { id: 'prod-' + Date.now(), ...req.body, active: true };
  memoryProducts.push(product);
  saveProductsToFile();
  res.status(201).json({ message: 'تم إضافة المنتج', product });
}));

app.put('/api/products/:id', authMiddleware, asyncHandler(async (req, res) => {
  const idx = memoryProducts.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'المنتج غير موجود' });
  memoryProducts[idx] = { ...memoryProducts[idx], ...req.body };
  saveProductsToFile();
  res.json({ message: 'تم تحديث المنتج', product: memoryProducts[idx] });
}));

app.delete('/api/products/:id', authMiddleware, asyncHandler(async (req, res) => {
  memoryProducts = memoryProducts.filter(p => p.id !== req.params.id);
  saveProductsToFile();
  res.json({ message: 'تم حذف المنتج' });
}));

app.get('/api/content', asyncHandler(async (req, res) => {
  const data = await getSiteData('content');
  res.json(data);
}));

app.put('/api/content', authMiddleware, asyncHandler(async (req, res) => {
  await setSiteData('content', req.body);
  res.json({ message: 'تم حفظ المحتوى بنجاح' });
}));

app.get('/api/orders', authMiddleware, asyncHandler(async (req, res) => {
  const orders = await getAllOrders();
  const mapped = orders.map(o => ({
    id: o.order_id,
    order_id: o.order_id,
    productId: o.product_id || o.productId || 'polo-mca',
    productName: o.product_name || o.productName || '',
    date: o.date || o.created_at,
    customer: o.customer,
    phone: o.phone,
    wilaya: o.wilaya,
    commune: o.commune,
    size: o.size,
    quantity: o.quantity,
    price: o.price,
    total: o.total,
    status: o.status,
    notes: o.notes || '',
  }));
  res.json(mapped);
}));

app.post('/api/orders', asyncHandler(async (req, res) => {
  const { customer, phone, wilaya, commune, deliveryType, deliveryPrice, size, quantity, price, productId, productName, offerKey, offerLabel } = req.body;
  if (!customer || !phone || !wilaya) {
    return res.status(400).json({ error: 'يرجى ملء جميع الحقول المطلوبة.' });
  }
  const order = await createOrder({ customer, phone, wilaya, commune, deliveryType: deliveryType || 'home', deliveryPrice: parseInt(deliveryPrice) || 0, size: size || '', quantity, price, productId, productName, offerKey: offerKey || '', offerLabel: offerLabel || '' });
  sendTelegramNotification(order).catch(() => {});
  res.status(201).json({
    message: 'تم استلام الطلب بنجاح',
    order: {
      id: order.order_id,
      date: order.date || order.created_at,
      customer: order.customer,
      phone: order.phone,
      wilaya: order.wilaya,
      size: order.size,
      quantity: order.quantity,
      total: order.total,
      status: order.status,
    }
  });
}));

app.put('/api/orders/:id', authMiddleware, asyncHandler(async (req, res) => {
  const order = await updateOrder(req.params.id, req.body);
  if (!order) return res.status(404).json({ error: 'الطلب غير موجود.' });
  res.json({ message: 'تم تحديث الطلب', order: { id: order.order_id, ...order } });
}));

app.delete('/api/orders/:id', authMiddleware, asyncHandler(async (req, res) => {
  await deleteOrder(req.params.id);
  res.json({ message: 'تم حذف الطلب' });
}));

app.post('/api/upload', authMiddleware, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'لم يتم رفع أي صورة.' });
  res.json({
    message: 'تم رفع الصورة بنجاح',
    filename: req.file.filename,
    url: '/uploads/' + req.file.filename
  });
});

app.post('/api/upload/gallery', authMiddleware, upload.fields([
  { name: 'front', maxCount: 1 },
  { name: 'back', maxCount: 1 },
  { name: 'detail', maxCount: 1 },
  { name: 'model', maxCount: 1 }
]), asyncHandler(async (req, res) => {
  const product = await getSiteData('product');
  const gallery = product.galleryImages || {};
  const urls = {};
  for (const key of ['front', 'back', 'detail', 'model']) {
    if (req.files && req.files[key] && req.files[key][0]) {
      const file = req.files[key][0];
      const b64 = fs.readFileSync(file.path, 'base64');
      const mime = file.mimetype || 'image/jpeg';
      gallery[key] = `data:${mime};base64,${b64}`;
      urls[key] = `/api/image/${key}`;
    }
  }
  product.galleryImages = gallery;
  await setSiteData('product', product);
  res.json({ message: 'تم تحديث معرض الصور', urls });
}));

app.get('/api/image/:key', asyncHandler(async (req, res) => {
  const product = await getSiteData('product');
  const gallery = product.galleryImages || {};
  const data = gallery[req.params.key];
  if (!data) return res.status(404).json({ error: 'الصورة غير موجودة' });
  if (data.startsWith('data:')) {
    const parts = data.split(',');
    const buf = Buffer.from(parts[1], 'base64');
    const mime = parts[0].split(';')[0].split(':')[1] || 'image/jpeg';
    res.set('Content-Type', mime);
    res.set('Cache-Control', 'public, max-age=31536000');
    return res.send(buf);
  }
  res.redirect(data);
}));

app.delete('/api/upload/:filename', authMiddleware, (req, res) => {
  const filePath = path.join(uploadsDir, req.params.filename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    res.json({ message: 'تم حذف الصورة' });
  } else {
    res.status(404).json({ error: 'الملف غير موجود' });
  }
});

app.get('/api/stats', authMiddleware, asyncHandler(async (req, res) => {
  const stats = await getStats();
  res.json(stats);
}));

app.get('/api/public/site-data', asyncHandler(async (req, res) => {
  const product = await getSiteData('product');
  const content = await getSiteData('content');
  const products = memoryProducts.filter(p => p.active !== false);
  res.json({ product, content, products });
}));

app.get('/api/lp/:slug', asyncHandler(async (req, res) => {
  const lps = await getSiteData('landing_pages');
  const slug = req.params.slug;
  res.json(lps[slug] || { hero: {}, features: {}, offer: {}, order: {}, testimonials: [], faq: [] });
}));

app.put('/api/lp/:slug', authMiddleware, asyncHandler(async (req, res) => {
  const lps = await getSiteData('landing_pages');
  const slug = req.params.slug;
  lps[slug] = req.body;
  await setSiteData('landing_pages', lps);
  res.json({ message: 'تم حفظ صفحة الهبوط', data: lps[slug] });
}));

app.get('/api/lp', authMiddleware, asyncHandler(async (req, res) => {
  const lps = await getSiteData('landing_pages');
  res.json(lps);
}));

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'حجم الصورة كبير جداً. الحد الأقصى 5MB.' });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err.message && err.message.includes('الامتدادات')) {
    return res.status(400).json({ error: err.message });
  }
  console.error('Server error:', err);
  res.status(500).json({ error: 'حدث خطأ في الخادم.' });
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html'));
});

app.get('/order', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'order.html'));
});

app.get('/lp/:slug', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'lp', 'template.html'));
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

process.on('unhandledRejection', (err) => { console.error('Unhandled rejection:', err.message); });
process.on('uncaughtException', (err) => { console.error('Uncaught exception:', err.message); });

async function start() {
  try {
    await migrate();
    dbAvailable = await testDbConnection();
    console.log('Database:', dbAvailable ? 'PostgreSQL connected' : 'No PostgreSQL (using file fallback)');
  } catch (e) {
    console.error('Migration warning (may be normal for non-DB env):', e.message);
  }
  app.listen(PORT, () => {
    console.log(`\n` + '='.repeat(50));
    console.log(`  BRODIHA WEAR - نظام الإدارة`);
    console.log(`  ` + '='.repeat(50));
    console.log(`  الموقع:        ${PUBLIC_URL}`);
    console.log(`  لوحة التحكم:   ${PUBLIC_URL}/admin`);
    console.log(`  ` + '-'.repeat(50));
    console.log(`  اسم المستخدم:  ${ADMIN_USERNAME}`);
    console.log(`  كلمة المرور:   ${ADMIN_PASSWORD ? '****' : 'غير معينة'}`);
    console.log(`  ` + '-'.repeat(50));
    console.log(`  قاعدة البيانات: ${dbAvailable ? 'PostgreSQL' : 'ملف JSON (محلي)'}`);
    console.log(`  إشعارات التليغرام: ${TELEGRAM_BOT_TOKEN ? 'مفعلة' : 'غير مفعلة'}`);
    console.log(`  الرابط العام:  ${PUBLIC_URL}`);
    console.log(`  ` + '='.repeat(50) + `\n`);
  });
}

start();
