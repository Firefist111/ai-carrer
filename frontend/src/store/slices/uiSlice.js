import { createSlice } from '@reduxjs/toolkit';

// ─── UI Slice ────────────────────────────────────────────────
// Manages UI toggle states for the Interview Room.
// These are simple boolean flags that control what the user
// sees and interacts with during an interview.
const uiSlice = createSlice({
    name: 'ui',
    initialState: {
        isMicOn: true,           // is the microphone enabled?
        isCameraOn: true,        // is the webcam enabled?
        isTranscriptOpen: true,  // is the transcript sidebar visible?
        isAiThinking: false,     // is the AI currently generating a response?
        isAiSpeaking: false,     // is the AI currently speaking (TTS playing)?
        isUserSpeaking: false,   // is the user currently speaking (mic active)?
    },
    reducers: {
        // Toggle buttons (flip true ↔ false)
        toggleMic(state) { state.isMicOn = !state.isMicOn; },
        toggleCamera(state) { state.isCameraOn = !state.isCameraOn; },
        toggleTranscript(state) { state.isTranscriptOpen = !state.isTranscriptOpen; },
        // Set directly (called by useSocket and useSpeech hooks)
        setAiThinking(state, action) { state.isAiThinking = action.payload; },
        setAiSpeaking(state, action) { state.isAiSpeaking = action.payload; },
        setUserSpeaking(state, action) { state.isUserSpeaking = action.payload; },
    },
});

export const {
    toggleMic,
    toggleCamera,
    toggleTranscript,
    setAiThinking,
    setAiSpeaking,
    setUserSpeaking,
} = uiSlice.actions;

export default uiSlice.reducer;
