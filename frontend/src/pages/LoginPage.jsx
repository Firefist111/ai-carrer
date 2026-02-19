import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { loginUser, registerUser, clearError } from '../store/slices/authSlice';

const LoginPage = () => {
    const [isLogin, setIsLogin] = useState(true);
    const [form, setForm] = useState({ name: '', email: '', password: '' });
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { loading, error } = useSelector((s) => s.auth);

    const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    const handleSubmit = async (e) => {
        e.preventDefault();
        dispatch(clearError());
        const action = isLogin ? loginUser(form) : registerUser(form);
        const result = await dispatch(action);
        if (!result.error) navigate('/dashboard');
    };

    const switchTab = (login) => {
        setIsLogin(login);
        dispatch(clearError());
    };

    return (
        <div className="login-page">
            <div className="login-bg" />
            <div className="login-card glass-card fade-in">
                <h1>
                    {isLogin ? 'Welcome Back' : 'Create Account'}
                </h1>
                <p className="subtitle">
                    {isLogin
                        ? 'Sign in to continue your interview practice'
                        : 'Start your AI interview journey'}
                </p>

                <div className="tab-switcher">
                    <button
                        className={`tab-btn ${isLogin ? 'active' : ''}`}
                        onClick={() => switchTab(true)}
                    >
                        Sign In
                    </button>
                    <button
                        className={`tab-btn ${!isLogin ? 'active' : ''}`}
                        onClick={() => switchTab(false)}
                    >
                        Register
                    </button>
                </div>

                {error && <div className="login-error">{error}</div>}

                <form onSubmit={handleSubmit}>
                    {!isLogin && (
                        <div className="form-group">
                            <label className="input-label">Full Name</label>
                            <input
                                className="input-field"
                                type="text"
                                name="name"
                                placeholder="John Doe"
                                value={form.name}
                                onChange={handleChange}
                                required={!isLogin}
                            />
                        </div>
                    )}
                    <div className="form-group">
                        <label className="input-label">Email</label>
                        <input
                            className="input-field"
                            type="email"
                            name="email"
                            placeholder="you@example.com"
                            value={form.email}
                            onChange={handleChange}
                            required
                        />
                    </div>
                    <div className="form-group">
                        <label className="input-label">Password</label>
                        <input
                            className="input-field"
                            type="password"
                            name="password"
                            placeholder="••••••••"
                            value={form.password}
                            onChange={handleChange}
                            required
                            minLength={6}
                        />
                    </div>
                    <button className="btn btn-primary" type="submit" disabled={loading}>
                        {loading ? '⏳ Please wait...' : isLogin ? 'Sign In' : 'Create Account'}
                    </button>
                </form>

                <div className="login-footer">
                    <span
                        style={{ cursor: 'pointer', color: 'var(--accent-primary)' }}
                        onClick={() => navigate('/')}
                    >
                        ← Back to Home
                    </span>
                </div>
            </div>
        </div>
    );
};

export default LoginPage;
