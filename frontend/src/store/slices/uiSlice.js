import { createSlice } from '@reduxjs/toolkit';

const uiSlice = createSlice({
    name: 'ui',
    initialState: {
        isMicOn: true,
        isCameraOn: true,
        isTranscriptOpen: true,
        isAiThinking: false,
        isAiSpeaking: false,
        isUserSpeaking: false,
    },
    reducers: {
        toggleMic(state) { state.isMicOn = !state.isMicOn; },
        toggleCamera(state) { state.isCameraOn = !state.isCameraOn; },
        toggleTranscript(state) { state.isTranscriptOpen = !state.isTranscriptOpen; },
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
