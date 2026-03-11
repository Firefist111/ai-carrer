const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
    startInterview,
    endInterview,
    getInterviews,
    getInterview,
} = require('../controllers/interviewController');

// ─── Interview Routes ────────────────────────────────────────
// ALL interview routes require authentication (protect middleware).
// The protect middleware verifies the JWT token and attaches req.user.
//
// POST /api/interviews/start    → Create a new interview session
// POST /api/interviews/:id/end  → End interview + get AI evaluation
// GET  /api/interviews          → List all past interviews (Dashboard history)
// GET  /api/interviews/:id      → Get a single interview with full transcript

router.use(protect); // Apply auth check to ALL routes below
router.post('/start', startInterview);
router.post('/:id/end', endInterview);
router.get('/', getInterviews);
router.get('/:id', getInterview);

module.exports = router;
