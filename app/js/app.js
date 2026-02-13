/**
 * EDPT Trainer - Main Application Controller
 * Coordinates all modules and handles user interactions
 */

const App = {
    // Current mode
    currentMode: 'study',

    // Session in progress
    isSessionActive: false,

    // Last session results (for review)
    lastResults: null,

    /**
     * Initialize the application
     */
    async init() {
        console.log('EDPT Trainer initializing...');

        // Initialize modules
        await QuestionBank.init();
        Session.init();
        WeaknessAnalyzer.init();
        UI.init();

        // Bind navigation events
        this.bindEvents();

        // Show home screen
        UI.showScreen('home');

        console.log('EDPT Trainer ready!', QuestionBank.getStats());
    },

    /**
     * Bind all event listeners
     */
    bindEvents() {
        // Mode selector buttons in header
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.setMode(e.target.dataset.mode);
            });
        });

        // Mode cards on home screen
        document.querySelectorAll('.mode-card').forEach(card => {
            card.addEventListener('click', (e) => {
                const mode = e.currentTarget.dataset.mode;
                this.setMode(mode);
                this.showSetup(mode);
            });
        });

        // Stats button
        document.getElementById('statsBtn')?.addEventListener('click', () => {
            this.showStats();
        });

        // Setup screen buttons
        document.getElementById('backToHome')?.addEventListener('click', () => {
            UI.showScreen('home');
        });

        document.getElementById('startSession')?.addEventListener('click', () => {
            this.startSession();
        });

        // Question count buttons
        document.querySelectorAll('.count-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.count-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
            });
        });

        // Timer buttons
        document.querySelectorAll('.timer-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.timer-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
            });
        });

        // Question screen buttons
        document.getElementById('skipQuestion')?.addEventListener('click', () => {
            this.skipQuestion();
        });

        document.getElementById('submitAnswer')?.addEventListener('click', () => {
            this.submitAnswer();
        });

        // Results screen buttons
        document.getElementById('reviewAnswers')?.addEventListener('click', () => {
            if (this.lastResults && this.lastResults.answers) {
                UI.renderReview(this.lastResults.answers, 'wrong');
                UI.renderWeaknessAnalysis(this.lastResults.answers);
                UI.showScreen('review');
            }
        });

        document.getElementById('newSession')?.addEventListener('click', () => {
            UI.showScreen('home');
        });

        // Review screen buttons
        document.getElementById('backToResults')?.addEventListener('click', () => {
            UI.showScreen('results');
        });

        document.getElementById('practiceWrong')?.addEventListener('click', () => {
            this.startPracticeWrong();
        });

        // Review filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const filter = e.target.dataset.filter;
                if (this.lastResults && this.lastResults.answers) {
                    UI.renderReview(this.lastResults.answers, filter);
                }
            });
        });

        // Stats screen buttons
        document.getElementById('closeStats')?.addEventListener('click', () => {
            UI.showScreen('home');
        });

        document.getElementById('clearStats')?.addEventListener('click', () => {
            if (confirm('Are you sure you want to clear all your statistics? This cannot be undone.')) {
                Session.clearData();
                this.showStats();
                UI.showToast('Statistics cleared!');
            }
        });

        // Mental Math Warmup buttons
        document.getElementById('startWarmup')?.addEventListener('click', (e) => {
            e.stopPropagation();
            this.startWarmup();
        });

        document.getElementById('endWarmup')?.addEventListener('click', () => {
            MentalMath.end();
        });

        document.getElementById('warmupBackHome')?.addEventListener('click', () => {
            UI.showScreen('home');
        });

        document.getElementById('warmupAgain')?.addEventListener('click', () => {
            MentalMath.reset();
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (!this.isSessionActive) return;

            // Number keys 1-5 to select answers
            if (e.key >= '1' && e.key <= '5') {
                const index = parseInt(e.key) - 1;
                UI.selectAnswer(index);
            }

            // Enter to submit
            if (e.key === 'Enter' && UI.getSelectedAnswer() >= 0) {
                this.submitAnswer();
            }

            // S to skip
            if (e.key.toLowerCase() === 's') {
                this.skipQuestion();
            }
        });
    },

    /**
     * Set current mode and update UI
     * @param {string} mode - study, training, or mock
     */
    setMode(mode) {
        this.currentMode = mode;

        // Update header mode buttons
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.mode === mode);
        });
    },

    /**
     * Show setup screen for selected mode
     * @param {string} mode - study, training, or mock
     */
    showSetup(mode) {
        UI.updateSetupForMode(mode);
        UI.showScreen('setup');
    },

    /**
     * Start a new session
     */
    startSession() {
        const categories = UI.getSelectedCategories();

        if (categories.length === 0) {
            UI.showToast('Please select at least one category!', 'error');
            return;
        }

        // Configure session based on mode
        let config = {
            mode: this.currentMode,
            categories: categories
        };

        if (this.currentMode === 'mock') {
            // Mock test: 128 questions, 90 min session timer (no per-question timer)
            config.questionCount = 128;
            config.timePerQuestion = 0;
            config.useSessionTimer = true;
            config.sessionTime = 5400; // 90 minutes
        } else {
            config.questionCount = UI.getQuestionCount();
            config.timePerQuestion = UI.getTimePerQuestion();
        }

        // Start session
        Session.startSession(config);

        // Initialize timer
        const isMock = this.currentMode === 'mock';
        Timer.init({
            questionTime: config.timePerQuestion,
            disabled: config.timePerQuestion === 0,
            useSessionTimer: isMock,
            sessionTime: config.sessionTime || 5400,
            onQuestionTimeout: () => this.handleTimeout(),
            onTick: (remaining, total) => this.handleTimerTick(remaining, total),
            onSessionTick: (remaining) => {
                UI.updateSessionTimer(Timer.getFormattedSessionTime());
            },
            onSessionTimeout: () => this.endSession()
        });

        // Show/hide session timer
        UI.setSessionTimerVisible(isMock);

        // Start session timer for mock tests
        if (isMock) {
            Timer.startSession();
        }

        // Show question screen
        UI.showScreen('question');
        this.isSessionActive = true;

        // Show first question
        this.showCurrentQuestion();
    },

    /**
     * Display the current question
     */
    showCurrentQuestion() {
        const question = Session.getCurrentQuestion();
        const progress = Session.getProgress();

        if (!question) {
            this.endSession();
            return;
        }

        UI.renderQuestion(question, progress);
        UI.clearFeedback();

        // Start per-question timer (only in non-mock modes with timer enabled)
        if (!Session.current.useSessionTimer) {
            Timer.startQuestion();
        } else {
            // In mock mode, track time per question without enforcing timeout
            Timer.questionStartedAt = performance.now();
        }
    },

    /**
     * Submit the selected answer
     */
    submitAnswer() {
        const selectedIndex = UI.getSelectedAnswer();
        if (selectedIndex < 0) return;

        const question = Session.getCurrentQuestion();
        const timeSpent = Timer.getTimeSpent();

        // Stop per-question timer
        Timer.stopQuestion();

        // Record answer
        Session.recordAnswer(selectedIndex, timeSpent);

        // Show feedback in study mode
        if (this.currentMode === 'study') {
            UI.showAnswerFeedback(question.correct, selectedIndex);

            // Wait before moving to next question
            setTimeout(() => {
                this.moveToNextQuestion();
            }, 600);
        } else {
            // Immediate move in training/mock mode
            this.moveToNextQuestion();
        }
    },

    /**
     * Skip the current question
     */
    skipQuestion() {
        Timer.stopQuestion();
        Session.skipQuestion();
        this.moveToNextQuestion();
    },

    /**
     * Handle question timeout
     */
    handleTimeout() {
        Session.recordAnswer(-1, Timer.questionTime);
        UI.showToast('Time\'s up!', 'warning');

        setTimeout(() => {
            this.moveToNextQuestion();
        }, 300);
    },

    /**
     * Handle timer tick (for visual effects)
     */
    handleTimerTick(remaining, total) {
        // Could add sound effects or other feedback here
    },

    /**
     * Move to the next question or end session
     */
    moveToNextQuestion() {
        if (Session.nextQuestion()) {
            this.showCurrentQuestion();
        } else {
            this.endSession();
        }
    },

    /**
     * End the current session
     */
    endSession() {
        Timer.destroy();
        this.isSessionActive = false;
        UI.setSessionTimerVisible(false);

        const results = Session.endSession();
        this.lastResults = results;
        UI.renderResults(results);
        UI.showScreen('results');
    },

    /**
     * Start Mental Math warmup
     */
    startWarmup() {
        UI.showScreen('warmup');
        MentalMath.start();
    },

    /**
     * Show statistics screen
     */
    showStats() {
        const stats = Session.getStats();
        UI.renderStats(stats);
        UI.showScreen('stats');
    },

    /**
     * Start targeted practice based on wrong answers
     */
    startPracticeWrong() {
        if (!this.lastResults || !this.lastResults.answers) {
            UI.showToast('No answers to practice!', 'error');
            return;
        }

        const wrongAnswers = this.lastResults.answers.filter(a =>
            a.chosen !== a.correct && a.question
        );

        if (wrongAnswers.length === 0) {
            UI.showToast('No wrong answers to practice!', 'warning');
            return;
        }

        const practiceQuestions = WeaknessAnalyzer.getTargetedPractice(wrongAnswers, 20);

        if (practiceQuestions.length === 0) {
            UI.showToast('Could not generate practice questions', 'error');
            return;
        }

        const config = {
            mode: 'practice',
            categories: ['arithmetic', 'number_sequences', 'word_analogies', 'figure_analogies'],
            questionCount: practiceQuestions.length,
            timePerQuestion: 0,
            customQuestions: practiceQuestions
        };

        Session.startSession(config);

        Timer.init({
            questionTime: 0,
            disabled: true,
            onQuestionTimeout: () => { },
            onTick: () => { }
        });

        UI.showScreen('question');
        this.isSessionActive = true;
        this.showCurrentQuestion();

        UI.showToast(`Practice session: ${practiceQuestions.length} targeted questions`, 'success');
    }
};

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});

// Export for use in other modules
window.App = App;
