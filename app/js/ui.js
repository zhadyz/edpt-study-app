/**
 * EDPT Trainer - UI Rendering
 * Handles all DOM manipulation and screen transitions
 * All dynamic content uses DOM API / textContent (no innerHTML with user data)
 */

const UI = {
    // Screen elements
    screens: {},

    // Current state
    selectedAnswer: -1,

    /**
     * Initialize UI, cache DOM references
     */
    init() {
        // Cache screen elements
        this.screens = {
            home: document.getElementById('homeScreen'),
            setup: document.getElementById('setupScreen'),
            question: document.getElementById('questionScreen'),
            results: document.getElementById('resultsScreen'),
            stats: document.getElementById('statsScreen'),
            review: document.getElementById('reviewScreen'),
            warmup: document.getElementById('warmupScreen')
        };

        this.bindEvents();
    },

    /**
     * Bind UI event listeners
     */
    bindEvents() {
        // Choice buttons - instant auto-submit on click
        document.getElementById('choicesContainer')?.addEventListener('click', (e) => {
            const btn = e.target.closest('.choice-btn');
            if (btn && !btn.disabled) {
                const index = parseInt(btn.dataset.index);
                this.selectAnswer(index);
                // Immediate submit - no delay
                if (window.App && App.isSessionActive) {
                    App.submitAnswer();
                }
            }
        });
    },

    /**
     * Show a specific screen
     * @param {string} screenName - Name of screen to show
     */
    showScreen(screenName) {
        for (const [name, element] of Object.entries(this.screens)) {
            if (element) {
                element.classList.toggle('active', name === screenName);
            }
        }
    },

    /**
     * Render a question on screen - routes to correct renderer by type
     * @param {object} question - Question object
     * @param {object} progress - {current, total, percentage}
     */
    renderQuestion(question, progress) {
        this.selectedAnswer = -1;

        // Update progress
        document.getElementById('currentQ').textContent = progress.current;
        document.getElementById('totalQ').textContent = progress.total;
        document.getElementById('progressFill').style.width = `${progress.percentage}%`;

        // Update category badge
        const badge = document.getElementById('categoryBadge');
        badge.textContent = question.categoryName || question.category;

        // Route to correct renderer
        const questionType = QuestionBank.getQuestionType(question);
        const questionArea = document.getElementById('questionText');
        const figureArea = document.getElementById('figureArea');

        // Hide figure area by default
        if (figureArea) figureArea.style.display = 'none';

        switch (questionType) {
            case 'sequence':
                this.renderSequenceQuestion(question, questionArea);
                break;
            case 'figure':
                this.renderFigureQuestion(question, questionArea, figureArea);
                break;
            default:
                questionArea.textContent = question.question;
                break;
        }

        // Render choices
        this.renderChoices(question);
    },

    /**
     * Render number sequence question with prominent display
     */
    renderSequenceQuestion(question, questionArea) {
        // Clear previous content
        questionArea.textContent = '';

        // Add question prompt
        const prompt = document.createElement('div');
        prompt.className = 'sequence-prompt';
        prompt.textContent = question.question || 'What comes next in the sequence?';
        questionArea.appendChild(prompt);

        // Add sequence display
        if (question.sequence && Array.isArray(question.sequence)) {
            const seqDisplay = document.createElement('div');
            seqDisplay.className = 'sequence-display';

            question.sequence.forEach((num, i) => {
                const numSpan = document.createElement('span');
                numSpan.className = num === '_' ? 'sequence-number sequence-blank' : 'sequence-number';
                numSpan.textContent = num === '_' ? '?' : num;
                seqDisplay.appendChild(numSpan);

                // Add separator (except after last)
                if (i < question.sequence.length - 1) {
                    const sep = document.createElement('span');
                    sep.className = 'sequence-separator';
                    sep.textContent = ',';
                    seqDisplay.appendChild(sep);
                }
            });

            questionArea.appendChild(seqDisplay);
        }
    },

    /**
     * Render figure analogy question with SVG shapes
     */
    renderFigureQuestion(question, questionArea, figureArea) {
        // For SVG figure questions with shape data
        if (question.figureX && figureArea && window.FigureRenderer) {
            questionArea.textContent = question.question || 'Which figure completes the analogy?';
            figureArea.style.display = 'block';
            FigureRenderer.renderAnalogy(figureArea, question);
        } else {
            // Text-based logic question in figure_analogies category
            questionArea.textContent = question.question;
        }
    },

    /**
     * Render choice buttons using DOM API (no innerHTML)
     */
    renderChoices(question) {
        const container = document.getElementById('choicesContainer');
        const letters = ['A', 'B', 'C', 'D', 'E'];

        // Clear existing choices
        container.textContent = '';

        const questionType = QuestionBank.getQuestionType(question);
        const isFigureChoice = questionType === 'figure' && question.figureX && question.choices && typeof question.choices[0] === 'object' && question.choices[0].outer;

        question.choices.forEach((choice, i) => {
            const btn = document.createElement('button');
            btn.className = 'choice-btn';
            btn.dataset.index = i;

            const letterSpan = document.createElement('span');
            letterSpan.className = 'choice-letter';
            letterSpan.textContent = letters[i];
            btn.appendChild(letterSpan);

            if (isFigureChoice && window.FigureRenderer) {
                // Render SVG choice
                const svgContainer = document.createElement('span');
                svgContainer.className = 'choice-figure';
                FigureRenderer.renderSingleFigure(svgContainer, choice);
                btn.appendChild(svgContainer);
            } else {
                const textSpan = document.createElement('span');
                textSpan.className = 'choice-text';
                textSpan.textContent = typeof choice === 'object' ? JSON.stringify(choice) : choice;
                btn.appendChild(textSpan);
            }

            container.appendChild(btn);
        });
    },

    /**
     * Select an answer
     * @param {number} index - Answer index
     */
    selectAnswer(index) {
        this.selectedAnswer = index;

        // Update visual state
        const buttons = document.querySelectorAll('.choice-btn');
        buttons.forEach((btn, i) => {
            btn.classList.toggle('selected', i === index);
        });
    },

    /**
     * Get currently selected answer
     * @returns {number} Selected answer index (-1 if none)
     */
    getSelectedAnswer() {
        return this.selectedAnswer;
    },

    /**
     * Show correct/incorrect feedback on answers
     * @param {number} correctIndex - Correct answer index
     * @param {number} chosenIndex - User's chosen answer index
     */
    showAnswerFeedback(correctIndex, chosenIndex) {
        const buttons = document.querySelectorAll('.choice-btn');
        const isCorrect = chosenIndex === correctIndex;

        buttons.forEach((btn, i) => {
            btn.classList.remove('selected');
            if (i === correctIndex) {
                btn.classList.add('correct');
            } else if (i === chosenIndex && chosenIndex !== correctIndex) {
                btn.classList.add('incorrect');
            }
        });

        // Play audio feedback
        if (window.AudioFeedback) {
            if (isCorrect) {
                AudioFeedback.playCorrect();
            } else {
                AudioFeedback.playIncorrect();
                this.shakeScreen();
            }
        }
    },

    /**
     * Shake the screen for wrong answer feedback
     */
    shakeScreen() {
        const container = document.querySelector('.question-container');
        if (container) {
            container.classList.add('shake');
            setTimeout(() => container.classList.remove('shake'), 400);
        }
    },

    /**
     * Clear answer feedback
     */
    clearFeedback() {
        const buttons = document.querySelectorAll('.choice-btn');
        buttons.forEach(btn => {
            btn.classList.remove('selected', 'correct', 'incorrect');
        });
    },

    /**
     * Render results screen (DOM API, no innerHTML with user data)
     * @param {object} results - Session results
     */
    renderResults(results) {
        // Score circle color based on performance
        const scoreCircle = document.querySelector('.score-circle');
        if (results.score >= 80) {
            scoreCircle.style.background = 'linear-gradient(135deg, #10b981 0%, #22d3ee 100%)';
        } else if (results.score >= 60) {
            scoreCircle.style.background = 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)';
        } else {
            scoreCircle.style.background = 'linear-gradient(135deg, #ef4444 0%, #f87171 100%)';
        }

        // Update score
        document.getElementById('scoreValue').textContent = results.score;
        document.getElementById('correctCount').textContent = results.correct;
        document.getElementById('incorrectCount').textContent = results.incorrect + results.skipped;
        document.getElementById('avgTime').textContent = `${results.avgTime}s`;

        // Category breakdown - using DOM API
        const breakdownList = document.getElementById('breakdownList');
        breakdownList.textContent = '';

        for (const [cat, stats] of Object.entries(results.byCategory)) {
            if (!cat || cat === 'undefined') continue;
            const catInfo = QuestionBank.categories[cat];
            const percentage = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;

            const item = document.createElement('div');
            item.className = 'breakdown-item';

            const label = document.createElement('span');
            label.className = 'breakdown-label';
            label.textContent = catInfo?.name || cat;
            item.appendChild(label);

            const barWrap = document.createElement('div');
            barWrap.className = 'breakdown-bar';
            const barFill = document.createElement('div');
            barFill.className = 'breakdown-fill';
            barFill.style.width = `${percentage}%`;
            barWrap.appendChild(barFill);
            item.appendChild(barWrap);

            const value = document.createElement('span');
            value.className = 'breakdown-value';
            value.textContent = `${stats.correct}/${stats.total}`;
            item.appendChild(value);

            breakdownList.appendChild(item);
        }
    },

    /**
     * Render statistics screen (DOM API)
     * @param {object} stats - Overall statistics
     */
    renderStats(stats) {
        document.getElementById('totalSessions').textContent = stats.totalSessions;
        document.getElementById('totalQuestions').textContent = stats.totalQuestions;
        document.getElementById('overallAccuracy').textContent = `${stats.accuracy}%`;
        document.getElementById('overallAvgTime').textContent = `${stats.avgTime}s`;

        // Recent sessions - using DOM API
        const historyList = document.getElementById('historyList');
        historyList.textContent = '';

        if (stats.recentSessions.length === 0) {
            const noData = document.createElement('p');
            noData.className = 'no-data';
            noData.textContent = 'No sessions yet. Start practicing!';
            historyList.appendChild(noData);
        } else {
            stats.recentSessions.forEach(session => {
                const date = new Date(session.date);
                const formattedDate = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                const item = document.createElement('div');
                item.className = 'history-item';

                const mode = document.createElement('span');
                mode.className = 'history-mode';
                mode.textContent = session.mode.toUpperCase();
                item.appendChild(mode);

                const details = document.createElement('div');
                details.className = 'history-details';
                const dateSpan = document.createElement('span');
                dateSpan.className = 'history-date';
                dateSpan.textContent = formattedDate;
                details.appendChild(dateSpan);
                item.appendChild(details);

                const score = document.createElement('span');
                score.className = 'history-score';
                score.textContent = `${session.score}% (${session.correct}/${session.total})`;
                item.appendChild(score);

                historyList.appendChild(item);
            });
        }
    },

    /**
     * Update setup screen based on mode
     * @param {string} mode - study, training, or mock
     */
    updateSetupForMode(mode) {
        const title = document.getElementById('setupTitle');
        const questionSection = document.getElementById('questionCountSection');
        const timerSection = document.getElementById('timerSection');

        switch (mode) {
            case 'study':
                title.textContent = 'Study Mode Setup';
                questionSection.style.display = 'block';
                timerSection.style.display = 'block';
                break;
            case 'training':
                title.textContent = 'Training Mode Setup';
                questionSection.style.display = 'block';
                timerSection.style.display = 'block';
                break;
            case 'mock':
                title.textContent = 'Mock Test';
                questionSection.style.display = 'none';
                timerSection.style.display = 'none';
                break;
        }
    },

    /**
     * Get selected categories from setup
     * @returns {string[]} Array of category keys
     */
    getSelectedCategories() {
        const checkboxes = document.querySelectorAll('.category-checkbox input:checked');
        return Array.from(checkboxes).map(cb => cb.value);
    },

    /**
     * Get selected question count
     * @returns {number} Number of questions
     */
    getQuestionCount() {
        const active = document.querySelector('.count-btn.active');
        return active ? parseInt(active.dataset.count) : 20;
    },

    /**
     * Get selected time per question
     * @returns {number} Seconds per question
     */
    getTimePerQuestion() {
        const active = document.querySelector('.timer-btn.active');
        return active ? parseInt(active.dataset.time) : 45;
    },

    /**
     * Show toast notification
     * @param {string} message - Message to display
     * @param {string} type - success, error, warning
     */
    showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        toast.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            padding: 12px 24px;
            background: ${type === 'error' ? '#ef4444' : type === 'warning' ? '#f59e0b' : '#10b981'};
            color: white;
            border-radius: 8px;
            z-index: 1000;
            animation: slideIn 0.3s ease;
        `;

        document.body.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'fadeOut 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    /**
     * Render review screen with answered questions (DOM API)
     * @param {Array} answers - Array of answer objects from session
     * @param {string} filter - 'wrong' or 'all'
     */
    renderReview(answers, filter = 'wrong') {
        const reviewList = document.getElementById('reviewList');
        const letters = ['A', 'B', 'C', 'D', 'E'];

        let filteredAnswers = filter === 'wrong'
            ? answers.filter(a => a.chosen !== a.correct)
            : answers;

        reviewList.textContent = '';

        if (filteredAnswers.length === 0) {
            const noData = document.createElement('div');
            noData.className = 'no-data';
            noData.style.cssText = 'text-align: center; padding: 40px; color: var(--text-muted);';
            noData.textContent = filter === 'wrong' ? 'Perfect! No wrong answers to review.' : 'No questions to display.';
            reviewList.appendChild(noData);
            return;
        }

        filteredAnswers.forEach((answer, idx) => {
            const isCorrect = answer.chosen === answer.correct;
            const questionText = answer.question ? answer.question.question : 'Question unavailable';
            const explanation = answer.question ? answer.question.explanation : '';

            const item = document.createElement('div');
            item.className = `review-item ${isCorrect ? 'correct' : 'wrong'}`;

            // Question text
            const qDiv = document.createElement('div');
            qDiv.className = 'review-question';
            const qStrong = document.createElement('strong');
            qStrong.textContent = `Q${idx + 1}: `;
            qDiv.appendChild(qStrong);
            qDiv.appendChild(document.createTextNode(questionText));

            // For sequence questions, also show the sequence
            if (answer.question && answer.question.type === 'sequence' && answer.question.sequence) {
                const seqSpan = document.createElement('div');
                seqSpan.className = 'review-sequence';
                seqSpan.textContent = answer.question.sequence.join(', ');
                qDiv.appendChild(seqSpan);
            }

            item.appendChild(qDiv);

            // Answers section
            const answersDiv = document.createElement('div');
            answersDiv.className = 'review-answers';

            const isFigureQ = answer.question && answer.question.type === 'figure' && answer.question.figureX;

            if (!isCorrect) {
                const userChoiceLetter = answer.chosen >= 0 ? letters[answer.chosen] : 'Skipped';
                const userChoice = answer.chosen >= 0 && answer.question ? answer.question.choices[answer.chosen] : null;

                const yourAnswer = document.createElement('div');
                yourAnswer.className = 'review-answer your-answer';
                const yourLabel = document.createElement('span');
                yourLabel.textContent = 'Your answer: ';
                yourAnswer.appendChild(yourLabel);
                const yourStrong = document.createElement('strong');
                yourStrong.textContent = userChoiceLetter;
                yourAnswer.appendChild(yourStrong);

                if (isFigureQ && userChoice && typeof userChoice === 'object' && window.FigureRenderer) {
                    const svgContainer = document.createElement('span');
                    svgContainer.className = 'choice-figure';
                    FigureRenderer.renderSingleFigure(svgContainer, userChoice, 40);
                    yourAnswer.appendChild(svgContainer);
                } else {
                    yourAnswer.appendChild(document.createTextNode(` - ${userChoice || 'Skipped'}`));
                }
                answersDiv.appendChild(yourAnswer);
            }

            const correctChoiceLetter = letters[answer.correct];
            const correctChoice = answer.question ? answer.question.choices[answer.correct] : '';

            const correctAnswer = document.createElement('div');
            correctAnswer.className = 'review-answer correct-answer';
            const correctLabel = document.createElement('span');
            correctLabel.textContent = 'Correct answer: ';
            correctAnswer.appendChild(correctLabel);
            const correctStrong = document.createElement('strong');
            correctStrong.textContent = correctChoiceLetter;
            correctAnswer.appendChild(correctStrong);

            if (isFigureQ && correctChoice && typeof correctChoice === 'object' && window.FigureRenderer) {
                const svgContainer = document.createElement('span');
                svgContainer.className = 'choice-figure';
                FigureRenderer.renderSingleFigure(svgContainer, correctChoice, 40);
                correctAnswer.appendChild(svgContainer);
            } else {
                correctAnswer.appendChild(document.createTextNode(` - ${correctChoice}`));
            }
            answersDiv.appendChild(correctAnswer);

            item.appendChild(answersDiv);

            // Explanation
            if (explanation) {
                const explDiv = document.createElement('div');
                explDiv.className = 'review-explanation';
                const explStrong = document.createElement('strong');
                explStrong.textContent = 'Explanation: ';
                explDiv.appendChild(explStrong);
                explDiv.appendChild(document.createTextNode(explanation));
                item.appendChild(explDiv);
            }

            reviewList.appendChild(item);
        });

        // Update filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === filter);
        });
    },

    /**
     * Render weakness analysis panel (DOM API)
     * @param {Array} wrongAnswers - Array of wrong answer objects
     */
    renderWeaknessAnalysis(wrongAnswers) {
        const container = document.getElementById('weaknessInsights');
        if (!container) return;

        const actualWrong = wrongAnswers.filter(a => a.chosen !== a.correct && a.question);

        container.textContent = '';

        if (actualWrong.length === 0) {
            const noWeakness = document.createElement('div');
            noWeakness.className = 'no-weakness';
            noWeakness.textContent = 'Perfect score! No weaknesses detected.';
            container.appendChild(noWeakness);
            return;
        }

        const analysis = WeaknessAnalyzer.analyzeWrongAnswers(actualWrong);

        // Show top weak areas
        if (analysis.patterns.length > 0) {
            analysis.patterns.forEach((pattern, idx) => {
                const priority = idx === 0 ? 'high' : (idx === 1 ? 'medium' : 'low');

                const card = document.createElement('div');
                card.className = `weakness-insight-card ${priority}-priority`;

                const icon = document.createElement('div');
                icon.className = 'weakness-icon';
                icon.textContent = idx === 0 ? '\u{1F534}' : (idx === 1 ? '\u{1F7E1}' : '\u{1F535}');
                card.appendChild(icon);

                const details = document.createElement('div');
                details.className = 'weakness-details';

                const area = document.createElement('div');
                area.className = 'weakness-area';
                area.textContent = pattern.displayName;
                details.appendChild(area);

                const message = document.createElement('div');
                message.className = 'weakness-message';
                message.textContent = `${pattern.count} wrong (${pattern.percentage}% of errors)`;
                details.appendChild(message);

                const badge = document.createElement('span');
                badge.className = 'weakness-badge';
                badge.textContent = WeaknessAnalyzer.formatCategoryName(pattern.category);
                details.appendChild(badge);

                card.appendChild(details);

                const pct = document.createElement('div');
                pct.className = 'weakness-percentage';
                pct.textContent = `${pattern.percentage}%`;
                card.appendChild(pct);

                container.appendChild(card);
            });
        }

        // Show recommendations
        if (analysis.recommendations.length > 0) {
            const recDiv = document.createElement('div');
            recDiv.style.cssText = 'margin-top: var(--spacing-md); padding-top: var(--spacing-md); border-top: 1px solid var(--border-color);';

            const recText = document.createElement('div');
            recText.style.cssText = 'font-size: var(--font-size-sm); color: var(--text-secondary); margin-bottom: var(--spacing-sm);';

            const recStrong = document.createElement('strong');
            recStrong.textContent = 'Recommendation: ';
            recText.appendChild(recStrong);
            recText.appendChild(document.createTextNode(analysis.recommendations[0].message));
            recDiv.appendChild(recText);

            container.appendChild(recDiv);
        }
    },

    /**
     * Update session timer display
     * @param {string} timeString - Formatted time string
     */
    updateSessionTimer(timeString) {
        const el = document.getElementById('sessionTimerValue');
        if (el) el.textContent = timeString;
    },

    /**
     * Show/hide session timer
     * @param {boolean} visible
     */
    setSessionTimerVisible(visible) {
        const el = document.getElementById('sessionTimer');
        if (el) el.style.display = visible ? 'flex' : 'none';
    }
};

// Export for use in other modules
window.UI = UI;
