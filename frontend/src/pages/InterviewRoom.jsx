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

// ─── Interview Room ──────────────────────────────────────────
// This is the CORE page of the app — the live interview experience.
// When this component mounts, it:
// 1. Opens a WebSocket connection to the backend
// 2. Joins the interview room
// 3. Requests the AI's greeting (first question)
// 4. Starts the speak → listen → speak loop
const InterviewRoom = () => {
    // Get the interview ID from the URL (e.g., /interview/abc123 → id = "abc123")
    const { id } = useParams();
    const navigate = useNavigate();
    const dispatch = useDispatch();

    // ─── Redux state ─────────────────────────────────────────
    // interview state: session info, transcript, score, feedback
    const { sessionId, role, transcript, status, score, loading, feedback, strengths, improvements, startTime } =
        useSelector((s) => s.interview);
    // UI state: mic/camera toggles, speaking/thinking indicators
    const { isMicOn, isCameraOn, isTranscriptOpen, isAiThinking, isAiSpeaking, isUserSpeaking } =
        useSelector((s) => s.ui);

    // ─── Hook functions ──────────────────────────────────────
    // WebSocket functions (connect, send messages, disconnect)
    const { setupListeners, joinInterview, requestGreeting, sendUserMessage, disconnect } = useSocket();
    // Speech functions (AI speaks, user listens)
    const { speak, stopSpeaking, startListening, stopListening } = useSpeech();

    // ─── Local state & refs ──────────────────────────────────
    const [timer, setTimer] = useState(0);           // interview duration timer (seconds)
    const [questionCount, setQuestionCount] = useState(0); // how many questions asked
    const timerRef = useRef(null);                   // timer interval ID
    const initialized = useRef(false);               // prevents double-initialization in React StrictMode
    const isMicOnRef = useRef(isMicOn);              // ref version of isMicOn (accessible in callbacks)
    const handleAiResponseRef = useRef(null);        // ref to the AI response handler (always latest version)

    // ─── Keep isMicOnRef in sync with isMicOn state ──────────
    // When the user toggles the mic button, this updates the ref
    // so callbacks (which can't see state changes) have the latest value
    useEffect(() => { isMicOnRef.current = isMicOn; }, [isMicOn]);

    // ─── Timer: counts up every second ───────────────────────
    useEffect(() => {
        timerRef.current = setInterval(() => setTimer((t) => t + 1), 1000);
        return () => clearInterval(timerRef.current);
    }, []);

    // Format seconds into MM:SS string
    const formatTime = (s) => {
        const m = Math.floor(s / 60).toString().padStart(2, '0');
        const sec = (s % 60).toString().padStart(2, '0');
        return `${m}:${sec}`;
    };

    // ─── AI Response Handler ─────────────────────────────────
    // This function runs every time the AI sends a response.
    // It's stored in a ref so setupListeners (called once on mount)
    // always calls the LATEST version of this function.
    //
    // What it does:
    // 1. Increment question count (UI shows Q1, Q2, etc.)
    // 2. Speak the AI's text out loud (TTS)
    // 3. When speaking finishes → turn on the mic (STT)
    // 4. When user finishes speaking → send their answer to server
    //Hey, when the AI sends a message, go look in that box and follow whatever instructions are inside.
    handleAiResponseRef.current = (text) => {
        setQuestionCount((c) => c + 1);
        speak(text, () => {
            // This callback runs AFTER the AI finishes speaking
            if (isMicOnRef.current) {
                dispatch(setStatus('listening'));
                startListening((userText) => {
                    // This callback runs AFTER the user finishes speaking (4s silence)
                    // userText = the user's spoken words (from browser's SpeechRecognition)
                    dispatch(addMessage({ speaker: 'user', text: userText, timestamp: new Date().toISOString() }));
                    sendUserMessage(id, userText);
                });
            }
        });
    };

    // ─── Initialize on mount (runs ONCE) ─────────────────────
    // This is the "startup sequence" for the interview:
    // 1. Register WebSocket event handlers
    // 2. Join the interview room
    // 3. Ask the AI for its opening greeting (after 1 second delay)
    useEffect(() => {
        if (initialized.current) return; // prevent double-init in React StrictMode
        initialized.current = true;

        // Wire up WebSocket listeners → when AI responds, call handleAiResponseRef
        setupListeners((text) => handleAiResponseRef.current(text));
        // Join the Socket.IO room for this interview
        joinInterview(id);

        // Wait 1 second (for WebSocket to fully connect), then ask for greeting
        setTimeout(() => {
            requestGreeting(id);
        }, 1000);

        // Cleanup when leaving the Interview Room
        return () => {
            disconnect();     // close WebSocket
            stopSpeaking();   // stop AI voice
            stopListening();  // stop mic
        };
    }, []);

    // ─── End Interview ───────────────────────────────────────
    // Called when user clicks "End Call" button.
    // Stops all audio, sends POST /api/interviews/:id/end to backend,
    // backend calls AI to generate feedback → returns score/evaluation.
    const handleEndInterview = async () => {
        stopSpeaking();
        stopListening();
        clearInterval(timerRef.current);

        const duration = Math.floor((Date.now() - (startTime || Date.now())) / 1000);
        await dispatch(endInterview({ sessionId: id, duration }));
    };

    // ─── Back to Dashboard ───────────────────────────────────
    const handleBackToDashboard = () => {
        dispatch(resetInterview()); // clear Redux interview state
        navigate('/dashboard');
    };

    // ─── Status Badge ────────────────────────────────────────
    // Shows the current interview status with color coding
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

    // ─── Loading Overlay (while AI generates feedback) ───────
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

    // ─── Results Overlay (shown after interview ends) ────────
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

    // ─── Main Interview Room UI ──────────────────────────────
    return (
        <div className="interview-room">
            {/* Top Bar: shows role, question count, timer, and status */}
            <div className="room-topbar">
                <div className="room-info">
                    <span className="room-title">ARIA Interview</span>
                    <span className="room-role">{role || 'Interview'} • Q{questionCount}</span>
                </div>
                <div className="room-timer">⏱️ {formatTime(timer)}</div>
                {statusBadge()}
            </div>

            {/* Main Area: AI avatar + user camera + transcript */}
            <div className="room-main">
                <div className="video-grid">
                    {/* AI Tile: shows the animated AI avatar */}
                    <div className={`ai-tile ${isAiSpeaking ? 'speaking' : ''}`}>
                        <AIAvatar isSpeaking={isAiSpeaking} />
                        <div className="ai-tile-label">
                            <span style={{ color: isAiSpeaking ? 'var(--accent-primary)' : 'var(--text-secondary)' }}>
                                {isAiSpeaking ? '🔊' : '🤖'}
                            </span>
                            ARIA
                        </div>
                    </div>

                    {/* User's webcam feed (picture-in-picture style) */}
                    <VideoPanel isCameraOn={isCameraOn} isUserSpeaking={isUserSpeaking} />
                </div>

                {/* Live transcript sidebar */}
                <TranscriptPanel
                    transcript={transcript}
                    isOpen={isTranscriptOpen}
                    isThinking={isAiThinking}
                />
            </div>

            {/* Bottom Controls: mic, camera, transcript toggle, end call */}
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
