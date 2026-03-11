const Interview = require('../models/Interview');
const { generateFeedback } = require('../services/aiService');

// ─── POST /api/interviews/start ──────────────────────────────
// Called when the user clicks "Start Interview" on the Dashboard.
// Creates a new Interview document in MongoDB with:
// - The user's ID (from JWT token)
// - The job role they typed (e.g. "Frontend Developer")
// - An empty transcript (no messages yet)
// - Status set to "in-progress"
// Returns the new interview object (including its _id) to the frontend,
// which then navigates to /interview/:id
const startInterview = async (req, res) => {
    try {
        const { role } = req.body;
        if (!role) return res.status(400).json({ message: 'Job role is required' });

        const interview = await Interview.create({
            userId: req.user.userId, // comes from JWT (set by authMiddleware)
            role,
            transcript: [],
            status: 'in-progress',
        });

        res.status(201).json({ interview });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// ─── POST /api/interviews/:id/end ────────────────────────────
// Called when the user clicks "End Call" in the Interview Room.
// This is where the AI evaluates the entire interview:
// 1. Fetches the interview (with full transcript) from MongoDB
// 2. Sends the transcript to AI → gets score, feedback, strengths, improvements
// 3. Saves the evaluation results to the interview document
// 4. Marks the interview as "completed"
// 5. Returns the evaluation to the frontend (shown on Results screen)
const endInterview = async (req, res) => {
    try {
        const { id } = req.params;
        const { duration } = req.body;

        // Find the interview (must belong to the logged-in user)
        const interview = await Interview.findOne({ _id: id, userId: req.user.userId });
        if (!interview) return res.status(404).json({ message: 'Interview not found' });

        // Call AI to evaluate the entire interview transcript
        // Returns: { score: 72, feedback: "...", strengths: [...], improvements: [...] }
        const evaluation = await generateFeedback(interview.role, interview.transcript);

        // Save the evaluation results to the interview document
        interview.score = evaluation.score;
        interview.feedback = evaluation.feedback;
        interview.strengths = evaluation.strengths;
        interview.improvements = evaluation.improvements;
        interview.duration = duration || 0;
        interview.status = 'completed';
        await interview.save();

        res.json({ interview, evaluation });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// ─── GET /api/interviews ─────────────────────────────────────
// Returns all interviews for the logged-in user, sorted newest first.
// We exclude the transcript (.select('-transcript')) because it can be
// very large, and the Dashboard only needs the role, score, and date.
const getInterviews = async (req, res) => {
    try {
        const interviews = await Interview.find({ userId: req.user.userId })
            .sort({ createdAt: -1 })     // newest first
            .select('-transcript');        // exclude transcript for performance
        res.json({ interviews });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// ─── GET /api/interviews/:id ─────────────────────────────────
// Returns a single interview with its full transcript.
// Used when viewing a past completed interview in detail.
const getInterview = async (req, res) => {
    try {
        const interview = await Interview.findOne({
            _id: req.params.id,
            userId: req.user.userId, // security: only the owner can view their interviews
        });
        if (!interview) return res.status(404).json({ message: 'Interview not found' });
        res.json({ interview });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

module.exports = { startInterview, endInterview, getInterviews, getInterview };
