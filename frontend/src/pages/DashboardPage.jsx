import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { logout } from '../store/slices/authSlice';
import { startInterview, fetchInterviews } from '../store/slices/interviewSlice';

const DashboardPage = () => {
    const [role, setRole] = useState('');
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { user } = useSelector((s) => s.auth);
    const { history, loading } = useSelector((s) => s.interview);

    // fetchs all the interviews of the user and stores it in the history
    useEffect(() => {
        dispatch(fetchInterviews());
    }, [dispatch]);

    const handleStart = async (e) => {
        e.preventDefault();
        if (!role.trim()) return;
        const result = await dispatch(startInterview(role.trim()));
        if (!result.error) {
            navigate(`/interview/${result.payload._id}`);
        }
    };

    const handleLogout = () => {
        dispatch(logout());
        navigate('/');
    };

    const formatDate = (d) =>
        new Date(d).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });

    const formatDuration = (secs) => {
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        return `${m}m ${s}s`;
    };

    const scoreClass = (score) =>
        score >= 75 ? 'score-high' : score >= 50 ? 'score-mid' : 'score-low';

    return (
        <div className="dashboard">
            {/* Nav */}
            <nav className="dashboard-nav">
                <span className="logo">ARIA</span>
                <div className="nav-right">
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                        {user?.name}
                    </span>
                    <div className="user-avatar">
                        {user?.name?.charAt(0).toUpperCase() || 'U'}
                    </div>
                    <button className="btn btn-secondary" onClick={handleLogout} style={{ padding: '8px 16px', fontSize: '0.813rem' }}>
                        Logout
                    </button>
                </div>
            </nav>

            <div className="dashboard-content">
                {/* Header */}
                <div className="dashboard-header fade-in">
                    <h1>👋 Welcome back, {user?.name?.split(' ')[0] || 'there'}!</h1>
                    <p>Ready for your next mock interview?</p>
                </div>

                {/* Start Interview */}
                <div className="start-card glass-card slide-up">
                    <h2>🎙️ New Interview</h2>
                    <form className="start-form" onSubmit={handleStart}>
                        <input
                            className="input-field"
                            type="text"
                            placeholder="Enter job role (e.g. Frontend Developer, Data Scientist...)"
                            value={role}
                            onChange={(e) => setRole(e.target.value)}
                        />
                        <button className="btn btn-primary" type="submit" disabled={loading || !role.trim()}>
                            {loading ? '⏳ Starting...' : '🚀 Start Interview'}
                        </button>
                    </form>
                </div>

                {/* History */}
                <div className="history-section">
                    <h2>📋 Interview History</h2>
                    {history.length === 0 ? (
                        <div className="empty-state glass-card">
                            <div className="emoji">🎤</div>
                            <h3 style={{ marginBottom: '8px' }}>No interviews yet</h3>
                            <p>Start your first AI mock interview above to see results here!</p>
                        </div>
                    ) : (
                        <div className="history-grid">
                            {history.map((item) => (
                                <div
                                    key={item._id}
                                    className="history-card glass-card"
                                    onClick={() => item.status === 'completed' && navigate(`/interview/${item._id}`)}
                                >
                                    <div className="history-card-header">
                                        <div>
                                            <h3>{item.role}</h3>
                                            <div className="history-card-meta">
                                                <span>📅 {formatDate(item.createdAt)}</span>
                                                {item.duration > 0 && <span>⏱️ {formatDuration(item.duration)}</span>}
                                            </div>
                                        </div>
                                        {item.score !== null ? (
                                            <div className={`score-circle ${scoreClass(item.score)}`}>
                                                {item.score}
                                            </div>
                                        ) : (
                                            <span className="badge badge-warning">In Progress</span>
                                        )}
                                    </div>
                                    {item.feedback && (
                                        <p style={{ fontSize: '0.813rem', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
                                            {item.feedback.length > 100 ? item.feedback.slice(0, 100) + '...' : item.feedback}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default DashboardPage;
