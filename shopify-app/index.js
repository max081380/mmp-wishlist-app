import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3001);
const SHOPIFY_API_SECRET = process.env.SHOPIFY_API_SECRET || '';
const DATA_FILE = process.env.DATA_FILE
  ? path.resolve(__dirname, process.env.DATA_FILE)
  : path.resolve(__dirname, '../data/wishlist.json');

if (!SHOPIFY_API_SECRET) {
  console.warn('[WARN] SHOPIFY_API_SECRET fehlt. Proxy-Validierung wird fehlschlagen.');
}

ensureDataFile();

const app = express();
app.use(express.json({ limit: '200kb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));

app.get('/apps/wishlist/get', verifyProxySignature, (req, res) => {
  const customerId = getCustomerId(req);
  if (!customerId) return res.status(401).json({ error: 'not_logged_in', items: [] });

  const data = readData();
  const items = data[customerId] || [];
  return res.json({ items });
});

app.post('/apps/wishlist/add', verifyProxySignature, (req, res) => {
  const customerId = getCustomerId(req);
  if (!customerId) return res.status(401).json({ error: 'not_logged_in', items: [] });

  const payload = sanitizeItem(req.body || {});
  if (!payload?.id) return res.status(400).json({ error: 'invalid_payload', items: [] });

  const data = readData();
  const current = Array.isArray(data[customerId]) ? data[customerId] : [];
  const next = [payload, ...current.filter((item) => String(item.id) !== String(payload.id))].slice(0, 500);
  data[customerId] = next;
  writeData(data);

  return res.json({ items: next });
});

app.post('/apps/wishlist/remove', verifyProxySignature, (req, res) => {
  const customerId = getCustomerId(req);
  if (!customerId) return res.status(401).json({ error: 'not_logged_in', items: [] });

  const productId = String(req.body?.id || '').trim();
  if (!productId) return res.status(400).json({ error: 'missing_id', items: [] });

  const data = readData();
  const current = Array.isArray(data[customerId]) ? data[customerId] : [];
  const next = current.filter((item) => String(item.id) !== productId);
  data[customerId] = next;
  writeData(data);

  return res.json({ items: next });
});

app.listen(PORT, () => {
  console.log(`[wishlist-app] läuft auf http://localhost:${PORT}`);
});

function verifyProxySignature(req, res, next) {
  const query = { ...req.query };
  const signature = String(query.signature || '');
  delete query.signature;

  const shop = String(query.shop || '');
  if (!shop || !signature || !SHOPIFY_API_SECRET) {
    return res.status(401).json({ error: 'invalid_proxy_signature' });
  }

  const sorted = Object.keys(query)
    .sort()
    .map((key) => `${key}=${Array.isArray(query[key]) ? query[key].join(',') : query[key]}`)
    .join('');

  const digest = crypto
    .createHmac('sha256', SHOPIFY_API_SECRET)
    .update(sorted, 'utf8')
    .digest('hex');

  if (!safeCompare(digest, signature)) {
    return res.status(401).json({ error: 'invalid_proxy_signature' });
  }

  return next();
}

function safeCompare(a, b) {
  const aBuf = Buffer.from(String(a));
  const bBuf = Buffer.from(String(b));
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function getCustomerId(req) {
  const fromQuery = String(req.query.logged_in_customer_id || '').trim();
  const fromHeader = String(req.get('x-shopify-customer-id') || '').trim();
  return fromQuery || fromHeader || '';
}

function sanitizeItem(raw) {
  const id = String(raw.id || '').trim();
  if (!id) return null;

  return {
    id,
    handle: String(raw.handle || '').trim(),
    title: String(raw.title || '').trim(),
    url: String(raw.url || '').trim(),
    image: String(raw.image || '').trim(),
    price: String(raw.price || '').trim(),
    addedAt: String(raw.addedAt || new Date().toISOString())
  };
}

function ensureDataFile() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '{}', 'utf8');
}

function readData() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_err) {
    return {};
  }
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}
