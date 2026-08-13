// public/js/dashboard.js
// Dynamic Storefront & Seller Shop Manager for Ankop Multi-Brand Clothing Marketplace (100% Offline LocalStorage Engine).

const CATEGORY_ICONS = {
  'Tops & Tees': '👕',
  'Outerwear & Hoodies': '🧥',
  'Pants & Denim': '👖',
  'Dresses & Skirts': '👗',
  'Filipiniana & Fusion': '👘',
  'Activewear & Basics': '🎽'
};

let CURRENT_USER = null;
let CATEGORIES = [];
let ALL_PRODUCTS = [];

// ---------------------------------------------------------------- utils --
function peso(amount) {
  return '₱' + Number(amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 });
}

function discountPercent(price, originalPrice) {
  if (!originalPrice || originalPrice <= price) return null;
  return Math.round((1 - price / originalPrice) * 100);
}

function formatSold(count) {
  const cnt = count || 0;
  if (cnt >= 1000) return (cnt / 1000).toFixed(cnt % 1000 === 0 ? 0 : 1) + 'k sold';
  return cnt + ' sold';
}

function starRow(rating) {
  const full = Math.round(rating || 4.8);
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}

function imageFor(item) {
  return item.image_url || `https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500`;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
}

function sanitizeInput(str) {
  if (!str) return '';
  return str.replace(/<[^>]*>/g, '').trim().substring(0, 100);
}

// -------------------------------------------------------- Protected Navigation Helper --
window.navigateProtected = async function (targetPage, pageName = 'page', requiredRole = null) {
  let sessionRes = AnkopStorage.getCurrentSession();
  let user = sessionRes && sessionRes.user ? sessionRes.user : null;

  if (!user) {
    try {
      const res = await fetch('/api/auth/me');
      const data = await res.json();
      if (data.ok && data.authenticated && data.user) {
        AnkopStorage.set('ankop_session', { user: data.user, authenticatedAt: new Date().toISOString() });
        user = data.user;
      }
    } catch (_) {}
  }

  if (!user) {
    Swal.fire({
      title: 'Sign in to Ankop first!',
      text: `You need to log in or sign up to access ${pageName}.`,
      icon: 'info',
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonText: 'Log in',
      denyButtonText: 'Sign up',
      cancelButtonText: 'Stay here',
      confirmButtonColor: '#D96B43',
      denyButtonColor: '#1C1912',
      cancelButtonColor: '#6E6656'
    }).then(res => {
      if (res.isConfirmed) {
        window.location.href = 'login.html';
      } else if (res.isDenied) {
        window.location.href = 'register.html';
      }
    });
    return false;
  }

  if (requiredRole && user.role !== requiredRole && user.role !== 'admin') {
    if (requiredRole === 'admin') {
      Swal.fire({
        title: 'Admin Access Needed',
        html: `The <strong>Admin Console</strong> is for platform admins only.<br><br><small>Would you like to sign in with the Admin demo account?</small>`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sign in as Admin',
        cancelButtonText: 'Stay in Store',
        confirmButtonColor: '#D96B43',
        cancelButtonColor: '#1C1912'
      }).then(res => {
        if (res.isConfirmed) {
          AnkopStorage.login('admin@ankop.ph', 'password123').then(() => {
            window.location.href = 'admin.html';
          });
        }
      });
      return false;
    } else if (requiredRole === 'seller') {
      Swal.fire({
        title: 'Seller Access Needed',
        html: `The <strong>Seller Studio</strong> is for registered sellers only.<br><br><small>Would you like to sign in with the Seller demo account?</small>`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sign in as Seller',
        cancelButtonText: 'Stay in Store',
        confirmButtonColor: '#D96B43',
        cancelButtonColor: '#1C1912'
      }).then(res => {
        if (res.isConfirmed) {
          AnkopStorage.login('marcos@streetwear.ph', 'password123').then(() => {
            window.location.href = 'seller-dashboard.html';
          });
        }
      });
      return false;
    }
  }

  window.location.href = targetPage;
  return true;
};

// -------------------------------------------------------- guest gate & buyer actions --
async function performGatedAction({ productId, variantId, actionLabel, onSuccess }) {
  const sessionRes = AnkopStorage.getCurrentSession();

  if (!sessionRes || !sessionRes.authenticated) {
    sessionStorage.setItem('lf_pending_action', JSON.stringify({ productId, variantId }));

    const result = await Swal.fire({
      title: 'Sign in to Ankop first!',
      text: `You need to log in or sign up to ${actionLabel}.`,
      icon: 'info',
      showDenyButton: true,
      showCancelButton: true,
      confirmButtonText: 'Log in',
      denyButtonText: 'Sign up',
      cancelButtonText: 'Maybe later',
      confirmButtonColor: '#D96B43',
      denyButtonColor: '#1C1912',
      reverseButtons: true
    });

    if (result.isConfirmed) {
      window.location.href = 'login.html';
    } else if (result.isDenied) {
      window.location.href = 'register.html';
    } else {
      sessionStorage.removeItem('lf_pending_action');
    }
    return;
  }

  onSuccess();
}

function addToCart(productId, variantId = null, btnEl = null) {
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.innerHTML = '<span class="spin">⏳</span> Adding…';
  }

  setTimeout(() => {
    try {
      const data = AnkopStorage.addToCart(productId, variantId, 1);
      if (!data.ok) {
        Swal.fire({ icon: 'error', title: 'Oops', text: data.message || 'Could not add to cart.', confirmButtonColor: '#D96B43' });
        if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = 'Add to Cart'; }
        return;
      }

      const count = data.cart ? data.cart.cartCount : 1;
      const cartCountEl = document.getElementById('cart-count');
      if (cartCountEl) cartCountEl.textContent = count;

      loadTrendingInCarts();

      if (btnEl) {
        btnEl.innerHTML = '✓ Added to Cart!';
        btnEl.style.background = 'var(--green)';
        btnEl.style.borderColor = 'var(--green)';
        setTimeout(() => {
          btnEl.disabled = false;
          btnEl.innerHTML = 'Add to Cart';
          btnEl.style.background = '';
          btnEl.style.borderColor = '';
        }, 1400);
      }

      Swal.fire({
        icon: 'success',
        title: 'Added to cart! 🛍️',
        text: 'Item saved to your Ankop cart.',
        toast: true,
        position: 'top-end',
        timer: 1600,
        showConfirmButton: false
      });
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: 'Could not update cart.', confirmButtonColor: '#D96B43' });
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = 'Add to Cart'; }
    }
  }, 250);
}

function addToWishlist(productId, btnEl) {
  performGatedAction({
    productId,
    actionLabel: "Save to wishlist",
    onSuccess: () => {
      const data = AnkopStorage.toggleWishlist(productId);
      if (data.saved) {
        btnEl.classList.add('active');
        btnEl.textContent = '♥';
        Swal.fire({ icon: 'success', title: 'Saved to Wishlist! ♥', toast: true, position: 'top-end', timer: 1400, showConfirmButton: false });
      } else {
        btnEl.classList.remove('active');
        btnEl.textContent = '♡';
        Swal.fire({ icon: 'info', title: 'Removed from Wishlist', toast: true, position: 'top-end', timer: 1400, showConfirmButton: false });
      }
    }
  });
}

// ------------------------------------------------------------- trending widget --
function loadTrendingInCarts() {
  try {
    const res = AnkopStorage.getProducts();
    const container = document.getElementById('shp-trending-container');
    if (!container) return;

    const items = res.data ? res.data.slice(0, 3) : [];
    if (!items.length) {
      container.innerHTML = `
        <div class="shp-empty-sm" style="padding:16px; text-align:center;">
          <div style="font-size:1.8rem; margin-bottom:4px;">🔥</div>
          <div style="font-size:13px; color:var(--ink-soft);">No trending items yet — be the first to add to cart!</div>
        </div>
      `;
      return;
    }

    container.innerHTML = items.map((item, idx) => `
      <div class="shp-trend-row" onclick="addToCart(${item.id}, ${item.variant_id})">
        <span class="shp-trend-rank">0${idx + 1}</span>
        <div class="shp-trend-info">
          <span class="shp-trend-brand">${item.brand_name || 'Local Brand'}</span>
          <span class="shp-trend-title">${item.title}</span>
        </div>
        <div class="shp-trend-bar-track"><div class="shp-trend-bar-fill" style="width:${95 - (idx * 20)}%"></div></div>
        <span class="shp-trend-price">${peso(item.price)}</span>
      </div>
    `).join('');
  } catch (err) {
    console.error('[loadTrendingInCarts]', err);
  }
}

// --------------------------------------------------------- Header & Profile Renderers --
function renderHeader(user, authenticated) {
  const avatarEl = document.getElementById('greeting-name-avatar');
  const nameEl = document.getElementById('greeting-name');
  const roleBadge = document.getElementById('role-badge');
  const initialsEl = document.getElementById('panel-initials');
  const logoutBtn = document.getElementById('logout-btn');
  const subcopy = document.getElementById('dash-subcopy');

  const char = user && user.name ? user.name.charAt(0).toUpperCase() : (authenticated ? 'U' : 'G');

  if (avatarEl) avatarEl.textContent = char;
  if (initialsEl) initialsEl.textContent = char;

  if (authenticated && user) {
    if (nameEl) nameEl.textContent = user.name || 'User';
    if (roleBadge) {
      roleBadge.textContent = (user.role || 'buyer').toUpperCase();
      roleBadge.className = `role-badge ${user.role || 'buyer'}`;
    }
    if (logoutBtn) logoutBtn.style.display = 'block';

    if (subcopy) {
      subcopy.textContent = user.role === 'seller'
        ? `Welcome to your Shop Manager, ${user.store_name || user.name}! Manage drops, orders, and sales.`
        : `Welcome back, ${user.name}! Exclusive local clothing drops restocked daily.`;
    }
  } else {
    if (nameEl) nameEl.textContent = 'Guest';
    if (roleBadge) {
      roleBadge.textContent = 'GUEST';
      roleBadge.className = 'role-badge guest';
    }
    if (logoutBtn) logoutBtn.style.display = 'none';
    if (subcopy) subcopy.textContent = 'Browse freely — sign in when you\'re ready to add items to your cart.';
  }
}

function renderCategories(categories) {
  const wrap = document.getElementById('cat-scroll');
  if (!wrap) return;
  wrap.innerHTML = `
    <div class="shp-cat" onclick="loadBuyerFeed()">
      <div class="icon-circle">✨</div>
      <div class="label">All Finds</div>
    </div>
  ` + categories.map(c => `
    <div class="shp-cat" onclick="filterByCategory('${c.slug}')">
      <div class="icon-circle">${c.icon_emoji || CATEGORY_ICONS[c.name] || '👕'}</div>
      <div class="label">${c.name}</div>
    </div>
  `).join('');
}

function filterByCategory(slug) {
  loadBuyerFeed(slug);
}

function renderBuyerListings(listings) {
  const grid = document.getElementById('tag-grid');
  const sectionTitle = document.getElementById('feed-title');
  if (sectionTitle) sectionTitle.innerHTML = '<span class="flame">🔥</span> Fresh drops & local clothing finds';
  if (!grid) return;

  if (!listings || !listings.length) {
    grid.innerHTML = `
      <div class="shp-empty" style="grid-column: 1 / -1; text-align:center; padding:48px 20px;">
        <div style="font-size:3.5rem; margin-bottom:12px; animation: float 2s infinite ease-in-out;">🔍👕</div>
        <h3 style="font-family:var(--font-display); font-size:20px; margin-bottom:6px;">No clothing items found!</h3>
        <p style="font-size:13.5px; color:var(--ink-soft); max-width:400px; margin:0 auto 16px;">
          Try searching for another keyword like "hoodie", "denim", "linen", "barong", or "tee".
        </p>
        <button class="shp-primary-btn" onclick="clearSearch()" style="max-width:200px; margin:0 auto;">Clear Search</button>
      </div>`;
    return;
  }

  grid.innerHTML = listings.map((item) => {
    const price = item.base_price || item.price;
    const pct = discountPercent(price, item.original_price);
    const stock = item.stock_count !== undefined ? item.stock_count : (item.stock_qty || 50);
    const outOfStock = stock === 0;

    return `
      <div class="shp-card shp-product-card">
        <div class="img-wrap" onclick="window.location.href='product-detail.html?id=${item.id}'" style="cursor:pointer;">
          <img src="${imageFor(item)}" alt="${item.title}" loading="lazy">
          ${pct ? `<span class="shp-badge-discount">-${pct}%</span>` : ''}
          ${outOfStock ? `<span class="shp-badge-out">Sold out</span>` : ''}
          <button class="shp-wishlist" data-id="${item.id}" title="Save" onclick="event.stopPropagation()">♡</button>
        </div>
        <div class="info">
          <div class="title" onclick="window.location.href='product-detail.html?id=${item.id}'" style="cursor:pointer;">${item.title}</div>
          <div class="brand" onclick="window.location.href='seller-store.html?brand=${encodeURIComponent(item.brand_name || 'Highminds Streetwear')}'" style="cursor:pointer; text-decoration:underline;">${item.brand_name || 'Local Clothing Brand'}</div>
          <div class="price-row">
            <span class="price">${peso(price)}</span>
            ${item.original_price ? `<span class="price-original">${peso(item.original_price)}</span>` : ''}
          </div>
          <div class="meta-row">
            <span class="rating">${starRow(item.rating || 4.8)} <span style="font-weight:700; color:var(--ink);">${(item.rating || 4.8).toFixed(1)}</span></span>
            <span>${formatSold(item.sold_count || 0)}</span>
          </div>
          <button class="shp-add-cart-btn" data-id="${item.id}" ${outOfStock ? 'disabled' : ''}>
            ${outOfStock ? 'Sold out' : 'Add to Cart'}
          </button>
        </div>
      </div>`;
  }).join('');

  grid.querySelectorAll('.shp-add-cart-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => addToCart(Number(btn.dataset.id), null, e.currentTarget));
  });
  grid.querySelectorAll('.shp-wishlist').forEach((btn) => {
    btn.addEventListener('click', () => addToWishlist(Number(btn.dataset.id), btn));
  });
}

function loadBuyerFeed(categorySlug = null) {
  try {
    const res = AnkopStorage.getProducts(categorySlug);
    if (res.ok && res.data) {
      ALL_PRODUCTS = res.data;
      renderBuyerListings(res.data);
    }
  } catch (err) {
    console.error('[loadBuyerFeed]', err);
  }
}

// ------------------------------------------------------------- Search Engine --

/* Inject dropdown container once */
function ensureSearchDropdown() {
  if (document.getElementById('search-dropdown')) return;
  const wrap = document.querySelector('.shp-search');
  if (!wrap) return;
  wrap.style.position = 'relative';
  const dd = document.createElement('div');
  dd.id = 'search-dropdown';
  dd.style.cssText = [
    'position:absolute', 'top:calc(100% + 6px)', 'left:0', 'right:0',
    'background:#24201A', 'border:1.5px solid rgba(217,107,67,0.25)',
    'border-radius:12px',
    'box-shadow:0 12px 36px rgba(28,25,18,0.4)',
    'z-index:1100', 'display:none',
    'max-height:340px', 'overflow-y:auto'
  ].join(';');
  wrap.appendChild(dd);
}

function closeDropdown() {
  const dd = document.getElementById('search-dropdown');
  if (dd) dd.style.display = 'none';
}

function applySearchToGrid(query) {
  const q = sanitizeInput(query).toLowerCase().trim();
  const sectionTitle = document.getElementById('feed-title');
  if (!q) {
    if (sectionTitle) sectionTitle.innerHTML = '<span class="flame">🔥</span> Fresh drops & local clothing finds';
    renderBuyerListings(ALL_PRODUCTS);
    return;
  }
  const filtered = ALL_PRODUCTS.filter(p =>
    (p.title && p.title.toLowerCase().includes(q)) ||
    (p.brand_name && p.brand_name.toLowerCase().includes(q)) ||
    (p.description && p.description.toLowerCase().includes(q)) ||
    (p.category_slug && p.category_slug.toLowerCase().includes(q))
  );
  if (sectionTitle) sectionTitle.innerHTML = `<span class="flame">🔍</span> Results for "${sanitizeInput(query).trim()}"`;
  const grid = document.getElementById('tag-grid');
  if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
  renderBuyerListings(filtered);
  closeDropdown();
}

function renderDropdown(query) {
  const dd = document.getElementById('search-dropdown');
  if (!dd) return;
  const q = sanitizeInput(query).toLowerCase().trim();
  if (!q) { dd.style.display = 'none'; return; }

  const matches = ALL_PRODUCTS.filter(p =>
    (p.title && p.title.toLowerCase().includes(q)) ||
    (p.brand_name && p.brand_name.toLowerCase().includes(q)) ||
    (p.description && p.description.toLowerCase().includes(q)) ||
    (p.category_slug && p.category_slug.toLowerCase().includes(q))
  ).slice(0, 6);

  const esc = (s) => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

  const itemsHTML = matches.map((p) => {
    const thumb = imageFor(p);
    const brand = p.brand_name || 'Local Brand';
    const price = p.base_price || p.price;
    return `
      <div class="srch-row" tabindex="0" data-pid="${p.id}"
        style="display:flex;align-items:center;gap:10px;padding:10px 14px;cursor:pointer;
               border-bottom:1px solid rgba(237,230,214,0.07);transition:background 0.15s;">
        <img src="${esc(thumb)}" alt="" width="40" height="40"
          style="object-fit:cover;border-radius:8px;flex-shrink:0;border:1px solid rgba(237,230,214,0.1);">
        <div style="flex:1;min-width:0;">
          <div style="font-size:13.5px;font-weight:600;color:#EDE6D6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.title)}</div>
          <div style="font-size:11.5px;color:rgba(237,230,214,0.55);">${esc(brand)}</div>
        </div>
        <span style="font-size:12.5px;font-weight:700;color:#D96B43;flex-shrink:0;">${peso(price)}</span>
      </div>`;
  }).join('');

  const cleanQuery = sanitizeInput(query).trim();
  const seeAll = matches.length ? `
    <div class="srch-see-all" tabindex="0"
      style="padding:11px 14px;text-align:center;font-size:12.5px;font-weight:700;
             color:#D96B43;cursor:pointer;border-top:1px solid rgba(217,107,67,0.15);
             background:rgba(217,107,67,0.06);transition:background 0.15s;">
      See all results for &ldquo;${esc(cleanQuery)}&rdquo;
    </div>` : '';

  if (!matches.length) {
    dd.innerHTML = `
      <div style="padding:20px;text-align:center;color:rgba(237,230,214,0.45);font-size:13px;">
        <div style="font-size:2rem;margin-bottom:6px;">🔍</div>
        No results for &ldquo;${esc(cleanQuery)}&rdquo;
      </div>`;
  } else {
    dd.innerHTML = itemsHTML + seeAll;
  }

  /* Wire events safely via addEventListener — no fragile inline onclick */
  dd.querySelectorAll('.srch-row').forEach(el => {
    el.addEventListener('mousedown', e => e.preventDefault());
    el.addEventListener('click', () => applySearchToGrid(query));
    el.addEventListener('mouseover', () => { el.style.background = 'rgba(217,107,67,0.1)'; });
    el.addEventListener('mouseout',  () => { el.style.background = ''; });
  });

  const seeAllEl = dd.querySelector('.srch-see-all');
  if (seeAllEl) {
    seeAllEl.addEventListener('mousedown', e => e.preventDefault());
    seeAllEl.addEventListener('click', () => applySearchToGrid(query));
    seeAllEl.addEventListener('mouseover', () => { seeAllEl.style.background = 'rgba(217,107,67,0.15)'; });
    seeAllEl.addEventListener('mouseout',  () => { seeAllEl.style.background = 'rgba(217,107,67,0.06)'; });
  }

  dd.style.display = 'block';
}


function setupSearchEngine() {
  ensureSearchDropdown();
  const searchInput = document.querySelector('.shp-search input');
  if (!searchInput) return;

  let debounceTimer;

  searchInput.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    const raw = e.target.value;
    if (!raw.trim()) {
      closeDropdown();
      const sectionTitle = document.getElementById('feed-title');
      if (sectionTitle) sectionTitle.innerHTML = '<span class="flame">🔥</span> Fresh drops & local clothing finds';
      renderBuyerListings(ALL_PRODUCTS);
      return;
    }
    debounceTimer = setTimeout(() => renderDropdown(raw), 300);
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      clearTimeout(debounceTimer);
      applySearchToGrid(searchInput.value);
    }
    if (e.key === 'Escape') {
      closeDropdown();
      searchInput.blur();
    }
  });

  /* close dropdown when clicking outside */
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.shp-search')) closeDropdown();
  });
}

window.clearSearch = function () {
  const searchInput = document.querySelector('.shp-search input');
  if (searchInput) searchInput.value = '';
  closeDropdown();
  const sectionTitle = document.getElementById('feed-title');
  if (sectionTitle) sectionTitle.innerHTML = '<span class="flame">🔥</span> Fresh drops & local clothing finds';
  renderBuyerListings(ALL_PRODUCTS);
};

// ------------------------------------------------------------- Logout with SweetAlert2 --
window.confirmLogout = function () {
  Swal.fire({
    title: 'Log out of Ankop?',
    text: 'Are you sure you want to sign out of your account?',
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: 'Yes, Log out',
    cancelButtonText: 'Cancel',
    confirmButtonColor: '#B4503B',
    cancelButtonColor: '#1C1912'
  }).then(async (result) => {
    if (result.isConfirmed) {
      try { await fetch('/api/auth/logout', { method: 'POST' }); } catch (_) {}
      AnkopStorage.logout();
      Swal.fire({
        icon: 'success',
        title: 'Logged out!',
        text: 'Thanks for visiting Ankop. See you soon!',
        toast: true,
        position: 'top-end',
        timer: 1600,
        showConfirmButton: false
      });
      setTimeout(() => {
        window.location.href = 'login.html';
      }, 900);
    }
  });
};

// ------------------------------------------------------------- Cart FAB Init --
function initCartFab() {
  const fab = document.getElementById('cart-fab');
  if (!fab) return;

  /* Scroll hide / reveal */
  let lastY = window.scrollY;
  window.addEventListener('scroll', function () {
    const y = window.scrollY;
    if (y > lastY && y > 80) {
      fab.classList.add('fab-hidden');
    } else {
      fab.classList.remove('fab-hidden');
    }
    lastY = y;
  }, { passive: true });

  /* Pulse on cart count change */
  const badge = document.getElementById('cart-count');
  if (badge) {
    const observer = new MutationObserver(() => {
      fab.classList.remove('fab-pulse');
      void fab.offsetWidth; // reflow to restart animation
      fab.classList.add('fab-pulse');
      setTimeout(() => fab.classList.remove('fab-pulse'), 600);
    });
    observer.observe(badge, { childList: true, characterData: true, subtree: true });
  }
}

function loadDashboard() {
  try {
    const authData = AnkopStorage.getCurrentSession();
    const catData = AnkopStorage.getCategories();
    CATEGORIES = catData.ok ? catData.data : [];
    renderCategories(CATEGORIES);

    const cartData = AnkopStorage.getCart();
    const count = cartData.ok && cartData.cart ? cartData.cart.cartCount : 0;
    const cartCountEl = document.getElementById('cart-count');
    if (cartCountEl) cartCountEl.textContent = count;

    if (authData.ok && authData.authenticated && authData.user) {
      CURRENT_USER = authData.user;
      renderHeader(authData.user, true);
    } else {
      renderHeader(null, false);
    }

    loadBuyerFeed();
    loadTrendingInCarts();
    setupSearchEngine();
    initCartFab();

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.removeAttribute('onclick');
      logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        window.confirmLogout();
      });
    }
  } catch (err) {
    console.error('[loadDashboard]', err);
  }
}

document.addEventListener('DOMContentLoaded', loadDashboard);

// Auto-close profile panel dropdown when clicking outside
document.addEventListener('click', (e) => {
  const panel = document.getElementById('profilePanel');
  const avatarBtn = e.target.closest('.shp-avatar-btn');
  if (panel && panel.style.display === 'block' && !panel.contains(e.target) && !avatarBtn) {
    panel.style.display = 'none';
  }
});
