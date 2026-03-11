const User = require('../models/User');
const jwt = require('jsonwebtoken'); // JWT = JSON Web Token, used for authentication

// ─── Helper: Generate a JWT token ────────────────────────────
// A JWT is like a digital "ID card" — it encodes the user's ID
// and is signed with a secret key. The frontend sends this token
// with every request to prove "I am logged in as user X."
// expiresIn: '7d' means the token is valid for 7 days.
const generateToken = (userId) => {
    return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// ─── POST /api/auth/register ─────────────────────────────────
// Creates a new user account.
// 1. Checks that name, email, and password are provided
// 2. Checks that the email isn't already registered
// 3. Creates the user in MongoDB (password is auto-hashed by the pre-save hook)
// 4. Generates a JWT token so the user is logged in immediately
// 5. Returns the token and user info to the frontend
const register = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        // Validate: all fields must be provided
        if (!name || !email || !password)
            return res.status(400).json({ message: 'All fields are required' });

        // Check if email is already taken
        const existing = await User.findOne({ email });
        if (existing) return res.status(409).json({ message: 'Email already registered' });

        // Create the user (password gets hashed automatically by the pre-save hook in User.js)
        const user = await User.create({ name, email, password });

        // Generate a JWT so the user is immediately logged in after registration
        const token = generateToken(user._id);

        res.status(201).json({
            message: 'Registration successful',
            token,
            user: { id: user._id, name: user.name, email: user.email },
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// ─── POST /api/auth/login ────────────────────────────────────
// Logs in an existing user.
// 1. Finds the user by email
// 2. Compares the entered password with the stored hashed password
// 3. If correct, returns a JWT token + user info
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password)
            return res.status(400).json({ message: 'Email and password are required' });

        // Find user by email
        const user = await User.findOne({ email });
        if (!user) return res.status(401).json({ message: 'Invalid credentials' });

        // Compare entered password with the hashed password in database
        const isMatch = await user.comparePassword(password);
        if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

        // Password is correct — generate token and send it back
        const token = generateToken(user._id);
        res.json({
            message: 'Login successful',
            token,
            user: { id: user._id, name: user.name, email: user.email },
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// ─── GET /api/auth/me ────────────────────────────────────────
// Returns the currently logged-in user's info.
// This is called when the app loads to check if the stored token
// is still valid (i.e., restore the session after a page refresh).
// The "protect" middleware (authMiddleware.js) runs BEFORE this,
// which verifies the JWT and attaches req.user.
const getMe = async (req, res) => {
    try {
        // req.user.userId was set by the protect middleware
        const user = await User.findById(req.user.userId).select('-password'); // exclude password
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json({ user });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

module.exports = { register, login, getMe };
