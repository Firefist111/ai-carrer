import React from 'react';

const AIAvatar = ({ isSpeaking }) => {
    return (
        <div className="ai-avatar-container">
            <div className={`ai-avatar ${isSpeaking ? 'speaking' : ''}`}>
                🤖
            </div>
            <div className="ai-avatar-name">ARIA</div>
            <div className="ai-avatar-role">AI Interviewer</div>
            {isSpeaking && (
                <div className="sound-wave">
                    <div className="bar" />
                    <div className="bar" />
                    <div className="bar" />
                    <div className="bar" />
                    <div className="bar" />
                </div>
            )}
        </div>
    );
};

export default AIAvatar;
