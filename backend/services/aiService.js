const Groq = require('groq-sdk');

// Initialize the Groq client with our API key
// Groq is the platform that HOSTS the AI model (Llama 3.3 70B)
// Think of it like: Groq = the server, Llama 3.3 = the brain on that server
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ─── Retry Helper ────────────────────────────────────────────
// Sometimes the AI API returns "429 Too Many Requests" (rate limited).
// This function retries the API call once after waiting 3 seconds.
// If it still fails, it throws the error so the caller can handle it.
const withRetry = async (fn, maxRetries = 2) => {
    for (let i = 0; i < maxRetries; i++) {
        try {
            return await fn();
        } catch (error) {
            const isRateLimit = error.status === 429 ||
                (error.message && error.message.includes('429')) ||
                (error.message && error.message.includes('Too Many Requests'));

            if (isRateLimit && i < maxRetries - 1) {
                const delay = 3000;
                console.log(`⏳ Rate limited. Quick retry in 3s...`);
                await new Promise((r) => setTimeout(r, delay));
            } else {
                throw error;
            }
        }
    }
};

// ─── Fallback Questions ──────────────────────────────────────
// If the AI API is down or rate-limited, we use these pre-written
// questions so the interview can still continue without dead silence.
// Each index matches a question number (0 = greeting, 1 = second question, etc.)
const getFallbackQuestion = (role, questionNum, lastAnswer) => {
    const fallbacks = [
        `Hello! I'm ARIA, your AI interviewer for the ${role} position. Thanks for being here today! Could you start by telling me about yourself and what drew you to ${role}?`,
        `Thanks for sharing that! What would you say is the most impactful project you've worked on recently? Walk me through your role and the technical decisions you made.`,
        `That's great experience. Can you describe a challenging technical problem you faced in that project and how you solved it?`,
        `I appreciate the detail. Let me ask you a technical question — what do you consider the most important skills and tools for a ${role}, and why?`,
        `Good insight. If you were tasked with building a system from scratch for a new startup, how would you architect it? What technologies would you choose?`,
        `Interesting approach. Tell me about a time you disagreed with a teammate on a technical decision. How did you handle it and what was the outcome?`,
        `That shows good collaboration skills. What's your approach to debugging a critical production issue that's affecting users right now?`,
        `Great methodology. Where do you see yourself growing as a ${role} in the next 2-3 years? What areas are you most excited to learn more about?`,
        `That's a solid growth mindset. Is there anything you'd like to ask me about the role or the team?`,
        `Thank you for a great conversation! You've shared some excellent insights. We're wrapping up — I'll have your feedback ready shortly.`,
    ];
    const idx = Math.min(questionNum, fallbacks.length - 1);
    return fallbacks[idx];
};

// ─── Generate Next Interview Question ────────────────────────
// This is the MAIN function called during an interview.
// It takes the job role and the full conversation transcript,
// builds a detailed prompt, and sends it to the AI model.
// The AI reads the conversation and generates the next question.
//
// Called from server.js in two places:
// 1. 'request-greeting' event → with empty transcript (first question)
// 2. 'user-message' event → with full transcript (follow-up questions)
const generateResponse = async (role, transcript) => {
    // Convert transcript array into a readable string
    // Example: "Interviewer: Hello!\nCandidate: Hi, I'm Aniket..."
    const history = transcript
        .map((m) => `${m.speaker === 'ai' ? 'Interviewer' : 'Candidate'}: ${m.text}`)
        .join('\n');

    // Count how many times the AI has spoken → determines question number
    const questionNum = transcript.filter((m) => m.speaker === 'ai').length;

    // Find the last thing the user said (used for fallback only)
    const lastUserMsg = [...transcript].reverse().find((m) => m.speaker === 'user');

    // ─── Build the prompt ────────────────────────────────────
    // This is the complete instruction we send to the AI.
    // It includes:
    // 1. WHO the AI is (ARIA, a senior interviewer)
    // 2. The FULL conversation history (so AI has context)
    // 3. What QUESTION NUMBER we're on (so AI follows the structure)
    // 4. The INTERVIEW STRUCTURE (greeting → experience → technical → etc.)
    // 5. STRICT RULES (one question at a time, no repeats, keep it short)
    const prompt = `You are ARIA, a senior technical interviewer at a top tech company. You are conducting a structured job interview for the role: "${role}".

INTERVIEW TRANSCRIPT SO FAR:
${history || '(No conversation yet — this is the start)'}

CURRENT QUESTION NUMBER: ${questionNum + 1}

YOUR INTERVIEW STRUCTURE (follow this progression):
- Question 1: Warm greeting. Introduce yourself as ARIA. Ask the candidate to introduce themselves and share their background relevant to "${role}".
- Questions 2-3: Ask about their past experience — specific projects, responsibilities, team size, tech stack used, and measurable outcomes.
- Questions 4-5: Technical knowledge questions specific to "${role}". Ask about core concepts, tools, frameworks, and architectural decisions.
- Questions 6-7: Scenario-based / problem-solving questions. Give them a real-world problem to think through. Example: "How would you design X?" or "Walk me through how you'd debug Y" or "What would you do if Z happened in production?"
- Question 8: Behavioral question — teamwork conflict, handling deadlines, leadership, dealing with ambiguity.
- Questions 9-10: Deep-dive follow-ups on anything interesting the candidate mentioned. Challenge their answers respectfully.

STRICT RULES:
1. Ask exactly ONE question at a time. Never ask multiple questions in one response.
2. NEVER repeat or rephrase a question you already asked. Check the transcript carefully.
3. Briefly acknowledge the candidate's previous answer (1 short sentence) before asking your next question.
4. Keep total response under 3 sentences.
5. Be professional but conversational — not robotic.
6. Ask questions that are SPECIFIC to the "${role}" role, not generic.
7. If the candidate gives a vague answer, ask a follow-up to go deeper instead of moving on.

Respond with ONLY your next statement/question. No labels, no "Question X:", no quotes.`;

    try {
        // Send the prompt to Groq's Llama 3.3 70B model
        const result = await withRetry(() =>
            groq.chat.completions.create({
                messages: [{ role: 'user', content: prompt }],
                model: 'llama-3.3-70b-versatile',  // the AI model
                temperature: 0.7,   // 0 = predictable, 1 = creative, 0.7 = balanced
                max_tokens: 300,    // limit response length (~200 words max)
            })
        );

        // Extract the AI's text response, or use fallback if empty
        return result.choices[0]?.message?.content?.trim() || getFallbackQuestion(role, questionNum, lastUserMsg?.text);
    } catch (error) {
        console.error('Groq generateResponse error:', error.message);
        // If AI fails completely, return a pre-written question so interview continues
        return getFallbackQuestion(role, questionNum, lastUserMsg?.text);
    }
};

// ─── Generate Final Interview Feedback ───────────────────────
// Called ONCE when the user clicks "End Call".
// Sends the ENTIRE conversation transcript to the AI and asks for
// a structured evaluation: score (0-100), strengths, improvements, and feedback.
// The AI returns valid JSON which we parse and save to MongoDB.
const generateFeedback = async (role, transcript) => {
    // Convert transcript to readable string
    const history = transcript
        .map((m) => `${m.speaker === 'ai' ? 'Interviewer' : 'Candidate'}: ${m.text}`)
        .join('\n');

    // Prompt asks AI to return a structured JSON evaluation
    const prompt = `You evaluated a job interview for the role of "${role}". Here is the full transcript:

${history}

Provide a structured evaluation in this EXACT JSON format (no markdown, pure JSON):
{
  "score": <number 0-100>,
  "summary": "<2-3 sentence overall assessment>",
  "strengths": ["<strength 1>", "<strength 2>", "<strength 3>"],
  "improvements": ["<area 1>", "<area 2>", "<area 3>"],
  "feedback": "<detailed paragraph feedback covering technical skills, communication, and overall performance>"
}`;

    try {
        const result = await withRetry(() =>
            groq.chat.completions.create({
                messages: [{ role: 'user', content: prompt }],
                model: 'llama-3.3-70b-versatile',
                temperature: 0.5,   // lower temperature = more consistent/reliable evaluation
                max_tokens: 800,    // feedback needs more space than a question
            })
        );

        // Extract the text and clean up any markdown formatting
        const text = result.choices[0]?.message?.content?.trim();
        const clean = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

        // Parse the JSON string into a JavaScript object
        return JSON.parse(clean);
    } catch (error) {
        console.error('Groq generateFeedback error:', error.message);
        // Fallback evaluation if AI fails
        return {
            score: 70,
            summary: 'Interview completed successfully.',
            strengths: ['Communication', 'Engagement', 'Enthusiasm'],
            improvements: ['Technical depth', 'Specific examples', 'Problem-solving approach'],
            feedback: 'The candidate demonstrated good communication skills throughout the interview.',
        };
    }
};

module.exports = { generateResponse, generateFeedback };
