import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchMe } from './store/slices/authSlice';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import InterviewRoom from './pages/InterviewRoom';

// ─── Protected Route Wrapper ─────────────────────────────────
// This component checks if the user is logged in before showing
// the page. If NOT logged in, it redirects to /login.
// Usage: Wrap any page that requires authentication.
const ProtectedRoute = ({ children }) => {
    const { isAuthenticated, token } = useSelector((s) => s.auth);
    // If there's no token AND user is not authenticated, send them to login
    if (!token && !isAuthenticated) return <Navigate to="/login" replace />;
    // Otherwise, show the actual page (children = the component inside)
    return children;
};

// ─── Main App Component ──────────────────────────────────────
const App = () => {
    const dispatch = useDispatch();
    const { token } = useSelector((s) => s.auth);

    // On app load: if there's a saved token in localStorage,
    // verify it's still valid by calling GET /api/auth/me.
    // This restores the user's session after a page refresh.
    useEffect(() => {
        if (token) dispatch(fetchMe());
    }, []);

    return (
        <BrowserRouter>
            <Routes>
                {/* Public routes — anyone can access */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />

                {/* Protected routes — require login */}
                <Route
                    path="/dashboard"
                    element={
                        <ProtectedRoute>
                            <DashboardPage />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/interview/:id"
                    element={
                        <ProtectedRoute>
                            <InterviewRoom />
                        </ProtectedRoute>
                    }
                />

                {/* Catch-all: any unknown URL redirects to home */}
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </BrowserRouter>
    );
};

export default App;
