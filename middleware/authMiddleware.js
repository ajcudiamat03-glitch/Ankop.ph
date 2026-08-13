// middleware/authMiddleware.js
// Guards routes that require a logged-in user (e.g. the dashboard).

function requireAuth(req, res, next) {
  if (req.session && req.session.userId) {
    return next();
  }
  // API-style requests get JSON, page requests get redirected.
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(401).json({ ok: false, message: 'Please log in first.' });
  }
  return res.redirect('/login.html');
}

/**
 * Role-Based Access Control (RBAC) middleware factory.
 *
 * Usage:
 *   router.use(requireRole('admin'));
 *   router.post('/ship', requireRole('seller', 'admin'), controller.method);
 *
 * - Confirms the user is logged in (has a session).
 * - Confirms req.session.role is one of the allowed roles.
 * - Every role check in the app should go through this single function,
 *   rather than being re-implemented per controller/route.
 */
function requireRole(...allowedRoles) {
  return function (req, res, next) {
    if (!req.session || !req.session.userId) {
      if (req.originalUrl.startsWith('/api/')) {
        return res.status(401).json({ ok: false, message: 'Please log in first.' });
      }
      return res.redirect('/login.html');
    }

    const userRole = req.session.role;
    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        ok: false,
        message: `Access denied. Requires role: ${allowedRoles.join(' or ')}.`
      });
    }

    return next();
  };
}

/**
 * Seller KYC gate — only sellers with onboarding_status = 'kyc_verified' may pass.
 *
 * Apply AFTER requireRole('seller') so we can assume req.session.userId is set
 * and the user is a seller. Returns 403 with an actionable message if not verified.
 *
 * Lazily requires SellerModel here to avoid circular-dependency issues at module load.
 */
async function requireSellerVerified(req, res, next) {
  try {
    const SellerModel = require('../models/sellerModel');
    const profile = await SellerModel.getProfile(req.session.userId);

    if (!profile || profile.onboarding_status !== 'kyc_verified') {
      const status = profile ? profile.onboarding_status : 'no_profile';
      return res.status(403).json({
        ok: false,
        message: 'Complete seller verification before doing this.',
        onboarding_status: status
      });
    }

    return next();
  } catch (err) {
    console.error('[requireSellerVerified]', err);
    return res.status(500).json({ ok: false, message: 'Could not verify seller status.' });
  }
}

module.exports = { requireAuth, requireRole, requireSellerVerified };