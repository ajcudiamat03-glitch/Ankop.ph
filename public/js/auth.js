// public/js/auth.js
// Client-side authentication logic for Ankop with SweetAlert2 feedback

function showSweetToast(icon, title, text = '') {
  if (typeof Swal !== 'undefined') {
    Swal.fire({
      icon: icon,
      title: title,
      text: text,
      toast: true,
      position: 'top-end',
      timer: 2000,
      showConfirmButton: false
    });
  }
}

function showMessage(el, text, type) {
  if (!el) return;
  el.textContent = text;
  el.className = `form-message show ${type}`;
}

function setLoading(button, isLoading, defaultText) {
  if (!button) return;
  button.disabled = isLoading;
  button.textContent = isLoading ? 'Processing…' : defaultText;
}

async function applyPendingAction() {
  const raw = sessionStorage.getItem('lf_pending_action');
  if (!raw) return;

  try {
    const { url, productId, variantId } = JSON.parse(raw);
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, variantId })
    });
  } catch (err) {
  } finally {
    sessionStorage.removeItem('lf_pending_action');
  }
}

// LOGIN FORM
const loginForm = document.getElementById('login-form');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const messageEl = document.getElementById('login-message');
    const button = document.getElementById('login-submit');
    setLoading(button, true, 'Log in to Ankop');

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    if (!email || !password) {
      if (typeof Swal !== 'undefined') {
        Swal.fire({ icon: 'warning', title: 'Incomplete Details', text: 'Please enter both your email address and password.', confirmButtonColor: '#D96B43' });
      } else {
        showMessage(messageEl, 'Please fill in both email and password.', 'error');
      }
      setLoading(button, false, 'Log in to Ankop');
      return;
    }

    try {
      let data = null;
      // Try real Express backend login first to establish server session
      try {
        const apiRes = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });
        const apiData = await apiRes.json();
        if (apiData.ok && apiData.user) {
          data = apiData;
          if (typeof AnkopStorage !== 'undefined') {
            AnkopStorage.set('ankop_session', { user: apiData.user, authenticatedAt: new Date().toISOString() });
          }
        }
      } catch (_) {}

      // Fallback to local storage engine if backend login did not return user
      if (!data || !data.ok) {
        data = await AnkopStorage.login(email, password);
      }

      if (!data.ok) {
        if (typeof Swal !== 'undefined') {
          Swal.fire({ icon: 'error', title: 'Log In Failed', text: data.message || 'Invalid email or password.', confirmButtonColor: '#D96B43' });
        }
        showMessage(messageEl, data.message || 'Invalid login details.', 'error');
        setLoading(button, false, 'Log in to Ankop');
        return;
      }

      showSweetToast('success', 'Welcome back!', 'Logged in to Ankop successfully.');
      showMessage(messageEl, 'Success! Redirecting…', 'success');
      await applyPendingAction();
      setTimeout(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const redirectTarget = urlParams.get('redirect');

        if (redirectTarget) {
          window.location.href = redirectTarget;
        } else if (data.user && data.user.role === 'admin') {
          window.location.href = 'admin.html';
        } else if (data.user && data.user.role === 'seller') {
          window.location.href = 'seller-dashboard.html';
        } else {
          window.location.href = 'dashboard.html';
        }
      }, 400);
    } catch (err) {
      if (typeof Swal !== 'undefined') {
        Swal.fire({ icon: 'error', title: 'Login Error', text: err.message || 'Could not log in.', confirmButtonColor: '#D96B43' });
      }
      showMessage(messageEl, 'Login error. Please try again.', 'error');
      setLoading(button, false, 'Log in to Ankop');
    }
  });
}

// REGISTER FORM
const registerForm = document.getElementById('register-form');
if (registerForm) {
  const roleRadios = document.querySelectorAll('input[name="userType"]');
  const brandField = document.getElementById('brand-field');

  function toggleBrandField() {
    const isSeller = document.querySelector('input[name="userType"]:checked')?.value === 'seller';
    if (brandField) brandField.style.display = isSeller ? 'block' : 'none';
  }
  roleRadios.forEach((r) => r.addEventListener('change', toggleBrandField));
  toggleBrandField();

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const messageEl = document.getElementById('register-message');
    const button = document.getElementById('register-submit');

    const fullName = document.getElementById('fullName').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const role = document.querySelector('input[name="userType"]:checked')?.value || 'buyer';
    const brandName = document.getElementById('brandName') ? document.getElementById('brandName').value.trim() : null;

    if (!fullName || !email || !password) {
      if (typeof Swal !== 'undefined') {
        Swal.fire({ icon: 'warning', title: 'Missing Information', text: 'Please fill in all required fields.', confirmButtonColor: '#D96B43' });
      }
      return;
    }

    if (password.length < 8) {
      if (typeof Swal !== 'undefined') {
        Swal.fire({ icon: 'warning', title: 'Password Too Short', text: 'Password must be at least 8 characters long.', confirmButtonColor: '#D96B43' });
      }
      return;
    }

    if (password !== confirmPassword) {
      if (typeof Swal !== 'undefined') {
        Swal.fire({ icon: 'error', title: 'Password Mismatch', text: 'Password and confirm password do not match.', confirmButtonColor: '#D96B43' });
      }
      return;
    }

    setLoading(button, true, 'Create Ankop Account');

    try {
      let data = null;
      // Try real Express backend registration first
      try {
        const apiRes = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: fullName, email, password, role, store_name: brandName })
        });
        const apiData = await apiRes.json();
        if (apiData.ok && apiData.user) {
          data = apiData;
          if (typeof AnkopStorage !== 'undefined') {
            AnkopStorage.set('ankop_session', { user: apiData.user, authenticatedAt: new Date().toISOString() });
          }
        }
      } catch (_) {}

      if (!data || !data.ok) {
        data = await AnkopStorage.register({ name: fullName, email, password, role, store_name: brandName });
      }

      if (!data.ok) {
        if (typeof Swal !== 'undefined') {
          Swal.fire({ icon: 'error', title: 'Sign Up Error', text: data.message || 'Could not create account.', confirmButtonColor: '#D96B43' });
        }
        showMessage(messageEl, data.message || 'Registration failed.', 'error');
        setLoading(button, false, 'Create Ankop Account');
        return;
      }

      if (typeof Swal !== 'undefined') {
        await Swal.fire({
          icon: 'success',
          title: 'Welcome to Ankop! 🎉',
          text: `Account created successfully as a ${role === 'seller' ? 'Seller' : 'Buyer'}.`,
          confirmButtonColor: '#D96B43',
          confirmButtonText: 'Start Exploring'
        });
      }

      await applyPendingAction();
      if (data.user && data.user.role === 'seller') {
        window.location.href = 'seller-dashboard.html';
      } else {
        window.location.href = 'dashboard.html';
      }
    } catch (err) {
      if (typeof Swal !== 'undefined') {
        Swal.fire({ icon: 'error', title: 'Registration Error', text: err.message || 'Please check details.', confirmButtonColor: '#D96B43' });
      }
      setLoading(button, false, 'Create Ankop Account');
    }
  });
}

// Social Buttons Placeholder Alerts
document.querySelectorAll('#login-email-btn, #register-email-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (typeof Swal !== 'undefined') {
      Swal.fire({
        title: '✉ Magic Email Link',
        text: 'Enter your email address to receive a one-click sign-in link.',
        input: 'email',
        inputPlaceholder: 'you@example.com',
        showCancelButton: true,
        confirmButtonText: 'Send Link',
        confirmButtonColor: '#D96B43'
      }).then(res => {
        if (res.isConfirmed && res.value) {
          Swal.fire({ icon: 'success', title: 'Magic Link Sent!', text: `Check your inbox at ${res.value} to sign in.`, timer: 2000, showConfirmButton: false });
        }
      });
    }
  });
});

document.querySelectorAll('#login-google-btn, #register-google-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (typeof Swal !== 'undefined') {
      Swal.fire({
        icon: 'info',
        title: 'Google OAuth',
        text: 'Google Sign-In integration is ready for OAuth configuration on Ankop.',
        confirmButtonColor: '#D96B43'
      });
    }
  });
});

// Quick Demo Account Buttons
document.getElementById('demo-admin-btn')?.addEventListener('click', async () => {
  const emailInput = document.getElementById('email');
  const passInput = document.getElementById('password');
  if (emailInput) emailInput.value = 'admin@ankop.ph';
  if (passInput) passInput.value = 'password123';
  document.getElementById('login-form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
});

document.getElementById('demo-seller-btn')?.addEventListener('click', async () => {
  const emailInput = document.getElementById('email');
  const passInput = document.getElementById('password');
  if (emailInput) emailInput.value = 'marcos@streetwear.ph';
  if (passInput) passInput.value = 'password123';
  document.getElementById('login-form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
});

document.getElementById('demo-buyer-btn')?.addEventListener('click', async () => {
  const emailInput = document.getElementById('email');
  const passInput = document.getElementById('password');
  if (emailInput) emailInput.value = 'mika@example.com';
  if (passInput) passInput.value = 'password123';
  document.getElementById('login-form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
});
