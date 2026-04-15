import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

const API = '/api/auth';

// ─── Async Thunks ────────────────────────────────────────────
// Thunks are Redux's way of handling async operations (API calls).
// They dispatch "pending", "fulfilled", or "rejected" actions
// which the slice's extraReducers handle to update state.

// ─── Login: POST /api/auth/login ─────────────────────────────
// Sends email + password to backend → gets JWT token + user info
export const loginUser = createAsyncThunk('auth/login', async (credentials, { rejectWithValue }) => {
    try {
        const { data } = await axios.post(`${API}/login`, credentials);
        // Save token to localStorage so it persists across page refreshes
        localStorage.setItem('aria_token', data.token);
        return data;
    } catch (err) {
        return rejectWithValue(err.response?.data?.message || 'Login failed');
    }
});

// ─── Register: POST /api/auth/register ───────────────────────
// Sends name + email + password to backend → creates account → gets token
export const registerUser = createAsyncThunk('auth/register', async (userData, { rejectWithValue }) => {
    try {
        const { data } = await axios.post(`${API}/register`, userData);
        localStorage.setItem('aria_token', data.token);
        return data;
    } catch (err) {
        return rejectWithValue(err.response?.data?.message || 'Registration failed');
    }
});

// ─── Fetch Me: GET /api/auth/me ──────────────────────────────
// Called on app load to check if the stored token is still valid.
// If valid → restores the user session. If expired → logs out.
export const fetchMe = createAsyncThunk('auth/me', async (_, { rejectWithValue }) => {
    try {
        const token = localStorage.getItem('aria_token');
        const { data } = await axios.get(`${API}/me`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return data;
    } catch (err) {
        return rejectWithValue(err.response?.data?.message || 'Session expired');
    }
}); 

// ─── Auth Slice ──────────────────────────────────────────────
const authSlice = createSlice({
    name: 'auth',
    initialState: {
        user: null,                                          // { id, name, email }
        token: localStorage.getItem('aria_token') || null,   // JWT token from localStorage
        isAuthenticated: false,                              // is user logged in?
        loading: false,                                      // API call in progress?
        error: null,                                         // error message to show
    },
    // ─── Synchronous reducers ────────────────────────────────
    reducers: {
        // Clear user data and remove token from localStorage
        logout(state) {
            state.user = null;
            state.token = null;
            state.isAuthenticated = false;
            localStorage.removeItem('aria_token');
        },
        // Clear error message (when switching between login/register tabs)
        clearError(state) {
            state.error = null;
        },
    },
    // ─── Async reducers (handle thunk results) ───────────────
    extraReducers: (builder) => {
        // Shared handlers for pending/rejected states
        const handlePending = (state) => { state.loading = true; state.error = null; };
        const handleRejected = (state, action) => { state.loading = false; state.error = action.payload; };

        builder
            // Login
            .addCase(loginUser.pending, handlePending)
            .addCase(loginUser.fulfilled, (state, action) => {
                state.loading = false;
                state.user = action.payload.user;
                state.token = action.payload.token;
                state.isAuthenticated = true;
            })
            .addCase(loginUser.rejected, handleRejected)
            // Register
            .addCase(registerUser.pending, handlePending)
            .addCase(registerUser.fulfilled, (state, action) => {
                state.loading = false;
                state.user = action.payload.user;
                state.token = action.payload.token;
                state.isAuthenticated = true;
            })
            .addCase(registerUser.rejected, handleRejected)
            // Fetch Me (session restore)
            .addCase(fetchMe.fulfilled, (state, action) => {
                state.user = action.payload.user;
                state.isAuthenticated = true;
            })
            .addCase(fetchMe.rejected, (state) => {
                // Token is invalid/expired → log the user out
                state.isAuthenticated = false;
                state.token = null;
                localStorage.removeItem('aria_token');
            });
    },
});

export const { logout, clearError } = authSlice.actions;
export default authSlice.reducer;
