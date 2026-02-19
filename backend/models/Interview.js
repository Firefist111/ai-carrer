const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
    speaker: { type: String, enum: ['ai', 'user'], required: true },
    text: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
});

const interviewSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    role: {
        type: String,
        required: true,
        trim: true,
    },
    transcript: [messageSchema],
    score: {
        type: Number,
        min: 0,
        max: 100,
        default: null,
    },
    feedback: {
        type: String,
        default: null,
    },
    strengths: [String],
    improvements: [String],
    duration: {
        type: Number, // in seconds
        default: 0,
    },
    status: {
        type: String,
        enum: ['in-progress', 'completed'],
        default: 'in-progress',
    },
}, { timestamps: true });

module.exports = mongoose.model('Interview', interviewSchema);
