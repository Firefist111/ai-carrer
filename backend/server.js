require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');

const authRoutes = require('./routes/authRoutes');
const interviewRoutes = require('./routes/interviewRoutes');
const Interview = require('./models/Interview');
const { generateResponse } = require('./services/aiService');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST'],
    },
});

// Middleware
app.use(cors({ origin: '*' }));
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/interviews', interviewRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'OK', time: new Date() }));

// MongoDB connection
mongoose
    .connect(process.env.MONGO_URI)
    .then(() => console.log('✅ MongoDB Connected'))
    .catch((err) => console.error('❌ MongoDB Error:', err.message));

// ─── Socket.IO ──────────────────────────────────────
io.on('connection', (socket) => {
    console.log(`🔌 Client connected: ${socket.id}`);

    // Join interview room
    socket.on('join-interview', ({ interviewId }) => {
        socket.join(interviewId);
        console.log(`📋 Socket ${socket.id} joined room: ${interviewId}`);
    });

    // User sent a message to AI
    socket.on('user-message', async ({ interviewId, text }) => {
        console.log(`📩 Received user-message for ${interviewId}: "${text}"`);
        try {
            // Fetch current interview from DB
            const interview = await Interview.findById(interviewId);
            if (!interview) {
                console.error(`❌ Interview not found for ID: ${interviewId}`);
                socket.emit('error', { message: 'Interview not found' });
                return;
            }

            // Save user message to transcript
            interview.transcript.push({ speaker: 'user', text });
            await interview.save();
            console.log(`✅ User message saved. Generating response...`);

            // Emit typing indicator
            socket.emit('ai-thinking', { status: true });

            // Generate AI response
            const aiText = await generateResponse(interview.role, interview.transcript);
            console.log(`🤖 AI generated response: "${aiText.slice(0, 50)}..."`);

            // Save AI response to transcript
            interview.transcript.push({ speaker: 'ai', text: aiText });
            await interview.save();

            // Send AI response back to client
            socket.emit('ai-thinking', { status: false });
            socket.emit('ai-response', { text: aiText });
            console.log(`📤 Response sent to client`);
        } catch (err) {
            console.error('❌ Socket user-message error:', err);
            socket.emit('ai-response', {
                text: "I apologize, I'm having a moment. Could you please repeat your answer?",
            });
        }
    });

    // AI greeting (first message, no user input)
    socket.on('request-greeting', async ({ interviewId }) => {
        console.log(`👋 Requesting greeting for ${interviewId}`);
        let interview = null;
        try {
            interview = await Interview.findById(interviewId);
            if (!interview) {
                console.warn(`⚠️ Interview not found for greeting: ${interviewId}`);
                return;
            }

            const aiText = await generateResponse(interview.role, []);
            interview.transcript.push({ speaker: 'ai', text: aiText });
            await interview.save();

            console.log(`🤖 Greeting generated: "${aiText.slice(0, 50)}..."`);
            socket.emit('ai-response', { text: aiText });
        } catch (err) {
            console.error('❌ Greeting error:', err);
            const fallbackRole = interview?.role || 'this';
            socket.emit('ai-response', {
                text: `Hello! I'm ARIA, your AI interviewer. Welcome to your ${fallbackRole} interview. Please introduce yourself!`,
            });
        }
    });

    socket.on('disconnect', () => {
        console.log(`🔌 Client disconnected: ${socket.id}`);
    });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});
