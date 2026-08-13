/**
 * public/js/add-product.js
 * Seller Studio Controller for Adding Product Drops (100% Offline LocalStorage Engine).
 */

(function () {
  'use strict';

  let CURRENT_SELLER = null;
  let UPLOADED_IMAGES = [
    'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=600' // Default seed sample photo
  ];
  let AUTOSAVE_TIMER = null;

  // ------------------------------------------------------------- 1. Access Control --
  async function checkSellerAccess() {
    const sessionRes = AnkopStorage.getCurrentSession();
    const user = sessionRes && sessionRes.user ? sessionRes.user : null;

    if (!user) {
      // 0.1 No user logged in
      const res = await Swal.fire({
        title: 'Please log in to continue',
        text: 'Accessing the Seller Studio requires a logged-in seller account.',
        icon: 'info',
        showCancelButton: true,
        confirmButtonText: 'Log in as Seller',
        cancelButtonText: 'Back to Marketplace',
        confirmButtonColor: '#D96B43',
        cancelButtonColor: '#1C1912'
      });

      if (res.isConfirmed) {
        window.location.href = 'login.html?redirect=add-product.html';
      } else {
        window.location.href = 'dashboard.html';
      }
      return false;
    }

    if (user.role !== 'seller' && user.role !== 'admin') {
      // 0.2 Buyer account logged in
      const res = await Swal.fire({
        title: 'Seller Access Required',
        html: `You are currently logged in as a <strong>Buyer (${user.email})</strong>.<br><br>The Add Product Studio is for registered sellers. Would you like to switch to a Seller account?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Log in as Seller',
        cancelButtonText: 'Return to Shop',
        confirmButtonColor: '#D96B43',
        cancelButtonColor: '#1C1912'
      });

      if (res.isConfirmed) {
        window.location.href = 'login.html?redirect=add-product.html';
      } else {
        window.location.href = 'dashboard.html';
      }
      return false;
    }

    CURRENT_SELLER = user;
    renderSellerHeader(user);
    return true;
  }

  function renderSellerHeader(user) {
    const nameAvatar = document.getElementById('greeting-name-avatar');
    const nameEl = document.getElementById('greeting-name');
    const roleBadge = document.getElementById('role-badge');
    const initialsEl = document.getElementById('panel-initials');
    const storeNameEl = document.getElementById('panel-store-name');
    const storeLabel = document.getElementById('active-store-label');
    const welcomeMsg = document.getElementById('seller-welcome-msg');
    const brandSelect = document.getElementById('prod-brand');

    const char = user.name ? user.name.charAt(0).toUpperCase() : 'S';
    const storeName = user.store_name || `${user.name}'s Apparel`;

    if (nameAvatar) nameAvatar.textContent = char;
    if (initialsEl) initialsEl.textContent = char;
    if (nameEl) nameEl.textContent = user.name;
    if (roleBadge) roleBadge.textContent = 'SELLER';
    if (storeNameEl) storeNameEl.textContent = storeName;
    if (storeLabel) storeLabel.textContent = storeName;
    if (welcomeMsg) welcomeMsg.textContent = `Welcome back, ${user.name}! Add new apparel listings to ${storeName}. All drops undergo admin review.`;

    if (brandSelect && storeName) {
      // Ensure current seller's store is an option in brand select
      let exists = false;
      for (let opt of brandSelect.options) {
        if (opt.value === storeName) { exists = true; break; }
      }
      if (!exists) {
        const opt = document.createElement('option');
        opt.value = storeName;
        opt.textContent = storeName;
        brandSelect.prepend(opt);
      }
      brandSelect.value = storeName;
    }
  }

  // ------------------------------------------------------------- 2. Image Uploader --
  function initImageUploader() {
    const dropzone = document.getElementById('img-dropzone');
    const fileInput = document.getElementById('img-file-input');

    if (!dropzone || !fileInput) return;

    dropzone.addEventListener('click', () => fileInput.click());

    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });

    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));

    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files.length) {
        handleFiles(e.dataTransfer.files);
      }
    });

    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length) {
        handleFiles(e.target.files);
      }
    });

    renderImagePreviews();
  }

  function handleFiles(files) {
    Array.from(files).forEach((file) => {
      if (UPLOADED_IMAGES.length >= 9) return;
      if (!file.type.startsWith('image/')) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        UPLOADED_IMAGES.push(e.target.result);
        renderImagePreviews();
      };
      reader.readAsDataURL(file);
    });
  }

  function renderImagePreviews() {
    const grid = document.getElementById('img-preview-grid');
    const errImg = document.getElementById('err-prod-images');
    if (!grid) return;

    if (errImg && UPLOADED_IMAGES.length > 0) {
      errImg.classList.remove('visible');
    }

    grid.innerHTML = UPLOADED_IMAGES.map((url, idx) => `
      <div class="ap-img-card ${idx === 0 ? 'main-thumb' : ''}">
        <img src="${url}" alt="Product Image ${idx + 1}">
        ${idx === 0 ? '<span class="ap-img-badge">Main</span>' : ''}
        <button type="button" class="ap-img-remove" onclick="removeImage(${idx})" title="Remove image">✕</button>
      </div>
    `).join('');
  }

  window.removeImage = function (index) {
    UPLOADED_IMAGES.splice(index, 1);
    renderImagePreviews();
  };

  // ------------------------------------------------------------- 3. Variation Engine --
  function generateVariantMatrix() {
    const sizesInput = document.getElementById('var-sizes');
    const colorsInput = document.getElementById('var-colors');
    const tbody = document.getElementById('variant-tbody');
    const countLabel = document.getElementById('variant-count-label');
    const basePrice = parseFloat(document.getElementById('prod-price').value || 1450);

    if (!sizesInput || !colorsInput || !tbody) return;

    const sizes = sizesInput.value.split(',').map(s => s.trim()).filter(Boolean);
    const colors = colorsInput.value.split(',').map(c => c.trim()).filter(Boolean);

    if (!sizes.length && !colors.length) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--ink-soft);">No variations configured.</td></tr>`;
      if (countLabel) countLabel.textContent = 'Total SKUs: 0 variants';
      return;
    }

    const sizeList = sizes.length ? sizes : ['Standard'];
    const colorList = colors.length ? colors : ['Standard'];

    const matrix = [];
    sizeList.forEach(s => {
      colorList.forEach(c => {
        matrix.push({ size: s, color: c });
      });
    });

    tbody.innerHTML = matrix.map((item, i) => `
      <tr>
        <td><strong>${item.size} / ${item.color}</strong></td>
        <td><input type="number" class="ap-input var-price" value="${basePrice}" style="width:90px;"></td>
        <td><input type="number" class="ap-input var-stock" value="15" style="width:70px;"></td>
        <td><input type="text" class="ap-input var-sku" value="ANK-${item.size.substring(0, 2).toUpperCase()}-${item.color.substring(0, 2).toUpperCase()}-${100 + i}" style="width:110px;"></td>
      </tr>
    `).join('');

    if (countLabel) countLabel.textContent = `Total SKUs: ${matrix.length} variants generated`;
  }

  // ------------------------------------------------------------- 4. Bulk Pricing Rows --
  function initBulkPricing() {
    const btnAdd = document.getElementById('btn-add-bulk');
    const container = document.getElementById('bulk-pricing-container');
    if (!btnAdd || !container) return;

    btnAdd.addEventListener('click', () => {
      const row = document.createElement('div');
      row.className = 'ap-bulk-row';
      row.innerHTML = `
        <span style="font-size:12px;">Buy</span>
        <input type="number" class="ap-input bulk-qty" placeholder="10" style="width:60px;">
        <span style="font-size:12px;">+ get at ₱</span>
        <input type="number" class="ap-input bulk-price" placeholder="1200" style="width:90px;">
        <button type="button" style="background:none; border:none; color:var(--red); cursor:pointer; font-weight:700;" onclick="this.parentElement.remove()">✕</button>
      `;
      container.appendChild(row);
    });
  }

  // ------------------------------------------------------------- 5. Tag Chips Engine --
  function initTagChips() {
    const input = document.getElementById('tag-input');
    const wrapper = document.getElementById('tags-wrapper');

    if (!input || !wrapper) return;

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        const val = input.value.trim().replace(/,/g, '');
        if (val) {
          const chip = document.createElement('span');
          chip.className = 'ap-tag-chip';
          chip.innerHTML = `${val} <button type="button" onclick="this.parentElement.remove()">×</button>`;
          wrapper.insertBefore(chip, input);
          input.value = '';
        }
      }
    });
  }

  // ------------------------------------------------------------- 6. Draft Autosave --
  function getDraftKey() {
    return CURRENT_SELLER ? `ankop_draft_product_${CURRENT_SELLER.id}` : 'ankop_draft_product_temp';
  }

  function autosaveDraft() {
    if (!CURRENT_SELLER) return;

    const draft = {
      title: document.getElementById('prod-title').value,
      category: document.getElementById('prod-category').value,
      brand: document.getElementById('prod-brand').value,
      description: document.getElementById('prod-desc').value,
      price: document.getElementById('prod-price').value,
      origPrice: document.getElementById('prod-orig-price').value,
      stock: document.getElementById('prod-stock').value,
      sku: document.getElementById('prod-sku').value,
      images: UPLOADED_IMAGES,
      timestamp: new Date().toISOString()
    };

    localStorage.setItem(getDraftKey(), JSON.stringify(draft));
    const statusEl = document.getElementById('autosave-status');
    if (statusEl) {
      statusEl.textContent = `Draft autosaved at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }
  }

  function restoreDraft() {
    if (!CURRENT_SELLER) return;
    const raw = localStorage.getItem(getDraftKey());
    if (!raw) return;

    try {
      const draft = JSON.parse(raw);
      if (draft.title) document.getElementById('prod-title').value = draft.title;
      if (draft.category) document.getElementById('prod-category').value = draft.category;
      if (draft.brand) document.getElementById('prod-brand').value = draft.brand;
      if (draft.description) document.getElementById('prod-desc').value = draft.description;
      if (draft.price) document.getElementById('prod-price').value = draft.price;
      if (draft.origPrice) document.getElementById('prod-orig-price').value = draft.origPrice;
      if (draft.stock) document.getElementById('prod-stock').value = draft.stock;
      if (draft.sku) document.getElementById('prod-sku').value = draft.sku;

      if (draft.images && draft.images.length) {
        UPLOADED_IMAGES = draft.images;
        renderImagePreviews();
      }

      Swal.fire({
        icon: 'info',
        title: 'Draft Restored 📝',
        text: 'We loaded your unsaved draft progress.',
        toast: true,
        position: 'top-end',
        timer: 2000,
        showConfirmButton: false
      });
    } catch (err) {
      console.error('[restoreDraft]', err);
    }
  }

  // ------------------------------------------------------------- 7. Validation & Submit --
  function validateForm() {
    let isValid = true;

    // Reset error states
    document.querySelectorAll('.ap-error-msg').forEach(el => el.classList.remove('visible'));
    document.querySelectorAll('.ap-input, .ap-select').forEach(el => el.classList.remove('error'));

    const titleEl = document.getElementById('prod-title');
    const categoryEl = document.getElementById('prod-category');
    const priceEl = document.getElementById('prod-price');
    const stockEl = document.getElementById('prod-stock');

    if (!titleEl.value.trim() || titleEl.value.trim().length < 5) {
      document.getElementById('err-prod-title').classList.add('visible');
      titleEl.classList.add('error');
      isValid = false;
    }

    if (!categoryEl.value) {
      document.getElementById('err-prod-category').classList.add('visible');
      categoryEl.classList.add('error');
      isValid = false;
    }

    if (!priceEl.value || parseFloat(priceEl.value) <= 0) {
      document.getElementById('err-prod-price').classList.add('visible');
      priceEl.classList.add('error');
      isValid = false;
    }

    if (!stockEl.value || parseInt(stockEl.value) < 0) {
      document.getElementById('err-prod-stock').classList.add('visible');
      stockEl.classList.add('error');
      isValid = false;
    }

    if (UPLOADED_IMAGES.length === 0) {
      document.getElementById('err-prod-images').classList.add('visible');
      isValid = false;
    }

    return isValid;
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (!validateForm()) {
      Swal.fire({
        icon: 'error',
        title: 'Please fix form errors',
        text: 'Check the highlighted fields above before submitting.',
        confirmButtonColor: '#D96B43'
      });
      return;
    }

    const title = document.getElementById('prod-title').value.trim();
    const categoryId = document.getElementById('prod-category').selectedIndex || 1;
    const basePrice = parseFloat(document.getElementById('prod-price').value);
    const originalPrice = document.getElementById('prod-orig-price').value ? parseFloat(document.getElementById('prod-orig-price').value) : null;
    const stockCount = parseInt(document.getElementById('prod-stock').value) || 50;
    const description = document.getElementById('prod-desc').value.trim();
    const brandName = document.getElementById('prod-brand').value;

    const productData = {
      title,
      category_id: categoryId,
      base_price: basePrice,
      original_price: originalPrice,
      stock_count: stockCount,
      description,
      brand_name: brandName,
      image_url: UPLOADED_IMAGES[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500'
    };

    const btnSubmit = document.getElementById('btn-submit-prod');
    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.innerHTML = 'Submitting Drop…';
    }

    setTimeout(() => {
      const res = AnkopStorage.addProduct(productData);

      if (res.ok) {
        // Clear autosaved draft upon success
        localStorage.removeItem(getDraftKey());

        Swal.fire({
          icon: 'success',
          title: 'Submitted for Admin Review! 🎉',
          text: res.message || 'Your clothing drop is now queued in the Admin Review Queue.',
          confirmButtonColor: '#D96B43'
        }).then(() => {
          window.location.href = 'seller-dashboard.html?submitted=true';
        });
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Submission Failed',
          text: res.message || 'Could not submit product drop.',
          confirmButtonColor: '#D96B43'
        });
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.innerHTML = 'Submit Product Drop ➔';
        }
      }
    }, 400);
  }

  // ------------------------------------------------------------- 8. Page Init --
  document.addEventListener('DOMContentLoaded', async () => {
    const hasAccess = await checkSellerAccess();
    if (!hasAccess) return;

    initImageUploader();
    initBulkPricing();
    initTagChips();
    generateVariantMatrix();
    restoreDraft();

    // Event Listeners
    const btnGenMatrix = document.getElementById('btn-gen-matrix');
    if (btnGenMatrix) btnGenMatrix.addEventListener('click', generateVariantMatrix);

    const priceInput = document.getElementById('prod-price');
    if (priceInput) priceInput.addEventListener('input', generateVariantMatrix);

    const form = document.getElementById('add-product-form');
    if (form) form.addEventListener('submit', handleSubmit);

    const btnSaveDraft = document.getElementById('btn-save-draft');
    if (btnSaveDraft) {
      btnSaveDraft.addEventListener('click', () => {
        autosaveDraft();
        Swal.fire({
          icon: 'success',
          title: 'Draft Saved 💾',
          text: 'Your progress has been saved to local storage.',
          toast: true,
          position: 'top-end',
          timer: 1600,
          showConfirmButton: false
        });
      });
    }

    // Shipping flat rate toggle
    document.querySelectorAll('input[name="ship-option"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        const flatGroup = document.getElementById('flat-rate-group');
        if (flatGroup) flatGroup.style.display = e.target.value === 'flat' ? 'block' : 'none';
      });
    });

    // Start 10s Autosave timer
    AUTOSAVE_TIMER = setInterval(autosaveDraft, 10000);
  });

})();
