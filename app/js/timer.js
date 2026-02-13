/**
 * EDPT Trainer - Timer System
 * Handles per-question and session timers with drift-corrected timing
 * Uses performance.now() delta for accurate time tracking
 */

const Timer = {
    // Question timer config
    questionTime: 45,
    remainingTime: 45,

    // Session timer config (mock test: 90 min = 5400s)
    sessionTime: 5400,
    sessionRemaining: 5400,

    // Timer references
    questionInterval: null,
    sessionInterval: null,

    // performance.now() anchors for drift correction
    questionStartedAt: 0,
    sessionStartedAt: 0,
    questionPausedElapsed: 0,
    sessionPausedElapsed: 0,

    // Callbacks
    onQuestionTimeout: null,
    onSessionTimeout: null,
    onTick: null,
    onSessionTick: null,

    // State
    isPaused: false,
    isDisabled: false,
    useSessionTimer: false,

    /**
     * Initialize timer with settings
     * @param {object} options - Timer configuration
     */
    init(options = {}) {
        this.questionTime = options.questionTime || 45;
        this.remainingTime = this.questionTime;
        this.sessionTime = options.sessionTime || 5400;
        this.sessionRemaining = this.sessionTime;
        this.onQuestionTimeout = options.onQuestionTimeout || null;
        this.onSessionTimeout = options.onSessionTimeout || null;
        this.onTick = options.onTick || null;
        this.onSessionTick = options.onSessionTick || null;
        this.isDisabled = options.disabled || false;
        this.useSessionTimer = options.useSessionTimer || false;
        this.isPaused = false;
        this.questionPausedElapsed = 0;
        this.sessionPausedElapsed = 0;
    },

    /**
     * Start the question timer (drift-corrected)
     */
    startQuestion() {
        this.stopQuestion();

        if (this.isDisabled) {
            this.updateDisplay();
            return;
        }

        this.remainingTime = this.questionTime;
        this.questionStartedAt = performance.now();
        this.questionPausedElapsed = 0;
        this.updateDisplay();

        this.questionInterval = setInterval(() => {
            if (!this.isPaused) {
                // Drift-corrected: calculate actual elapsed time
                const elapsed = (performance.now() - this.questionStartedAt - this.questionPausedElapsed) / 1000;
                this.remainingTime = Math.max(0, this.questionTime - elapsed);

                this.updateDisplay();

                if (this.onTick) {
                    this.onTick(Math.ceil(this.remainingTime), this.questionTime);
                }

                if (this.remainingTime <= 0) {
                    this.stopQuestion();
                    if (this.onQuestionTimeout) {
                        this.onQuestionTimeout();
                    }
                }
            }
        }, 200); // Check 5x/sec for responsive display, but time is accurate via performance.now()
    },

    /**
     * Stop the question timer
     */
    stopQuestion() {
        if (this.questionInterval) {
            clearInterval(this.questionInterval);
            this.questionInterval = null;
        }
    },

    /**
     * Start the session timer (for mock tests, drift-corrected)
     */
    startSession() {
        this.stopSession();
        this.sessionRemaining = this.sessionTime;
        this.sessionStartedAt = performance.now();
        this.sessionPausedElapsed = 0;

        this.sessionInterval = setInterval(() => {
            if (!this.isPaused) {
                const elapsed = (performance.now() - this.sessionStartedAt - this.sessionPausedElapsed) / 1000;
                this.sessionRemaining = Math.max(0, this.sessionTime - elapsed);

                if (this.onSessionTick) {
                    this.onSessionTick(this.sessionRemaining, this.sessionTime);
                }

                if (this.sessionRemaining <= 0) {
                    this.stopSession();
                    if (this.onSessionTimeout) {
                        this.onSessionTimeout();
                    }
                }
            }
        }, 1000);
    },

    /**
     * Stop the session timer
     */
    stopSession() {
        if (this.sessionInterval) {
            clearInterval(this.sessionInterval);
            this.sessionInterval = null;
        }
    },

    /**
     * Pause/resume all timers
     */
    togglePause() {
        if (this.isPaused) {
            this.resume();
        } else {
            this.pause();
        }
        return this.isPaused;
    },

    /**
     * Pause timers - track pause start for drift correction
     */
    pause() {
        if (!this.isPaused) {
            this.isPaused = true;
            this._pauseStartedAt = performance.now();
        }
    },

    /**
     * Resume timers - accumulate paused duration
     */
    resume() {
        if (this.isPaused) {
            const pausedDuration = performance.now() - this._pauseStartedAt;
            this.questionPausedElapsed += pausedDuration;
            this.sessionPausedElapsed += pausedDuration;
            this.isPaused = false;
        }
    },

    /**
     * Get time spent on current question
     * @returns {number} Seconds spent
     */
    getTimeSpent() {
        if (this.isDisabled) {
            return Math.round((performance.now() - this.questionStartedAt) / 1000);
        }
        return Math.round(this.questionTime - this.remainingTime);
    },

    /**
     * Get formatted time string
     * @param {number} seconds - Time in seconds
     * @returns {string} Formatted time (MM:SS or SS)
     */
    formatTime(seconds) {
        const s = Math.ceil(seconds);
        if (s >= 60) {
            const mins = Math.floor(s / 60);
            const secs = s % 60;
            return `${mins}:${secs.toString().padStart(2, '0')}`;
        }
        return s.toString();
    },

    /**
     * Get formatted session time
     * @returns {string} Formatted time (HH:MM:SS or MM:SS)
     */
    getFormattedSessionTime() {
        const total = Math.ceil(this.sessionRemaining);
        const hours = Math.floor(total / 3600);
        const mins = Math.floor((total % 3600) / 60);
        const secs = total % 60;

        if (hours > 0) {
            return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        }
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    },

    /**
     * Update the timer display element
     */
    updateDisplay() {
        const timerValue = document.getElementById('timerValue');
        const timerDisplay = document.getElementById('timerDisplay');

        if (!timerValue || !timerDisplay) return;

        if (this.isDisabled) {
            // In mock mode with session timer, hide per-question timer
            if (this.useSessionTimer) {
                timerDisplay.style.display = 'none';
            } else {
                timerValue.textContent = '\u221E';
                timerDisplay.classList.remove('warning', 'danger');
            }
            return;
        }

        timerDisplay.style.display = '';
        const remaining = Math.ceil(this.remainingTime);
        timerValue.textContent = this.formatTime(remaining);

        // Visual feedback based on remaining time
        timerDisplay.classList.remove('warning', 'danger');

        if (remaining <= 5) {
            timerDisplay.classList.add('danger');
        } else if (remaining <= 10) {
            timerDisplay.classList.add('warning');
        }
    },

    /**
     * Stop all timers and reset state
     */
    reset() {
        this.stopQuestion();
        this.stopSession();
        this.remainingTime = this.questionTime;
        this.sessionRemaining = this.sessionTime;
        this.isPaused = false;
    },

    /**
     * Cleanup - call when leaving question screen
     */
    destroy() {
        this.reset();
        this.onQuestionTimeout = null;
        this.onSessionTimeout = null;
        this.onTick = null;
        this.onSessionTick = null;
    }
};

// Export for use in other modules
window.Timer = Timer;
