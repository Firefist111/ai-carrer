import React, { useRef, useEffect } from 'react';

const TranscriptPanel = ({ transcript, isOpen, isThinking }) => {
    const endRef = useRef(null);

    useEffect(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [transcript, isThinking]);

    return (
        <div className={`transcript-sidebar ${isOpen ? '' : 'hidden'}`}>
            <div className="transcript-header">
                <h3>💬 Live Transcript</h3>
                <span
                    className="badge badge-accent"
                    style={{ fontSize: '0.688rem' }}
                >
                    {transcript.length} messages
                </span>
            </div>

            <div className="transcript-messages">
                {transcript.length === 0 && !isThinking && (
                    <div style={{
                        textAlign: 'center',
                        color: 'var(--text-muted)',
                        padding: '32px 16px',
                        fontSize: '0.875rem',
                    }}>
                        <div style={{ fontSize: '2rem', marginBottom: '8px' }}>💬</div>
                        Interview starting...
                    </div>
                )}

                {transcript.map((msg, i) => (
                    <div key={i} className={`transcript-msg ${msg.speaker}`}>
                        <div className="msg-speaker">
                            {msg.speaker === 'ai' ? '🤖 ARIA' : '👤 You'}
                        </div>
                        <div>{msg.text}</div>
                    </div>
                ))}

                {isThinking && (
                    <div className="thinking-indicator">
                        <div className="thinking-dots">
                            <span />
                            <span />
                            <span />
                        </div>
                        ARIA is thinking...
                    </div>
                )}

                <div ref={endRef} />
            </div>
        </div>
    );
};

export default TranscriptPanel;
