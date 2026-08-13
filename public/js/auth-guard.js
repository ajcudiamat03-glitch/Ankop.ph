/**
 * public/js/auth-guard.js
 *
 * Drop this script into any page that requires a logged-in session.
 * It checks local storage session (AnkopStorage) and syncs with GET /api/auth/me.
 * If neither is authenticated, it redirects to login.html.
 */
(async function authGuard() {
  try {
    let sessionRes = typeof AnkopStorage !== 'undefined'
      ? AnkopStorage.getCurrentSession()
      : { authenticated: false };

    // If local storage session is missing, check server session via /api/auth/me
    if (!sessionRes || !sessionRes.authenticated) {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        if (data.ok && data.authenticated && data.user) {
          if (typeof AnkopStorage !== 'undefined') {
            AnkopStorage.set('ankop_session', { user: data.user, authenticatedAt: new Date().toISOString() });
          }
          sessionRes = { authenticated: true, user: data.user };
        }
      } catch (_) {}
    }

    if (!sessionRes || !sessionRes.authenticated) {
      // Not logged in — send to login page
      window.location.replace('login.html');
    }
  } catch (err) {
    window.location.replace('login.html');
  }
})();
