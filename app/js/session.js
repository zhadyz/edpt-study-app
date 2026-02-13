/**
 * EDPT Trainer - Session Management
 * Handles session state, statistics, and localStorage persistence
 */

const Session = {
    // Current session state
    current: {
        mode: 'study',          // study, training, mock, practice
        categories: [],         // Selected categories
        questionCount: 20,      // Total questions
        timePerQuestion: 45,    // Seconds per question
        useSessionTimer: false, // Use session timer instead of per-question timer
        sessionTime: 5400,      // Session timer duration (90 min for mock)
        questions: [],          // Array of question objects
        answers: [],            // User's answers [{chosen, correct, timeSpent}]
        currentIndex: 0,        // Current question index
        startTime: null,        // Session start timestamp
        endTime: null           // Session end timestamp
    },

    // Storage key
    STORAGE_KEY: 'edpt_trainer_data',

    // All saved data
    data: {
        sessions: [],           // All past sessions
        totalQuestions: 0,      // Lifetime questions answered
        totalCorrect: 0,        // Lifetime correct answers
        totalTime: 0,           // Lifetime time spent (seconds)
        categoryStats: {        // Per-category statistics
            arithmetic: { answered: 0, correct: 0, totalTime: 0 },
            number_sequences: { answered: 0, correct: 0, totalTime: 0 },
            word_analogies: { answered: 0, correct: 0, totalTime: 0 },
            figure_analogies: { answered: 0, correct: 0, totalTime: 0 }
        }
    },

    /**
     * Initialize session manager, load saved data
     */
    init() {
        this.loadData();
    },

    /**
     * Start a new session
     * @param {object} config - Session configuration
     */
    startSession(config) {
        this.current = {
            mode: config.mode || 'study',
            categories: config.categories || ['arithmetic', 'number_sequences', 'word_analogies', 'figure_analogies'],
            questionCount: config.questionCount || 20,
            timePerQuestion: config.timePerQuestion || 45,
            useSessionTimer: config.useSessionTimer || false,
            sessionTime: config.sessionTime || 5400,
            questions: [],
            answers: [],
            currentIndex: 0,
            startTime: Date.now(),
            endTime: null
        };

        // Check for custom questions (e.g., practice mode)
        if (config.customQuestions && config.customQuestions.length > 0) {
            this.current.questions = config.customQuestions;
        } else if (config.mode === 'mock') {
            // Mock test: equal distribution across all categories
            QuestionBank.resetUsed();
            this.current.questions = QuestionBank.getMockTestQuestions(this.current.questionCount);
        } else {
            // Regular mode: weighted random selection
            QuestionBank.resetUsed();
            this.current.questions = QuestionBank.getQuestions(
                this.current.questionCount,
                this.current.categories
            );
        }

        console.log('Session started:', this.current);
    },

    /**
     * Record an answer for the current question
     * @param {number} chosenIndex - Index of chosen answer
     * @param {number} timeSpent - Time spent on question (seconds)
     */
    recordAnswer(chosenIndex, timeSpent) {
        const question = this.current.questions[this.current.currentIndex];
        const isCorrect = chosenIndex === question.correct;

        this.current.answers.push({
            questionIndex: this.current.currentIndex,
            chosen: chosenIndex,
            correct: question.correct,
            isCorrect: isCorrect,
            timeSpent: timeSpent,
            category: question.category
        });
    },

    /**
     * Move to next question
     * @returns {boolean} True if there are more questions
     */
    nextQuestion() {
        this.current.currentIndex++;
        return this.current.currentIndex < this.current.questions.length;
    },

    /**
     * Skip current question (mark as unanswered)
     */
    skipQuestion() {
        const question = this.current.questions[this.current.currentIndex];
        this.current.answers.push({
            questionIndex: this.current.currentIndex,
            chosen: -1,
            correct: question.correct,
            isCorrect: false,
            timeSpent: 0,
            skipped: true,
            category: question.category
        });
    },

    /**
     * Get current question
     * @returns {object} Current question object
     */
    getCurrentQuestion() {
        return this.current.questions[this.current.currentIndex] || null;
    },

    /**
     * Get progress info
     * @returns {object} {current, total, percentage}
     */
    getProgress() {
        return {
            current: this.current.currentIndex + 1,
            total: this.current.questions.length,
            percentage: ((this.current.currentIndex + 1) / this.current.questions.length) * 100
        };
    },

    /**
     * End current session and save results
     * @returns {object} Session results
     */
    endSession() {
        this.current.endTime = Date.now();

        // Calculate results
        const results = this.calculateResults();

        // Save to history
        this.saveSession(results);

        return results;
    },

    /**
     * Calculate session results
     * @returns {object} Results object
     */
    calculateResults() {
        const answers = this.current.answers;
        const correct = answers.filter(a => a.isCorrect).length;
        const incorrect = answers.filter(a => !a.isCorrect && !a.skipped).length;
        const skipped = answers.filter(a => a.skipped).length;
        const totalTime = answers.reduce((sum, a) => sum + a.timeSpent, 0);
        const avgTime = answers.length > 0 ? totalTime / answers.length : 0;

        // Category breakdown
        const byCategory = {};
        for (const answer of answers) {
            if (!byCategory[answer.category]) {
                byCategory[answer.category] = { correct: 0, total: 0, time: 0 };
            }
            byCategory[answer.category].total++;
            byCategory[answer.category].time += answer.timeSpent;
            if (answer.isCorrect) {
                byCategory[answer.category].correct++;
            }
        }

        return {
            mode: this.current.mode,
            date: new Date().toISOString(),
            totalQuestions: this.current.questions.length,
            answered: answers.length,
            correct: correct,
            incorrect: incorrect,
            skipped: skipped,
            score: answers.length > 0 ? Math.round((correct / answers.length) * 100) : 0,
            totalTime: totalTime,
            avgTime: Math.round(avgTime),
            duration: Math.round((this.current.endTime - this.current.startTime) / 1000),
            byCategory: byCategory,
            answers: answers.map((a, i) => ({
                ...a,
                question: this.current.questions[i]
            }))
        };
    },

    /**
     * Save session to persistent storage
     * @param {object} results - Session results
     */
    saveSession(results) {
        // Update lifetime stats
        this.data.totalQuestions += results.answered;
        this.data.totalCorrect += results.correct;
        this.data.totalTime += results.totalTime;

        // Update category stats
        for (const [cat, stats] of Object.entries(results.byCategory)) {
            if (this.data.categoryStats[cat]) {
                this.data.categoryStats[cat].answered += stats.total;
                this.data.categoryStats[cat].correct += stats.correct;
                this.data.categoryStats[cat].totalTime += stats.time;
            }
        }

        // Add to sessions (keep last 50)
        const sessionSummary = {
            mode: results.mode,
            date: results.date,
            score: results.score,
            correct: results.correct,
            total: results.answered,
            avgTime: results.avgTime
        };

        this.data.sessions.unshift(sessionSummary);
        if (this.data.sessions.length > 50) {
            this.data.sessions = this.data.sessions.slice(0, 50);
        }

        // Persist to localStorage
        this.saveData();
    },

    /**
     * Get overall statistics
     * @returns {object} Statistics object
     */
    getStats() {
        const accuracy = this.data.totalQuestions > 0
            ? Math.round((this.data.totalCorrect / this.data.totalQuestions) * 100)
            : 0;

        const avgTime = this.data.totalQuestions > 0
            ? Math.round(this.data.totalTime / this.data.totalQuestions)
            : 0;

        return {
            totalSessions: this.data.sessions.length,
            totalQuestions: this.data.totalQuestions,
            totalCorrect: this.data.totalCorrect,
            accuracy: accuracy,
            avgTime: avgTime,
            categoryStats: this.data.categoryStats,
            recentSessions: this.data.sessions.slice(0, 10)
        };
    },

    /**
     * Load data from localStorage
     */
    loadData() {
        try {
            const saved = localStorage.getItem(this.STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                this.data = { ...this.data, ...parsed };
            }
        } catch (error) {
            console.warn('Could not load session data:', error);
        }
    },

    /**
     * Save data to localStorage
     */
    saveData() {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.data));
        } catch (error) {
            console.warn('Could not save session data:', error);
        }
    },

    /**
     * Clear all saved data
     */
    clearData() {
        this.data = {
            sessions: [],
            totalQuestions: 0,
            totalCorrect: 0,
            totalTime: 0,
            categoryStats: {
                arithmetic: { answered: 0, correct: 0, totalTime: 0 },
                number_sequences: { answered: 0, correct: 0, totalTime: 0 },
                word_analogies: { answered: 0, correct: 0, totalTime: 0 },
                figure_analogies: { answered: 0, correct: 0, totalTime: 0 }
            }
        };
        localStorage.removeItem(this.STORAGE_KEY);
    }
};

// Export for use in other modules
window.Session = Session;
