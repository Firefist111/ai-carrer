import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';

const LandingPage = () => {
    const navigate = useNavigate();
    const { isAuthenticated } = useSelector((s) => s.auth);

    const handleGetStarted = () => {
        navigate(isAuthenticated ? '/dashboard' : '/login');
    };

    return (
        <div className="landing">
            <div className="landing-bg" />

            {/* Nav */}
            <nav className="landing-nav">
                <div className="landing-logo">ARIA</div>
                <div style={{ display: 'flex', gap: '12px' }}>
                    {isAuthenticated ? (
                        <button className="btn btn-primary" onClick={() => navigate('/dashboard')}>
                            Dashboard
                        </button>
                    ) : (
                        <>
                            <button className="btn btn-secondary" onClick={() => navigate('/login')}>
                                Sign In
                            </button>
                            <button className="btn btn-primary" onClick={() => navigate('/login')}>
                                Get Started
                            </button>
                        </>
                    )}
                </div>
            </nav>

            {/* Hero */}
            <section className="landing-hero">
                <div className="hero-badge">✨ AI-Powered Mock Interviews</div>
                <h1 className="hero-title">
                    Ace Your Next Interview with{' '}
                    <span className="gradient-text">ARIA</span>
                </h1>
                <p className="hero-subtitle">
                    Practice with our AI interviewer that speaks, listens, and gives
                    real-time feedback. Get scored on your performance and improve with
                    actionable insights.
                </p>
                <div className="hero-actions">
                    <button className="btn btn-primary" onClick={handleGetStarted}>
                        🎙️ Start Mock Interview
                    </button>
                    <button className="btn btn-secondary" onClick={() => {
                        document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
                    }}>
                        Learn More ↓
                    </button>
                </div>
            </section>

            {/* Features */}
            <section className="features-section" id="features">
                <h2 className="features-title">
                    Why Practice with <span style={{ color: 'var(--accent-primary)' }}>ARIA</span>?
                </h2>
                <div className="features-grid">
                    <div className="feature-card glass-card">
                        <div className="feature-icon">🎙️</div>
                        <h3>Voice-to-Voice</h3>
                        <p>
                            Speak naturally. ARIA listens to your answers using speech
                            recognition and responds with realistic voice synthesis.
                        </p>
                    </div>
                    <div className="feature-card glass-card">
                        <div className="feature-icon">🤖</div>
                        <h3>AI-Powered Questions</h3>
                        <p>
                            Gemini AI generates contextual, role-specific interview questions
                            that adapt based on your responses.
                        </p>
                    </div>
                    <div className="feature-card glass-card">
                        <div className="feature-icon">📊</div>
                        <h3>Smart Scoring</h3>
                        <p>
                            Get a detailed score breakdown with strengths, areas for
                            improvement, and actionable feedback after every session.
                        </p>
                    </div>
                    <div className="feature-card glass-card">
                        <div className="feature-icon">🎥</div>
                        <h3>Zoom-Like UI</h3>
                        <p>
                            Practice in a realistic video call environment with your camera,
                            live transcript, and professional interface.
                        </p>
                    </div>
                    <div className="feature-card glass-card">
                        <div className="feature-icon">📝</div>
                        <h3>Full Transcript</h3>
                        <p>
                            Every interview is saved with a complete transcript so you can
                            review your performance anytime.
                        </p>
                    </div>
                    <div className="feature-card glass-card">
                        <div className="feature-icon">🎯</div>
                        <h3>Any Role</h3>
                        <p>
                            Frontend, Backend, Data Science, Product Manager — ARIA adapts
                            its questions for any job role you specify.
                        </p>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default LandingPage;
