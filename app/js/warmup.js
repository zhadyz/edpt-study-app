/**
 * Mental Math Warmup Module
 * Quick-fire math questions with time pressure
 */

const MentalMath = {
    currentQuestion: null,
    score: 0,
    totalQuestions: 0,
    streak: 0,
    bestStreak: 0,
    timePerQuestion: 5, // seconds - decreases with streak
    timer: null,
    timeLeft: 0,
    startTime: null,
    totalTime: 0,
    isActive: false,

    // Generate a random math question
    generateQuestion() {
        const operations = ['+', '-', '×', '÷'];
        const op = operations[Math.floor(Math.random() * operations.length)];

        let a, b, answer;

        switch (op) {
            case '+':
                a = Math.floor(Math.random() * 50) + 5;
                b = Math.floor(Math.random() * 50) + 5;
                answer = a + b;
                break;
            case '-':
                a = Math.floor(Math.random() * 50) + 20;
                b = Math.floor(Math.random() * Math.min(a, 30)) + 1;
                answer = a - b;
                break;
            case '×':
                a = Math.floor(Math.random() * 12) + 2;
                b = Math.floor(Math.random() * 12) + 2;
                answer = a * b;
                break;
            case '÷':
                b = Math.floor(Math.random() * 10) + 2;
                answer = Math.floor(Math.random() * 12) + 2;
                a = b * answer; // Ensure clean division
                break;
        }

        // Generate wrong answers that are close but not equal
        const wrongAnswers = new Set();
        while (wrongAnswers.size < 3) {
            let wrong;
            const offset = Math.floor(Math.random() * 10) + 1;
            wrong = answer + (Math.random() > 0.5 ? offset : -offset);
            if (wrong !== answer && wrong > 0) {
                wrongAnswers.add(wrong);
            }
        }

        // Create choices array with correct answer
        const choices = [...wrongAnswers, answer];
        // Shuffle
        for (let i = choices.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [choices[i], choices[j]] = [choices[j], choices[i]];
        }

        return {
            question: `${a} ${op} ${b} = ?`,
            choices: choices,
            answer: answer,
            correctIndex: choices.indexOf(answer)
        };
    },

    // Start warmup session
    start() {
        this.score = 0;
        this.totalQuestions = 0;
        this.streak = 0;
        this.bestStreak = 0;
        this.totalTime = 0;
        this.isActive = true;
        this.nextQuestion();
    },

    // Load next question
    nextQuestion() {
        if (!this.isActive) return;

        this.currentQuestion = this.generateQuestion();
        this.totalQuestions++;
        this.startTime = Date.now();

        // Calculate time based on performance (logarithmic scaling)
        // Base time: 6 seconds
        // Min time: 2 seconds
        // Scales down based on accuracy and streak combo
        const baseTime = 6;
        const minTime = 2;

        // Calculate performance factor (0-1 range, higher = better)
        const accuracy = this.totalQuestions > 1 ? this.score / (this.totalQuestions - 1) : 0;
        const streakBonus = Math.min(this.streak / 10, 0.5); // Max 0.5 bonus from streak
        const performanceFactor = Math.min(accuracy + streakBonus, 1);

        // Logarithmic scaling: time = baseTime - log(1 + performanceFactor * e) * scaleFactor
        // This creates smooth, gradual decreases that feel fair
        const scaleFactor = (baseTime - minTime) / Math.log(1 + Math.E);
        const timeReduction = Math.log(1 + performanceFactor * Math.E) * scaleFactor;

        this.timePerQuestion = Math.max(minTime, baseTime - timeReduction);
        this.timeLeft = this.timePerQuestion;

        this.updateUI();
        this.startTimer();
    },

    // Start countdown timer
    startTimer() {
        if (this.timer) clearInterval(this.timer);

        this.timer = setInterval(() => {
            this.timeLeft -= 0.1;
            this.updateTimerUI();

            if (this.timeLeft <= 0) {
                this.handleTimeout();
            }
        }, 100);
    },

    // Handle timeout (wrong answer)
    handleTimeout() {
        clearInterval(this.timer);
        this.streak = 0;
        this.showFeedback(false);

        setTimeout(() => {
            this.nextQuestion();
        }, 800);
    },

    // Check answer
    checkAnswer(selectedIndex) {
        clearInterval(this.timer);

        const elapsed = (Date.now() - this.startTime) / 1000;
        this.totalTime += elapsed;

        const isCorrect = selectedIndex === this.currentQuestion.correctIndex;

        if (isCorrect) {
            this.score++;
            this.streak++;
            if (this.streak > this.bestStreak) {
                this.bestStreak = this.streak;
            }
        } else {
            this.streak = 0;
        }

        this.showFeedback(isCorrect, selectedIndex);

        setTimeout(() => {
            this.nextQuestion();
        }, 600);
    },

    // Show feedback
    showFeedback(isCorrect, selectedIndex) {
        const buttons = document.querySelectorAll('.warmup-choice');
        buttons.forEach((btn, i) => {
            if (i === this.currentQuestion.correctIndex) {
                btn.classList.add('correct');
            } else if (i === selectedIndex) {
                btn.classList.add('wrong');
            }
            btn.disabled = true;
        });

        const feedbackEl = document.getElementById('warmupFeedback');
        if (feedbackEl) {
            feedbackEl.textContent = isCorrect ? '✓ Correct!' : '✗ Wrong!';
            feedbackEl.className = `warmup-feedback ${isCorrect ? 'correct' : 'wrong'}`;
        }

        // Audio feedback
        if (window.AudioFeedback) {
            if (isCorrect) {
                AudioFeedback.playCorrect();
            } else {
                AudioFeedback.playIncorrect();
                // Screen shake for wrong answers
                const container = document.querySelector('.warmup-question-area');
                if (container) {
                    container.classList.add('shake');
                    setTimeout(() => container.classList.remove('shake'), 400);
                }
            }
        }
    },

    // Update main UI
    updateUI() {
        document.getElementById('warmupQuestion').textContent = this.currentQuestion.question;
        document.getElementById('warmupScore').textContent = this.score;
        document.getElementById('warmupStreak').textContent = this.streak;
        document.getElementById('warmupTotal').textContent = this.totalQuestions;

        const feedbackEl = document.getElementById('warmupFeedback');
        if (feedbackEl) {
            feedbackEl.textContent = '';
            feedbackEl.className = 'warmup-feedback';
        }

        const container = document.getElementById('warmupChoices');
        container.innerHTML = '';

        this.currentQuestion.choices.forEach((choice, index) => {
            const btn = document.createElement('button');
            btn.className = 'warmup-choice';
            btn.textContent = choice;
            btn.onclick = () => this.checkAnswer(index);
            container.appendChild(btn);
        });
    },

    // Update timer UI
    updateTimerUI() {
        const timerBar = document.getElementById('warmupTimerBar');
        const percentage = (this.timeLeft / this.timePerQuestion) * 100;
        timerBar.style.width = `${percentage}%`;

        // Change color as time runs out
        if (percentage < 30) {
            timerBar.style.background = 'linear-gradient(90deg, #dc3545, #ff6b6b)';
        } else if (percentage < 60) {
            timerBar.style.background = 'linear-gradient(90deg, #ffc107, #ffdb4d)';
        } else {
            timerBar.style.background = 'linear-gradient(90deg, #00d4aa, #00f5c4)';
        }
    },

    // End session
    end() {
        this.isActive = false;
        clearInterval(this.timer);

        const avgTime = this.totalQuestions > 0 ? (this.totalTime / this.totalQuestions).toFixed(1) : 0;
        const accuracy = this.totalQuestions > 0 ? Math.round((this.score / this.totalQuestions) * 100) : 0;

        // Show results
        document.getElementById('warmupFinalScore').textContent = this.score;
        document.getElementById('warmupFinalTotal').textContent = this.totalQuestions;
        document.getElementById('warmupFinalAccuracy').textContent = `${accuracy}%`;
        document.getElementById('warmupFinalStreak').textContent = this.bestStreak;
        document.getElementById('warmupFinalAvgTime').textContent = `${avgTime}s`;

        // Switch to results view
        document.getElementById('warmupActive').style.display = 'none';
        document.getElementById('warmupResults').style.display = 'block';
    },

    // Reset for new session
    reset() {
        document.getElementById('warmupActive').style.display = 'block';
        document.getElementById('warmupResults').style.display = 'none';
        this.start();
    }
};

// Make it globally accessible
window.MentalMath = MentalMath;
