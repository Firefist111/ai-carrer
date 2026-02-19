import { useRef, useCallback, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { setAiSpeaking, setUserSpeaking } from '../store/slices/uiSlice';
import { setStatus } from '../store/slices/interviewSlice';

const useSpeech = () => {
    const dispatch = useDispatch();
    const recognitionRef = useRef(null);
    const synthRef = useRef(window.speechSynthesis);
    const isListeningRef = useRef(false);

    // ── TTS: AI speaks ──────────────────────────────────
    const speak = useCallback(
        (text, onEnd) => {
            if (!text) return;
            const synth = synthRef.current;
            synth.cancel(); // cancel anything currently playing

            const utter = new SpeechSynthesisUtterance(text);
            utter.rate = 0.95;
            utter.pitch = 1.05;
            utter.volume = 1;

            // Prefer a natural female voice
            const loadVoice = () => {
                const voices = synth.getVoices();
                const preferred = voices.find(
                    (v) =>
                        v.name.includes('Google UK English Female') ||
                        v.name.includes('Samantha') ||
                        v.name.includes('Karen') ||
                        v.name.includes('Moira') ||
                        (v.lang === 'en-US' && v.name.includes('Female'))
                );
                if (preferred) utter.voice = preferred;
            };

            if (synth.getVoices().length) {
                loadVoice();
            } else {
                synth.onvoiceschanged = loadVoice;
            }

            utter.onstart = () => dispatch(setAiSpeaking(true));
            utter.onend = () => {
                dispatch(setAiSpeaking(false));
                if (onEnd) onEnd();
            };
            utter.onerror = () => {
                dispatch(setAiSpeaking(false));
                if (onEnd) onEnd();
            };

            synth.speak(utter);
        },
        [dispatch]
    );

    const stopSpeaking = useCallback(() => {
        synthRef.current?.cancel();
        dispatch(setAiSpeaking(false));
    }, [dispatch]);

    // ── STT: User speaks ─────────────────────────────────
    const startListening = useCallback(
        (onResult) => {
            const SpeechRecognition =
                window.SpeechRecognition || window.webkitSpeechRecognition;

            if (!SpeechRecognition) {
                console.warn('SpeechRecognition not supported in this browser');
                return;
            }

            if (isListeningRef.current) return;
            isListeningRef.current = true;

            const recognition = new SpeechRecognition();
            recognitionRef.current = recognition;
            recognition.lang = 'en-US';
            recognition.continuous = true; // Changed to partial continuous to keep listening
            recognition.interimResults = true; // Enable interim to detect "still speaking"
            recognition.maxAlternatives = 1;

            let finalTranscript = '';
            let silenceTimer = null;
            let isSent = false;

            recognition.onstart = () => {
                dispatch(setUserSpeaking(true));
                dispatch(setStatus('listening'));
            };

            const sendTranscript = () => {
                if (!isSent && finalTranscript.trim().length > 0) {
                    isSent = true;
                    if (onResult) onResult(finalTranscript.trim());
                }
            };

            recognition.onresult = (event) => {
                let interimTranscript = '';
                for (let i = event.resultIndex; i < event.results.length; ++i) {
                    if (event.results[i].isFinal) {
                        finalTranscript += event.results[i][0].transcript + ' ';
                    } else {
                        interimTranscript += event.results[i][0].transcript;
                    }
                }

                // If we have any text (final or interim), reset the silence timer
                if (finalTranscript || interimTranscript) {
                    dispatch(setUserSpeaking(true));

                    // Clear existing timer
                    if (silenceTimer) clearTimeout(silenceTimer);

                    // Set new timer: if no new input for 4 seconds, consider it done
                    silenceTimer = setTimeout(() => {
                        recognition.stop();
                        sendTranscript();
                    }, 4000); // 4 seconds silence
                }
            };

            recognition.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
                if (silenceTimer) clearTimeout(silenceTimer);

                // If it's a "no-speech" error, we might not want to send anything.
                // But for "network" or "aborted", we might want to capture what we have.
                if (event.error !== 'no-speech') {
                    sendTranscript();
                }

                isListeningRef.current = false;
                dispatch(setUserSpeaking(false));
            };

            recognition.onend = () => {
                // Determine if we should send what we have (e.g. browser timeout)
                // If silence logic already sent it, 'isSent' will be true.
                if (silenceTimer) clearTimeout(silenceTimer);

                // Send any pending transcript if unexpected stop happened
                sendTranscript();

                isListeningRef.current = false;
                dispatch(setUserSpeaking(false));
            };

            recognition.start();
        },
        [dispatch]
    );

    const stopListening = useCallback(() => {
        recognitionRef.current?.stop();
        isListeningRef.current = false;
        dispatch(setUserSpeaking(false));
    }, [dispatch]);

    useEffect(() => {
        return () => {
            stopListening();
            stopSpeaking();
        };
    }, []);

    return { speak, stopSpeaking, startListening, stopListening };
};

export default useSpeech;
