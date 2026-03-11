// ─── Load environment variables from .env file (like MONGO_URI, JWT_SECRET, etc.) ───
require('dotenv').config();

const express = require('express');      // Express = framework for building REST APIs
const http = require('http');            // Built-in Node.js HTTP module
const { Server } = require('socket.io'); // Socket.IO = library for real-time WebSocket communication
const mongoose = require('mongoose');    // Mongoose = library to interact with MongoDB database
const cors = require('cors');            // CORS = allows frontend (different port) to talk to backend

// Import our route handlers and models
const authRoutes = require('./routes/authRoutes');
const interviewRoutes = require('./routes/interviewRoutes');
const Interview = require('./models/Interview');
const { generateResponse } = require('./services/aiService');

// ─── Create the Express app and HTTP server ─────────────────
const app = express();
// We wrap Express in an HTTP server so Socket.IO can share the same port
const server = http.createServer(app);

// ─── Create the Socket.IO server (WebSocket) ────────────────
// This attaches to the same HTTP server, so both REST API and
// WebSocket connections work on the same port (5000)
const io = new Server(server, {
    cors: {
        origin: '*',             // Allow connections from any frontend URL
        methods: ['GET', 'POST'],
    },
});

// ─── Middleware (runs on every HTTP request) ─────────────────
app.use(cors({ origin: '*' }));   // Allow cross-origin requests
app.use(express.json());          // Parse JSON request bodies automatically

// ─── REST API Routes ─────────────────────────────────────────
// /api/auth/login, /api/auth/register, /api/auth/me
app.use('/api/auth', authRoutes);
// /api/interviews/start, /api/interviews/:id/end, /api/interviews
app.use('/api/interviews', interviewRoutes);

// Simple health check endpoint — just returns "OK" to verify server is running
app.get('/api/health', (req, res) => res.json({ status: 'OK', time: new Date() }));

// ─── Connect to MongoDB database ────────────────────────────
mongoose
    .connect(process.env.MONGO_URI)
    .then(() => console.log('✅ MongoDB Connected'))
    .catch((err) => console.error('❌ MongoDB Error:', err.message));

// ═══════════════════════════════════════════════════════════════
// ═══ SOCKET.IO — Real-time WebSocket Event Handling ═══════════
// ═══════════════════════════════════════════════════════════════
//
// This section handles the LIVE INTERVIEW conversation.
// Unlike REST (request → response), WebSocket keeps a persistent
// connection open so both sides can send messages at any time.
//
// Flow: Frontend connects → joins a room → requests greeting →
//       sends user messages → receives AI responses
//
io.on('connection', (socket) => {
    // This fires every time a new client (browser) connects via WebSocket
    console.log(` Client connected: ${socket.id}`);

    // ─── EVENT: join-interview ───────────────────────────────
    // When the user enters the Interview Room, the frontend
    // emits this event to "join" a room identified by interviewId.
    // This groups the socket so messages go to the right interview.
    socket.on('join-interview', ({ interviewId }) => {
        socket.join(interviewId);
        console.log(`📋 Socket ${socket.id} joined room: ${interviewId}`);
    });

    // ─── EVENT: user-message ─────────────────────────────────
    // When the user finishes speaking, the frontend sends their
    // spoken text here. We save it to the database, call the AI,
    // and send back the AI's next question.
    socket.on('user-message', async ({ interviewId, text }) => {
        console.log(`📩 Received user-message for ${interviewId}: "${text}"`);
        try {
            // 1. Find the interview in the database
            const interview = await Interview.findById(interviewId);
            if (!interview) {
                console.error(`❌ Interview not found for ID: ${interviewId}`);
                socket.emit('error', { message: 'Interview not found' });
                return;
            }

            // 2. Save the user's message to the transcript array in MongoDB
            interview.transcript.push({ speaker: 'user', text });
            await interview.save();
            console.log(`✅ User message saved. Generating response...`);

            // 3. Tell the frontend "AI is thinking" so it can show a spinner
            socket.emit('ai-thinking', { status: true });

            // 4. Call the AI (Groq/Llama 3.3) to generate the next question
            //    We pass the role and FULL transcript so AI has context
            const aiText = await generateResponse(interview.role, interview.transcript);
            console.log(`🤖 AI generated response: "${aiText.slice(0, 50)}..."`);

            // 5. Save the AI's response to the transcript in MongoDB
            interview.transcript.push({ speaker: 'ai', text: aiText });
            await interview.save();

            // 6. Tell the frontend "AI is done thinking" and send the response
            socket.emit('ai-thinking', { status: false });
            socket.emit('ai-response', { text: aiText });
            console.log(`📤 Response sent to client`);
        } catch (err) {
            console.error('❌ Socket user-message error:', err);
            // If anything fails, send a friendly fallback message
            // so the interview doesn't crash silently
            socket.emit('ai-response', {
                text: "I apologize, I'm having a moment. Could you please repeat your answer?",
            });
        }
    });

    // ─── EVENT: request-greeting ─────────────────────────────
    // When the Interview Room first loads, the frontend asks for
    // the AI's opening greeting. This is the FIRST message of
    // every interview — the AI introduces itself and asks the
    // candidate to introduce themselves.
    socket.on('request-greeting', async ({ interviewId }) => {
        console.log(`👋 Requesting greeting for ${interviewId}`);
        let interview = null;
        try {
            // 1. Find the interview to get the job role
            interview = await Interview.findById(interviewId);
            if (!interview) {
                console.warn(`⚠️ Interview not found for greeting: ${interviewId}`);
                return;
            }

            // 2. Call AI with an EMPTY transcript (no conversation yet)
            //    The AI sees "Question 1" and generates a warm greeting
            const aiText = await generateResponse(interview.role, []);

            // 3. Save the greeting as the first message in the transcript
            interview.transcript.push({ speaker: 'ai', text: aiText });
            await interview.save();

            // 4. Send the greeting to the frontend
            console.log(`Greeting generated: "${aiText.slice(0, 50)}..."`);
            socket.emit('ai-response', { text: aiText });
        } catch (err) {
            console.error('❌ Greeting error:', err);
            // Fallback greeting if AI fails — interview still starts
            const fallbackRole = interview?.role || 'this';
            socket.emit('ai-response', {
                text: `Hello! I'm ARIA, your AI interviewer. Welcome to your ${fallbackRole} interview. Please introduce yourself!`,
            });
        }
    });

    // ─── EVENT: disconnect ───────────────────────────────────
    // Fires automatically when the client closes the browser tab
    // or navigates away from the Interview Room
    socket.on('disconnect', () => {
        console.log(` Client disconnected: ${socket.id}`);
    });
});

// ─── Start the server ────────────────────────────────────────
// This makes BOTH the REST API and WebSocket available on port 5000
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});
