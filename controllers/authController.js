// controllers/authController.js
const UserModel = require('../models/userModel');
const CartModel = require('../models/cartModel');

const AuthController = {
  async register(req, res) {
    try {
      const { name, email, password, role = 'buyer', phone, store_name } = req.body;

      if (!name || !email || !password) {
        return res.status(400).json({ ok: false, message: 'Name, email, and password are required.' });
      }

      // RBAC fix: never trust the role sent by the client for public registration.
      // Only 'buyer' and 'seller' can be self-assigned — 'admin' must be created manually.
      const allowedPublicRoles = ['buyer', 'seller'];
      const safeRole = allowedPublicRoles.includes(role) ? role : 'buyer';

      const existing = await UserModel.findByEmail(email);
      if (existing) {
        return res.status(409).json({ ok: false, message: 'An account with this email already exists.' });
      }

      const user = await UserModel.create({ name, email, password, role: safeRole, phone, store_name });

      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.userType = user.role;

      // Merge guest cart if present
      if (req.sessionID) {
        await CartModel.mergeSessionCartToUser(user.id, req.sessionID);
      }

      return res.status(201).json({
        ok: true,
        message: 'Registration successful!',
        user: { id: user.id, name: user.name, email: user.email, role: user.role, store_name: user.store_name }
      });
    } catch (err) {
      console.error('[authController.register]', err);
      return res.status(500).json({ ok: false, message: err.message || 'Registration failed.' });
    }
  },

  async login(req, res) {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ ok: false, message: 'Email and password are required.' });
      }

      const user = await UserModel.findByEmail(email);
      if (!user) {
        return res.status(401).json({ ok: false, message: 'Invalid credentials.' });
      }

      const valid = await UserModel.verifyPassword(user, password);
      if (!valid) {
        return res.status(401).json({ ok: false, message: 'Invalid credentials.' });
      }

      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.userType = user.role;

      // Merge guest cart
      if (req.sessionID) {
        await CartModel.mergeSessionCartToUser(user.id, req.sessionID);
      }

      const fullUser = await UserModel.findById(user.id);
      return res.json({
        ok: true,
        message: 'Logged in successfully!',
        user: { id: fullUser.id, name: fullUser.name, email: fullUser.email, role: fullUser.role, store_name: fullUser.store_name }
      });
    } catch (err) {
      console.error('[authController.login]', err);
      return res.status(500).json({ ok: false, message: 'Login failed.' });
    }
  },

  async logout(req, res) {
    req.session.destroy(err => {
      if (err) return res.status(500).json({ ok: false, message: 'Could not log out.' });
      res.clearCookie('connect.sid');
      return res.json({ ok: true, message: 'Logged out.' });
    });
  },

  async me(req, res) {
    if (!req.session.userId) {
      return res.json({ ok: true, authenticated: false, user: null });
    }
    const user = await UserModel.findById(req.session.userId);
    return res.json({
      ok: true,
      authenticated: true,
      user: user ? { id: user.id, name: user.name, email: user.email, role: user.role, store_name: user.store_name, kyc_status: user.kyc_status } : null
    });
  }
};

module.exports = AuthController;