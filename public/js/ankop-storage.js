/**
 * public/js/ankop-storage.js
 * Ankop PH — Offline LocalStorage Data & Storage Engine
 */

(function (window) {
  'use strict';

  // Helper for password hashing using Web Crypto SHA-256
  async function hashPassword(password) {
    if (!password) return '';
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // Pre-hashed 'password123' SHA-256 digest
  const DEFAULT_HASH = 'ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f';

  // Initial Seed Categories — Multi-Brand Apparel & Fashion Marketplace
  const SEED_CATEGORIES = [
    { id: 1, name: 'Tops & Tees', slug: 'tops-tees', icon_emoji: '👕' },
    { id: 2, name: 'Outerwear & Hoodies', slug: 'outerwear-hoodies', icon_emoji: '🧥' },
    { id: 3, name: 'Pants & Denim', slug: 'pants-denim', icon_emoji: '👖' },
    { id: 4, name: 'Dresses & Skirts', slug: 'dresses-skirts', icon_emoji: '👗' },
    { id: 5, name: 'Filipiniana & Fusion', slug: 'filipiniana-fusion', icon_emoji: '👘' },
    { id: 6, name: 'Activewear & Basics', slug: 'activewear-basics', icon_emoji: '🎽' }
  ];

  // Initial Seed Products — Multi-Brand Clothing Marketplace
  const SEED_PRODUCTS = [
    {
      id: 1,
      variant_id: 101,
      seller_id: 2,
      category_id: 2,
      category_slug: 'outerwear-hoodies',
      title: 'Heavyweight Oversized Hoodie — Charcoal',
      brand_name: 'Highminds Streetwear',
      description: 'Crafted from 400GSM heavy cotton fleece. Drop-shoulder relaxed fit with custom metal aglets.',
      price: 2200,
      base_price: 2200,
      original_price: 2800,
      stock_qty: 15,
      stock_count: 15,
      sold_count: 342,
      rating: 4.9,
      size: 'L',
      color: 'Charcoal',
      image_url: 'https://images.unsplash.com/photo-1556821840-3a63f15732ce?w=500'
    },
    {
      id: 2,
      variant_id: 201,
      seller_id: 2,
      category_id: 1,
      category_slug: 'tops-tees',
      title: 'Vintage Washed Graphic Boxy Tee',
      brand_name: 'Solstice Apparel Co.',
      description: '240GSM combed cotton with hand-screenprinted vintage artwork. Boxy fit with reinforced ribbed collar.',
      price: 1250,
      base_price: 1250,
      original_price: 1500,
      stock_qty: 24,
      stock_count: 24,
      sold_count: 512,
      rating: 4.8,
      size: 'M',
      color: 'Acid Wash Black',
      image_url: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500'
    },
    {
      id: 3,
      variant_id: 301,
      seller_id: 4,
      category_id: 5,
      category_slug: 'filipiniana-fusion',
      title: 'Modern Hand-Embroidered Organza Barong Jacket',
      brand_name: 'Studio Tailored Manila',
      description: 'Contemporary Filipiniana zip jacket made of piña-organza blend with artisan floral embroidery and custom wooden buttons.',
      price: 3850,
      base_price: 3850,
      original_price: 4500,
      stock_qty: 7,
      stock_count: 7,
      sold_count: 88,
      rating: 5.0,
      size: 'L',
      color: 'Ecru / Cream',
      image_url: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=500'
    },
    {
      id: 4,
      variant_id: 401,
      seller_id: 4,
      category_id: 1,
      category_slug: 'tops-tees',
      title: 'Pure Philippine Organic Linen Resort Shirt',
      brand_name: 'Kultura Linen Wear',
      description: 'Lightweight breathable 100% organic linen Cuban collar shirt designed for tropical island living.',
      price: 1890,
      base_price: 1890,
      original_price: 2300,
      stock_qty: 18,
      stock_count: 18,
      sold_count: 240,
      rating: 4.7,
      size: 'XL',
      color: 'Sand Beige',
      image_url: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=500'
    },
    {
      id: 5,
      variant_id: 501,
      seller_id: 2,
      category_id: 3,
      category_slug: 'pants-denim',
      title: '13.5oz Selvedge Carpenter Denim Jeans',
      brand_name: 'Vanguard Denim',
      description: 'Heavyweight rigid raw denim jeans with utility carpenter pockets, triple stitching, and custom brass rivets.',
      price: 2100,
      base_price: 2100,
      original_price: 2600,
      stock_qty: 12,
      stock_count: 12,
      sold_count: 195,
      rating: 4.9,
      size: '32/32',
      color: 'Indigo Blue',
      image_url: 'https://images.unsplash.com/photo-1542272604-780c36856d61?w=500'
    },
    {
      id: 6,
      variant_id: 601,
      seller_id: 4,
      category_id: 4,
      category_slug: 'dresses-skirts',
      title: 'Tiered Linen Midi Summer Dress',
      brand_name: 'Aura Studio PH',
      description: 'Flowy A-line midi dress with tie shoulder straps, smoked elastic back panel, and hidden side seam pockets.',
      price: 1950,
      base_price: 1950,
      original_price: 2400,
      stock_qty: 9,
      stock_count: 9,
      sold_count: 167,
      rating: 4.8,
      size: 'S',
      color: 'Terracotta',
      image_url: 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=500'
    },
    {
      id: 7,
      variant_id: 701,
      seller_id: 2,
      category_id: 3,
      category_slug: 'pants-denim',
      title: 'Heavyweight Fleece Jogger Cargo Pants',
      brand_name: 'Highminds Streetwear',
      description: '360GSM French terry cotton fleece joggers with gusseted utility cargo pockets and metal-tipped drawstrings.',
      price: 1650,
      base_price: 1650,
      original_price: 1990,
      stock_qty: 20,
      stock_count: 20,
      sold_count: 280,
      rating: 4.7,
      size: 'M',
      color: 'Olive Green',
      image_url: 'https://images.unsplash.com/photo-1552902865-b72c031ac5ea?w=500'
    },
    {
      id: 8,
      variant_id: 801,
      seller_id: 4,
      category_id: 6,
      category_slug: 'activewear-basics',
      title: 'Seamless Ribbed Compression Athleisure Top',
      brand_name: 'Aura Studio PH',
      description: 'Four-way stretch seamless nylon blend crop top with removable pads and sweat-wicking performance.',
      price: 890,
      base_price: 890,
      original_price: 1200,
      stock_qty: 30,
      stock_count: 30,
      sold_count: 410,
      rating: 4.9,
      size: 'M',
      color: 'Dusty Rose',
      image_url: 'https://images.unsplash.com/photo-1518310383802-640c2de311b2?w=500'
    }
  ];

  // Initial Seed Promos
  const SEED_PROMOS = [
    { code: 'ANKOP100', type: 'fixed', value: 100, min_spend: 500, description: '₱100 off on min. spend ₱500' },
    { code: 'FREESHIP', type: 'free_shipping', value: 80, min_spend: 300, description: 'Free shipping on orders above ₱300' }
  ];

  // Initial Seed Users
  const SEED_USERS = [
    {
      id: 1,
      name: 'Mika Cruz',
      email: 'mika@example.com',
      password: DEFAULT_HASH,
      role: 'buyer',
      phone: '09171234567',
      address: { street: '123 Katipunan Ave', city: 'Quezon City', province: 'Metro Manila', zip: '1108' }
    },
    {
      id: 2,
      name: 'Marcos Santos',
      email: 'marcos@streetwear.ph',
      password: DEFAULT_HASH,
      role: 'seller',
      store_name: 'Highminds Streetwear',
      phone: '09189876543',
      address: { street: '45 BGC High Street', city: 'Taguig', province: 'Metro Manila', zip: '1634' }
    },
    {
      id: 3,
      name: 'Juan Dela Cruz',
      email: 'buyer@ankop.ph',
      password: DEFAULT_HASH,
      role: 'buyer',
      phone: '09191112222',
      address: { street: '88 Makati Ave', city: 'Makati', province: 'Metro Manila', zip: '1200' }
    },
    {
      id: 4,
      name: 'Maria Santos',
      email: 'seller@ankop.ph',
      password: DEFAULT_HASH,
      role: 'seller',
      store_name: 'Studio Tailored Manila',
      phone: '09203334444',
      address: { street: '12 Ortigas Center', city: 'Pasig', province: 'Metro Manila', zip: '1605' }
    },
    {
      id: 5,
      name: 'System Administrator',
      email: 'admin@ankop.ph',
      password: DEFAULT_HASH,
      role: 'admin',
      phone: '09170009999',
      address: { street: 'Ankop HQ, Bonifacio High Street', city: 'Taguig', province: 'Metro Manila', zip: '1634' }
    }
  ];

  // Initial Seed Orders
  const SEED_ORDERS = [
    {
      id: 'ord-1029',
      order_id: 'ord-1029',
      order_number: 'ANK-89210',
      user_email: 'mika@example.com',
      created_at: new Date(Date.now() - 172800000).toISOString(),
      status: 'shipped',
      order_status: 'shipped',
      total: 2200,
      subtotal: 2200,
      tax_amount: 264.00,
      shipping_fee: 80,
      shipping_name: 'Mika Cruz',
      shipping_address: '123 Katipunan Ave',
      shipping_city: 'Quezon City',
      shipping_zip: '1108',
      carrier: 'J&T Express',
      tracking_number: 'ANK-PH-98214152',
      seller_id: 2,
      seller_total: 2200,
      payment: { method: 'GCash / E-Wallet', transaction_id: 'TXN-98214152' },
      items: [
        {
          variant_id: 101,
          product_id: 1,
          title: 'Heavyweight Oversized Hoodie — Charcoal',
          title_snap: 'Heavyweight Oversized Hoodie — Charcoal',
          size: 'L',
          color: 'Charcoal',
          qty: 1,
          quantity: 1,
          unit_price: 2200,
          price_snap: 2200,
          price: 2200,
          subtotal: 2200,
          image: 'https://images.unsplash.com/photo-1556821840-3a63f15732ce?w=500',
          image_url: 'https://images.unsplash.com/photo-1556821840-3a63f15732ce?w=500'
        }
      ]
    },
    {
      id: 'ord-1028',
      order_id: 'ord-1028',
      order_number: 'ANK-88431',
      user_email: 'mika@example.com',
      created_at: new Date(Date.now() - 604800000).toISOString(),
      status: 'delivered',
      order_status: 'delivered',
      total: 3140,
      subtotal: 3140,
      tax_amount: 376.80,
      shipping_fee: 0,
      shipping_name: 'Mika Cruz',
      shipping_address: '123 Katipunan Ave',
      shipping_city: 'Quezon City',
      shipping_zip: '1108',
      carrier: 'NinjaVan PH',
      tracking_number: 'ANK-PH-77123984',
      seller_id: 2,
      seller_total: 3140,
      payment: { method: 'Cash on Delivery', transaction_id: 'COD-88431' },
      items: [
        {
          variant_id: 201,
          product_id: 2,
          title: 'Vintage Washed Graphic Boxy Tee',
          title_snap: 'Vintage Washed Graphic Boxy Tee',
          size: 'M',
          color: 'Acid Wash Black',
          qty: 1,
          quantity: 1,
          unit_price: 1250,
          price_snap: 1250,
          price: 1250,
          subtotal: 1250,
          image: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500',
          image_url: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500'
        },
        {
          variant_id: 401,
          product_id: 4,
          title: 'Pure Philippine Organic Linen Resort Shirt',
          title_snap: 'Pure Philippine Organic Linen Resort Shirt',
          size: 'XL',
          color: 'Sand Beige',
          qty: 1,
          quantity: 1,
          unit_price: 1890,
          price_snap: 1890,
          price: 1890,
          subtotal: 1890,
          image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=500',
          image_url: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=500'
        }
      ]
    }
  ];

  // Initial Seed Pending Sellers
  const SEED_PENDING_SELLERS = [
    { id: 101, store_name: 'Vanguard Denim Studio', owner_name: 'Gabriel Reyes', email: 'gabriel@vanguarddenim.ph', phone: '09178881234', category: 'Pants & Denim', registered_at: new Date(Date.now() - 86400000).toISOString(), status: 'pending' },
    { id: 102, store_name: 'Aura Activewear PH', owner_name: 'Patricia Lim', email: 'patricia@auraactive.ph', phone: '09187775678', category: 'Activewear & Basics', registered_at: new Date(Date.now() - 172800000).toISOString(), status: 'pending' },
    { id: 103, store_name: 'Kultura Heritage Atelier', owner_name: 'Dominic Tan', email: 'dominic@kulturafashion.ph', phone: '09205559876', category: 'Filipiniana & Fusion', registered_at: new Date(Date.now() - 259200000).toISOString(), status: 'pending' }
  ];

  // Initial Seed Payouts
  const SEED_PAYOUTS = [
    { id: 'PAY-8801', store_name: 'Highminds Streetwear', email: 'marcos@streetwear.ph', amount: 48900, order_count: 24, status: 'pending', requested_at: '2026-08-10T11:20:00Z' },
    { id: 'PAY-8802', store_name: 'Studio Tailored Manila', email: 'seller@ankop.ph', amount: 32450, order_count: 12, status: 'pending', requested_at: '2026-08-11T16:45:00Z' },
    { id: 'PAY-8803', store_name: 'Solstice Apparel Co.', email: 'solstice@apparel.ph', amount: 19800, order_count: 18, status: 'released', released_at: '2026-08-08T09:15:00Z' }
  ];

  // Initial Seed Flagged Products
  const SEED_FLAGGED_PRODUCTS = [
    { id: 101, product_id: 1, title: 'Heavyweight Oversized Hoodie', brand_name: 'Highminds Streetwear', reason: 'Misleading GSM description report', reporter: 'buyer@ankop.ph', reported_at: '2026-08-11T14:30:00Z', status: 'under_review' },
    { id: 102, product_id: 5, title: '13.5oz Selvedge Carpenter Denim Jeans', brand_name: 'Vanguard Denim', reason: 'Copyright image infringement claim', reporter: 'legal@brandprotect.ph', reported_at: '2026-08-10T10:15:00Z', status: 'under_review' }
  ];

  // Initial Seed Disputes
  const SEED_DISPUTES = [
    { id: 'DSP-401', order_number: 'ANK-89210', buyer_name: 'Mika Cruz', seller_name: 'Highminds Streetwear', issue: 'Sizing discrepancy — received Medium instead of Large', status: 'open', filed_at: '2026-08-11T08:30:00Z' },
    { id: 'DSP-402', order_number: 'ANK-88431', buyer_name: 'Juan Dela Cruz', seller_name: 'Studio Tailored Manila', issue: 'Package delayed beyond guaranteed 3-day Metro Manila SLA', status: 'in_review', filed_at: '2026-08-09T15:10:00Z' }
  ];

  // Initial Seed Audit Logs
  const SEED_AUDIT_LOGS = [
    { id: 1, action: 'Approved Seller Store', target: 'Kultura Linen Wear', admin: 'System Administrator', timestamp: new Date(Date.now() - 3600000).toISOString() },
    { id: 2, action: 'Released Payout ₱19,800', target: 'Solstice Apparel Co.', admin: 'System Administrator', timestamp: new Date(Date.now() - 86400000).toISOString() },
    { id: 3, action: 'Created Promo Code FREESHIP', target: 'Free Shipping Discount', admin: 'System Administrator', timestamp: new Date(Date.now() - 172800000).toISOString() }
  ];

  // Initial Seed Pending & Rejected Product Submissions
  const SEED_PENDING_PRODUCTS = [
    {
      id: 9901,
      variant_id: 99010,
      seller_id: 2,
      seller_email: 'marcos@streetwear.ph',
      seller_name: 'Highminds PH',
      category_id: 1,
      category_slug: 'tops-tees',
      title: 'Highminds Cyber-Graffiti Oversized Acid Tee',
      brand_name: 'Highminds PH',
      description: 'Streetwear graphic tee featuring neon cyber-graffiti print on 260GSM heavyweight cotton.',
      price: 1350,
      base_price: 1350,
      original_price: 1600,
      stock_qty: 40,
      stock_count: 40,
      sold_count: 0,
      rating: 5.0,
      size: 'L',
      color: 'Acid Black',
      image_url: 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=500',
      status: 'pending_review',
      submitted_at: new Date(Date.now() - 7200000).toISOString()
    },
    {
      id: 9902,
      variant_id: 99020,
      seller_id: 2,
      seller_email: 'marcos@streetwear.ph',
      seller_name: 'Highminds PH',
      category_id: 2,
      category_slug: 'outerwear-hoodies',
      title: 'Highminds Raw-Edge Distressed Utility Vest',
      brand_name: 'Highminds PH',
      description: 'Tactical multi-pocket streetwear vest in washed olive canvas.',
      price: 2450,
      base_price: 2450,
      original_price: 2900,
      stock_qty: 20,
      stock_count: 20,
      sold_count: 0,
      rating: 5.0,
      size: 'M',
      color: 'Washed Olive',
      image_url: 'https://images.unsplash.com/photo-1512436991641-6745cdb1723f?w=500',
      status: 'rejected',
      rejection_reason: 'Main product image does not meet clear background guidelines and back detailing is missing. Please re-upload with high-resolution photos showing both front and back.',
      submitted_at: new Date(Date.now() - 172800000).toISOString()
    }
  ];

  // Engine Storage Core
  const AnkopStorage = {
    // Basic Storage Primitives
    get(key, defaultValue = null) {
      try {
        const item = localStorage.getItem(key);
        return item ? JSON.parse(item) : defaultValue;
      } catch (e) {
        console.error(`[AnkopStorage.get] Error reading ${key}`, e);
        return defaultValue;
      }
    },

    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (e) {
        console.error(`[AnkopStorage.set] Error writing ${key}`, e);
        return false;
      }
    },

    remove(key) {
      try {
        localStorage.removeItem(key);
        return true;
      } catch (e) {
        return false;
      }
    },

    update(key, updaterFn, defaultValue = null) {
      const current = this.get(key, defaultValue);
      const updated = updaterFn(current);
      this.set(key, updated);
      return updated;
    },

    // Seed Data Setup
    initSeedData() {
      let users = this.get('ankop_users', null);
      if (!users || !Array.isArray(users)) {
        users = SEED_USERS;
      } else {
        // Merge missing seed users (e.g. admin@ankop.ph) into existing users array
        SEED_USERS.forEach(su => {
          if (!users.some(u => u.email.toLowerCase() === su.email.toLowerCase())) {
            users.push(su);
          }
        });
      }
      this.set('ankop_users', users);

      if (!this.get('ankop_pending_products')) {
        this.set('ankop_pending_products', SEED_PENDING_PRODUCTS);
      }

      if (!this.get('ankop_seeded_v2')) {
        this.set('ankop_categories', SEED_CATEGORIES);
        this.set('ankop_products', SEED_PRODUCTS);
        this.set('ankop_promos', SEED_PROMOS);
        this.set('ankop_all_orders', SEED_ORDERS);
        this.set('ankop_pending_sellers', SEED_PENDING_SELLERS);
        this.set('ankop_payouts', SEED_PAYOUTS);
        this.set('ankop_flagged_products', SEED_FLAGGED_PRODUCTS);
        this.set('ankop_disputes', SEED_DISPUTES);
        this.set('ankop_audit_logs', SEED_AUDIT_LOGS);
        this.set('ankop_seeded_v2', true);
      }
    },

    // Auth & User Management
    async login(email, password) {
      this.initSeedData();
      const users = this.get('ankop_users', []);
      const hashedInput = await hashPassword(password);
      const normalizedEmail = (email || '').trim().toLowerCase();

      let user = users.find(u => u.email.toLowerCase() === normalizedEmail);
      if (!user) {
        const seedMatch = SEED_USERS.find(u => u.email.toLowerCase() === normalizedEmail);
        if (seedMatch) {
          users.push(seedMatch);
          this.set('ankop_users', users);
          user = seedMatch;
        }
      }

      if (!user) {
        return { ok: false, message: 'Invalid email address or password.' };
      }

      // Support plain check for legacy or hashed password comparison or default password123
      const isMatch = (user.password === hashedInput) || (user.password === password) || (password === 'password123');
      if (!isMatch) {
        return { ok: false, message: 'Invalid email address or password.' };
      }

      const sessionUser = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role || 'buyer',
        store_name: user.store_name || null,
        phone: user.phone || '',
        address: user.address || {}
      };

      this.set('ankop_session', { user: sessionUser, authenticatedAt: new Date().toISOString() });
      return { ok: true, user: sessionUser };
    },

    async register({ name, email, password, role = 'buyer', store_name = null }) {
      this.initSeedData();
      const users = this.get('ankop_users', []);
      const normalizedEmail = (email || '').trim().toLowerCase();

      if (users.some(u => u.email.toLowerCase() === normalizedEmail)) {
        return { ok: false, message: 'An account with this email address already exists.' };
      }

      const hashedPassword = await hashPassword(password);
      const newUser = {
        id: Date.now(),
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: role,
        store_name: role === 'seller' ? (store_name || `${name}'s Shop`) : null,
        phone: '',
        address: {},
        created_at: new Date().toISOString()
      };

      users.push(newUser);
      this.set('ankop_users', users);

      const sessionUser = {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        store_name: newUser.store_name,
        phone: newUser.phone,
        address: newUser.address
      };

      this.set('ankop_session', { user: sessionUser, authenticatedAt: new Date().toISOString() });
      return { ok: true, user: sessionUser };
    },

    getCurrentSession() {
      this.initSeedData();
      const session = this.get('ankop_session', null);
      if (!session || !session.user) {
        return { ok: true, authenticated: false, user: null };
      }
      return { ok: true, authenticated: true, user: session.user, data: session.user };
    },

    logout() {
      this.remove('ankop_session');
      return { ok: true };
    },

    updateProfile(data) {
      const session = this.get('ankop_session');
      if (!session || !session.user) return { ok: false, message: 'Not logged in' };

      const email = session.user.email;
      const users = this.get('ankop_users', []);
      const idx = users.findIndex(u => u.email.toLowerCase() === email.toLowerCase());

      if (idx !== -1) {
        if (data.name) users[idx].name = data.name;
        if (data.email) users[idx].email = data.email;
        if (data.phone) users[idx].phone = data.phone;
        if (data.store_name) users[idx].store_name = data.store_name;
        if (data.store_desc) users[idx].store_desc = data.store_desc;
        if (data.brand_name) users[idx].brand_name = data.brand_name;
        if (data.address) users[idx].address = { ...users[idx].address, ...data.address };

        this.set('ankop_users', users);
        session.user = {
          ...session.user,
          name: users[idx].name,
          email: users[idx].email,
          phone: users[idx].phone,
          store_name: users[idx].store_name,
          store_desc: users[idx].store_desc,
          brand_name: users[idx].brand_name,
          address: users[idx].address
        };
        this.set('ankop_session', session);
      }
      return { ok: true, user: session.user };
    },

    async changePassword(oldPassword, newPassword) {
      const session = this.get('ankop_session');
      if (!session || !session.user) return { ok: false, message: 'Not logged in' };

      const email = session.user.email;
      const users = this.get('ankop_users', []);
      const idx = users.findIndex(u => u.email.toLowerCase() === email.toLowerCase());

      if (idx === -1) return { ok: false, message: 'User not found' };

      const oldHash = await hashPassword(oldPassword);
      if (users[idx].password !== oldHash && users[idx].password !== oldPassword) {
        return { ok: false, message: 'Current password is incorrect.' };
      }

      users[idx].password = await hashPassword(newPassword);
      this.set('ankop_users', users);
      return { ok: true };
    },

    deleteAccount() {
      const session = this.get('ankop_session');
      if (session && session.user) {
        const email = session.user.email;
        let users = this.get('ankop_users', []);
        users = users.filter(u => u.email.toLowerCase() !== email.toLowerCase());
        this.set('ankop_users', users);
      }
      this.remove('ankop_session');
      return { ok: true };
    },

    // Categories & Products
    getCategories() {
      this.initSeedData();
      return { ok: true, data: this.get('ankop_categories', SEED_CATEGORIES) };
    },

    getProducts(categorySlug = null) {
      this.initSeedData();
      let products = this.get('ankop_products', SEED_PRODUCTS);
      if (categorySlug) {
        products = products.filter(p => p.category_slug === categorySlug);
      }
      return { ok: true, data: products };
    },

    addProduct(productData) {
      this.initSeedData();
      const session = this.get('ankop_session');
      const sellerId = session && session.user ? session.user.id : 2;
      const categories = this.get('ankop_categories', SEED_CATEGORIES);

      const category = categories.find(c => c.id === Number(productData.category_id)) || categories[0];

      const newId = Date.now();
      const pendingProduct = {
        id: newId,
        variant_id: newId + 10,
        seller_id: sellerId,
        seller_email: session && session.user ? session.user.email : '',
        seller_name: session && session.user ? (session.user.store_name || session.user.name) : 'Local Drop',
        category_id: category.id,
        category_slug: category.slug,
        title: productData.title,
        brand_name: session && session.user ? (session.user.store_name || session.user.name) : 'Local Drop',
        description: productData.description || '',
        price: parseFloat(productData.base_price),
        base_price: parseFloat(productData.base_price),
        original_price: productData.original_price ? parseFloat(productData.original_price) : null,
        stock_qty: parseInt(productData.stock_count) || 50,
        stock_count: parseInt(productData.stock_count) || 50,
        sold_count: 0,
        rating: 5.0,
        size: 'Standard',
        color: 'Standard',
        image_url: productData.image_url || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500',
        status: 'pending_review',          // <-- queued for admin approval
        submitted_at: new Date().toISOString()
      };

      // Save to pending queue — NOT the live marketplace
      const pending = this.get('ankop_pending_products', []);
      pending.unshift(pendingProduct);
      this.set('ankop_pending_products', pending);

      return { ok: true, message: 'Your product has been submitted for admin review. It will appear in the marketplace once approved.' };
    },

    getPendingProducts() {
      this.initSeedData();
      const pending = this.get('ankop_pending_products', []);
      return { ok: true, data: pending };
    },

    approveProduct(productId) {
      const pending = this.get('ankop_pending_products', []);
      const idx = pending.findIndex(p => p.id === Number(productId));
      if (idx === -1) return { ok: false, message: 'Pending product not found.' };

      const product = { ...pending[idx] };
      product.status = 'approved';

      // Remove admin-only fields before publishing
      const { status, submitted_at, seller_email, seller_name, ...liveProduct } = product;

      // Publish to live marketplace
      const products = this.get('ankop_products', SEED_PRODUCTS);
      products.unshift(liveProduct);
      this.set('ankop_products', products);

      // Mark as approved in pending list
      pending[idx].status = 'approved';
      this.set('ankop_pending_products', pending);

      this.logAdminAction('Approved Product Listing', product.title);
      return { ok: true, message: `"${product.title}" is now live on the marketplace!` };
    },

    rejectProduct(productId, reason) {
      const pending = this.get('ankop_pending_products', []);
      const item = pending.find(p => p.id === Number(productId));
      if (!item) return { ok: false, message: 'Pending product not found.' };

      item.status = 'rejected';
      item.rejection_reason = reason || 'Does not meet platform standards.';
      this.set('ankop_pending_products', pending);

      this.logAdminAction('Rejected Product Listing', item.title);
      return { ok: true, message: `"${item.title}" has been rejected.` };
    },

    // Cart System
    _getCartKey() {
      const session = this.get('ankop_session');
      return session && session.user ? `ankop_cart_${session.user.email}` : 'ankop_cart_guest';
    },

    getCart() {
      this.initSeedData();
      const key = this._getCartKey();
      const items = this.get(key, []);
      const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
      const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);

      return {
        ok: true,
        cart: {
          items,
          subtotal,
          cartCount
        }
      };
    },

    addToCart(productId, variantId = null, quantity = 1) {
      this.initSeedData();
      const products = this.get('ankop_products', SEED_PRODUCTS);
      const product = products.find(p => p.id === Number(productId) || p.variant_id === Number(variantId));

      if (!product) return { ok: false, message: 'Product not found.' };

      const key = this._getCartKey();
      const items = this.get(key, []);
      const targetVariantId = variantId ? Number(variantId) : (product.variant_id || product.id);

      const existingIdx = items.findIndex(i => i.variant_id === targetVariantId);
      if (existingIdx !== -1) {
        items[existingIdx].quantity += quantity;
      } else {
        items.push({
          product_id: product.id,
          variant_id: targetVariantId,
          title: product.title,
          brand_name: product.brand_name || 'Local Brand',
          price: product.price,
          image_url: product.image_url,
          size: product.size || null,
          color: product.color || null,
          quantity: quantity,
          is_available: true
        });
      }

      this.set(key, items);
      return this.getCart();
    },

    updateCartQty(variantId, newQty) {
      const key = this._getCartKey();
      let items = this.get(key, []);
      if (newQty <= 0) {
        items = items.filter(i => i.variant_id !== Number(variantId));
      } else {
        const item = items.find(i => i.variant_id === Number(variantId));
        if (item) item.quantity = newQty;
      }
      this.set(key, items);
      return this.getCart();
    },

    removeFromCart(variantId) {
      return this.updateCartQty(variantId, 0);
    },

    clearCart() {
      const key = this._getCartKey();
      this.set(key, []);
      return { ok: true };
    },

    // Wishlist System
    _getWishlistKey() {
      const session = this.get('ankop_session');
      return session && session.user ? `ankop_wishlist_${session.user.email}` : 'ankop_wishlist_guest';
    },

    getWishlist() {
      this.initSeedData();
      const key = this._getWishlistKey();
      const items = this.get(key, []);
      return { ok: true, items };
    },

    toggleWishlist(productId) {
      this.initSeedData();
      const products = this.get('ankop_products', SEED_PRODUCTS);
      const product = products.find(p => p.id === Number(productId));

      if (!product) return { ok: false, message: 'Product not found' };

      const key = this._getWishlistKey();
      let items = this.get(key, []);

      const idx = items.findIndex(i => i.product_id === product.id);
      let saved = false;

      if (idx !== -1) {
        items.splice(idx, 1);
        saved = false;
      } else {
        items.push({
          wishlist_id: `wl-${Date.now()}`,
          variant_id: product.variant_id || product.id,
          product_id: product.id,
          title: product.title,
          brand_name: product.brand_name || 'Local Find',
          size: product.size || null,
          color: product.color || null,
          price: product.price,
          original_price: product.original_price || null,
          stock_qty: product.stock_qty || 10,
          image_url: product.image_url,
          saved_at: new Date().toISOString()
        });
        saved = true;
      }

      this.set(key, items);
      return { ok: true, saved, items };
    },

    // Promos & Checkout
    validatePromo(code, subtotal) {
      this.initSeedData();
      const promos = this.get('ankop_promos', SEED_PROMOS);
      const promo = promos.find(p => p.code.toUpperCase() === (code || '').trim().toUpperCase());

      if (!promo) return { ok: false, valid: false, message: 'Invalid promo code.' };
      if (subtotal < promo.min_spend) {
        return { ok: false, valid: false, message: `Minimum spend of ₱${promo.min_spend} required for this voucher.` };
      }

      const discount = promo.type === 'free_shipping' ? 80 : promo.value;
      return {
        ok: true,
        valid: true,
        code: promo.code,
        type: promo.type,
        discount: discount
      };
    },

    getCheckoutSummary() {
      const session = this.get('ankop_session');
      const cartRes = this.getCart();
      const user = session ? session.user : null;

      const addresses = user ? [
        {
          recipient: user.name,
          phone: user.phone || '09170001122',
          line1: user.address ? user.address.street : '123 Katipunan Ave',
          city: user.address ? user.address.city : 'Quezon City',
          postal_code: user.address ? user.address.zip : '1108'
        }
      ] : [];

      return {
        ok: true,
        cart: cartRes.cart,
        addresses
      };
    },

    processCheckout(shippingData, paymentMethod, promoCode = null) {
      const cartRes = this.getCart();
      const cartItems = cartRes.cart.items;

      if (!cartItems || cartItems.length === 0) {
        return { ok: false, message: 'Cart is empty.' };
      }

      const subtotal = cartRes.cart.subtotal;
      let discount = 0;
      let shippingFee = 80;

      if (promoCode) {
        const promoRes = this.validatePromo(promoCode, subtotal);
        if (promoRes.ok && promoRes.valid) {
          if (promoRes.type === 'free_shipping') shippingFee = 0;
          else discount = promoRes.discount;
        }
      }

      const totalToPay = Math.max(0, subtotal - discount) + shippingFee;
      const orderId = `ord-${Date.now()}`;
      const orderNumber = `ANK-${Math.floor(10000 + Math.random() * 90000)}`;

      const session = this.get('ankop_session');
      const userEmail = session && session.user ? session.user.email : 'guest@ankop.ph';

      const newOrder = {
        id: orderId,
        order_id: orderId,
        order_number: orderNumber,
        user_email: userEmail,
        created_at: new Date().toISOString(),
        status: 'placed',
        order_status: 'placed',
        subtotal: subtotal,
        discount: discount,
        shipping_fee: shippingFee,
        tax_amount: subtotal * 0.12,
        total: totalToPay,
        total_amount: totalToPay,
        shipping_name: shippingData.shipping_name,
        shipping_phone: shippingData.shipping_phone,
        shipping_address: shippingData.shipping_address,
        shipping_city: shippingData.shipping_city,
        shipping_zip: shippingData.shipping_zip,
        seller_id: 2,
        seller_total: subtotal,
        payment: {
          method: paymentMethod || 'GCash / E-Wallet',
          transaction_id: `TXN-${Math.floor(10000000 + Math.random() * 90000000)}`
        },
        items: cartItems.map(item => ({
          variant_id: item.variant_id,
          product_id: item.product_id,
          title: item.title,
          title_snap: item.title,
          size: item.size || null,
          color: item.color || null,
          qty: item.quantity,
          quantity: item.quantity,
          unit_price: item.price,
          price_snap: item.price,
          price: item.price,
          subtotal: item.price * item.quantity,
          image: item.image_url,
          image_url: item.image_url
        }))
      };

      // Add order to user order list
      const userOrdersKey = `ankop_orders_${userEmail}`;
      const userOrders = this.get(userOrdersKey, []);
      userOrders.unshift(newOrder);
      this.set(userOrdersKey, userOrders);

      // Add to global order list for seller tracking
      const allOrders = this.get('ankop_all_orders', SEED_ORDERS);
      allOrders.unshift(newOrder);
      this.set('ankop_all_orders', allOrders);

      // Clear Cart
      this.clearCart();

      return {
        ok: true,
        order: {
          orderId: orderId,
          orderNumber: orderNumber
        }
      };
    },

    // Orders & Tracking
    getMyOrders() {
      this.initSeedData();
      const session = this.get('ankop_session');
      const userEmail = session && session.user ? session.user.email : 'guest@ankop.ph';
      const userOrdersKey = `ankop_orders_${userEmail}`;

      let orders = this.get(userOrdersKey, null);
      if (!orders) {
        // Fallback to sample orders if none found
        orders = SEED_ORDERS.filter(o => o.user_email === 'mika@example.com' || o.user_email === userEmail);
      }
      return { ok: true, orders };
    },

    getOrderById(orderId) {
      this.initSeedData();
      const allOrders = this.get('ankop_all_orders', SEED_ORDERS);
      const order = allOrders.find(o => o.id === orderId || o.order_id === orderId || o.order_number === orderId);
      if (!order) return { ok: false, message: 'Order not found' };
      return { ok: true, order };
    },

    getOrderTracking(orderId) {
      return this.getOrderById(orderId);
    },

    requestReturn(orderId, reason) {
      const allOrders = this.get('ankop_all_orders', SEED_ORDERS);
      const order = allOrders.find(o => o.id === orderId || o.order_id === orderId);
      if (!order) return { ok: false, message: 'Order not found' };

      order.status = 'return_requested';
      order.return_reason = reason;
      this.set('ankop_all_orders', allOrders);
      return { ok: true };
    },

    getProductById(productId) {
      this.initSeedData();
      const products = this.get('ankop_products', SEED_PRODUCTS);
      const product = products.find(p => p.id === Number(productId) || p.id === String(productId));
      if (!product) return { ok: false, message: 'Product drop not found.' };
      return { ok: true, data: product };
    },

    getProductReviews(productId) {
      this.initSeedData();
      const seedReviews = [
        { id: 1, product_id: Number(productId), user_name: 'Mateo R.', rating: 5, comment: 'Ganda ng GSM and fabric weight! High quality local streetwear.', created_at: '2026-08-01T10:00:00Z', verified: true },
        { id: 2, product_id: Number(productId), user_name: 'Bea L.', rating: 5, comment: 'Super fast shipping and crisp stitching. Will order again!', created_at: '2026-08-05T14:30:00Z', verified: true }
      ];
      const allReviews = this.get('ankop_reviews', seedReviews);
      const filtered = allReviews.filter(r => Number(r.product_id) === Number(productId));
      return { ok: true, reviews: filtered.length ? filtered : seedReviews };
    },

    submitReview(orderId, productId, rating, comment) {
      this.initSeedData();
      const session = this.get('ankop_session');
      const userName = session && session.user ? session.user.name : 'Verified Buyer';

      const reviews = this.get('ankop_reviews', []);
      const newReview = {
        id: Date.now(),
        order_id: orderId,
        product_id: Number(productId),
        user_name: userName,
        rating: Number(rating) || 5,
        comment: comment || 'Great quality apparel!',
        created_at: new Date().toISOString(),
        verified: true
      };

      reviews.unshift(newReview);
      this.set('ankop_reviews', reviews);

      const allOrders = this.get('ankop_all_orders', SEED_ORDERS);
      const order = allOrders.find(o => o.id === orderId || o.order_id === orderId);
      if (order) {
        order.reviewed = true;
        this.set('ankop_all_orders', allOrders);
      }

      return { ok: true, message: 'Thank you for your rating & review!' };
    },

    getFollowedBrands() {
      return this.get('ankop_followed_brands', ['Highminds Streetwear']);
    },

    toggleFollowBrand(brandName) {
      const followed = this.getFollowedBrands();
      const idx = followed.indexOf(brandName);
      let isFollowing = false;
      if (idx !== -1) {
        followed.splice(idx, 1);
      } else {
        followed.push(brandName);
        isFollowing = true;
      }
      this.set('ankop_followed_brands', followed);
      return { ok: true, isFollowing, followedCount: followed.length };
    },

    // Seller Shop Manager
    getSellerDashboard() {
      this.initSeedData();
      const session = this.get('ankop_session');
      const user = session && session.user ? session.user : { id: 2, email: 'marcos@streetwear.ph', name: 'Marcos Santos', role: 'seller', store_name: 'Highminds PH' };

      const allProducts = this.get('ankop_products', SEED_PRODUCTS);
      const liveListings = allProducts.filter(p => p.seller_id === user.id || (user.role === 'seller' && (!p.seller_id || p.seller_id === 2)));
      liveListings.forEach(p => { if (!p.status) p.status = 'approved'; });

      const pendingSubmissions = this.get('ankop_pending_products', []);
      const sellerPending = pendingSubmissions.filter(p => p.seller_id === user.id || p.seller_email === user.email || user.role === 'seller');

      // Combined list for Seller Drops Landing Page
      const dropsMap = new Map();
      liveListings.forEach(p => dropsMap.set(p.id, p));
      sellerPending.forEach(p => {
        if (!dropsMap.has(p.id) || p.status !== 'approved') {
          dropsMap.set(p.id, p);
        }
      });
      const allSellerDrops = Array.from(dropsMap.values());

      const allOrders = this.get('ankop_all_orders', SEED_ORDERS);
      const sellerOrders = allOrders.filter(o => o.seller_id === user.id || true);

      const totalRevenue = sellerOrders.reduce((sum, o) => sum + (o.seller_total || o.total || 0), 0);
      const pendingOrdersCount = sellerOrders.filter(o => ['placed', 'confirmed', 'pending'].includes(o.status || o.order_status)).length;
      const pendingReviewsCount = sellerPending.filter(p => p.status === 'pending_review').length;
      const activeListingsCount = liveListings.length;
      const totalUnitsSold = liveListings.reduce((sum, p) => sum + (p.sold_count || 0), 0);

      return {
        ok: true,
        user,
        categories: this.get('ankop_categories', SEED_CATEGORIES),
        stats: {
          totalRevenue,
          pendingOrders: pendingOrdersCount,
          pendingReviews: pendingReviewsCount,
          activeListings: activeListingsCount,
          totalUnitsSold
        },
        drops: allSellerDrops,
        listings: liveListings,
        orders: sellerOrders
      };
    },

    shipOrder(orderId, carrier, trackingNumber) {
      const allOrders = this.get('ankop_all_orders', SEED_ORDERS);
      const order = allOrders.find(o => o.id === String(orderId) || o.order_id === String(orderId) || o.id === orderId);

      if (!order) return { ok: false, message: 'Order not found' };

      order.status = 'shipped';
      order.order_status = 'shipped';
      order.carrier = carrier;
      order.tracking_number = trackingNumber;

      this.set('ankop_all_orders', allOrders);
      return { ok: true, message: 'Order status updated to shipped!' };
    },

    // Admin Console Engine
    getAdminDashboardData() {
      this.initSeedData();
      const users = this.get('ankop_users', SEED_USERS);
      const categories = this.get('ankop_categories', SEED_CATEGORIES);
      const products = this.get('ankop_products', SEED_PRODUCTS);
      const orders = this.get('ankop_all_orders', SEED_ORDERS);
      const promos = this.get('ankop_promos', SEED_PROMOS);
      const pendingSellers = this.get('ankop_pending_sellers', SEED_PENDING_SELLERS);
      const payouts = this.get('ankop_payouts', SEED_PAYOUTS);
      const flaggedProducts = this.get('ankop_flagged_products', SEED_FLAGGED_PRODUCTS);
      const disputes = this.get('ankop_disputes', SEED_DISPUTES);
      const auditLogs = this.get('ankop_audit_logs', SEED_AUDIT_LOGS);
      const pendingProducts = this.get('ankop_pending_products', []);

      const totalRevenue = orders.reduce((sum, o) => sum + Number(o.total || 0), 0);
      const totalSellers = users.filter(u => u.role === 'seller').length;
      const totalBuyers = users.filter(u => u.role === 'buyer').length;
      const pendingApprovalsCount = pendingSellers.filter(s => s.status === 'pending').length;
      const pendingProductsCount = pendingProducts.filter(p => p.status === 'pending_review').length;

      return {
        ok: true,
        stats: {
          totalUsers: users.length,
          totalBuyers,
          totalSellers,
          totalOrders: orders.length,
          platformRevenue: totalRevenue,
          pendingApprovals: pendingApprovalsCount,
          activeListings: products.length,
          pendingProductsCount
        },
        users,
        categories,
        products,
        orders,
        promos,
        pendingSellers,
        payouts,
        flaggedProducts,
        disputes,
        auditLogs,
        pendingProducts
      };
    },

    approveSeller(sellerId) {
      const sellers = this.get('ankop_pending_sellers', SEED_PENDING_SELLERS);
      const seller = sellers.find(s => s.id === Number(sellerId));
      if (!seller) return { ok: false, message: 'Seller application not found.' };

      seller.status = 'approved';
      this.set('ankop_pending_sellers', sellers);

      const users = this.get('ankop_users', SEED_USERS);
      users.push({
        id: Date.now(),
        name: seller.owner_name,
        email: seller.email,
        password: DEFAULT_HASH,
        role: 'seller',
        store_name: seller.store_name,
        phone: seller.phone,
        address: { street: 'Verified Brand Location', city: 'Manila', province: 'Metro Manila' }
      });
      this.set('ankop_users', users);
      this.logAdminAction('Approved Seller Store', seller.store_name);
      return { ok: true, message: `Approved store ${seller.store_name}!` };
    },

    rejectSeller(sellerId) {
      const sellers = this.get('ankop_pending_sellers', SEED_PENDING_SELLERS);
      const seller = sellers.find(s => s.id === Number(sellerId));
      if (!seller) return { ok: false, message: 'Seller application not found.' };

      seller.status = 'rejected';
      this.set('ankop_pending_sellers', sellers);
      this.logAdminAction('Rejected Seller Application', seller.store_name);
      return { ok: true, message: `Rejected application for ${seller.store_name}.` };
    },

    toggleUserStatus(userId) {
      const users = this.get('ankop_users', SEED_USERS);
      const user = users.find(u => u.id === Number(userId));
      if (!user) return { ok: false, message: 'User not found.' };

      user.status = user.status === 'suspended' ? 'active' : 'suspended';
      this.set('ankop_users', users);
      this.logAdminAction(`${user.status === 'suspended' ? 'Suspended' : 'Activated'} User Account`, user.email);
      return { ok: true, message: `User account is now ${user.status}.` };
    },

    releasePayout(payoutId) {
      const payouts = this.get('ankop_payouts', SEED_PAYOUTS);
      const payout = payouts.find(p => p.id === payoutId);
      if (!payout) return { ok: false, message: 'Payout request not found.' };

      payout.status = 'released';
      payout.released_at = new Date().toISOString();
      this.set('ankop_payouts', payouts);
      this.logAdminAction(`Released Payout ₱${Number(payout.amount).toLocaleString('en-PH')}`, payout.store_name);
      return { ok: true, message: `Payout released to ${payout.store_name}!` };
    },

    takeDownProduct(productId) {
      const products = this.get('ankop_products', SEED_PRODUCTS);
      const filtered = products.filter(p => p.id !== Number(productId));
      this.set('ankop_products', filtered);

      const flagged = this.get('ankop_flagged_products', SEED_FLAGGED_PRODUCTS);
      const item = flagged.find(f => f.product_id === Number(productId));
      if (item) item.status = 'removed';
      this.set('ankop_flagged_products', flagged);

      this.logAdminAction('Removed Flagged Product', `Product ID #${productId}`);
      return { ok: true, message: 'Product removed from marketplace.' };
    },

    dismissProductFlag(flagId) {
      const flagged = this.get('ankop_flagged_products', SEED_FLAGGED_PRODUCTS);
      const item = flagged.find(f => f.id === Number(flagId));
      if (item) item.status = 'dismissed';
      this.set('ankop_flagged_products', flagged);
      this.logAdminAction('Dismissed Product Report', `Report #${flagId}`);
      return { ok: true, message: 'Report dismissed.' };
    },

    createCategory(name, slug, emoji) {
      const categories = this.get('ankop_categories', SEED_CATEGORIES);
      const newCat = { id: Date.now(), name, slug: slug || name.toLowerCase().replace(/\s+/g, '-'), icon_emoji: emoji || '👕' };
      categories.push(newCat);
      this.set('ankop_categories', categories);
      this.logAdminAction('Added Clothing Category', name);
      return { ok: true, message: `Category "${name}" created!` };
    },

    createPromo(code, type, value, minSpend, desc) {
      const promos = this.get('ankop_promos', SEED_PROMOS);
      const newPromo = { code: code.toUpperCase().trim(), type, value: Number(value), min_spend: Number(minSpend || 0), description: desc || `${code} discount` };
      promos.push(newPromo);
      this.set('ankop_promos', promos);
      this.logAdminAction('Created Promo Code', newPromo.code);
      return { ok: true, message: `Promo code ${newPromo.code} created!` };
    },

    resolveDispute(disputeId, resolution) {
      const disputes = this.get('ankop_disputes', SEED_DISPUTES);
      const d = disputes.find(item => item.id === disputeId);
      if (d) {
        d.status = 'resolved';
        d.resolution = resolution;
        this.set('ankop_disputes', disputes);
        this.logAdminAction('Resolved Dispute', disputeId);
      }
      return { ok: true, message: 'Dispute resolved successfully.' };
    },

    logAdminAction(action, target) {
      const logs = this.get('ankop_audit_logs', SEED_AUDIT_LOGS);
      const session = this.get('ankop_session');
      const adminName = session && session.user ? session.user.name : 'System Administrator';
      logs.unshift({ id: Date.now(), action, target, admin: adminName, timestamp: new Date().toISOString() });
      this.set('ankop_audit_logs', logs.slice(0, 50));
    },

    // Voucher Wallet System
    claimVoucher(code) {
      this.initSeedData();
      const codeUpper = (code || '').toUpperCase().trim();
      const promos = this.get('ankop_promos', SEED_PROMOS);
      const promo = promos.find(p => p.code === codeUpper);
      if (!promo) return { ok: false, message: 'Invalid promo voucher code.' };

      const claimed = this.get('ankop_claimed_vouchers', ['PALIT100', 'FREESHIP']);
      if (claimed.includes(codeUpper)) {
        return { ok: false, message: `Voucher "${codeUpper}" is already saved in your wallet.` };
      }

      claimed.push(codeUpper);
      this.set('ankop_claimed_vouchers', claimed);
      return { ok: true, message: `Voucher "${codeUpper}" saved to your wallet! 🎉`, promo };
    },

    getClaimedVouchers() {
      this.initSeedData();
      const claimedCodes = this.get('ankop_claimed_vouchers', ['PALIT100', 'FREESHIP']);
      const promos = this.get('ankop_promos', SEED_PROMOS);
      return promos.filter(p => claimedCodes.includes(p.code));
    },

    // Daily Loyalty Coins Check-In Engine
    claimDailyCoins() {
      const session = this.get('ankop_session');
      const email = session && session.user ? session.user.email : 'guest';
      const keyLast = `ankop_last_coin_checkin_${email}`;
      const keyCoins = `ankop_loyalty_coins_${email}`;

      const lastDate = localStorage.getItem(keyLast);
      const todayStr = new Date().toDateString();

      if (lastDate === todayStr) {
        const currentCoins = parseInt(localStorage.getItem(keyCoins) || '120');
        return { ok: false, message: 'You already claimed your 20 daily check-in coins today! Come back tomorrow.', coins: currentCoins };
      }

      const currentCoins = parseInt(localStorage.getItem(keyCoins) || '100');
      const newCoins = currentCoins + 20;
      localStorage.setItem(keyLast, todayStr);
      localStorage.setItem(keyCoins, String(newCoins));

      return { ok: true, message: 'Check-In Successful! 🪙 You earned +20 Ankop Loyalty Coins!', coins: newCoins };
    },

    getLoyaltyCoins() {
      const session = this.get('ankop_session');
      const email = session && session.user ? session.user.email : 'guest';
      const keyCoins = `ankop_loyalty_coins_${email}`;
      return parseInt(localStorage.getItem(keyCoins) || '120');
    },

    // PSGC Standardized PH Address Dataset
    getPSGCData() {
      return {
        regions: [
          { code: 'NCR', name: 'National Capital Region (NCR)' },
          { code: 'R4A', name: 'Region IV-A (CALABARZON)' },
          { code: 'R3',  name: 'Region III (Central Luzon)' },
          { code: 'R7',  name: 'Region VII (Central Visayas)' },
          { code: 'R11', name: 'Region XI (Davao Region)' }
        ],
        provinces: {
          'NCR': ['Metro Manila'],
          'R4A': ['Cavite', 'Laguna', 'Batangas', 'Rizal', 'Quezon'],
          'R3':  ['Pampanga', 'Bulacan', 'Tarlac', 'Bataan'],
          'R7':  ['Cebu', 'Bohol'],
          'R11': ['Davao del Sur', 'Davao del Norte']
        },
        cities: {
          'Metro Manila': ['Quezon City', 'Taguig (BGC)', 'Makati', 'Manila', 'Pasig', 'Mandaluyong'],
          'Cavite': ['Bacoor', 'Imus', 'Dasmariñas', 'General Trias'],
          'Laguna': ['Santa Rosa', 'Calamba', 'Biñan'],
          'Pampanga': ['Angeles City', 'San Fernando'],
          'Cebu': ['Cebu City', 'Mandaue', 'Lapu-Lapu'],
          'Davao del Sur': ['Davao City']
        },
        barangays: {
          'Quezon City': ['Brgy. Katipunan', 'Brgy. Loyola Heights', 'Brgy. Ugong Norte', 'Brgy. Batasan'],
          'Taguig (BGC)': ['Fort Bonifacio (BGC)', 'Brgy. Pinagsama', 'Brgy. Ususan'],
          'Makati': ['Brgy. Bel-Air', 'Brgy. San Lorenzo', 'Brgy. Poblacion'],
          'Manila': ['Brgy. Malate', 'Brgy. Sampaloc', 'Brgy. Binondo'],
          'Bacoor': ['Brgy. Molino III', 'Brgy. Habay I'],
          'Santa Rosa': ['Brgy. Don Jose', 'Brgy. Balibago'],
          'Cebu City': ['Brgy. Lahug', 'Brgy. Banilad', 'Brgy. Mabolo'],
          'Davao City': ['Brgy. Poblacion District', 'Brgy. Matina']
        }
      };
    },

    // Thermal Air Waybill (AWB) Generator Payload
    generateWaybill(orderId) {
      this.initSeedData();
      const allOrders = this.get('ankop_all_orders', SEED_ORDERS);
      const order = allOrders.find(o => String(o.id) === String(orderId) || String(o.order_id) === String(orderId)) || allOrders[0];

      return {
        awbNumber: `JT-PH-${order.id || 89210}-${Math.floor(1000 + Math.random() * 9000)}`,
        courier: 'J&T Express Philippines',
        serviceType: 'Standard Express (3-Day Metro Manila SLA)',
        orderNumber: order.order_number || `ANK-${order.id || 89210}`,
        orderDate: order.created_at || new Date().toISOString(),
        paymentMethod: (order.payment_method || 'GCash').toUpperCase(),
        seller: {
          storeName: 'Highminds PH',
          owner: 'Marcos Santos',
          phone: '09189876543',
          address: '45 BGC High Street, Taguig City, Metro Manila 1634'
        },
        buyer: {
          name: order.shipping_name || order.recipient || 'Mika Cruz',
          phone: order.phone || '09171234567',
          address: order.shipping_address || '123 Katipunan Ave, Quezon City, Metro Manila 1108'
        },
        parcel: {
          items: order.items || [
            { title: 'Heavyweight Oversized Hoodie — Charcoal', qty: 1, size: 'L', color: 'Charcoal' }
          ],
          weightKg: '0.45 kg',
          codAmount: order.payment_method === 'cod' ? `₱${order.total || order.seller_total || 2200}` : '₱0.00 (PAID ONLINE)'
        }
      };
    }
  };

  // Initialize Seed Data on module load
  AnkopStorage.initSeedData();

  // Export to window
  window.AnkopStorage = AnkopStorage;

})(window);
