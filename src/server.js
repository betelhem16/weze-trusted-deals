const express = require('express');
const path = require('node:path');
const { applyTransition, generateOtp, verifyOtp, canOpenDispute } = require('./escrow');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

const otpStore = new Map();
const users = [];
const transactions = [];
const disputes = [];
const eventLog = [];

const seedProducts = [
  {
    id: 'prod_iphone_13',
    merchant_id: 'm_seed_1',
    title: 'iPhone 13 128GB',
    description: 'Unlocked, excellent cosmetic condition, battery health at 92%, original box included.',
    price: 24900,
    condition: 'Excellent',
    seal_status: 'sealed',
    imei: '356432108765432',
    image: '/assets/iphone-13.svg',
    photos: ['/assets/iphone-13.svg'],
    status: 'live',
    rating: 4.9,
    badge: 'Top seller',
    stock: '1 unit',
    aiVerdict: 'Verified genuine device',
    authenticityScore: 98,
    verificationStatus: 'real',
    qrCode: 'WEZE-VERIFY-IPH13-001',
    created_at: new Date().toISOString()
  },
  {
    id: 'prod_samsung_s23',
    merchant_id: 'm_seed_2',
    title: 'Samsung Galaxy S23',
    description: 'Pristine display, fast charging, verified IMEI, no screen damage, full setup ready.',
    price: 26800,
    condition: 'Like new',
    seal_status: 'sealed',
    imei: '358200001234567',
    image: '/assets/samsung-s23.svg',
    photos: ['/assets/samsung-s23.svg'],
    status: 'live',
    rating: 4.8,
    badge: 'Verified',
    stock: '2 units',
    aiVerdict: 'Verified genuine device',
    authenticityScore: 96,
    verificationStatus: 'real',
    qrCode: 'WEZE-VERIFY-S23-001',
    created_at: new Date().toISOString()
  },
  {
    id: 'prod_pixel_8',
    merchant_id: 'm_seed_3',
    title: 'Google Pixel 8',
    description: 'Freshly checked at hub, dual camera crisp, battery health 95%, no cosmetic defects.',
    price: 23100,
    condition: 'Very good',
    seal_status: 'unsealed',
    imei: '352001234567890',
    image: '/assets/pixel-8.svg',
    photos: ['/assets/pixel-8.svg'],
    status: 'live',
    rating: 4.7,
    badge: 'Best value',
    stock: '3 units',
    aiVerdict: 'High confidence genuine',
    authenticityScore: 94,
    verificationStatus: 'real',
    qrCode: 'WEZE-VERIFY-PIX8-001',
    created_at: new Date().toISOString()
  },
  {
    id: 'prod_iphone_12',
    merchant_id: 'm_seed_4',
    title: 'iPhone 12 Pro',
    description: 'Refurbished premium choice for buyers wanting flagship power without the flagship price.',
    price: 22400,
    condition: 'Good',
    seal_status: 'unsealed',
    imei: '356500001234567',
    image: '/assets/iphone-12.svg',
    photos: ['/assets/iphone-12.svg'],
    status: 'live',
    rating: 4.6,
    badge: 'Popular',
    stock: '4 units',
    aiVerdict: 'Authenticity check passed',
    authenticityScore: 92,
    verificationStatus: 'real',
    qrCode: 'WEZE-VERIFY-I12P-001',
    created_at: new Date().toISOString()
  },
  {
    id: 'prod_samsung_a54',
    merchant_id: 'm_seed_5',
    title: 'Samsung A54 5G',
    description: 'Reliable daily driver with AMOLED display, clean IMEI, battery above 90%.',
    price: 15900,
    condition: 'Very good',
    seal_status: 'sealed',
    imei: '357123456789012',
    image: '/assets/samsung-a54.svg',
    photos: ['/assets/samsung-a54.svg'],
    status: 'live',
    rating: 4.5,
    badge: 'Budget pick',
    stock: '5 units',
    aiVerdict: 'Likely genuine, review recommended',
    authenticityScore: 89,
    verificationStatus: 'review',
    qrCode: 'WEZE-VERIFY-A54-001',
    created_at: new Date().toISOString()
  },
  {
    id: 'prod_iphone_11',
    merchant_id: 'm_seed_6',
    title: 'iPhone 11 64GB',
    description: 'Great value for buyers who want Apple performance and a trusted trade-in route.',
    price: 17600,
    condition: 'Good',
    seal_status: 'unsealed',
    imei: '355200009876543',
    image: '/assets/iphone-11.svg',
    photos: ['/assets/iphone-11.svg'],
    status: 'live',
    rating: 4.4,
    badge: 'Entry level',
    stock: '6 units',
    aiVerdict: 'Authenticity check passed',
    authenticityScore: 91,
    verificationStatus: 'real',
    qrCode: 'WEZE-VERIFY-I11-001',
    created_at: new Date().toISOString()
  }
];

const seedMerchants = [
  {
    id: 'm_seed_1',
    name: 'Abebe Electronics',
    phone: '+251911000111',
    nationalId: 'ET-1012345678',
    tin: 'TIN-ET-1001',
    shopName: 'Abebe Electronics',
    shopLocation: 'Bole Road, Addis Ababa',
    status: 'approved'
  },
  {
    id: 'm_seed_2',
    name: 'Selam Phone Hub',
    phone: '+251911010202',
    nationalId: 'ET-1012345679',
    tin: 'TIN-ET-1002',
    shopName: 'Selam Phone Hub',
    shopLocation: 'Kazanchis Market',
    status: 'pending'
  }
];

const listings = [...seedProducts];
const merchants = [...seedMerchants];

function addEvent(transactionId, eventType, actorId, note, photoUrl) {
  const entry = {
    id: `evt_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`,
    transaction_id: transactionId,
    event_type: eventType,
    actor_id: actorId || 'system',
    note,
    photo_url: photoUrl || null,
    timestamp: new Date().toISOString()
  };

  eventLog.push(entry);
  return entry;
}

function getUserByPhone(phone) {
  return users.find((user) => user.phone === phone);
}

function getTransactionById(id) {
  return transactions.find((tx) => tx.id === id);
}

function getListingById(id) {
  return listings.find((listing) => listing.id === id);
}

function createUser(payload) {
  const id = `usr_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
  const user = {
    id,
    role: payload.role,
    name: payload.name,
    phone: payload.phone,
    verified_at: payload.verified_at || null,
    created_at: new Date().toISOString(),
    approved: payload.role !== 'merchant'
  };

  users.push(user);
  if (payload.role === 'merchant') {
    merchants.push({
      id: `m_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`,
      user_id: user.id,
      shop_name: payload.shop_name || 'Pilot Merchant',
      shop_location: payload.shop_location || 'Addis Ababa',
      vetted_status: false,
      strikes_count: 0,
      approved: false
    });
  }

  return user;
}

function createListing(payload) {
  const listing = {
    id: `lst_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`,
    merchant_id: payload.merchant_id,
    title: payload.title,
    description: payload.description || 'Verified phone listing from a vetted merchant.',
    price: Number(payload.price || 0),
    condition: payload.condition,
    seal_status: payload.seal_status,
    imei: payload.imei,
    photos: payload.photos || [],
    status: payload.status || 'pending_approval',
    badge: payload.badge || 'New listing',
    stock: payload.stock || '1 unit',
    rating: Number(payload.rating || 4.7),
    created_at: new Date().toISOString()
  };

  listings.push(listing);
  return listing;
}

function createTransaction(payload) {
  const id = `txn_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
  const tx = {
    id,
    buyer_id: payload.buyer_id,
    merchant_id: payload.merchant_id,
    listing_id: payload.listing_id,
    amount: Number(payload.amount || 0),
    status: 'pending_payment',
    seal_status: payload.seal_status,
    otp_hash: null,
    evidence: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    released_at: null,
    refunded_at: null,
    holdback_window_hours: 48
  };

  transactions.push(tx);
  addEvent(tx.id, 'created', payload.buyer_id, 'Transaction created by buyer', null);
  return tx;
}

app.get('/health', (req, res) => {
  res.json({ ok: true, app: 'WEZE pilot MVP', status: 'running' });
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, app: 'WEZE pilot MVP', status: 'running' });
});

app.get('/api/products', (req, res) => {
  res.json(listings.filter((item) => item.status === 'live'));
});

app.get('/api/admin/dashboard', (req, res) => {
  const pendingMerchants = merchants.filter((merchant) => merchant.status === 'pending').length;
  const approvedMerchants = merchants.filter((merchant) => merchant.status === 'approved').length;
  const verifiedDevices = listings.filter((item) => item.verificationStatus === 'real').length;

  res.json({
    totalVolume: listings.reduce((sum, item) => sum + Number(item.price || 0), 0),
    pendingMerchants,
    approvedMerchants,
    verifiedDevices,
    flaggedDevices: listings.filter((item) => item.verificationStatus === 'review').length,
    merchants,
    listings: listings.map((item) => ({
      id: item.id,
      title: item.title,
      aiVerdict: item.aiVerdict,
      authenticityScore: item.authenticityScore,
      verificationStatus: item.verificationStatus,
      price: item.price
    }))
  });
});

app.post('/api/merchants/register', (req, res) => {
  const { name, phone, nationalId, tin, shopName, shopLocation } = req.body || {};

  if (!name || !phone || !nationalId || !tin) {
    return res.status(400).json({ error: 'name, phone, nationalId and tin are required' });
  }

  const merchant = {
    id: `m_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`,
    name,
    phone,
    nationalId,
    tin,
    shopName: shopName || name,
    shopLocation: shopLocation || 'Addis Ababa',
    status: 'pending'
  };

  merchants.push(merchant);
  res.status(201).json({ message: 'Merchant submitted for verification', merchant });
});

app.post('/api/checkout', async (req, res) => {
  const { cart = [] } = req.body || {};

  if (!Array.isArray(cart) || cart.length === 0) {
    return res.status(400).json({ error: 'Cart is empty' });
  }

  const created = [];
  for (const item of cart) {
    const product = listings.find((listing) => listing.id === item.id);
    if (!product) continue;

    const tx = createTransaction({
      buyer_id: item.buyer_id || 'buyer_demo_001',
      merchant_id: product.merchant_id,
      listing_id: product.id,
      amount: product.price,
      seal_status: product.seal_status
    });

    created.push({
      transaction: tx,
      product: product.title,
      aiVerdict: product.aiVerdict,
      authenticityScore: product.authenticityScore
    });
  }

  res.status(201).json({ message: 'Checkout processed under escrow', created });
});

app.get('/api/demo', (req, res) => {
  res.json({
    app: 'WEZE pilot MVP',
    modules: ['Auth', 'Listings', 'Escrow', 'Hub inspection', 'OTP delivery', 'Disputes', 'Reconciliation'],
    stateMachine: ['pending_payment', 'held', 'hub_passed', 'hub_failed', 'released', 'disputed', 'refunded', 'paid_out']
  });
});

app.post('/auth/signup', (req, res) => {
  const { name, phone, role, shop_name, shop_location } = req.body || {};

  if (!name || !phone || !role) {
    return res.status(400).json({ error: 'name, phone and role are required' });
  }

  if (getUserByPhone(phone)) {
    return res.status(409).json({ error: 'User already exists for this phone number' });
  }

  const user = createUser({ name, phone, role, shop_name, shop_location });
  const otp = generateOtp();
  otpStore.set(phone, otp.code);

  res.status(201).json({
    message: 'User created. OTP sent for verification.',
    user,
    otp: { code: otp.code, hash: otp.hash }
  });
});

app.post('/auth/verify-otp', (req, res) => {
  const { phone, code } = req.body || {};
  const user = getUserByPhone(phone);

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const expected = otpStore.get(phone);
  if (!expected || String(code) !== String(expected)) {
    return res.status(400).json({ error: 'Invalid OTP code' });
  }

  user.verified_at = new Date().toISOString();
  otpStore.delete(phone);

  res.json({ ok: true, user });
});

app.post('/listings', (req, res) => {
  const payload = req.body || {};

  if (!payload.merchant_id || !payload.title || !payload.imei) {
    return res.status(400).json({ error: 'merchant_id, title, and imei are required' });
  }

  const listing = createListing(payload);
  addEvent(null, 'listing_created', payload.merchant_id, `Listing ${listing.id} submitted for approval`, null);
  res.status(201).json(listing);
});

app.get('/listings', (req, res) => {
  res.json(listings);
});

app.get('/listings/:id', (req, res) => {
  const listing = getListingById(req.params.id);
  if (!listing) {
    return res.status(404).json({ error: 'Listing not found' });
  }

  res.json(listing);
});

app.patch('/listings/:id/approve', (req, res) => {
  const listing = getListingById(req.params.id);
  if (!listing) {
    return res.status(404).json({ error: 'Listing not found' });
  }

  listing.status = 'live';
  listing.approved_at = new Date().toISOString();
  addEvent(null, 'listing_approved', req.body?.admin_id || 'admin', `Listing ${listing.id} approved`, null);
  res.json(listing);
});

app.post('/transactions', (req, res) => {
  const payload = req.body || {};

  if (!payload.buyer_id || !payload.merchant_id || !payload.listing_id || !payload.amount) {
    return res.status(400).json({ error: 'buyer_id, merchant_id, listing_id and amount are required' });
  }

  const listing = getListingById(payload.listing_id);
  if (!listing || listing.status !== 'live') {
    return res.status(400).json({ error: 'Listing must be live before purchase' });
  }

  const tx = createTransaction(payload);
  res.status(201).json(tx);
});

app.patch('/transactions/:id/mark-held', (req, res) => {
  const tx = getTransactionById(req.params.id);
  if (!tx) {
    return res.status(404).json({ error: 'Transaction not found' });
  }

  try {
    const updated = applyTransition(tx, 'held');
    transactions.splice(transactions.indexOf(tx), 1, updated);
    addEvent(updated.id, 'payment_confirmed', req.body?.actor_id || 'system', 'Buyer payment confirmed and funds placed into escrow.', null);
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.patch('/transactions/:id/hub-check', (req, res) => {
  const tx = getTransactionById(req.params.id);
  if (!tx) {
    return res.status(404).json({ error: 'Transaction not found' });
  }

  const targetStatus = req.body?.status;
  if (!['hub_passed', 'hub_failed'].includes(targetStatus)) {
    return res.status(400).json({ error: 'status must be hub_passed or hub_failed' });
  }

  try {
    const updated = applyTransition(tx, targetStatus, { evidence: req.body?.evidence || [] });
    transactions.splice(transactions.indexOf(tx), 1, updated);
    addEvent(updated.id, targetStatus, req.body?.actor_id || 'hub_inspector', `Inspection result recorded: ${targetStatus}`, req.body?.evidence?.[0] || null);
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.patch('/transactions/:id/refund', (req, res) => {
  const tx = getTransactionById(req.params.id);
  if (!tx) {
    return res.status(404).json({ error: 'Transaction not found' });
  }

  try {
    const updated = applyTransition(tx, 'refunded');
    transactions.splice(transactions.indexOf(tx), 1, updated);
    addEvent(updated.id, 'refunded', req.body?.actor_id || 'system', 'Funds refunded to buyer after hub failure.', null);
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/transactions/:id/generate-otp', (req, res) => {
  const tx = getTransactionById(req.params.id);
  if (!tx) {
    return res.status(404).json({ error: 'Transaction not found' });
  }

  if (tx.status !== 'hub_passed') {
    return res.status(400).json({ error: 'OTP can be generated only after hub pass' });
  }

  const opt = generateOtp();
  tx.otp_hash = opt.hash;
  tx.otp_generated_at = new Date().toISOString();
  transactions.splice(transactions.indexOf(tx), 1, tx);
  addEvent(tx.id, 'otp_generated', req.body?.actor_id || 'system', 'Delivery OTP generated and sent to buyer.', null);

  res.json({ transaction_id: tx.id, otp: { code: opt.code, hash: opt.hash } });
});

app.post('/transactions/:id/verify-otp', (req, res) => {
  const tx = getTransactionById(req.params.id);
  if (!tx) {
    return res.status(404).json({ error: 'Transaction not found' });
  }

  const submittedOtp = req.body?.otp;
  if (!submittedOtp) {
    return res.status(400).json({ error: 'otp is required' });
  }

  if (!verifyOtp(submittedOtp, tx.otp_hash)) {
    return res.status(400).json({ error: 'OTP verification failed' });
  }

  try {
    const updated = applyTransition(tx, 'released', { otp: submittedOtp, evidence: req.body?.evidence || [] });
    transactions.splice(transactions.indexOf(tx), 1, updated);
    addEvent(updated.id, 'released', req.body?.actor_id || 'system', 'Buyer confirmed delivery and OTP release triggered.', req.body?.evidence?.[0] || null);
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/transactions/:id/dispute', (req, res) => {
  const tx = getTransactionById(req.params.id);
  if (!tx) {
    return res.status(404).json({ error: 'Transaction not found' });
  }

  if (!canOpenDispute(tx, Date.now())) {
    return res.status(400).json({ error: 'Disputes are only allowed within the 48-hour holdback window' });
  }

  const dispute = {
    id: `dis_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`,
    transaction_id: tx.id,
    opened_by: req.body?.opened_by || tx.buyer_id,
    evidence_photos: req.body?.evidence || [],
    status: 'open',
    resolution_note: null,
    resolved_at: null,
    created_at: new Date().toISOString()
  };

  disputes.push(dispute);
  const updated = applyTransition(tx, 'disputed');
  transactions.splice(transactions.indexOf(tx), 1, updated);
  addEvent(updated.id, 'disputed', dispute.opened_by, 'Buyer opened a dispute within the holdback window.', dispute.evidence_photos[0] || null);
  res.status(201).json(dispute);
});

app.patch('/disputes/:id/resolve', (req, res) => {
  const dispute = disputes.find((item) => item.id === req.params.id);
  if (!dispute) {
    return res.status(404).json({ error: 'Dispute not found' });
  }

  dispute.status = 'resolved';
  dispute.resolution_note = req.body?.resolution_note || 'Resolved by admin';
  dispute.resolved_at = new Date().toISOString();

  const tx = getTransactionById(dispute.transaction_id);
  if (tx) {
    const finalStatus = req.body?.release_remainder ? 'paid_out' : 'refunded';
    const advanced = applyTransition(tx, finalStatus);
    transactions.splice(transactions.indexOf(tx), 1, advanced);
    addEvent(advanced.id, 'dispute_resolved', req.body?.admin_id || 'admin', dispute.resolution_note, null);
  }

  res.json(dispute);
});

app.get('/admin/reconciliation', (req, res) => {
  const expectedHeld = transactions
    .filter((tx) => ['held', 'hub_passed'].includes(tx.status))
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const actualBalance = Number(req.query.actual_balance || 0);
  const discrepancy = actualBalance - expectedHeld;

  res.json({
    total_held_or_hub_passed: expectedHeld,
    actual_balance: actualBalance,
    discrepancy,
    status: Math.abs(discrepancy) < 1 ? 'balanced' : 'review_required',
    transactions: transactions.filter((tx) => ['held', 'hub_passed'].includes(tx.status))
  });
});

app.post('/support/telegram', (req, res) => {
  const { transaction_id, actor_id, message } = req.body || {};

  if (!transaction_id || !message) {
    return res.status(400).json({ error: 'transaction_id and message are required' });
  }

  const entry = {
    id: `support_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`,
    transaction_id,
    actor_id: actor_id || 'support_bot',
    message,
    created_at: new Date().toISOString()
  };

  addEvent(transaction_id, 'support_ticket', entry.actor_id, message, null);
  res.status(201).json(entry);
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`WEZE MVP running on http://localhost:${PORT}`);
  });
}

module.exports = app;
