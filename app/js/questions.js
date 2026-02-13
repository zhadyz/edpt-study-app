/**
 * EDPT Trainer - Question Bank
 * Loads questions from 4 separate JSON files and manages question selection
 * Supports 3 question types: standard (text), sequence (number display), figure (SVG)
 */

const QuestionBank = {
    // Question categories matching EDPT exam sections
    categories: {
        arithmetic: {
            name: 'Arithmetic',
            icon: '\u{1F522}',
            description: 'Multi-step math word problems'
        },
        number_sequences: {
            name: 'Number Sequences',
            icon: '\u{1F504}',
            description: 'Identify patterns and predict next numbers'
        },
        word_analogies: {
            name: 'Word Analogies',
            icon: '\u{1F4D6}',
            description: 'A is to B as C is to ___'
        },
        figure_analogies: {
            name: 'Figure Analogies',
            icon: '\u{1F9E9}',
            description: 'Shape transformations and logic'
        }
    },

    // Question storage - populated from JSON files
    questions: {
        arithmetic: [],
        number_sequences: [],
        word_analogies: [],
        figure_analogies: []
    },

    // Track which questions have been used in current session
    usedQuestions: new Set(),

    // Data files to load
    dataFiles: {
        arithmetic: 'data/arithmetic.json',
        number_sequences: 'data/number_sequences.json',
        word_analogies: 'data/word_analogies.json',
        figure_analogies: 'data/figure_analogies.json'
    },

    /**
     * Initialize question bank by loading all JSON files
     */
    async init() {
        const loadPromises = Object.entries(this.dataFiles).map(async ([category, path]) => {
            try {
                const response = await fetch(path);
                if (response.ok) {
                    const data = await response.json();
                    // Each JSON file is an array of questions
                    if (Array.isArray(data)) {
                        this.questions[category] = data.map((q, i) => ({
                            ...q,
                            id: q.id || `${category}_${i}`,
                            category: category
                        }));
                    }
                }
            } catch (error) {
                console.warn(`Could not load ${path}:`, error.message);
            }
        });

        await Promise.all(loadPromises);
        console.log('Question bank loaded:', this.getStats());

        // Fallback: ensure minimum questions
        this.ensureMinimumQuestions();
    },

    /**
     * Ensure minimum questions exist for each category (fallback)
     */
    ensureMinimumQuestions() {
        for (const cat of Object.keys(this.categories)) {
            if (this.questions[cat].length === 0) {
                console.warn(`No questions loaded for ${cat}, using fallback`);
                this.questions[cat] = this.getFallbackQuestions(cat);
            }
        }
    },

    /**
     * Get a random question from specified categories
     * Supports difficulty-weighted selection: harder questions appear more as session progresses
     * @param {string[]} categories - Array of category keys
     * @param {boolean} allowRepeat - Allow previously used questions
     * @param {number} progressRatio - 0-1 how far into the session (for difficulty weighting)
     * @returns {object|null} Question object with category info
     */
    getRandomQuestion(categories = null, allowRepeat = false, progressRatio = 0) {
        const cats = categories || Object.keys(this.questions);

        // Build pool of available questions
        let pool = [];
        for (const cat of cats) {
            if (this.questions[cat]) {
                for (let i = 0; i < this.questions[cat].length; i++) {
                    const q = this.questions[cat][i];
                    const qId = q.id || `${cat}_${i}`;
                    if (allowRepeat || !this.usedQuestions.has(qId)) {
                        pool.push({
                            ...q,
                            category: cat,
                            categoryName: this.categories[cat]?.name || cat,
                            poolIndex: i,
                            _qId: qId
                        });
                    }
                }
            }
        }

        if (pool.length === 0) {
            // Reset used questions if we've exhausted the pool
            this.usedQuestions.clear();
            return this.getRandomQuestion(categories, true, progressRatio);
        }

        // Difficulty-weighted selection
        // Early in session: favor easy (1). Late: favor hard (3).
        const question = this.weightedSelect(pool, progressRatio);

        // Mark as used
        this.usedQuestions.add(question._qId);

        return question;
    },

    /**
     * Weighted random selection based on difficulty and session progress
     */
    weightedSelect(pool, progressRatio) {
        // Calculate weight for each question
        // progressRatio 0 = start (favor easy), 1 = end (favor hard)
        const weighted = pool.map(q => {
            const diff = q.difficulty || 1;
            let weight;
            if (progressRatio < 0.3) {
                // First 30%: strongly favor easy
                weight = diff === 1 ? 3 : diff === 2 ? 2 : 1;
            } else if (progressRatio < 0.7) {
                // Middle 40%: balanced
                weight = diff === 1 ? 2 : diff === 2 ? 3 : 2;
            } else {
                // Last 30%: favor hard
                weight = diff === 1 ? 1 : diff === 2 ? 2 : 3;
            }
            return { question: q, weight };
        });

        const totalWeight = weighted.reduce((sum, w) => sum + w.weight, 0);
        let rand = Math.random() * totalWeight;

        for (const { question, weight } of weighted) {
            rand -= weight;
            if (rand <= 0) return question;
        }

        return weighted[weighted.length - 1].question;
    },

    /**
     * Get questions for a mock test - equal distribution across categories
     * @param {number} total - Total number of questions (128)
     * @returns {object[]} Array of question objects
     */
    getMockTestQuestions(total = 128) {
        const cats = Object.keys(this.categories);
        const perCategory = Math.floor(total / cats.length); // 32 each
        const questions = [];

        this.usedQuestions.clear();

        for (const cat of cats) {
            const catQuestions = [];
            const available = [...this.questions[cat]];

            // Shuffle available questions
            for (let i = available.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [available[i], available[j]] = [available[j], available[i]];
            }

            // Take up to perCategory questions
            for (let i = 0; i < Math.min(perCategory, available.length); i++) {
                const q = available[i];
                catQuestions.push({
                    ...q,
                    category: cat,
                    categoryName: this.categories[cat]?.name || cat
                });
            }

            // If not enough questions, allow repeats
            while (catQuestions.length < perCategory && available.length > 0) {
                const q = available[catQuestions.length % available.length];
                catQuestions.push({
                    ...q,
                    category: cat,
                    categoryName: this.categories[cat]?.name || cat
                });
            }

            questions.push(...catQuestions);
        }

        // Shuffle all questions together
        for (let i = questions.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [questions[i], questions[j]] = [questions[j], questions[i]];
        }

        return questions;
    },

    /**
     * Get multiple random questions with difficulty progression
     * @param {number} count - Number of questions to get
     * @param {string[]} categories - Categories to pull from
     * @returns {object[]} Array of question objects
     */
    getQuestions(count, categories = null) {
        const questions = [];
        for (let i = 0; i < count; i++) {
            const progressRatio = count > 1 ? i / (count - 1) : 0;
            const q = this.getRandomQuestion(categories, false, progressRatio);
            if (q) questions.push(q);
        }
        return questions;
    },

    /**
     * Reset the used questions tracker
     */
    resetUsed() {
        this.usedQuestions.clear();
    },

    /**
     * Get statistics about the question bank
     */
    getStats() {
        const stats = {
            total: 0,
            byCategory: {}
        };

        for (const [cat, questions] of Object.entries(this.questions)) {
            stats.byCategory[cat] = questions.length;
            stats.total += questions.length;
        }

        return stats;
    },

    /**
     * Get the question type for rendering
     * @param {object} question - Question object
     * @returns {string} 'standard', 'sequence', or 'figure'
     */
    getQuestionType(question) {
        if (question.type === 'figure') return 'figure';
        if (question.type === 'sequence') return 'sequence';
        return 'standard';
    },

    /**
     * Minimal fallback questions if JSON fails to load
     */
    getFallbackQuestions(category) {
        const fallbacks = {
            arithmetic: [
                {
                    id: 'fb_arith_1',
                    type: 'standard',
                    question: 'Karen is 6 years older than her brother Tom. In 4 years, the sum of their ages will be 40. How old is Karen now?',
                    choices: ['17', '19', '21', '23', '25'],
                    correct: 2,
                    difficulty: 2,
                    subcategory: 'age_problems',
                    explanation: 'Let Tom = t. Karen = t+6. In 4 years: (t+4) + (t+10) = 40. 2t + 14 = 40. t = 13. Karen = 13+6 = 19. Wait, let me recheck: 2t=26, t=13, Karen=19. But (13+4)+(19+4)=17+23=40. So Karen is 19.',
                    category: 'arithmetic'
                }
            ],
            number_sequences: [
                {
                    id: 'fb_seq_1',
                    type: 'sequence',
                    question: 'What comes next in the sequence?',
                    sequence: [2, 3, 6, 7, 14, 15, '_'],
                    choices: ['28', '29', '30', '31', '32'],
                    correct: 2,
                    difficulty: 2,
                    subcategory: 'alternating_operations',
                    explanation: 'Pattern: +1, x2, +1, x2, +1, x2. After 15: 15 x 2 = 30.',
                    category: 'number_sequences'
                }
            ],
            word_analogies: [
                {
                    id: 'fb_word_1',
                    type: 'standard',
                    question: 'SQUARE is to CUBE as CIRCLE is to ___',
                    choices: ['Oval', 'Sphere', 'Cylinder', 'Cone', 'Disc'],
                    correct: 1,
                    difficulty: 1,
                    subcategory: 'dimensional',
                    explanation: 'Square (2D) becomes cube (3D). Circle (2D) becomes sphere (3D). Dimensional analogy.',
                    category: 'word_analogies'
                }
            ],
            figure_analogies: [
                {
                    id: 'fb_fig_1',
                    type: 'standard',
                    question: 'All roses are flowers. All flowers need water. Which statement must be true?',
                    choices: [
                        'All things that need water are roses',
                        'All roses need water',
                        'Some flowers are not roses',
                        'Water is only for flowers',
                        'Roses do not need water'
                    ],
                    correct: 1,
                    difficulty: 1,
                    subcategory: 'syllogism',
                    explanation: 'Transitive property: All roses are flowers, all flowers need water, so all roses need water.',
                    category: 'figure_analogies'
                }
            ]
        };

        return (fallbacks[category] || []).map(q => ({ ...q, category }));
    }
};

// Export for use in other modules
window.QuestionBank = QuestionBank;
