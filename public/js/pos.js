/**
 * public/js/pos.js
 * Ankop POS Terminal Controller
 * Manages product variant selection, cart state, client search, and checkout.
 */

(function () {
  'use strict';

  let ALL_VARIANTS = [];
  let CART = [];
  let SELECTED_PAYMENT = 'cash';
  let SELLER_PROFILE = null;

  function peso(amount) {
    return '₱' + Number(amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 });
  }

  // ── Auth Check & Verification Gate ────────────────────────────────────────

  async function checkAuthAndKyc() {
    try {
      const res = await fetch('/api/seller/dashboard');
      const data = await res.json();
      if (!data.ok) throw new Error(data.message || 'Access denied');

      SELLER_PROFILE = data.onboarding;

      if (!SELLER_PROFILE || SELLER_PROFILE.onboarding_status !== 'kyc_verified') {
        await Swal.fire({
          icon: 'error',
          title: 'KYC Verification Required',
          text: 'You must complete the business onboarding and be approved by an admin to access the POS Terminal.',
          confirmButtonColor: '#D96B43',
          confirmButtonText: 'Go to Dashboard'
        });
        window.location.href = 'seller-dashboard.html';
        return false;
      }

      // Display Store Name in header
      const storeNameEl = document.getElementById('pos-store-name');
      if (storeNameEl) {
        storeNameEl.textContent = `${data.user.store_name || 'My Shop'} • In-Store POS`;
      }

      // Initialize listings
      initCatalog(data.listings || []);
      return true;
    } catch (err) {
      console.error('[pos.checkAuthAndKyc]', err);
      await Swal.fire({
        icon: 'warning',
        title: 'Authentication Failed',
        text: 'Please log in with your seller account.',
        confirmButtonColor: '#D96B43'
      });
      window.location.href = 'login.html?redirect=pos.html';
      return false;
    }
  }

  // ── Catalog Initialization & Rendering ─────────────────────────────────────

  function initCatalog(listings) {
    ALL_VARIANTS = [];

    listings.forEach(p => {
      // If product has no variants, create a fallback
      const variants = p.variants && p.variants.length ? p.variants : [
        { id: null, sku: `SKU-${p.id}`, size: 'Standard', color: 'Default', price: p.base_price, stock_qty: p.stock_count || 0 }
      ];

      variants.forEach(v => {
        ALL_VARIANTS.push({
          product_id: p.id,
          variant_id: v.id,
          title: p.title,
          sku: v.sku || `SKU-${p.id}`,
          size: v.size || 'Standard',
          color: v.color || 'Default',
          price: Number(v.price || p.base_price || 0),
          stock_qty: Number(v.stock_qty || 0),
          image_url: p.image_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=300'
        });
      });
    });

    renderCatalog(ALL_VARIANTS);
    setupSearch();
  }

  function renderCatalog(variants) {
    const listEl = document.getElementById('pos-products-list');
    if (!listEl) return;

    if (!variants.length) {
      listEl.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--ink-soft);">
          No matching products found.
        </div>`;
      return;
    }

    listEl.innerHTML = variants.map(v => {
      const stockClass = v.stock_qty <= 5 ? 'low' : 'ok';
      const stockLabel = v.stock_qty === 0 ? 'SOLD OUT' : `${v.stock_qty} in stock`;
      const isSoldOut = v.stock_qty === 0;

      return `
        <div class="pos-product-card" onclick="handleCardClick(${v.variant_id}, ${isSoldOut})">
          <img src="${v.image_url}" alt="${v.title}" class="pos-product-img">
          <div class="pos-product-title" title="${v.title}">${v.title}</div>
          <div class="pos-variant-badge">
            ${v.size} / ${v.color}
          </div>
          <div style="font-size:10px; font-family:monospace; color:var(--ink-soft); margin-bottom: 6px;">
            SKU: ${v.sku}
          </div>
          <div class="pos-product-footer">
            <div class="pos-product-price">${peso(v.price)}</div>
            <div class="pos-product-stock ${stockClass}">${stockLabel}</div>
          </div>
        </div>`;
    }).join('');
  }

  window.handleCardClick = function(variantId, isSoldOut) {
    if (isSoldOut) {
      Swal.fire({
        icon: 'warning',
        title: 'Out of Stock',
        text: 'This variant has no remaining inventory.',
        confirmButtonColor: '#D96B43',
        toast: true,
        position: 'top-end',
        timer: 2000,
        showConfirmButton: false
      });
      return;
    }
    addToCart(variantId);
  };

  // ── Search & Filter ────────────────────────────────────────────────────────

  function setupSearch() {
    const searchInput = document.getElementById('pos-search');
    if (!searchInput) return;

    searchInput.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase().trim();
      if (!query) {
        renderCatalog(ALL_VARIANTS);
        return;
      }

      const filtered = ALL_VARIANTS.filter(v => 
        v.title.toLowerCase().includes(query) ||
        v.sku.toLowerCase().includes(query) ||
        v.size.toLowerCase().includes(query) ||
        v.color.toLowerCase().includes(query)
      );

      renderCatalog(filtered);
    });
  }

  // ── Cart Operations ────────────────────────────────────────────────────────

  function addToCart(variantId) {
    const variant = ALL_VARIANTS.find(v => v.variant_id === variantId);
    if (!variant) return;

    const existing = CART.find(item => item.variant_id === variantId);
    if (existing) {
      if (existing.qty >= variant.stock_qty) {
        Swal.fire({
          icon: 'warning',
          title: 'Insufficient Stock',
          text: `Only ${variant.stock_qty} unit(s) available.`,
          confirmButtonColor: '#D96B43',
          toast: true,
          position: 'top-end',
          timer: 2000,
          showConfirmButton: false
        });
        return;
      }
      existing.qty++;
    } else {
      CART.push({
        variant_id: variant.variant_id,
        title: variant.title,
        size: variant.size,
        color: variant.color,
        price: variant.price,
        max_stock: variant.stock_qty,
        qty: 1
      });
    }

    renderCart();
  }

  window.updateCartQty = function (variantId, delta) {
    const item = CART.find(i => i.variant_id === variantId);
    if (!item) return;

    const newQty = item.qty + delta;
    if (newQty < 1) {
      removeFromCart(variantId);
      return;
    }

    if (newQty > item.max_stock) {
      Swal.fire({
        icon: 'warning',
        title: 'Stock Limit Reached',
        text: `Cannot add more than ${item.max_stock} units.`,
        confirmButtonColor: '#D96B43',
        toast: true,
        position: 'top-end',
        timer: 1800,
        showConfirmButton: false
      });
      return;
    }

    item.qty = newQty;
    renderCart();
  };

  window.removeFromCart = function (variantId) {
    CART = CART.filter(i => i.variant_id !== variantId);
    renderCart();
  };

  function renderCart() {
    const listEl = document.getElementById('pos-cart-items');
    const countEl = document.getElementById('cart-item-count');
    if (!listEl) return;

    if (!CART.length) {
      listEl.innerHTML = `
        <div style="text-align: center; padding: 30px 10px; color: var(--ink-soft); font-size:13px;">
          Cart is empty. Click products on the left to add.
        </div>`;
      if (countEl) countEl.textContent = '0 items';
      updateTotals();
      return;
    }

    const totalItems = CART.reduce((sum, item) => sum + item.qty, 0);
    if (countEl) countEl.textContent = `${totalItems} item(s)`;

    listEl.innerHTML = CART.map(item => `
      <div class="pos-cart-item">
        <div style="flex:1;">
          <div class="pos-cart-item-title">${item.title}</div>
          <div class="pos-cart-item-meta">${item.size} / ${item.color}</div>
        </div>
        <div class="pos-qty-ctrl">
          <button class="pos-qty-btn" onclick="updateCartQty(${item.variant_id}, -1)">−</button>
          <span class="pos-qty-val">${item.qty}</span>
          <button class="pos-qty-btn" onclick="updateCartQty(${item.variant_id}, 1)">+</button>
        </div>
        <div class="pos-cart-item-price">
          ${peso(item.price * item.qty)}
        </div>
        <button class="pos-remove-btn" onclick="removeFromCart(${item.variant_id})" title="Remove item">×</button>
      </div>`).join('');

    updateTotals();
  }

  function updateTotals() {
    const subtotal = CART.reduce((sum, item) => sum + (item.price * item.qty), 0);
    const discountInput = document.getElementById('pos-discount');
    const discountAmt = discountInput ? Number(discountInput.value) || 0 : 0;
    const grandTotal = Math.max(0, subtotal - discountAmt);

    const subtotalEl = document.getElementById('pos-subtotal');
    const grandTotalEl = document.getElementById('pos-grand-total');

    if (subtotalEl) subtotalEl.textContent = peso(subtotal);
    if (grandTotalEl) grandTotalEl.textContent = peso(grandTotal);
  }

  // Setup discount input change listener
  document.getElementById('pos-discount')?.addEventListener('input', updateTotals);

  // ── Payment / Checkout ─────────────────────────────────────────────────────

  window.setPaymentMethod = function (method) {
    SELECTED_PAYMENT = method;
    document.getElementById('btn-pay-cash').classList.toggle('active', method === 'cash');
    document.getElementById('btn-pay-card').classList.toggle('active', method === 'card');
  };

  window.processCheckout = async function () {
    if (!CART.length) {
      Swal.fire({
        icon: 'error',
        title: 'Empty Cart',
        text: 'Please add at least one product before submitting.',
        confirmButtonColor: '#D96B43'
      });
      return;
    }

    const subtotal = CART.reduce((sum, item) => sum + (item.price * item.qty), 0);
    const discountAmt = Number(document.getElementById('pos-discount')?.value) || 0;
    const grandTotal = Math.max(0, subtotal - discountAmt);

    const confirmRes = await Swal.fire({
      title: 'Confirm Checkout',
      html: `
        <div style="text-align:left; font-size:14px;">
          <p>Complete this sale with the following details?</p>
          <hr style="margin:10px 0; border:none; border-top:1px dashed #ccc;">
          <table style="width:100%;">
            <tr><td>Subtotal:</td><td style="text-align:right; font-weight:700;">${peso(subtotal)}</td></tr>
            ${discountAmt > 0 ? `<tr><td>Discount:</td><td style="text-align:right; font-weight:700; color:var(--red);">-${peso(discountAmt)}</td></tr>` : ''}
            <tr style="font-size:16px; font-weight:800;"><td>Total:</td><td style="text-align:right; color:var(--terracotta);">${peso(grandTotal)}</td></tr>
          </table>
          <hr style="margin:10px 0; border:none; border-top:1px dashed #ccc;">
          <p>Method: <strong>${SELECTED_PAYMENT.toUpperCase()}</strong></p>
        </div>`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: '⚡ Confirm Sale',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#D96B43',
      cancelButtonColor: '#1C1912'
    });

    if (!confirmRes.isConfirmed) return;

    try {
      const payload = {
        items: CART.map(item => ({ variant_id: item.variant_id, qty: item.qty })),
        paymentMethod: SELECTED_PAYMENT,
        discount: discountAmt
      };

      const res = await fetch('/api/pos/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!data.ok) throw new Error(data.message || 'Server error');

      // Success
      await Swal.fire({
        icon: 'success',
        title: 'Transaction Successful! 🎉',
        text: `Transaction ${data.transaction.transactionNumber} completed.`,
        confirmButtonColor: '#D96B43',
        showCancelButton: true,
        confirmButtonText: '🖨️ View/Print Receipt',
        cancelButtonText: 'Start New Sale'
      }).then((result) => {
        if (result.isConfirmed) {
          // Open printable receipt in new window
          window.open(`/api/pos/transactions/${data.transaction.transactionId}/receipt`, '_blank');
        }
      });

      // Clear cart & Reload inventory
      CART = [];
      document.getElementById('pos-discount').value = 0;
      renderCart();
      await checkAuthAndKyc();

    } catch (err) {
      console.error('[pos.processCheckout]', err);
      Swal.fire({
        icon: 'error',
        title: 'Checkout Failed',
        text: err.message || 'An error occurred during checkout.',
        confirmButtonColor: '#D96B43'
      });
    }
  };

  // ── Init ──────────────────────────────────────────────────────────────────

  document.addEventListener('DOMContentLoaded', () => {
    checkAuthAndKyc();
  });

})();
