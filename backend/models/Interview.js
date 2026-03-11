const mongoose = require('mongoose');

// ─── Message Schema (sub-document) ───────────────────────────
// Each message in the interview transcript has:
// - speaker: either "ai" (the interviewer) or "user" (the candidate)
// - text: what was said
// - timestamp: when it was said
const messageSchema = new mongoose.Schema({
    speaker: { type: String, enum: ['ai', 'user'], required: true },
    text: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
});

// ─── Interview Schema ────────────────────────────────────────
// Each interview document in MongoDB stores:
// - Who is being interviewed (userId)
// - What role they're interviewing for (role)
// - The full conversation (transcript - array of messages)
// - The AI's evaluation after the interview ends (score, feedback, etc.)
const interviewSchema = new mongoose.Schema({
    // Links this interview to the user who created it
    userId: {
        type: mongoose.Schema.Types.ObjectId, // MongoDB's unique ID format
        ref: 'User',                          // references the User collection
        required: true,
    },
    // The job role being interviewed for, e.g. "Frontend Developer"
    role: {
        type: String,
        required: true,
        trim: true,
    },
    // Array of all messages exchanged between AI and user
    // Each message follows the messageSchema defined above
    transcript: [messageSchema],
    // AI-generated score after interview ends (0-100)
    score: {
        type: Number,
        min: 0,
        max: 100,
        default: null, // null until interview is completed and evaluated
    },
    // AI-generated overall feedback paragraph
    feedback: {
        type: String,
        default: null,
    },
    // AI-generated list of things the candidate did well
    // e.g. ["Good communication", "Strong technical knowledge"]
    strengths: [String],
    // AI-generated list of areas to improve
    // e.g. ["Need more specific examples", "System design depth"]
    improvements: [String],
    // How long the interview lasted (in seconds)
    duration: {
        type: Number,
        default: 0,
    },
    // "in-progress" while interview is happening, "completed" after
    status: {
        type: String,
        enum: ['in-progress', 'completed'],
        default: 'in-progress',
    },
}, { timestamps: true }); // adds createdAt and updatedAt automatically

module.exports = mongoose.model('Interview', interviewSchema);
