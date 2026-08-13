/**
 * public/js/product-detail.js
 * Product Detail Page Controller for Ankop Marketplace.
 */

(function () {
  'use strict';

  let CURRENT_PRODUCT = null;

  function peso(amount) {
    return '₱' + Number(amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 });
  }

  function getQueryParam(param) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(param);
  }

  function renderProduct(product) {
    CURRENT_PRODUCT = product;

    document.title = `${product.title} — Ankop`;

    const mainImg = document.getElementById('pd-main-image');
    const brandLink = document.getElementById('pd-brand-name');
    const title = document.getElementById('pd-title');
    const price = document.getElementById('pd-price');
    const origPrice = document.getElementById('pd-orig-price');
    const discBadge = document.getElementById('pd-disc-badge');
    const stars = document.getElementById('pd-stars');
    const ratingNum = document.getElementById('pd-rating-num');
    const soldCount = document.getElementById('pd-sold-count');
    const desc = document.getElementById('pd-description');
    const thumbsContainer = document.getElementById('pd-thumbs-container');

    const mainPhoto = product.image_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800';
    if (mainImg) mainImg.src = mainPhoto;

    if (brandLink) {
      brandLink.textContent = `🏢 ${product.brand_name || 'Local Brand'}`;
      brandLink.href = `seller-store.html?brand=${encodeURIComponent(product.brand_name || '')}`;
    }

    if (title) title.textContent = product.title;
    if (price) price.textContent = peso(product.base_price || product.price);

    if (product.original_price && product.original_price > product.price) {
      if (origPrice) {
        origPrice.textContent = peso(product.original_price);
        origPrice.style.display = 'inline';
      }
      if (discBadge) {
        const pct = Math.round((1 - product.price / product.original_price) * 100);
        discBadge.textContent = `-${pct}% OFF`;
        discBadge.style.display = 'inline';
      }
    } else {
      if (origPrice) origPrice.style.display = 'none';
      if (discBadge) discBadge.style.display = 'none';
    }

    if (stars) {
      const full = Math.round(product.rating || 4.8);
      stars.textContent = '★'.repeat(full) + '☆'.repeat(5 - full);
    }
    if (ratingNum) ratingNum.textContent = (product.rating || 4.8).toFixed(1);
    if (soldCount) soldCount.textContent = `${product.sold_count || 42} sold`;

    if (desc) {
      desc.textContent = product.description || 'Crafted with premium Philippine fabrics. Made with high GSM weight and pre-shrunk cotton for maximum comfort.';
    }

    // Render Gallery Thumbnails
    const photos = [
      mainPhoto,
      'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=500',
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500'
    ];

    if (thumbsContainer) {
      thumbsContainer.innerHTML = photos.map((url, i) => `
        <div class="pd-thumb ${i === 0 ? 'active' : ''}" onclick="switchMainImage('${url}', this)">
          <img src="${url}" alt="Thumbnail ${i + 1}">
        </div>
      `).join('');
    }
  }

  window.switchMainImage = function (url, thumbEl) {
    const mainImg = document.getElementById('pd-main-image');
    if (mainImg) mainImg.src = url;
    document.querySelectorAll('.pd-thumb').forEach(t => t.classList.remove('active'));
    if (thumbEl) thumbEl.classList.add('active');
  };

  function renderReviews(productId) {
    const container = document.getElementById('reviews-container');
    if (!container) return;

    const res = AnkopStorage.getProductReviews(productId);
    const reviews = res.reviews || [];

    if (!reviews.length) {
      container.innerHTML = `
        <div class="shp-empty-sm" style="padding:24px; text-align:center;">
          <div style="font-size:2rem; margin-bottom:6px;">⭐</div>
          <div style="font-size:13.5px; color:var(--ink-soft);">No reviews yet for this product drop. Be the first to leave a review!</div>
        </div>`;
      return;
    }

    container.innerHTML = reviews.map(r => `
      <div class="pd-review-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <div>
            <strong style="font-size:14px;">${r.user_name}</strong>
            ${r.verified ? '<span style="background:rgba(79,122,82,0.12); color:var(--green); font-size:11px; font-weight:800; padding:2px 6px; border-radius:6px; margin-left:6px;">Verified Buyer</span>' : ''}
          </div>
          <span style="color:var(--star); font-size:13px;">${'★'.repeat(r.rating)}</span>
        </div>
        <p style="font-size:13px; color:var(--ink-soft); margin:0 0 4px; line-height:1.5;">${r.comment}</p>
        <div style="font-size:11px; color:var(--ink-faint);">${new Date(r.created_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
      </div>
    `).join('');
  }

  function setupActions() {
    const btnCart = document.getElementById('pd-btn-cart');
    const btnBuy = document.getElementById('pd-btn-buy');

    if (btnCart) {
      btnCart.addEventListener('click', () => {
        if (!CURRENT_PRODUCT) return;
        AnkopStorage.addToCart(CURRENT_PRODUCT.id, CURRENT_PRODUCT.variant_id, 1);
        Swal.fire({
          icon: 'success',
          title: 'Added to Cart! 🛍️',
          text: `"${CURRENT_PRODUCT.title}" saved to your Ankop cart.`,
          toast: true,
          position: 'top-end',
          timer: 1600,
          showConfirmButton: false
        });
      });
    }

    if (btnBuy) {
      btnBuy.addEventListener('click', () => {
        if (!CURRENT_PRODUCT) return;
        AnkopStorage.addToCart(CURRENT_PRODUCT.id, CURRENT_PRODUCT.variant_id, 1);
        window.location.href = 'checkout.html';
      });
    }

    // Chip selectors
    document.querySelectorAll('.pd-chips .pd-chip').forEach(chip => {
      chip.addEventListener('click', function () {
        this.parentElement.querySelectorAll('.pd-chip').forEach(c => c.classList.remove('active'));
        this.classList.add('active');
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const productId = getQueryParam('id') || 1;
    const res = AnkopStorage.getProductById(productId);

    if (res.ok && res.data) {
      renderProduct(res.data);
      renderReviews(productId);
    } else {
      // Fallback
      const fallbackRes = AnkopStorage.getProducts();
      if (fallbackRes.data && fallbackRes.data.length) {
        renderProduct(fallbackRes.data[0]);
        renderReviews(fallbackRes.data[0].id);
      }
    }

    setupActions();
  });

})();

// Size Guide Fit Calculator (global scope for onclick)
function calcFitSize() {
  const h = parseFloat(document.getElementById('sg-height').value);
  const w = parseFloat(document.getElementById('sg-weight').value);
  const el = document.getElementById('sg-fit-result');
  if (!el) return;

  if (!h || !w || h < 100 || h > 220 || w < 30 || w > 150) {
    el.className = 'sg-fit-result show';
    el.style.borderColor = 'var(--red)';
    el.style.color = 'var(--red)';
    el.textContent = '⚠ Please enter valid height (100–220 cm) and weight (30–150 kg).';
    return;
  }

  const bmi = w / ((h / 100) ** 2);
  let size = 'M';
  if (h <= 163 && w <= 60) size = 'S';
  else if (h <= 170 && w <= 70) size = 'M';
  else if (h <= 178 && w <= 80) size = 'L';
  else if (h <= 185 && w <= 90) size = 'XL';
  else size = '2XL';

  el.className = 'sg-fit-result show';
  el.style.borderColor = '';
  el.style.color = '';
  el.innerHTML = `✅ Based on your measurements (${h} cm / ${w} kg), we recommend size <strong style="font-size:18px;">${size}</strong>`;
}

// Voucher Claim from Product Detail Page (global scope for onclick)
function claimVoucherFromPD(code) {
  if (typeof AnkopStorage === 'undefined') return;
  const result = AnkopStorage.claimVoucher(code);
  if (typeof Swal !== 'undefined') {
    Swal.fire({
      icon: result.ok ? 'success' : 'info',
      title: result.ok ? 'Voucher Saved! 🎉' : 'Already Claimed',
      text: result.message,
      toast: true,
      position: 'top-end',
      timer: 2200,
      showConfirmButton: false
    });
  }
}
