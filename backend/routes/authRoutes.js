const express = require('express');
const router = express.Router();
const { register, login, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

// ─── Auth Routes ─────────────────────────────────────────────
// These routes handle user authentication (login, register, session check).
//
// POST /api/auth/register → Create a new user account
// POST /api/auth/login    → Log in with email + password, get a JWT token
// GET  /api/auth/me       → Check if the stored token is still valid (protected)

router.post('/register', register);          // No auth needed (new user)
router.post('/login', login);                // No auth needed (logging in)
router.get('/me', protect, getMe);           // Auth required (protect middleware checks JWT)

module.exports = router;
