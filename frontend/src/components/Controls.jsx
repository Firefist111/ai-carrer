import React from 'react';

const Controls = ({
    isMicOn,
    isCameraOn,
    isTranscriptOpen,
    onToggleMic,
    onToggleCamera,
    onToggleTranscript,
    onEndCall,
}) => {
    return (
        <div className="controls-bar">
            {/* Mic */}
            <button
                className={`control-btn ${isMicOn ? 'mic-on' : 'mic-off'}`}
                onClick={onToggleMic}
                title={isMicOn ? 'Mute Microphone' : 'Unmute Microphone'}
            >
                {isMicOn ? '🎙️' : '🔇'}
            </button>

            {/* Camera */}
            <button
                className={`control-btn ${isCameraOn ? 'cam-on' : 'cam-off'}`}
                onClick={onToggleCamera}
                title={isCameraOn ? 'Turn Off Camera' : 'Turn On Camera'}
            >
                {isCameraOn ? '📹' : '📷'}
            </button>

            {/* End Call */}
            <button
                className="end-call-btn"
                onClick={onEndCall}
                title="End Interview"
            >
                📞
            </button>

            {/* Transcript Toggle */}
            <button
                className={`control-btn transcript-toggle ${isTranscriptOpen ? 'active' : ''}`}
                onClick={onToggleTranscript}
                title="Toggle Transcript"
            >
                💬
            </button>
        </div>
    );
};

export default Controls;
