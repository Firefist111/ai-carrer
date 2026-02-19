import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

const getAuthHeader = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('aria_token')}` },
});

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

const interviewSlice = createSlice({
    name: 'interview',
    initialState: {
        sessionId: null,
        role: null,
        transcript: [],
        status: 'idle', // idle | greeting | questioning | listening | thinking | responding | ended
        currentQuestion: null,
        score: null,
        feedback: null,
        strengths: [],
        improvements: [],
        history: [],
        loading: false,
        error: null,
        startTime: null,
    },
    reducers: {
        addMessage(state, action) {
            state.transcript.push(action.payload);
        },
        setStatus(state, action) {
            state.status = action.payload;
        },
        setCurrentQuestion(state, action) {
            state.currentQuestion = action.payload;
        },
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
    extraReducers: (builder) => {
        builder
            .addCase(startInterview.pending, (state) => { state.loading = true; state.error = null; })
            .addCase(startInterview.fulfilled, (state, action) => {
                state.loading = false;
                state.sessionId = action.payload._id;
                state.role = action.payload.role;
                state.status = 'greeting';
                state.startTime = Date.now();
            })
            .addCase(startInterview.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            .addCase(endInterview.pending, (state) => { state.loading = true; })
            .addCase(endInterview.fulfilled, (state, action) => {
                state.loading = false;
                state.status = 'ended';
                state.score = action.payload.evaluation?.score ?? null;
                state.feedback = action.payload.evaluation?.feedback ?? null;
                state.strengths = action.payload.evaluation?.strengths ?? [];
                state.improvements = action.payload.evaluation?.improvements ?? [];
            })
            .addCase(endInterview.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            .addCase(fetchInterviews.fulfilled, (state, action) => {
                state.history = action.payload;
            });
    },
});

export const { addMessage, setStatus, setCurrentQuestion, resetInterview } = interviewSlice.actions;
export default interviewSlice.reducer;
