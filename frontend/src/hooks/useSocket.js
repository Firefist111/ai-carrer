import { useEffect, useRef, useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { io } from 'socket.io-client';
import { addMessage, setStatus } from '../store/slices/interviewSlice';
import { setAiThinking, setAiSpeaking } from '../store/slices/uiSlice';

let socket = null;

const useSocket = () => {
    const dispatch = useDispatch();
    const socketRef = useRef(null);

    const getSocket = useCallback(() => {
        if (!socket) {
            const host = window.location.hostname;
            socket = io(`http://${host}:5000`, { transports: ['websocket'] });
        }
        socketRef.current = socket;
        return socket;
    }, []);

    const setupListeners = useCallback(
        (onAiResponse) => {
            const s = getSocket();

            s.on('ai-thinking', ({ status }) => {
                dispatch(setAiThinking(status));
                if (status) dispatch(setStatus('thinking'));
            });

            s.on('ai-response', ({ text }) => {
                dispatch(setAiThinking(false));
                dispatch(addMessage({ speaker: 'ai', text, timestamp: new Date().toISOString() }));
                dispatch(setStatus('responding'));
                if (onAiResponse) onAiResponse(text);
            });

            s.on('error', ({ message }) => {
                console.error('Socket error:', message);
            });
        },
        [dispatch, getSocket]
    );

    const joinInterview = useCallback(
        (interviewId) => {
            const s = getSocket();
            s.emit('join-interview', { interviewId });
        },
        [getSocket]
    );

    const requestGreeting = useCallback(
        (interviewId) => {
            const s = getSocket();
            s.emit('request-greeting', { interviewId });
        },
        [getSocket]
    );

    const sendUserMessage = useCallback(
        (interviewId, text) => {
            const s = getSocket();
            s.emit('user-message', { interviewId, text });
        },
        [getSocket]
    );

    const disconnect = useCallback(() => {
        if (socket) {
            socket.disconnect();
            socket = null;
        }
    }, []);

    return { setupListeners, joinInterview, requestGreeting, sendUserMessage, disconnect };
};

export default useSocket;
