const jwt = require('jsonwebtoken');

// ─── JWT Authentication Middleware ───────────────────────────
// This function runs BEFORE any protected route (like /api/interviews).
// It checks if the request has a valid JWT token in the Authorization header.
//
// How it works:
// 1. Frontend sends: Authorization: "Bearer eyJhbG..."
// 2. This middleware extracts the token, verifies it with the secret key
// 3. If valid, it attaches the decoded user info to req.user
// 4. If invalid or missing, it returns 401 (Unauthorized)
//
// After this runs successfully, the next route handler can access
// req.user.userId to know WHO made the request.
const protect = (req, res, next) => {
    // Get the Authorization header (e.g., "Bearer eyJhbGciOi...")
    const authHeader = req.headers.authorization;

    // Check if the header exists and starts with "Bearer "
    if (!authHeader || !authHeader.startsWith('Bearer '))
        return res.status(401).json({ message: 'No token, authorization denied' });

    // Extract just the token part (remove "Bearer " prefix)
    const token = authHeader.split(' ')[1];

    try {
        // Verify the token using our secret key
        // If valid, decoded = { userId: "abc123", iat: ..., exp: ... }
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Attach user info to the request so route handlers can use it
        req.user = decoded;

        // Continue to the next middleware or route handler
        next();
    } catch (err) {
        // Token is invalid, expired, or tampered with
        res.status(401).json({ message: 'Token is not valid' });
    }
};

module.exports = { protect };
