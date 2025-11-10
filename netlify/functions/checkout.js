const stripeLib = require('stripe');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || '';
  if (!STRIPE_SECRET_KEY) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Stripe not configured' }) };
  }
  const stripe = stripeLib(STRIPE_SECRET_KEY);

  let payload = {};
  try {
    payload = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid JSON' }) };
  }

  const MINIMUM_ORDER_UNITS = parseInt(process.env.MINIMUM_ORDER_UNITS || '6', 10);
  const { customer = {}, cart = [] } = payload;
  const totalUnits = Array.isArray(cart) ? cart.reduce((sum, item) => sum + (item.quantity || 0), 0) : 0;
  if (totalUnits < MINIMUM_ORDER_UNITS) {
    return { statusCode: 400, body: JSON.stringify({ error: `Minimum ${MINIMUM_ORDER_UNITS} items required` }) };
  }

  // Product catalog mirror (must match frontend IDs/prices)
  const products = [
    { id: 1, title: 'Classic A4 - Tiger', price: 70 },
    { id: 2, title: 'Classic A4 - Lotus', price: 70 },
    { id: 3, title: 'Classic A4 - Peacock', price: 70 },
    { id: 4, title: 'Classic A4 - Hockey', price: 70 },
    { id: 5, title: 'Premium A4 - Mumbai', price: 50 },
    { id: 6, title: 'Premium A4 - Delhi', price: 50 },
    { id: 7, title: 'Premium A4 - Kolkata', price: 50 },
    { id: 8, title: 'Premium A4 - Ahmedabad', price: 50 },
  ];

  const line_items = (cart || []).map((item) => {
    const product = products.find((p) => String(p.id) === String(item.id)) || {};
    const name = `${product.title || 'Notebook'} - ${item.type || 'ruled'}`;
    const unit_amount = Math.round((product.price || 0) * 100);
    return {
      price_data: {
        currency: 'inr',
        product_data: { name },
        unit_amount,
      },
      quantity: item.quantity || 1,
    };
  });

  // Derive site URL if PUBLIC_URL not set
  const origin = process.env.PUBLIC_URL || `${event.headers['x-forwarded-proto'] || 'https'}://${event.headers.host}`;

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items,
      success_url: `${origin}/?status=success`,
      cancel_url: `${origin}/?status=cancel`,
      shipping_address_collection: { allowed_countries: ['IN'] },
      metadata: {
        fullName: customer.fullName || '',
        address: customer.address || '',
        phone: customer.phone || '',
      },
    });
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: session.url }),
    };
  } catch (err) {
    console.error('Stripe error:', err);
    return { statusCode: 500, body: JSON.stringify({ error: 'Failed to create checkout session' }) };
  }
};