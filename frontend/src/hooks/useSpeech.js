import { useRef, useCallback, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import SpeechRecognition, { useSpeechRecognition } from 'react-speech-recognition';
import { setAiSpeaking, setUserSpeaking } from '../store/slices/uiSlice';
import { setStatus } from '../store/slices/interviewSlice';

// ─── useSpeech Hook ──────────────────────────────────────────
// This hook handles TWO things:
// 1. TTS (Text-to-Speech): Making the AI "speak" — converts AI text to audio
//    Uses the browser's built-in SpeechSynthesis API (no external services)
// 2. STT (Speech-to-Text): Listening to the user — converts user's voice to text
//    Uses the browser's built-in SpeechRecognition API (via react-speech-recognition library)
const useSpeech = () => {
    const dispatch = useDispatch();

    // ─── Refs (persistent values that survive re-renders) ────
    // synthRef: the browser's speech synthesis engine (same object always)
    const synthRef = useRef(window.speechSynthesis);
    // onResultRef: stores the callback function to call when user finishes speaking
    // We use a ref because this callback is set by InterviewRoom and can change
    // between renders — a ref always gives us the LATEST version
    const onResultRef = useRef(null);
    // silenceTimerRef: stores the setTimeout ID for the 4-second silence detector
    // We need this to cancel the timer when the user speaks again
    const silenceTimerRef = useRef(null);
    // isSentRef: a "guard flag" — prevents sending the transcript more than once
    // Without this, both the silence timer and SpeechRecognition end event
    // could send the same text twice
    const isSentRef = useRef(false);

    // ─── react-speech-recognition hook ───────────────────────
    // transcript: the user's spoken words, updated in real-time as they talk
    // listening: boolean — is the mic currently active?
    // resetTranscript: clears the transcript text (called before each new listening session)
    // browserSupportsSpeechRecognition: false if the browser doesn't support it
    const {
        transcript,
        listening,
        resetTranscript,
        browserSupportsSpeechRecognition
    } = useSpeechRecognition();

    // ═════════════════════════════════════════════════════════
    // TTS (Text-to-Speech): AI speaks
    // ═════════════════════════════════════════════════════════

    // speak(text, onEnd) — makes the browser read text aloud
    // text: the AI's response text
    // onEnd: callback function to run AFTER speaking finishes
    //        (used to turn on the mic so the user can respond)
    const speak = useCallback(
        (text, onEnd) => {
            if (!text) return;
            const synth = synthRef.current;
            synth.cancel(); // stop any currently playing speech

            // Create a speech utterance (the "thing to say")
            const utter = new SpeechSynthesisUtterance(text);
            utter.rate = 0.95;   // slightly slower than normal speed
            utter.pitch = 1.05;  // slightly higher pitch (sounds more natural)
            utter.volume = 1;    // full volume

            // Try to pick a nice-sounding female English voice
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

            // Voices may not be loaded yet on first call — handle both cases
            if (synth.getVoices().length) {
                loadVoice();
            } else {
                synth.onvoiceschanged = loadVoice;
            }

            // When AI starts speaking → update UI (avatar starts animating)
            utter.onstart = () => dispatch(setAiSpeaking(true));

            // When AI finishes speaking → update UI + call onEnd callback
            // The onEnd callback (from InterviewRoom) turns on the user's mic
            utter.onend = () => {
                dispatch(setAiSpeaking(false));
                if (onEnd) onEnd();
            };

            // If speech errors out, still clean up and call onEnd
            utter.onerror = () => {
                dispatch(setAiSpeaking(false));
                if (onEnd) onEnd();
            };

            // Actually start speaking!
            synth.speak(utter);
        },
        [dispatch]
    );

    // Stop any AI speech immediately
    const stopSpeaking = useCallback(() => {
        synthRef.current?.cancel();
        dispatch(setAiSpeaking(false));
    }, [dispatch]);

    // ═════════════════════════════════════════════════════════
    // STT (Speech-to-Text): User speaks
    // ═════════════════════════════════════════════════════════

    // ─── sendTranscript: Finalize and send the user's spoken text ─
    // Called when the user stops talking for 4 seconds.
    // Takes whatever they said (transcript) and passes it to the callback
    // from InterviewRoom (which adds it to Redux + sends via WebSocket).
    const sendTranscript = useCallback(() => {
        // Guard: only send once, and only if there's actual text
        if (!isSentRef.current && transcript.trim().length > 0) {
            isSentRef.current = true;  // mark as sent (prevent duplicate sends)
            if (onResultRef.current) {
                // Call the callback from InterviewRoom with the user's spoken text
                // This triggers: addMessage() + sendUserMessage()
                onResultRef.current(transcript.trim());
            }
            SpeechRecognition.stopListening(); // turn off the mic
        }
    }, [transcript]);

    // ─── startListening: Turn on the mic and wait for user to speak ─
    // onResult: callback function to run when the user finishes speaking
    //           (passed in from InterviewRoom)
    const startListening = useCallback(
        (onResult) => {
            if (!browserSupportsSpeechRecognition) {
                console.warn('SpeechRecognition not supported in this browser');
                return;
            }

            // Save the callback for later (sendTranscript will call it)
            onResultRef.current = onResult;
            // Reset the guard flag (allow sending again for this new question)
            isSentRef.current = false;
            // Clear any previous speech text
            resetTranscript();
+
            // Update UI to show the user is speaking
            dispatch(setUserSpeaking(true));
            dispatch(setStatus('listening'));

            // Activate the microphone! continuous = keep listening until we stop it
            SpeechRecognition.startListening({ continuous: true, language: 'en-US' });
        },
        [browserSupportsSpeechRecognition, resetTranscript, dispatch]
    );

    // Stop the microphone
    const stopListening = useCallback(() => {
        SpeechRecognition.stopListening();
        dispatch(setUserSpeaking(false));
    }, [dispatch]);

    // ─── Silence Detection ───────────────────────────────────
    // Every time the user says a new word, transcript changes, and
    // this useEffect runs. It resets a 4-second timer.
    // If the user doesn't say anything for 4 seconds (timer expires),
    // sendTranscript() is called → user's answer is finalized and sent.
    useEffect(() => {
        if (transcript) {
            // Cancel the previous timer (user said a new word, they're not done yet)
            if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

            // Start a new 4-second timer
            silenceTimerRef.current = setTimeout(() => {
                sendTranscript(); // fires if user stops talking for 4 seconds
            }, 4000);
        }
    }, [transcript, sendTranscript]);

    // ─── Sync listening state with Redux ─────────────────────
    // Keep the Redux UI state (isUserSpeaking) in sync with the
    // actual microphone state from react-speech-recognition
    useEffect(() => {
        dispatch(setUserSpeaking(listening));
        if (listening) {
            dispatch(setStatus('listening'));
        }
    }, [listening, dispatch]);

    // ─── Cleanup on unmount ──────────────────────────────────
    // When the component using this hook unmounts (user leaves Interview Room),
    // clean up: cancel timers, stop listening, stop speaking
    useEffect(() => {
        return () => {
            if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
            stopListening();
            stopSpeaking();
        };
    }, [stopListening, stopSpeaking]);

    return { speak, stopSpeaking, startListening, stopListening };
};

export default useSpeech;
