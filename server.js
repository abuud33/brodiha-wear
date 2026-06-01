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
const PUBLIC_URL = process.env.PUBLIC_URL || `http://localhost:${PORT}`;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes('railway') ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

async function migrate() {
  const client = await pool.connect();
  try {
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
        customer VARCHAR(255) NOT NULL,
        phone VARCHAR(50) NOT NULL,
        wilaya VARCHAR(100) DEFAULT '',
        commune VARCHAR(255) DEFAULT '',
        size VARCHAR(10) NOT NULL,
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
    await client.query(`
      INSERT INTO site_data (key, value) VALUES ('product', '{"name":"تيشرت بولو MCA مطرز","subtitle":"أناقة المشجع الحقيقي داخل وخارج الملعب","price":3400,"oldPrice":4500,"currency":"د.ج","discount":24,"rating":5,"reviewsCount":128,"description":"قماش قطن 100% ممتاز مع شعار MCA مطرز بالكامل. مناسب للملاعب، العمل، والخرجات. متوفر ب 5 مقاسات.","stock":20,"soldCount":1247,"badge":"جديد 2026","features":["قماش قطني فاخر","شعار مطرز بإحترافية","قصّة عصرية مريحة","ألوان ثابتة","تصميم حصري","هدية مثالية"],"featureDescriptions":["نسيج قطني ممتاز 100% ناعم على البشرة، يمنحك الراحة طوال اليوم.","تطريز عالي الدقة لشعار MCA يدوم طويلاً ولا يتأثر بالغسيل.","تصميم عصري يناسب جميع الأجسام، مثالي للإرتداء اليومي والمناسبات.","ألوان لا تتلاشى بعد الغسيل بفضل تقنية الصباغة العالية الجودة.","تصميم خاص لمشجعي MCA لا تجده في أي مكان آخر في السوق.","هدية رائعة لأصدقائك وعائلتك من مشجعي النادي العريق."],"featureIcons":["cotton","embroidery","fit","colors","exclusive","gift"],"sizes":[{"name":"S","chest":"50 cm","length":"68 cm","shoulder":"43 cm"},{"name":"M","chest":"53 cm","length":"70 cm","shoulder":"45 cm"},{"name":"L","chest":"56 cm","length":"72 cm","shoulder":"47 cm"},{"name":"XL","chest":"59 cm","length":"74 cm","shoulder":"49 cm"},{"name":"XXL","chest":"62 cm","length":"76 cm","shoulder":"51 cm"}],"galleryImages":{}}')
      ON CONFLICT (key) DO NOTHING;
    `);
    await client.query(`
      INSERT INTO site_data (key, value) VALUES ('content', '{"hero":{"title":"تيشرت بولو MCA مطرز بجودة عالية","highlight":"MCA","subtitle":"أناقة المشجع الحقيقي داخل وخارج الملعب","badge":"إصدار 2026 - تشكيلة محدودة","cta":"اطلب الآن","trustItems":["Livraison 58 Wilayas","Paiement à la livraison","Qualité Premium","Broderie professionnelle"]},"whyChoose":{"sectionTitle":"ليس مجرد تيشيرت عادي","items":[{"icon":"🧵","title":"تطريز وليس طباعة","description":"الشعار مطرز بإحترافية عالية، ليس طباعة عادية تزول مع الغسيل."},{"icon":"🏗️","title":"جودة خياطة عالية","description":"خياطة متقنة تخضع لمراقبة جودة صارمة قبل الشحن."},{"icon":"🔴","title":"تصميم حصري لـ MCA","description":"تصميم خاص بمشجعي مولودية الجزائر، لا تجده في أي محل آخر."},{"icon":"📍","title":"مناسب لكل الأماكن","description":"للملعب، العمل، الخروجات، وحتى المناسبات العائلية."}]},"limitedOffer":{"badge":"عرض لفترة محدودة","title":"خصم 24% على أول طلب","subtitle":"العرض ينتهي خلال:","discountPercent":24},"faq":[{"question":"كم يستغرق التوصيل؟","answer":"مدة التوصيل من 2 إلى 5 أيام عمل حسب ولايتك. نوصل لجميع 58 ولاية مع متابعة الطلب حتى وصوله."},{"question":"كيف يتم الدفع؟","answer":"الدفع عند الاستلام (COD) - تدفع للموزع بعد استلام المنتج والتأكد من جودته. لا داعي للدفع مسبقاً."},{"question":"هل يمكن تبديل المقاس؟","answer":"نعم، نوفر خدمة تبديل المقاس مجاناً خلال 7 أيام من الاستلام. المنتج يجب أن يكون بحالته الأصلية."},{"question":"كم تكلفة التوصيل؟","answer":"تكلفة التوصيل 400 د.ج فقط لجميع الولايات."},{"question":"كيف أعرف أن المنتج أصلي؟","answer":"جميع منتجاتنا تأتي مع بطاقة ضمان وعلامة مائية للتحقق من الأصالة. التطريز الاحترافي لا يمكن تقليده."},{"question":"هل يوجد متجر فعلي؟","answer":"حالياً نبيع فقط عبر الإنترنت. هذا يسمح لنا بتقديم أسعار أقل وجودة أعلى. نوصل لكل الولايات."}],"footer":{"whatsapp":"213XXXXXXXXX","facebook":"https://facebook.com/mcapolo","instagram":"https://instagram.com/mcapolo","about":"تيشرت بولو MCA المطرز - أناقة المشجع الحقيقي. منتج جزائري 100% بجودة عالمية."}}')
      ON CONFLICT (key) DO NOTHING;
    `);
    console.log('Database migration complete');
  } finally {
    client.release();
  }
}

pool.on('error', (err) => {
  console.error('Unexpected pool error:', err.message);
});

async function getSiteData(key) {
  try {
    const result = await pool.query('SELECT value FROM site_data WHERE key = $1', [key]);
    return result.rows.length > 0 ? result.rows[0].value : {};
  } catch (e) {
    console.error('getSiteData error:', e.message);
    return {};
  }
}

async function setSiteData(key, value) {
  await pool.query(
    'INSERT INTO site_data (key, value, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (key) DO UPDATE SET value = $2::jsonb, updated_at = NOW()',
    [key, JSON.stringify(value)]
  );
}

async function getAllOrders() {
  const result = await pool.query('SELECT * FROM orders ORDER BY created_at DESC');
  return result.rows;
}

async function getOrderById(id) {
  const result = await pool.query('SELECT * FROM orders WHERE order_id = $1', [id]);
  return result.rows[0] || null;
}

async function createOrder(data) {
  const countResult = await pool.query('SELECT COUNT(*) FROM orders');
  const count = parseInt(countResult.rows[0].count);
  const orderId = 'ORD-' + String(count + 1).padStart(3, '0');
  const result = await pool.query(
    `INSERT INTO orders (order_id, customer, phone, wilaya, commune, size, quantity, price, total, status, date)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', NOW())
     RETURNING *`,
    [
      orderId,
      data.customer,
      data.phone,
      data.wilaya || '',
      data.commune || '',
      data.size,
      parseInt(data.quantity) || 1,
      parseInt(data.price) || 3400,
      (parseInt(data.quantity) || 1) * (parseInt(data.price) || 3400)
    ]
  );
  return result.rows[0];
}

async function updateOrder(id, fields) {
  const setClauses = [];
  const values = [];
  let idx = 1;
  for (const [key, value] of Object.entries(fields)) {
    if (['customer', 'phone', 'wilaya', 'commune', 'size', 'quantity', 'price', 'total', 'status', 'notes'].includes(key)) {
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
  return result.rows[0] || null;
}

async function deleteOrder(id) {
  await pool.query('DELETE FROM orders WHERE order_id = $1', [id]);
}

async function getStats() {
  const result = await pool.query(`
    SELECT
      COUNT(*)::int AS total_orders,
      COALESCE(SUM(total), 0)::int AS total_revenue,
      COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0)::int AS pending_orders,
      COALESCE(SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END), 0)::int AS confirmed_orders,
      COALESCE(SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END), 0)::int AS delivered_orders
    FROM orders
  `);
  const product = await getSiteData('product');
  return {
    totalOrders: result.rows[0].total_orders,
    totalRevenue: result.rows[0].total_revenue,
    pendingOrders: result.rows[0].pending_orders,
    confirmedOrders: result.rows[0].confirmed_orders,
    deliveredOrders: result.rows[0].delivered_orders,
    stock: product.stock || 0,
    soldCount: product.soldCount || 0,
  };
}

function sendTelegramNotification(order) {
  return new Promise((resolve) => {
    if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) { resolve(); return; }
    const adminUrl = PUBLIC_URL.replace(/\/+$/, '') + '/admin';
    const text = `🛒 طلب جديد ${order.order_id}
👤 ${order.customer}
📞 ${order.phone}
📍 ${order.wilaya}${order.commune ? ' - ' + order.commune : ''}
👕 ${order.size} | ${order.quantity} قطعة
💰 ${Number(order.total).toLocaleString()} د.ج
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
    return res.status(401).json({ error: 'الجلسة منتهية. يرجى تسجيل الدخول مرة أخرى.' });
  }
}

app.post('/api/login', loginLimiter, async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور.' });
  }
  if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' });
  }
  const token = generateToken();
  res.json({ token, message: 'تم تسجيل الدخول بنجاح' });
});

app.get('/api/verify', authMiddleware, (req, res) => {
  res.json({ valid: true, username: req.user.username });
});

app.get('/api/product', async (req, res) => {
  const data = await getSiteData('product');
  res.json(data);
});

app.put('/api/product', authMiddleware, async (req, res) => {
  const current = await getSiteData('product');
  const updated = { ...current, ...req.body };
  await setSiteData('product', updated);
  res.json({ message: 'تم حفظ المنتج بنجاح', product: updated });
});

app.get('/api/content', async (req, res) => {
  const data = await getSiteData('content');
  res.json(data);
});

app.put('/api/content', authMiddleware, async (req, res) => {
  await setSiteData('content', req.body);
  res.json({ message: 'تم حفظ المحتوى بنجاح' });
});

app.get('/api/orders', authMiddleware, async (req, res) => {
  const orders = await getAllOrders();
  const mapped = orders.map(o => ({
    id: o.order_id,
    order_id: o.order_id,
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
});

app.post('/api/orders', async (req, res) => {
  const { customer, phone, wilaya, commune, size, quantity, price } = req.body;
  if (!customer || !phone || !wilaya || !size) {
    return res.status(400).json({ error: 'يرجى ملء جميع الحقول المطلوبة.' });
  }
  try {
    const order = await createOrder({ customer, phone, wilaya, commune, size, quantity, price });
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
  } catch (e) {
    console.error('Create order error:', e.message);
    res.status(500).json({ error: 'حدث خطأ في حفظ الطلب. يرجى المحاولة مرة أخرى.' });
  }
});

app.put('/api/orders/:id', authMiddleware, async (req, res) => {
  const order = await updateOrder(req.params.id, req.body);
  if (!order) return res.status(404).json({ error: 'الطلب غير موجود.' });
  res.json({ message: 'تم تحديث الطلب', order: { id: order.order_id, ...order } });
});

app.delete('/api/orders/:id', authMiddleware, async (req, res) => {
  await deleteOrder(req.params.id);
  res.json({ message: 'تم حذف الطلب' });
});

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
]), async (req, res) => {
  const product = await getSiteData('product');
  const gallery = product.galleryImages || {};
  const urls = {};
  ['front', 'back', 'detail', 'model'].forEach(key => {
    if (req.files && req.files[key] && req.files[key][0]) {
      const url = '/uploads/' + req.files[key][0].filename;
      gallery[key] = url;
      urls[key] = url;
    }
  });
  product.galleryImages = gallery;
  await setSiteData('product', product);
  res.json({ message: 'تم تحديث صور المعرض', urls });
});

app.delete('/api/upload/:filename', authMiddleware, (req, res) => {
  const filePath = path.join(uploadsDir, req.params.filename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    res.json({ message: 'تم حذف الصورة' });
  } else {
    res.status(404).json({ error: 'الملف غير موجود' });
  }
});

app.get('/api/stats', authMiddleware, async (req, res) => {
  try {
    const stats = await getStats();
    res.json(stats);
  } catch (e) {
    console.error('Stats error:', e.message);
    res.json({ totalOrders: 0, totalRevenue: 0, pendingOrders: 0, confirmedOrders: 0, deliveredOrders: 0, stock: 0, soldCount: 0 });
  }
});

app.get('/api/public/site-data', async (req, res) => {
  const product = await getSiteData('product');
  const content = await getSiteData('content');
  res.json({ product, content });
});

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
  console.error(err);
  res.status(500).json({ error: 'حدث خطأ في الخادم.' });
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html'));
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

async function start() {
  try {
    await migrate();
  } catch (e) {
    console.error('Migration warning (may be normal for non-DB env):', e.message);
  }
  app.listen(PORT, () => {
    console.log(`\n` + '='.repeat(50));
    console.log(`  MCA Polo - نظام الإدارة`);
    console.log(`  ` + '='.repeat(50));
    console.log(`  الموقع:        ${PUBLIC_URL}`);
    console.log(`  لوحة التحكم:   ${PUBLIC_URL}/admin`);
    console.log(`  ` + '-'.repeat(50));
    console.log(`  اسم المستخدم:  ${ADMIN_USERNAME}`);
    console.log(`  كلمة المرور:   ${ADMIN_PASSWORD ? '****' : 'غير معينة'}`);
    console.log(`  ` + '-'.repeat(50));
    console.log(`  قاعدة البيانات: ${process.env.DATABASE_URL ? 'PostgreSQL' : 'غير متصلة'}`);
    console.log(`  إشعارات التليغرام: ${TELEGRAM_BOT_TOKEN ? 'مفعلة' : 'غير مفعلة'}`);
    console.log(`  ` + '='.repeat(50) + `\n`);
  });
}

start();
