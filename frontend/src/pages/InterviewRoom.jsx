import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { addMessage, setStatus, endInterview, resetInterview } from '../store/slices/interviewSlice';
import { toggleMic, toggleCamera, toggleTranscript } from '../store/slices/uiSlice';
import useSocket from '../hooks/useSocket';
import useSpeech from '../hooks/useSpeech';
import AIAvatar from '../components/AIAvatar';
import VideoPanel from '../components/VideoPanel';
import Controls from '../components/Controls';
import TranscriptPanel from '../components/TranscriptPanel';

const InterviewRoom = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { sessionId, role, transcript, status, score, loading, feedback, strengths, improvements, startTime } =
        useSelector((s) => s.interview);
    const { isMicOn, isCameraOn, isTranscriptOpen, isAiThinking, isAiSpeaking, isUserSpeaking } =
        useSelector((s) => s.ui);

    const { setupListeners, joinInterview, requestGreeting, sendUserMessage, disconnect } = useSocket();
    const { speak, stopSpeaking, startListening, stopListening } = useSpeech();

    const [timer, setTimer] = useState(0);
    const [questionCount, setQuestionCount] = useState(0);
    const timerRef = useRef(null);
    const initialized = useRef(false);
    const isMicOnRef = useRef(isMicOn);
    const handleAiResponseRef = useRef(null);

    // Keep ref in sync with state
    useEffect(() => { isMicOnRef.current = isMicOn; }, [isMicOn]);

    // Timer
    useEffect(() => {
        timerRef.current = setInterval(() => setTimer((t) => t + 1), 1000);
        return () => clearInterval(timerRef.current);
    }, []);

    const formatTime = (s) => {
        const m = Math.floor(s / 60).toString().padStart(2, '0');
        const sec = (s % 60).toString().padStart(2, '0');
        return `${m}:${sec}`;
    };

    // AI response callback: speak it, then listen again
    handleAiResponseRef.current = (text) => {
        setQuestionCount((c) => c + 1);
        speak(text, () => {
            // After AI finishes speaking, start listening if mic is on
            if (isMicOnRef.current) {
                dispatch(setStatus('listening'));
                startListening((userText) => {
                    // User finished speaking
                    dispatch(addMessage({ speaker: 'user', text: userText, timestamp: new Date().toISOString() }));
                    sendUserMessage(id, userText);
                });
            }
        });
    };

    // Initialize on mount
    useEffect(() => {
        if (initialized.current) return;
        initialized.current = true;

        setupListeners((text) => handleAiResponseRef.current(text));
        joinInterview(id);

        // Brief delay then request greeting
        setTimeout(() => {
            requestGreeting(id);
        }, 1000);

        return () => {
            disconnect();
            stopSpeaking();
            stopListening();
        };
    }, []);

    // End interview
    const handleEndInterview = async () => {
        stopSpeaking();
        stopListening();
        clearInterval(timerRef.current);

        const duration = Math.floor((Date.now() - (startTime || Date.now())) / 1000);
        await dispatch(endInterview({ sessionId: id, duration }));
    };

    // Go back to dashboard
    const handleBackToDashboard = () => {
        dispatch(resetInterview());
        navigate('/dashboard');
    };

    // Status badge color
    const statusBadge = () => {
        const map = {
            greeting: { bg: 'rgba(129,140,248,0.15)', color: 'var(--accent-primary)', label: 'Starting...' },
            listening: { bg: 'var(--success-bg)', color: 'var(--success)', label: '🎙️ Listening' },
            thinking: { bg: 'var(--warning-bg)', color: 'var(--warning)', label: '🤔 Thinking' },
            responding: { bg: 'rgba(129,140,248,0.15)', color: 'var(--accent-primary)', label: '🔊 Speaking' },
            ended: { bg: 'var(--danger-bg)', color: 'var(--danger)', label: 'Ended' },
        };
        const s = map[status] || map.greeting;
        return <span className="room-status-badge" style={{ background: s.bg, color: s.color }}>{s.label}</span>;
    };

    // ── Loading Overlay ────────────────────────────────
    if (loading) {
        return (
            <div className="results-overlay">
                <div className="results-card glass-card" style={{ textAlign: 'center', padding: '60px' }}>
                    <div className="spinner"></div>
                    <h2 style={{ marginTop: '20px' }}>Generating Feedback...</h2>
                    <p className="feedback-text">ARIA is analyzing your answers and preparing a detailed report.</p>
                </div>
            </div>
        );
    }

    // ── Results Overlay ────────────────────────────────
    if (status === 'ended') {
        const scoreColor = score >= 75 ? 'score-high' : score >= 50 ? 'score-mid' : 'score-low';
        return (
            <div className="results-overlay">
                <div className="results-card glass-card">
                    <div className={`big-score ${scoreColor}`}>{score ?? '—'}</div>
                    <h2>Interview Complete!</h2>
                    <p className="feedback-text">{feedback || 'Great effort! Check your detailed feedback below.'}</p>

                    <div className="results-lists">
                        <div className="strengths">
                            <h4>💪 Strengths</h4>
                            <ul>
                                {(strengths || []).map((s, i) => (
                                    <li key={i}>✓ {s}</li>
                                ))}
                            </ul>
                        </div>
                        <div className="improvements">
                            <h4>📈 Improve</h4>
                            <ul>
                                {(improvements || []).map((s, i) => (
                                    <li key={i}>→ {s}</li>
                                ))}
                            </ul>
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                        <button className="btn btn-primary" onClick={handleBackToDashboard}>
                            ← Back to Dashboard
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="interview-room">
            {/* Top Bar */}
            <div className="room-topbar">
                <div className="room-info">
                    <span className="room-title">ARIA Interview</span>
                    <span className="room-role">{role || 'Interview'} • Q{questionCount}</span>
                </div>
                <div className="room-timer">⏱️ {formatTime(timer)}</div>
                {statusBadge()}
            </div>

            {/* Main: Video Grid + Transcript */}
            <div className="room-main">
                <div className="video-grid">
                    {/* AI Tile */}
                    <div className={`ai-tile ${isAiSpeaking ? 'speaking' : ''}`}>
                        <AIAvatar isSpeaking={isAiSpeaking} />
                        <div className="ai-tile-label">
                            <span style={{ color: isAiSpeaking ? 'var(--accent-primary)' : 'var(--text-secondary)' }}>
                                {isAiSpeaking ? '🔊' : '🤖'}
                            </span>
                            ARIA
                        </div>
                    </div>

                    {/* User PiP */}
                    <VideoPanel isCameraOn={isCameraOn} isUserSpeaking={isUserSpeaking} />
                </div>

                {/* Transcript Sidebar */}
                <TranscriptPanel
                    transcript={transcript}
                    isOpen={isTranscriptOpen}
                    isThinking={isAiThinking}
                />
            </div>

            {/* Controls */}
            <Controls
                isMicOn={isMicOn}
                isCameraOn={isCameraOn}
                isTranscriptOpen={isTranscriptOpen}
                onToggleMic={() => dispatch(toggleMic())}
                onToggleCamera={() => dispatch(toggleCamera())}
                onToggleTranscript={() => dispatch(toggleTranscript())}
                onEndCall={handleEndInterview}
            />
        </div>
    );
};

export default InterviewRoom;
