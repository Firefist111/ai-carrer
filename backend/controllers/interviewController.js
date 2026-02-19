const Interview = require('../models/Interview');
const { generateFeedback } = require('../services/aiService');

// @POST /api/interviews/start
const startInterview = async (req, res) => {
    try {
        const { role } = req.body;
        if (!role) return res.status(400).json({ message: 'Job role is required' });

        const interview = await Interview.create({
            userId: req.user.userId,
            role,
            transcript: [],
            status: 'in-progress',
        });

        res.status(201).json({ interview });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @POST /api/interviews/:id/end
const endInterview = async (req, res) => {
    try {
        const { id } = req.params;
        const { duration } = req.body;

        const interview = await Interview.findOne({ _id: id, userId: req.user.userId });
        if (!interview) return res.status(404).json({ message: 'Interview not found' });

        // Generate AI feedback
        const evaluation = await generateFeedback(interview.role, interview.transcript);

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

// @GET /api/interviews
const getInterviews = async (req, res) => {
    try {
        const interviews = await Interview.find({ userId: req.user.userId })
            .sort({ createdAt: -1 })
            .select('-transcript');
        res.json({ interviews });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @GET /api/interviews/:id
const getInterview = async (req, res) => {
    try {
        const interview = await Interview.findOne({
            _id: req.params.id,
            userId: req.user.userId,
        });
        if (!interview) return res.status(404).json({ message: 'Interview not found' });
        res.json({ interview });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

module.exports = { startInterview, endInterview, getInterviews, getInterview };
