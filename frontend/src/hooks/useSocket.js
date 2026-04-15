import { useEffect, useRef, useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { io } from 'socket.io-client';  // Socket.IO client library
import { addMessage, setStatus } from '../store/slices/interviewSlice';
import { setAiThinking, setAiSpeaking } from '../store/slices/uiSlice';

// ─── Module-level singleton ──────────────────────────────────
// This variable lives OUTSIDE the hook, at the module level.
// It ensures only ONE WebSocket connection exists at any time.
// Every call to getSocket() returns the SAME socket object.
let socket = null;

// ─── useSocket Hook ──────────────────────────────────────────
// This hook provides all WebSocket-related functions:
// - setupListeners: register event handlers for server messages
// - joinInterview: join a specific interview room
// - requestGreeting: ask the AI for the first question
// - sendUserMessage: send the user's spoken answer to the server
// - disconnect: close the WebSocket connection
const useSocket = () => {
    const dispatch = useDispatch();
    const socketRef = useRef(null);

    // ─── getSocket: Create or return the WebSocket connection ─
    // Uses a SINGLETON pattern: creates the connection on the first
    // call, and returns the same connection on every subsequent call.
    // The connection is only created when the user enters the Interview Room.
    const getSocket = useCallback(() => {
        if (!socket) {
            // First call: create the WebSocket connection to the backend
            // In production: VITE_BACKEND_URL = your Render URL (e.g. https://ai-interviewer-api.onrender.com)
            // In development: falls back to localhost:5000
            const backendUrl = import.meta.env.VITE_BACKEND_URL || `http://${window.location.hostname}:5000`;
            socket = io(backendUrl, { transports: ['websocket'] });
            // transports: ['websocket'] → skip HTTP long-polling, use WebSocket directly
        }
        socketRef.current = socket;
        return socket;
    }, []);

    // ─── setupListeners: Register server event handlers ──────
    // Tells the frontend "when the server sends these events, do this."
    // onAiResponse is a callback passed from InterviewRoom that triggers
    // the speak → listen cycle when the AI sends a response.
    const setupListeners = useCallback(
        (onAiResponse) => {
            const s = getSocket(); // creates connection if it doesn't exist yet

            // Server tells us the AI is generating a response
            s.on('ai-thinking', ({ status }) => {
                dispatch(setAiThinking(status));           // show/hide spinner
                if (status) dispatch(setStatus('thinking'));
            });

            // Server sends the AI's response text
            s.on('ai-response', ({ text }) => {
                dispatch(setAiThinking(false));             // hide spinner
                // Add the AI's message to the Redux transcript (shown in TranscriptPanel)
                dispatch(addMessage({ speaker: 'ai', text, timestamp: new Date().toISOString() }));
                dispatch(setStatus('responding'));
                // Call the callback from InterviewRoom → triggers speak() → then listen()
                if (onAiResponse) onAiResponse(text);
                /*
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
                */
            });

            // Server sends an error
            s.on('error', ({ message }) => {
                console.error('Socket error:', message);
            });
        },
        [dispatch, getSocket]
    );

    // ─── joinInterview: Join a specific interview room ───────
    // Tells the server "I want to receive messages for THIS interview."
    const joinInterview = useCallback(
        (interviewId) => {
            const s = getSocket();
            s.emit('join-interview', { interviewId });
        },
        [getSocket]
    );

    // ─── requestGreeting: Ask AI for the first question ──────
    // Emitted once when the Interview Room loads.
    // Server calls the AI with an empty transcript → returns "Hello! I'm ARIA..."
    const requestGreeting = useCallback(
        (interviewId) => {
            const s = getSocket();
            s.emit('request-greeting', { interviewId });
        },
        [getSocket]
    );

    // ─── sendUserMessage: Send the user's answer to the server ─
    // Called after the user finishes speaking (4s silence detected).
    // Server saves the message → calls AI → generates next question.
    const sendUserMessage = useCallback(
        (interviewId, text) => {
            const s = getSocket();
            s.emit('user-message', { interviewId, text });
        },
        [getSocket]
    );

    // ─── disconnect: Close the WebSocket connection ──────────
    // Called when the user leaves the Interview Room (component unmount).
    // Resets the singleton so a new connection can be created for the next interview.
    const disconnect = useCallback(() => {
        if (socket) {
            socket.disconnect();
            socket = null; // reset singleton
        }
    }, []);

    return { setupListeners, joinInterview, requestGreeting, sendUserMessage, disconnect };
};

export default useSocket;
