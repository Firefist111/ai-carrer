import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchMe } from './store/slices/authSlice';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import InterviewRoom from './pages/InterviewRoom';

const ProtectedRoute = ({ children }) => {
    const { isAuthenticated, token } = useSelector((s) => s.auth);
    if (!token && !isAuthenticated) return <Navigate to="/login" replace />;
    return children;
};

const App = () => {
    const dispatch = useDispatch();
    const { token } = useSelector((s) => s.auth);

    useEffect(() => {
        if (token) dispatch(fetchMe());
    }, []);

    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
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
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </BrowserRouter>
    );
};

export default App;
