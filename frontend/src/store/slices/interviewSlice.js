import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

// Helper: create auth header with JWT token from localStorage
const getAuthHeader = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('aria_token')}` },
});

// ─── Start Interview: POST /api/interviews/start ─────────────
// Called from DashboardPage when user clicks "Start Interview".
// Creates a new interview document in MongoDB with the given role.
// Returns the interview object (including its _id for navigation).
export const startInterview = createAsyncThunk(
    'interview/start',
    async (role, { rejectWithValue }) => {
        try {
            const { data } = await axios.post('/api/interviews/start', { role }, getAuthHeader());
            return data.interview;
        } catch (err) {
            return rejectWithValue(err.response?.data?.message || 'Failed to start interview');
        }
    }
);

// ─── End Interview: POST /api/interviews/:id/end ─────────────
// Called when user clicks "End Call" in InterviewRoom.
// Backend sends the transcript to AI for evaluation → returns score/feedback.
export const endInterview = createAsyncThunk(
    'interview/end',
    async ({ sessionId, duration }, { rejectWithValue }) => {
        try {
            const { data } = await axios.post(
                `/api/interviews/${sessionId}/end`,
                { duration },
                getAuthHeader()
            );
            return data;
        } catch (err) {
            return rejectWithValue(err.response?.data?.message || 'Failed to end interview');
        }
    }
);

// ─── Fetch Interviews: GET /api/interviews ───────────────────
// Called on DashboardPage mount to load the user's interview history.
export const fetchInterviews = createAsyncThunk(
    'interview/fetchAll',
    async (_, { rejectWithValue }) => {
        try {
            const { data } = await axios.get('/api/interviews', getAuthHeader());
            return data.interviews;
        } catch (err) {
            return rejectWithValue(err.response?.data?.message || 'Failed to fetch interviews');
        }
    }
);

// ─── Interview Slice ─────────────────────────────────────────
const interviewSlice = createSlice({
    name: 'interview',
    initialState: {
        sessionId: null,        // current interview's MongoDB _id
        role: null,             // job role being interviewed for
        transcript: [],         // array of { speaker, text, timestamp } messages
        status: 'idle',         // idle | greeting | listening | thinking | responding | ended
        currentQuestion: null,  // (unused currently, reserved for future use)
        score: null,            // AI evaluation score (0-100), set after interview ends
        feedback: null,         // AI feedback paragraph
        strengths: [],          // AI-identified strengths
        improvements: [],       // AI-identified areas to improve
        history: [],            // list of past interviews (shown on Dashboard)
        loading: false,         // true while API call is in progress
        error: null,            // error message
        startTime: null,        // when the interview started (used to calculate duration)
    },
    // ─── Synchronous reducers (called directly with dispatch) ─
    reducers: {
        // Add a message to the transcript (from either AI or user)
        addMessage(state, action) {
            state.transcript.push(action.payload);
        },
        // Update the interview status (e.g., 'listening', 'thinking')
        setStatus(state, action) {
            state.status = action.payload;
        },
        setCurrentQuestion(state, action) {
            state.currentQuestion = action.payload;
        },
        // Reset all interview state (called when going back to Dashboard)
        resetInterview(state) {
            state.sessionId = null;
            state.role = null;
            state.transcript = [];
            state.status = 'idle';
            state.currentQuestion = null;
            state.score = null;
            state.feedback = null;
            state.strengths = [];
            state.improvements = [];
            state.startTime = null;
        },
    },
    // ─── Async reducers (handle API call results) ────────────
    extraReducers: (builder) => {
        builder
            // Start Interview
            .addCase(startInterview.pending, (state) => { state.loading = true; state.error = null; })
            .addCase(startInterview.fulfilled, (state, action) => {
                state.loading = false;
                state.sessionId = action.payload._id;   // save the interview ID
                state.role = action.payload.role;        // save the role
                state.status = 'greeting';               // initial status
                state.startTime = Date.now();            // record start time
            })
            .addCase(startInterview.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            // End Interview
            .addCase(endInterview.pending, (state) => { state.loading = true; })
            .addCase(endInterview.fulfilled, (state, action) => {
                state.loading = false;
                state.status = 'ended';
                // Save AI evaluation results from the response
                state.score = action.payload.evaluation?.score ?? null;
                state.feedback = action.payload.evaluation?.feedback ?? null;
                state.strengths = action.payload.evaluation?.strengths ?? [];
                state.improvements = action.payload.evaluation?.improvements ?? [];
            })
            .addCase(endInterview.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            // Fetch past interviews for Dashboard history
            .addCase(fetchInterviews.fulfilled, (state, action) => {
                state.history = action.payload;
            });
    },
});

export const { addMessage, setStatus, setCurrentQuestion, resetInterview } = interviewSlice.actions;
export default interviewSlice.reducer;
