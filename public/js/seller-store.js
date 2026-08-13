/**
 * public/js/seller-store.js
 * Public Seller Storefront Controller for Ankop Marketplace.
 */

(function () {
  'use strict';

  let CURRENT_BRAND = 'Highminds Streetwear';

  function peso(amount) {
    return '₱' + Number(amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 });
  }

  function getQueryParam(param) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(param);
  }

  async function renderStorefront() {
    const sellerId = getQueryParam('seller_id') || getQueryParam('id');
    const brandParam = getQueryParam('brand');

    let brand = brandParam || 'Highminds Streetwear';

    const res = AnkopStorage.getProducts();
    const allProducts = res.ok && res.data ? res.data : [];

    let storeProducts = [];
    if (sellerId) {
      storeProducts = allProducts.filter(p => String(p.seller_id) === String(sellerId));
      if (storeProducts.length && storeProducts[0].brand_name) {
        brand = storeProducts[0].brand_name;
      }
    } else {
      storeProducts = allProducts.filter(p => 
        (p.brand_name || '').toLowerCase() === brand.toLowerCase() || brand === 'Highminds Streetwear'
      );
    }

    CURRENT_BRAND = brand;
    document.title = `${brand} — Ankop Storefront`;

    const avatar = document.getElementById('ss-avatar');
    const title = document.getElementById('ss-brand-title');
    const btnFollow = document.getElementById('ss-btn-follow');

    if (avatar) avatar.textContent = brand.charAt(0).toUpperCase();
    if (title) title.innerHTML = `${brand} <span class="ss-verified">✓ Verified PH Brand</span>`;

    // Check follow state
    const followed = AnkopStorage.getFollowedBrands();
    const isFollowing = followed.includes(brand);
    if (btnFollow) {
      btnFollow.textContent = isFollowing ? '✓ Following' : '+ Follow Brand';
      btnFollow.className = `ss-btn-follow ${isFollowing ? 'following' : ''}`;
    }

    const dropsCount = document.getElementById('ss-drops-count');
    if (dropsCount) dropsCount.textContent = `${storeProducts.length} Active Drops`;

    renderStoreGrid(storeProducts);
  }

  function renderStoreGrid(listings) {
    const grid = document.getElementById('ss-product-grid');
    if (!grid) return;

    if (!listings || !listings.length) {
      grid.innerHTML = `
        <div class="shp-empty" style="grid-column: 1 / -1; text-align:center; padding:48px 20px;">
          <div style="font-size:3.5rem; margin-bottom:12px;">👕</div>
          <h3>No active drops found for this store.</h3>
          <p style="font-size:13.5px; color:var(--ink-soft);">Check back soon for new local clothing releases!</p>
        </div>`;
      return;
    }

    grid.innerHTML = listings.map(item => {
      const price = item.base_price || item.price;
      const img = item.image_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500';

      return `
        <div class="shp-card shp-product-card" onclick="window.location.href='product-detail.html?id=${item.id}'" style="cursor:pointer;">
          <div class="img-wrap">
            <img src="${img}" alt="${item.title}" loading="lazy">
            <button class="shp-wishlist" onclick="event.stopPropagation(); addToWishlist(${item.id}, this)">♡</button>
          </div>
          <div class="info">
            <div class="title">${item.title}</div>
            <div class="brand">${item.brand_name || CURRENT_BRAND}</div>
            <div class="price-row">
              <span class="price">${peso(price)}</span>
            </div>
            <button class="shp-add-cart-btn" onclick="event.stopPropagation(); addToCartFromStore(${item.id}, this)">
              Add to Cart
            </button>
          </div>
        </div>`;
    }).join('');
  }

  window.addToCartFromStore = function (productId, btnEl) {
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '✓ Added!';
      setTimeout(() => { btnEl.disabled = false; btnEl.innerHTML = 'Add to Cart'; }, 1400);
    }
    AnkopStorage.addToCart(productId, null, 1);
    Swal.fire({
      icon: 'success',
      title: 'Added to Cart! 🛍️',
      toast: true,
      position: 'top-end',
      timer: 1400,
      showConfirmButton: false
    });
  };

  window.toggleFollowStore = function () {
    const res = AnkopStorage.toggleFollowBrand(CURRENT_BRAND);
    const btnFollow = document.getElementById('ss-btn-follow');
    if (btnFollow) {
      btnFollow.textContent = res.isFollowing ? '✓ Following' : '+ Follow Brand';
      btnFollow.className = `ss-btn-follow ${res.isFollowing ? 'following' : ''}`;
    }
    Swal.fire({
      icon: res.isFollowing ? 'success' : 'info',
      title: res.isFollowing ? `Following ${CURRENT_BRAND}! 🎉` : `Unfollowed ${CURRENT_BRAND}`,
      toast: true,
      position: 'top-end',
      timer: 1500,
      showConfirmButton: false
    });
  };

  document.addEventListener('DOMContentLoaded', renderStorefront);

})();
