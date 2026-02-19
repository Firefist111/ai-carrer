import React, { useRef, useEffect } from 'react';

const VideoPanel = ({ isCameraOn, isUserSpeaking }) => {
    const videoRef = useRef(null);
    const streamRef = useRef(null);

    useEffect(() => {
        if (isCameraOn) {
            navigator.mediaDevices
                .getUserMedia({ video: true, audio: false })
                .then((stream) => {
                    streamRef.current = stream;
                    if (videoRef.current) {
                        videoRef.current.srcObject = stream;
                    }
                })
                .catch((err) => {
                    console.warn('Camera access denied:', err);
                });
        } else {
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((track) => track.stop());
                streamRef.current = null;
            }
        }

        return () => {
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((track) => track.stop());
            }
        };
    }, [isCameraOn]);

    return (
        <div className={`user-pip ${isUserSpeaking ? 'speaking' : ''}`}>
            {isCameraOn ? (
                <video ref={videoRef} autoPlay playsInline muted />
            ) : (
                <div className="camera-off-placeholder">📷</div>
            )}
            <div className="pip-label">You {isUserSpeaking ? '🔴' : ''}</div>
        </div>
    );
};

export default VideoPanel;
