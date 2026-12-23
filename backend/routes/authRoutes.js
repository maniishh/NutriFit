const express = require('express');
const rateLimit = require('express-rate-limit');
const { validateRegistration, validateLogin } = require('../middleware/validation');
const { auth } = require('../middleware/auth');
const {
  register,
  login,
  demoLogin,
  resetDemo,
  demoLogout,
  getProfile,
  updateProfile,
  changePassword
} = require('../controllers/authController');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { message: 'Too many authentication attempts, please try again after 15 minutes.' }
});

const demoLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { message: 'Too many demo session requests, please try again shortly.' }
});

const demoResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { message: 'Too many demo resets, please wait a few minutes and try again.' }
});

// Public routes
router.post('/register', authLimiter, validateRegistration, register);
router.post('/login', authLimiter, validateLogin, login);
router.post('/demo-login', demoLoginLimiter, demoLogin);

// Protected routes
router.get('/profile', auth, getProfile);
router.put('/profile', auth, updateProfile);
router.post('/change-password', auth, changePassword);
router.post('/demo-reset', auth, demoResetLimiter, resetDemo);
router.post('/demo-logout', auth, demoLogout);

module.exports = router;