/**
 * Gemini Quiz Wizard - Core Application Logic
 * Implements view management, local storage, API client, and game mechanics.
 */

// ==========================================================================
// Application State
// ==========================================================================
const state = {
    apiKey: '',
    activeView: 'api-key-view',
    quizData: null,
    currentQuestionIndex: 0,
    userAnswers: [], // stores chosen option index, null for skip, or undefined for unanswered
    quizSettings: {
        topic: '',
        context: '',
        difficulty: 'Medium',
        questionCount: 10,
        mode: 'practice', // 'practice' or 'exam'
        timerSetting: 60 // seconds per question, 0 for unlimited
    },
    // Timer state
    timerInterval: null,
    timeRemaining: 0,
    // Analytics & Timing
    quizStartTime: null,
    quizEndTime: null,
    questionTimes: [], // time spent per question in seconds
    activeQuestionStartTime: null
};

// SVG Circumference for gauge animation (2 * pi * r) where r = 54
const GAUGE_CIRCUMFERENCE = 339.292;

// ==========================================================================
// DOM Elements
// ==========================================================================
const elements = {
    // Header
    resetKeyBtn: document.getElementById('reset-key-btn'),

    // Views
    apiKeyView: document.getElementById('api-key-view'),
    configView: document.getElementById('config-view'),
    loadingView: document.getElementById('loading-view'),
    quizView: document.getElementById('quiz-view'),
    resultsView: document.getElementById('results-view'),

    // API Key Form
    apiKeyForm: document.getElementById('api-key-form'),
    apiKeyInput: document.getElementById('gemini-api-key'),
    toggleKeyVisibility: document.getElementById('toggle-key-visibility'),
    submitKeyBtn: document.getElementById('submit-key-btn'),

    // Config Form
    quizConfigForm: document.getElementById('quiz-config-form'),
    quizTopicInput: document.getElementById('quiz-topic'),
    toggleContextBtn: document.getElementById('toggle-context-btn'),
    contextContainer: document.getElementById('context-container'),
    quizContextInput: document.getElementById('quiz-context'),
    currentCharCount: document.getElementById('current-char-count'),
    questionCountInput: document.getElementById('question-count'),
    questionCountVal: document.getElementById('question-count-val'),
    quizModeInput: document.getElementById('quiz-mode'),
    quizTimerInput: document.getElementById('quiz-timer'),
    generateQuizBtn: document.getElementById('generate-quiz-btn'),
    suggestions: document.querySelectorAll('.tag-suggestion'),

    // Loading View
    loadingSubtitle: document.getElementById('loading-subtitle'),
    loadingSteps: {
        step1: document.getElementById('step-1'),
        step2: document.getElementById('step-2'),
        step3: document.getElementById('step-3'),
        step4: document.getElementById('step-4'),
    },

    // Quiz View
    quizQNumber: document.getElementById('quiz-q-number'),
    quizTopicIndicator: document.getElementById('quiz-topic-indicator'),
    timerArea: document.getElementById('timer-area'),
    timerDisplay: document.getElementById('timer-display'),
    quizProgressBar: document.getElementById('quiz-progress-bar'),
    questionText: document.getElementById('question-text'),
    optionsContainer: document.getElementById('options-container'),
    feedbackPanel: document.getElementById('feedback-panel'),
    feedbackIcon: document.getElementById('feedback-icon'),
    feedbackTitle: document.getElementById('feedback-title'),
    feedbackExplanation: document.getElementById('feedback-explanation'),
    skipQuestionBtn: document.getElementById('skip-question-btn'),
    nextQuestionBtn: document.getElementById('next-question-btn'),

    // Results View
    resultsTopic: document.getElementById('results-topic'),
    gaugeFill: document.getElementById('gauge-fill'),
    resultScorePercent: document.getElementById('result-score-percent'),
    resultScoreFraction: document.getElementById('result-score-fraction'),
    statTime: document.getElementById('stat-time'),
    statAccuracy: document.getElementById('stat-accuracy'),
    statDifficulty: document.getElementById('stat-difficulty'),
    resultsFeedbackBox: document.getElementById('results-feedback-box'),
    feedbackAlertEmoji: document.getElementById('feedback-alert-emoji'),
    feedbackAlertText: document.getElementById('feedback-alert-text'),
    reviewContainer: document.getElementById('review-container'),
    exportJsonBtn: document.getElementById('export-quiz-json-btn'),
    exportMDBtn: document.getElementById('export-quiz-md-btn'),
    retakeQuizBtn: document.getElementById('retake-quiz-btn'),
    newQuizBtn: document.getElementById('new-quiz-btn'),

    // Containers
    toastContainer: document.getElementById('toast-container')
};

// ==========================================================================
// Initialization & Navigation
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    initApp();
    setupEventListeners();
});

function initApp() {
    // Check if API key is stored locally
    const savedKey = localStorage.getItem('gemini_api_key');
    if (savedKey) {
        state.apiKey = savedKey;
        elements.resetKeyBtn.style.display = 'inline-flex';
        switchView('config-view');
        showToast('API Key loaded from local storage', 'info');
    } else {
        elements.resetKeyBtn.style.display = 'none';
        switchView('api-key-view');
    }
}

function switchView(viewId) {
    const views = [
        elements.apiKeyView,
        elements.configView,
        elements.loadingView,
        elements.quizView,
        elements.resultsView
    ];

    views.forEach(view => {
        if (view.id === viewId) {
            view.classList.add('active');
        } else {
            view.classList.remove('active');
        }
    });

    state.activeView = viewId;
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Show/Hide reset key button depending on view state and storage status
    if (viewId === 'api-key-view') {
        elements.resetKeyBtn.style.display = 'none';
    } else if (localStorage.getItem('gemini_api_key')) {
        elements.resetKeyBtn.style.display = 'inline-flex';
    }
}

// ==========================================================================
// Toast Notifications Helper
// ==========================================================================
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '⚠️';
    
    toast.innerHTML = `
        <span class="toast-icon">${icon}</span>
        <span class="toast-message">${message}</span>
    `;
    
    elements.toastContainer.appendChild(toast);
    
    // Automatically remove after 4.5 seconds
    setTimeout(() => {
        toast.style.animation = 'toastIn 0.3s reverse forwards';
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }, 4500);
}

// ==========================================================================
// Event Listeners Configuration
// ==========================================================================
function setupEventListeners() {
    // View 1: API Key Actions
    elements.toggleKeyVisibility.addEventListener('click', () => {
        const type = elements.apiKeyInput.type === 'password' ? 'text' : 'password';
        elements.apiKeyInput.type = type;
        elements.toggleKeyVisibility.textContent = type === 'password' ? '👁️' : '🙈';
    });

    elements.apiKeyForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const key = elements.apiKeyInput.value.trim();
        if (!key) return;

        elements.submitKeyBtn.disabled = true;
        elements.submitKeyBtn.querySelector('span').textContent = 'Validating key...';

        const validationResult = await validateGeminiApiKey(key);

        if (validationResult.valid) {
            state.apiKey = key;
            localStorage.setItem('gemini_api_key', key);
            showToast('API Key validated successfully!', 'success');
            elements.apiKeyInput.value = '';
            // Re-enable button before switching (so it's ready if user returns)
            elements.submitKeyBtn.disabled = false;
            elements.submitKeyBtn.querySelector('span').textContent = 'Validate & Continue';
            switchView('config-view');
        } else {
            showToast(validationResult.message, 'error');
            elements.submitKeyBtn.disabled = false;
            elements.submitKeyBtn.querySelector('span').textContent = 'Validate & Continue';
        }
    });

    // Reset API Key Button (Header)
    elements.resetKeyBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to remove your Gemini API key? It will be deleted from browser memory.')) {
            localStorage.removeItem('gemini_api_key');
            state.apiKey = '';
            showToast('API Key deleted.', 'info');
            switchView('api-key-view');
        }
    });

    // Suggestion Tags (Topic selection)
    elements.suggestions.forEach(btn => {
        btn.addEventListener('click', () => {
            elements.quizTopicInput.value = btn.textContent;
            elements.quizTopicInput.focus();
        });
    });

    // Context Accordion Toggle
    elements.toggleContextBtn.addEventListener('click', () => {
        const section = elements.toggleContextBtn.parentElement;
        section.classList.toggle('open');
        const isOpen = section.classList.contains('open');
        elements.toggleContextBtn.querySelector('.accordion-icon').textContent = isOpen ? '▲' : '▼';
    });

    // Custom Context Character Counter
    elements.quizContextInput.addEventListener('input', () => {
        const count = elements.quizContextInput.value.length;
        elements.currentCharCount.textContent = count.toLocaleString();
        
        if (count > 10000) {
            elements.quizContextInput.value = elements.quizContextInput.value.substring(0, 10000);
            elements.currentCharCount.textContent = '10,000';
            showToast('Character limit of 10,000 reached.', 'error');
        }
    });

    // Range Input update
    elements.questionCountInput.addEventListener('input', () => {
        elements.questionCountVal.textContent = `${elements.questionCountInput.value} Questions`;
    });

    // View 2: Generate Quiz Form submit
    elements.quizConfigForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        state.quizSettings.topic = elements.quizTopicInput.value.trim();
        state.quizSettings.context = elements.quizContextInput.value.trim();
        state.quizSettings.difficulty = document.querySelector('input[name="difficulty"]:checked').value;
        state.quizSettings.questionCount = parseInt(elements.questionCountInput.value);
        state.quizSettings.mode = elements.quizModeInput.value;
        state.quizSettings.timerSetting = parseInt(elements.quizTimerInput.value);

        switchView('loading-view');
        await processQuizGeneration();
    });

    // View 4: Quiz Gameplay Actions
    elements.skipQuestionBtn.addEventListener('click', () => {
        handleQuestionAnswer(null); // Skip acts as null answer
    });

    elements.nextQuestionBtn.addEventListener('click', () => {
        advanceQuestion();
    });

    // View 5: Results Actions
    elements.exportJsonBtn.addEventListener('click', () => exportQuiz('json'));
    elements.exportMDBtn.addEventListener('click', () => exportQuiz('markdown'));
    elements.retakeQuizBtn.addEventListener('click', restartQuiz);
    elements.newQuizBtn.addEventListener('click', () => {
        switchView('config-view');
    });
}

// ==========================================================================
// Gemini API Integration
// ==========================================================================

// The model to use for all API calls.
// Update this if the model is deprecated or a newer one is preferred.
const GEMINI_MODEL = 'gemini-2.0-flash';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

async function validateGeminiApiKey(key) {
    // Use the lightweight models.list endpoint to verify the key is valid.
    // This is the most reliable way to check key validity without consuming model quota or hitting transient model rate limits.
    const listUrl = `${GEMINI_API_BASE}/models?key=${key}&pageSize=5`;

    try {
        const listResponse = await fetch(listUrl, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' }
        });

        if (!listResponse.ok) {
            const errorBody = await listResponse.text();
            console.error('API key validation error:', listResponse.status, errorBody);
            if (listResponse.status === 400 || listResponse.status === 403) {
                return { valid: false, message: 'Invalid API Key. Please double-check and try again.' };
            }
            if (listResponse.status === 429) {
                // If it is 429, key authentication succeeded (otherwise it would be 400/403) but quota/rate limits are hit.
                // We should let the user proceed since the key itself is correct.
                return { valid: true, message: '' };
            }
            return { valid: false, message: `API Error (${listResponse.status}). Check your key and internet connection.` };
        }

        return { valid: true, message: '' };
    } catch (e) {
        console.error('API validation connection error:', e);
        return { valid: false, message: 'Network error. Please check your internet connection and try again.' };
    }
}

async function fetchQuizFromGemini() {
    const url = `${GEMINI_API_BASE}/models/${GEMINI_MODEL}:generateContent?key=${state.apiKey}`;
    
    // Construct Prompt
    let contextInstruction = "";
    if (state.quizSettings.context) {
        contextInstruction = `You MUST base the questions strictly and entirely on the following Context Text provided below. Do not use outside facts unless necessary to formulate grammatical multiple choice questions, and do not make up information that isn't supported by the context.
Context Text:
"""
${state.quizSettings.context}
"""`;
    } else {
        contextInstruction = `Base the quiz on the topic of: "${state.quizSettings.topic}".`;
    }

    const systemPrompt = `You are an expert curriculum developer. Generate a premium multiple-choice quiz based on the user's requirements.
Requirements:
- Target Topic: ${state.quizSettings.topic}
- Difficulty Level: ${state.quizSettings.difficulty}
- Number of Questions: ${state.quizSettings.questionCount}
- Number of options per question: Exactly 4 choices.

Difficulty Guidance:
- Easy: Straightforward facts, direct recall.
- Medium: Conceptual understanding, applying concepts.
- Hard: Critical thinking, analyzing complex scenarios, subtle distinctions.

Validation Checks:
- Make sure that only ONE option is correct.
- Provide a clear, educational explanation (2-3 sentences) detailing why the correct answer is correct and why other options are incorrect.
- Ensure the correctAnswerIndex corresponds to the 0-indexed position (0, 1, 2, or 3) of the correct option in the "options" array.

${contextInstruction}

YOU MUST RETURN A RAW JSON OBJECT matching this exact structure:
{
  "title": "A short descriptive title for the quiz",
  "description": "A short, engaging description of the quiz",
  "questions": [
    {
      "id": 1,
      "question": "Question text goes here?",
      "options": ["First option", "Second option", "Third option", "Fourth option"],
      "correctAnswerIndex": 0,
      "explanation": "Detailed explanation of why the correct answer is correct."
    }
  ]
}
Do not wrap the JSON in markdown code blocks. Return only the raw JSON text.`;

    const payload = {
        contents: [{ parts: [{ text: systemPrompt }] }],
        generationConfig: {
            responseMimeType: "application/json"
        }
    };

    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (response.status === 429) {
        throw new Error("Rate limit exceeded (429). Please wait at least 30-60 seconds before trying again, or check your Google AI Studio quota settings.");
    }

    if (!response.ok) {
        const errorText = await response.text();
        let cleanMessage = `Status ${response.status}`;
        try {
            const errObj = JSON.parse(errorText);
            if (errObj.error && errObj.error.message) {
                cleanMessage = errObj.error.message;
            }
        } catch (_) {}
        throw new Error(`Gemini API Error: ${cleanMessage}`);
    }

    const data = await response.json();
    
    // Parse response
    if (data.candidates && data.candidates[0].content && data.candidates[0].content.parts[0].text) {
        const jsonText = data.candidates[0].content.parts[0].text.trim();
        
        let quizObj;
        try {
            // Clean markdown blocks if the model ignored instructions and wrapped the JSON
            let cleanJsonText = jsonText;
            if (cleanJsonText.startsWith("```")) {
                cleanJsonText = cleanJsonText.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
            }
            quizObj = JSON.parse(cleanJsonText);
        } catch (parseError) {
            console.error("Failed to parse JSON response:", jsonText);
            throw new Error("Failed to parse the quiz JSON structure returned by Gemini. Please try again.");
        }
        
        // Double check schema compatibility
        if (!quizObj.questions || !Array.isArray(quizObj.questions) || quizObj.questions.length === 0) {
            throw new Error("Invalid structure returned: 'questions' array is missing or empty.");
        }
        
        return quizObj;
    } else {
        throw new Error("Empty response received from the model candidates.");
    }
}

// ==========================================================================
// Loading & Generation Process Flow
// ==========================================================================
async function processQuizGeneration() {
    // Reset steps styles
    const steps = [elements.loadingSteps.step1, elements.loadingSteps.step2, elements.loadingSteps.step3, elements.loadingSteps.step4];
    steps.forEach(step => step.className = 'step');
    
    // Step 1: Active
    elements.loadingSteps.step1.classList.add('active');
    elements.loadingSubtitle.textContent = 'Analysing parameters and context files...';

    // Simulate standard animations while fetching
    const runStepAnimation = (stepNum, activeText, delay = 800) => {
        return new Promise(resolve => {
            setTimeout(() => {
                const prevStep = steps[stepNum - 2];
                const activeStep = steps[stepNum - 1];
                if (prevStep) {
                    prevStep.classList.remove('active');
                    prevStep.classList.add('completed');
                }
                activeStep.classList.add('active');
                elements.loadingSubtitle.textContent = activeText;
                resolve();
            }, delay);
        });
    };

    try {
        // Start API Call
        const apiPromise = fetchQuizFromGemini();
        
        // Let the loading step animations advance smoothly
        await runStepAnimation(2, 'Connecting to Gemini and drafting quiz questions...', 1000);
        
        // Wait for API response
        const quizResult = await apiPromise;
        
        await runStepAnimation(3, 'Formulating structured solutions and correct answers...', 800);
        await runStepAnimation(4, 'Polishing quiz layout rendering engine...', 600);
        
        setTimeout(() => {
            steps[3].classList.remove('active');
            steps[3].classList.add('completed');
            
            // Set Quiz Data and Start
            state.quizData = quizResult;
            startQuizGameplay();
        }, 600);

    } catch (e) {
        console.error('Quiz generation error:', e);
        showToast(`Generation Failed: ${e.message}`, 'error');
        switchView('config-view');
    }
}

// ==========================================================================
// Quiz Gameplay Loop Mechanics
// ==========================================================================
function startQuizGameplay() {
    state.currentQuestionIndex = 0;
    state.userAnswers = [];
    state.questionTimes = [];
    state.quizStartTime = new Date();
    
    elements.quizTopicIndicator.textContent = state.quizSettings.topic || 'Custom Text Quiz';
    
    switchView('quiz-view');
    displayQuestion(0);
}

function displayQuestion(index) {
    if (!state.quizData || !state.quizData.questions[index]) return;
    
    state.currentQuestionIndex = index;
    state.activeQuestionStartTime = new Date();
    const q = state.quizData.questions[index];
    const totalQ = state.quizData.questions.length;

    // Reset Elements
    elements.quizQNumber.textContent = `Question ${index + 1} of ${totalQ}`;
    elements.questionText.textContent = q.question;
    elements.optionsContainer.innerHTML = '';
    elements.feedbackPanel.className = 'feedback-panel hidden';
    
    // Disable Next button initially
    elements.nextQuestionBtn.disabled = true;
    elements.nextQuestionBtn.classList.add('disabled');
    elements.nextQuestionBtn.textContent = index === totalQ - 1 ? 'Finish Quiz' : 'Next Question';

    // Update Progress Bar
    const progressPercent = ((index + 1) / totalQ) * 100;
    elements.quizProgressBar.style.width = `${progressPercent}%`;

    // Render Option Buttons
    q.options.forEach((opt, optIndex) => {
        const button = document.createElement('button');
        button.className = 'option-btn';
        button.id = `option-${optIndex}`;
        
        // A, B, C, D prefix
        const prefix = String.fromCharCode(65 + optIndex); // A, B, C, D
        button.innerHTML = `
            <span class="option-prefix">${prefix}</span>
            <span class="option-text">${escapeHtml(opt)}</span>
        `;
        
        button.addEventListener('click', () => handleQuestionAnswer(optIndex));
        elements.optionsContainer.appendChild(button);
    });

    // Start Timer
    startQuestionTimer();
}

function startQuestionTimer() {
    clearInterval(state.timerInterval);
    
    if (state.quizSettings.timerSetting === 0) {
        elements.timerArea.style.display = 'none';
        return;
    }
    
    elements.timerArea.style.display = 'flex';
    state.timeRemaining = state.quizSettings.timerSetting;
    elements.timerDisplay.textContent = formatTime(state.timeRemaining);
    elements.timerDisplay.classList.remove('warning');

    state.timerInterval = setInterval(() => {
        state.timeRemaining--;
        elements.timerDisplay.textContent = formatTime(state.timeRemaining);
        
        if (state.timeRemaining <= 10) {
            elements.timerDisplay.classList.add('warning');
        }
        
        if (state.timeRemaining <= 0) {
            clearInterval(state.timerInterval);
            handleTimeOut();
        }
    }, 1000);
}

function handleTimeOut() {
    showToast("Time's up for this question!", 'error');
    handleQuestionAnswer(null); // Triggers answer handling as skipped/unanswered
}

function handleQuestionAnswer(selectedIndex) {
    // Prevent multiple answers
    clearInterval(state.timerInterval);
    
    // Calculate time spent
    const now = new Date();
    const secondsSpent = Math.round((now - state.activeQuestionStartTime) / 1000);
    state.questionTimes.push(secondsSpent);
    
    // Record selection
    state.userAnswers[state.currentQuestionIndex] = selectedIndex;
    
    const q = state.quizData.questions[state.currentQuestionIndex];
    const optionBtns = elements.optionsContainer.querySelectorAll('.option-btn');
    
    // Lock choices
    optionBtns.forEach(btn => btn.disabled = true);

    if (state.quizSettings.mode === 'practice') {
        // PRACTICE MODE: Reveal answers instantly
        revealPracticeAnswer(selectedIndex, q.correctAnswerIndex);
    } else {
        // EXAM MODE: Highlight selection only, do not show right/wrong yet
        if (selectedIndex !== null) {
            const selectedBtn = document.getElementById(`option-${selectedIndex}`);
            if (selectedBtn) selectedBtn.classList.add('selected');
        }
        
        // Instantly enable Next
        elements.nextQuestionBtn.disabled = false;
        elements.nextQuestionBtn.classList.remove('disabled');
    }
}

function revealPracticeAnswer(selectedIndex, correctIndex) {
    const optionBtns = elements.optionsContainer.querySelectorAll('.option-btn');
    
    // Highlight correct option
    const correctBtn = document.getElementById(`option-${correctIndex}`);
    if (correctBtn) correctBtn.classList.add('correct');

    const isCorrect = selectedIndex === correctIndex;
    
    if (selectedIndex !== null && !isCorrect) {
        // Highlight incorrect choice
        const wrongBtn = document.getElementById(`option-${selectedIndex}`);
        if (wrongBtn) wrongBtn.classList.add('incorrect');
    }

    // Configure Feedback panel
    const q = state.quizData.questions[state.currentQuestionIndex];
    elements.feedbackExplanation.textContent = q.explanation;
    
    elements.feedbackPanel.className = 'feedback-panel';
    if (selectedIndex === null) {
        elements.feedbackPanel.classList.add('incorrect-feedback');
        elements.feedbackIcon.textContent = '⏱️';
        elements.feedbackTitle.textContent = 'Question Skipped or Time Out';
        elements.feedbackTitle.style.color = 'var(--warning)';
    } else if (isCorrect) {
        elements.feedbackPanel.classList.add('correct-feedback');
        elements.feedbackIcon.textContent = '🎉';
        elements.feedbackTitle.textContent = 'Correct!';
    } else {
        elements.feedbackPanel.classList.add('incorrect-feedback');
        elements.feedbackIcon.textContent = '❌';
        elements.feedbackTitle.textContent = 'Incorrect';
    }

    // Enable next button
    elements.nextQuestionBtn.disabled = false;
    elements.nextQuestionBtn.classList.remove('disabled');
}

function advanceQuestion() {
    const totalQ = state.quizData.questions.length;
    if (state.currentQuestionIndex < totalQ - 1) {
        displayQuestion(state.currentQuestionIndex + 1);
    } else {
        // End of Quiz
        endQuizGameplay();
    }
}

// ==========================================================================
// Score & Results Grader View
// ==========================================================================
function endQuizGameplay() {
    state.quizEndTime = new Date();
    clearInterval(state.timerInterval);

    const questions = state.quizData.questions;
    const totalCount = questions.length;
    let correctCount = 0;

    questions.forEach((q, idx) => {
        if (state.userAnswers[idx] === q.correctAnswerIndex) {
            correctCount++;
        }
    });

    const scorePercent = Math.round((correctCount / totalCount) * 100);

    // Populate Results Metadata
    elements.resultsTopic.textContent = state.quizData.title || state.quizSettings.topic;
    elements.resultScoreFraction.textContent = `${correctCount} / ${totalCount} Correct`;
    elements.statDifficulty.textContent = state.quizSettings.difficulty;

    // Calculate total time
    const totalTimeMs = state.quizEndTime - state.quizStartTime;
    const totalSecs = Math.round(totalTimeMs / 1000);
    elements.statTime.textContent = formatTime(totalSecs);
    
    // Accuracy
    elements.statAccuracy.textContent = `${scorePercent}%`;

    // Trigger score gauge circle animation
    animateGauge(scorePercent);

    // Personal Feedback Text
    let feedbackEmoji = '🏆';
    let feedbackText = '';
    if (scorePercent === 100) {
        feedbackEmoji = '👑';
        feedbackText = 'Absolute Perfection! You answered every question correctly.';
    } else if (scorePercent >= 80) {
        feedbackEmoji = '🎉';
        feedbackText = 'Excellent job! You have demonstrated outstanding proficiency on this topic.';
    } else if (scorePercent >= 50) {
        feedbackEmoji = '👍';
        feedbackText = 'Nice effort! You passed, but there is still some room for refinement.';
    } else {
        feedbackEmoji = '📚';
        feedbackText = 'Keep studying! Review the correct solutions below and try again to improve.';
    }
    
    elements.feedbackAlertEmoji.textContent = feedbackEmoji;
    elements.feedbackAlertText.textContent = feedbackText;

    // Build Review Questions List
    renderReviewQuestions();

    switchView('results-view');
}

function animateGauge(percent) {
    elements.resultScorePercent.textContent = '0%';
    
    // Clear styles
    elements.gaugeFill.style.strokeDashoffset = GAUGE_CIRCUMFERENCE;
    
    // Wait for view display
    setTimeout(() => {
        const offset = GAUGE_CIRCUMFERENCE - (percent / 100) * GAUGE_CIRCUMFERENCE;
        elements.gaugeFill.style.strokeDashoffset = offset;
        
        // Counter animation
        let count = 0;
        if (percent === 0) return;
        const interval = setInterval(() => {
            count++;
            elements.resultScorePercent.textContent = `${count}%`;
            if (count >= percent) {
                clearInterval(interval);
            }
        }, 1000 / percent);
    }, 200);
}

function renderReviewQuestions() {
    elements.reviewContainer.innerHTML = '';
    
    state.quizData.questions.forEach((q, idx) => {
        const userAnswerIndex = state.userAnswers[idx];
        const isCorrect = userAnswerIndex === q.correctAnswerIndex;
        const isSkipped = userAnswerIndex === null || userAnswerIndex === undefined;

        const item = document.createElement('div');
        item.className = 'review-item';
        
        let indicatorClass = 'incorrect';
        let indicatorSymbol = '✗';
        if (isCorrect) {
            indicatorClass = 'correct';
            indicatorSymbol = '✓';
        } else if (isSkipped) {
            indicatorClass = 'incorrect';
            indicatorSymbol = '⏱️';
        }

        item.innerHTML = `
            <button class="review-item-header">
                <span class="review-indicator ${indicatorClass}">${indicatorSymbol}</span>
                <span class="review-q-text">${escapeHtml(q.question)}</span>
                <span class="accordion-icon">▼</span>
            </button>
            <div class="review-item-content">
                <div class="review-options">
                    ${q.options.map((opt, optIdx) => {
                        let optClass = '';
                        if (optIdx === q.correctAnswerIndex) {
                            optClass = 'should-be-correct';
                        }
                        if (optIdx === userAnswerIndex) {
                            optClass = isCorrect ? 'user-correct' : 'user-incorrect';
                        }
                        const label = String.fromCharCode(65 + optIdx);
                        return `
                            <div class="review-opt ${optClass}">
                                <strong>${label}:</strong> ${escapeHtml(opt)}
                            </div>
                        `;
                    }).join('')}
                </div>
                <div class="review-explanation-container">
                    <div class="review-explanation-title">Explanation</div>
                    <div class="review-explanation">${escapeHtml(q.explanation)}</div>
                </div>
            </div>
        `;

        // Accordion Toggle
        const header = item.querySelector('.review-item-header');
        header.addEventListener('click', () => {
            item.classList.toggle('open');
            const isOpen = item.classList.contains('open');
            header.querySelector('.accordion-icon').textContent = isOpen ? '▲' : '▼';
        });

        elements.reviewContainer.appendChild(item);
    });
}

function restartQuiz() {
    startQuizGameplay();
}

// ==========================================================================
// Export Quiz Data Utilities
// ==========================================================================
function exportQuiz(type) {
    if (!state.quizData) return;
    
    let content = '';
    let filename = '';
    let mimeType = '';

    const sanitizedTopic = (state.quizData.title || state.quizSettings.topic)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '_')
        .substring(0, 30);

    if (type === 'json') {
        const exportObj = {
            metadata: {
                topic: state.quizSettings.topic,
                difficulty: state.quizSettings.difficulty,
                generatedAt: new Date().toISOString(),
                userScore: elements.resultScoreFraction.textContent
            },
            quiz: state.quizData,
            userAnswers: state.userAnswers
        };
        content = JSON.stringify(exportObj, null, 2);
        filename = `quiz_${sanitizedTopic}.json`;
        mimeType = 'application/json';
    } else if (type === 'markdown') {
        content = `# Quiz: ${state.quizData.title || state.quizSettings.topic}\n`;
        content += `*Generated by Gemini Quiz Wizard on ${new Date().toLocaleDateString()}*\n`;
        content += `*Difficulty: ${state.quizSettings.difficulty}* | *Graded Score: ${elements.resultScoreFraction.textContent}*\n\n`;
        content += `---\n\n`;

        state.quizData.questions.forEach((q, idx) => {
            const userAnswerIndex = state.userAnswers[idx];
            content += `## Q${idx + 1}: ${q.question}\n\n`;
            
            q.options.forEach((opt, optIdx) => {
                const label = String.fromCharCode(65 + optIdx);
                let suffix = '';
                
                if (optIdx === q.correctAnswerIndex) {
                    suffix += ' [Correct Option]';
                }
                if (optIdx === userAnswerIndex) {
                    suffix += ' (Your Answer)';
                }
                content += `- [ ] **${label}**: ${opt}${suffix}\n`;
            });
            
            content += `\n**Explanation:** ${q.explanation}\n\n`;
            content += `---\n\n`;
        });
        
        filename = `quiz_${sanitizedTopic}.md`;
        mimeType = 'text/markdown';
    }

    // Trigger download
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Quiz exported successfully as ${type.toUpperCase()}`, 'success');
}

// ==========================================================================
// Formatting & Sanitizing Helpers
// ==========================================================================
function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function escapeHtml(unsafe) {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
