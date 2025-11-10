require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');
const nodemailer = require('nodemailer');

const app = express();

const PORT = parseInt(process.env.PORT || '5000', 10);
const PUBLIC_URL = process.env.PUBLIC_URL || `http://localhost:${PORT}`;
const CORS_ORIGIN = process.env.CORS_ORIGIN || PUBLIC_URL;
const MINIMUM_ORDER_UNITS = parseInt(process.env.MINIMUM_ORDER_UNITS || '6', 10);

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || '';
const stripe = STRIPE_SECRET_KEY ? require('stripe')(STRIPE_SECRET_KEY) : null;

app.use(helmet());
app.use(express.json());
app.use(
  cors({
    origin: CORS_ORIGIN,
    credentials: true,
  })
);

// Serve static frontend from this folder
app.use(express.static(path.join(__dirname)));

// Sample products (same shape as frontend)
const products = [
  { id: 1, title: 'Classic A4 - Tiger', price: 70, description: '140 pages, ruled, blank, premium paper quality.', imageSrc: 'tiger.jpg', badge: 'National Animal', badgeColor: 'bg-orange-500' },
  { id: 2, title: 'Classic A4 - Lotus', price: 70, description: '140 pages, ruled, blank, premium paper quality.', imageSrc: 'lotus.jpg', badge: 'National Flower', badgeColor: 'bg-pink-500' },
  { id: 3, title: 'Classic A4 - Peacock', price: 70, description: '140 pages, ruled, blank, premium paper quality.', imageSrc: 'peacock.jpg', badge: 'National Bird', badgeColor: 'bg-green-500' },
  { id: 4, title: 'Classic A4 - Hockey', price: 70, description: '140 pages, ruled, blank, premium paper quality.', imageSrc: 'hockey.jpg', badge: 'National Sport', badgeColor: 'bg-blue-500' },
  { id: 5, title: 'Premium A4 - Mumbai', price: 50, description: '104 pages, ruled, blank, for modern thinkers.', imageSrc: 'mumbai.jpg', badge: 'City Series', badgeColor: 'bg-slate-700' },
  { id: 6, title: 'Premium A4 - Delhi', price: 50, description: '104 pages, ruled, blank, for modern thinkers.', imageSrc: 'delhi.jpg', badge: 'City Series', badgeColor: 'bg-slate-700' },
  { id: 7, title: 'Premium A4 - Kolkata', price: 50, description: '104 pages, ruled, blank, for modern thinkers.', imageSrc: 'kolkata.jpg', badge: 'City Series', badgeColor: 'bg-slate-700' },
  { id: 8, title: 'Premium A4 - Ahmedabad', price: 50, description: '104 pages, ruled, blank, for modern thinkers.', imageSrc: 'ahmedabad.jpg', badge: 'City Series', badgeColor: 'bg-slate-700' },
];

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Products
app.get('/api/products', (req, res) => {
  res.json({ products });
});

// Contact (optional SMTP email)
let mailTransport = null;
if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  mailTransport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

app.post('/api/contact', async (req, res) => {
  const { name = '', email = '', message = '' } = req.body || {};
  if (!name.trim() || !email.trim() || !message.trim()) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  if (!mailTransport) {
    // Accept even when SMTP is not configured
    return res.json({ ok: true, info: 'Message accepted (email sending not configured)' });
  }

  try {
    const info = await mailTransport.sendMail({
      from: process.env.EMAIL_FROM || process.env.SMTP_USER,
      to: process.env.EMAIL_TO || process.env.SMTP_USER,
      subject: `New Contact Message from ${name}`,
      replyTo: email,
      text: message,
    });
    res.json({ ok: true, messageId: info.messageId });
  } catch (err) {
    console.error('SMTP error:', err);
    res.status(500).json({ error: 'Failed to send email' });
  }
});

// Newsletter subscriptions saved to a JSON file
const newsletterFile = path.join(__dirname, 'newsletter.json');

function readNewsletterList() {
  try {
    if (!fs.existsSync(newsletterFile)) return [];
    const raw = fs.readFileSync(newsletterFile, 'utf8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function writeNewsletterList(list) {
  try {
    fs.writeFileSync(newsletterFile, JSON.stringify(list, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to write newsletter list:', err);
  }
}

app.post('/api/newsletter', (req, res) => {
  const { email = '' } = req.body || {};
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !trimmed.includes('@')) {
    return res.status(400).json({ error: 'Invalid email' });
  }
  const list = readNewsletterList();
  if (!list.includes(trimmed)) {
    list.push(trimmed);
    writeNewsletterList(list);
  }
  res.json({ ok: true });
});

// Stripe Checkout
app.post('/api/checkout', async (req, res) => {
  if (!stripe) {
    return res.status(400).json({ error: 'Stripe not configured' });
  }
  const { customer = {}, cart = [] } = req.body || {};
  const totalUnits = Array.isArray(cart) ? cart.reduce((sum, item) => sum + (item.quantity || 0), 0) : 0;

  if (totalUnits < MINIMUM_ORDER_UNITS) {
    return res.status(400).json({ error: `Minimum ${MINIMUM_ORDER_UNITS} items required` });
  }

  const line_items = (cart || []).map((item) => {
    const product = products.find((p) => String(p.id) === String(item.id)) || {};
    const name = `${product.title || 'Notebook'} - ${item.type || 'ruled'}`;
    const unit_amount = Math.round((product.price || 0) * 100); // INR in paise
    return {
      price_data: {
        currency: 'inr',
        product_data: { name },
        unit_amount,
      },
      quantity: item.quantity || 1,
    };
  });

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items,
      success_url: `${PUBLIC_URL}/?status=success`,
      cancel_url: `${PUBLIC_URL}/?status=cancel`,
      shipping_address_collection: { allowed_countries: ['IN'] },
      metadata: {
        fullName: customer.fullName || '',
        address: customer.address || '',
        phone: customer.phone || '',
      },
    });
    res.json({ url: session.url });
  } catch (err) {
    console.error('Stripe error:', err);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
});

// Fallback to index.html for any non-API route (single-page flow)
app.get(/^(?!\/api).*/, (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running at ${PUBLIC_URL}`);
});