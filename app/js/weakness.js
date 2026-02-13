/**
 * Weakness Analysis Module
 * Intelligently analyzes wrong answers to identify weak areas and generate targeted practice
 */

const WeaknessAnalyzer = {
    // Subtype mappings for each category
    subtypes: {
        arithmetic: {
            'age_problems': ['age', 'older', 'younger', 'years from now'],
            'rate_speed_distance': ['speed', 'miles', 'hours', 'km', 'rate', 'travel'],
            'work_rate': ['pipe', 'fill', 'tank', 'job', 'workers', 'together'],
            'percentage_discount': ['percent', '%', 'discount', 'markup', 'off'],
            'ratio_proportion': ['ratio', 'proportion', 'mix', 'solution'],
            'geometry': ['area', 'perimeter', 'volume', 'radius', 'length', 'width'],
            'multi_step_algebra': ['equation', 'system', 'solve']
        },
        number_sequences: {
            'alternating_operations': ['alternating', '+1, x2', 'alternate'],
            'division_chains': ['divid', 'decreasing divisor'],
            'interleaved': ['odd positions', 'even positions', 'interleaved'],
            'decimal_fraction': ['decimal', 'fraction', '.'],
            'increasing_difference': ['increasing difference', 'grows by'],
            'n_squared': ['squared', 'n^2', 'n²'],
            'fibonacci_variant': ['sum of previous', 'fibonacci'],
            'prime_based': ['prime']
        },
        word_analogies: {
            'dimensional': ['2d', '3d', 'dimension', 'cube', 'sphere', 'plane'],
            'abstract_conceptual': ['abstract', 'conceptual', 'metaphor'],
            'function_purpose': ['used for', 'tool', 'purpose'],
            'degree_intensity': ['degree', 'intensity', 'warm', 'hot'],
            'part_to_whole': ['part of', 'component', 'chapter', 'scene'],
            'cause_effect': ['cause', 'effect', 'result', 'leads to'],
            'worker_tool': ['worker', 'workplace', 'profession'],
            'antonym_contrast': ['antonym', 'opposite', 'contrast']
        },
        figure_analogies: {
            'rotation': ['rotate', 'rotation', 'turn', 'degrees'],
            'polarity_switch': ['polarity', 'invert', 'fill', 'unfilled', 'black', 'white'],
            'reflection': ['reflect', 'flip', 'mirror', 'horizontal', 'vertical'],
            'position_shift': ['position', 'shift', 'move', 'hemisphere'],
            'combined_rule': ['combined', 'two rules', 'and'],
            'syllogism': ['all', 'some', 'no', 'therefore', 'must be true'],
            'conditional_logic': ['if', 'then', 'follows', 'necessarily'],
            'odd_one_out': ['doesn\'t belong', 'odd one', 'different'],
            'arrangement': ['left', 'right', 'position', 'row', 'seated'],
            'coding_decoding': ['coded', 'code', 'letter', 'number represents']
        }
    },

    // Store weakness data
    weaknessData: {
        byCategory: {},
        bySubtype: {},
        recentWrong: [],
        streaks: {}
    },

    /**
     * Initialize from localStorage
     */
    init() {
        const saved = localStorage.getItem('edpt_weakness_data');
        if (saved) {
            try {
                this.weaknessData = JSON.parse(saved);
            } catch (e) {
                console.error('Failed to load weakness data:', e);
            }
        }
    },

    /**
     * Save to localStorage
     */
    save() {
        localStorage.setItem('edpt_weakness_data', JSON.stringify(this.weaknessData));
    },

    /**
     * Detect subtype of a question - uses explicit subcategory field first, falls back to keyword matching
     */
    detectSubtype(question) {
        // Prefer explicit subcategory from JSON data
        if (question.subcategory) return question.subcategory;

        const category = question.category;
        const text = (question.question + ' ' + (question.explanation || '')).toLowerCase();

        const categorySubtypes = this.subtypes[category];
        if (!categorySubtypes) return 'general';

        for (const [subtype, keywords] of Object.entries(categorySubtypes)) {
            for (const keyword of keywords) {
                if (text.includes(keyword.toLowerCase())) {
                    return subtype;
                }
            }
        }

        return 'general';
    },

    /**
     * Analyze a batch of wrong answers
     */
    analyzeWrongAnswers(wrongAnswers) {
        const analysis = {
            total: wrongAnswers.length,
            byCategory: {},
            bySubtype: {},
            patterns: [],
            recommendations: []
        };

        // Count by category and subtype
        wrongAnswers.forEach(answer => {
            const q = answer.question;
            if (!q) return;

            const category = q.category;
            const subtype = this.detectSubtype(q);

            // Track category
            if (!analysis.byCategory[category]) {
                analysis.byCategory[category] = { count: 0, questions: [] };
            }
            analysis.byCategory[category].count++;
            analysis.byCategory[category].questions.push(q);

            // Track subtype
            const subtypeKey = `${category}:${subtype}`;
            if (!analysis.bySubtype[subtypeKey]) {
                analysis.bySubtype[subtypeKey] = {
                    category,
                    subtype,
                    count: 0,
                    questions: [],
                    displayName: this.formatSubtypeName(subtype)
                };
            }
            analysis.bySubtype[subtypeKey].count++;
            analysis.bySubtype[subtypeKey].questions.push(q);

            // Update persistent weakness data
            this.updateWeaknessData(category, subtype);
        });

        // Identify patterns (weak areas)
        const sortedSubtypes = Object.values(analysis.bySubtype)
            .sort((a, b) => b.count - a.count);

        if (sortedSubtypes.length > 0) {
            // Top 3 weak areas
            analysis.patterns = sortedSubtypes.slice(0, 3).map(s => ({
                category: s.category,
                subtype: s.subtype,
                displayName: s.displayName,
                count: s.count,
                percentage: Math.round((s.count / analysis.total) * 100)
            }));
        }

        // Generate recommendations
        analysis.recommendations = this.generateRecommendations(analysis);

        this.save();
        return analysis;
    },

    /**
     * Update persistent weakness tracking
     */
    updateWeaknessData(category, subtype) {
        // Update category counts
        if (!this.weaknessData.byCategory[category]) {
            this.weaknessData.byCategory[category] = { wrong: 0, total: 0 };
        }
        this.weaknessData.byCategory[category].wrong++;

        // Update subtype counts
        const key = `${category}:${subtype}`;
        if (!this.weaknessData.bySubtype[key]) {
            this.weaknessData.bySubtype[key] = { wrong: 0, total: 0, lastWrong: null };
        }
        this.weaknessData.bySubtype[key].wrong++;
        this.weaknessData.bySubtype[key].lastWrong = Date.now();
    },

    /**
     * Record a correct answer (for tracking improvement)
     */
    recordCorrect(question) {
        const category = question.category;
        const subtype = this.detectSubtype(question);
        const key = `${category}:${subtype}`;

        if (!this.weaknessData.byCategory[category]) {
            this.weaknessData.byCategory[category] = { wrong: 0, total: 0 };
        }
        this.weaknessData.byCategory[category].total++;

        if (!this.weaknessData.bySubtype[key]) {
            this.weaknessData.bySubtype[key] = { wrong: 0, total: 0, lastWrong: null };
        }
        this.weaknessData.bySubtype[key].total++;

        this.save();
    },

    /**
     * Generate practice recommendations
     */
    generateRecommendations(analysis) {
        const recs = [];

        if (analysis.patterns.length > 0) {
            const top = analysis.patterns[0];
            recs.push({
                priority: 'high',
                area: top.displayName,
                category: top.category,
                message: `Focus on ${top.displayName} - ${top.percentage}% of your mistakes`,
                action: 'practice_subtype',
                params: { category: top.category, subtype: top.subtype }
            });
        }

        // Check for category-wide weakness
        const categoryEntries = Object.entries(analysis.byCategory);
        if (categoryEntries.length > 0) {
            const weakestCategory = categoryEntries.sort((a, b) => b[1].count - a[1].count)[0];
            if (weakestCategory[1].count >= 3) {
                recs.push({
                    priority: 'medium',
                    area: this.formatCategoryName(weakestCategory[0]),
                    category: weakestCategory[0],
                    message: `Struggling with ${this.formatCategoryName(weakestCategory[0])} overall`,
                    action: 'practice_category',
                    params: { category: weakestCategory[0] }
                });
            }
        }

        return recs;
    },

    /**
     * Get questions for targeted practice based on weaknesses
     */
    getTargetedPractice(wrongAnswers, count = 20) {
        const analysis = this.analyzeWrongAnswers(wrongAnswers);
        const practiceQuestions = [];

        // First, include the exact wrong questions for retry
        const wrongQs = wrongAnswers
            .filter(a => a.question)
            .map(a => a.question);

        // Add wrong questions (up to half)
        const retryCount = Math.min(Math.floor(count / 2), wrongQs.length);
        for (let i = 0; i < retryCount; i++) {
            practiceQuestions.push({
                ...wrongQs[i],
                _practiceType: 'retry'
            });
        }

        // Get similar questions from the question bank
        const remaining = count - practiceQuestions.length;
        if (remaining > 0 && analysis.patterns.length > 0) {
            // Focus on weak subtypes
            for (const pattern of analysis.patterns) {
                const similar = this.getSimilarQuestions(
                    pattern.category,
                    pattern.subtype,
                    Math.ceil(remaining / analysis.patterns.length),
                    wrongQs.map(q => q.id)
                );
                practiceQuestions.push(...similar.map(q => ({
                    ...q,
                    _practiceType: 'similar'
                })));
            }
        }

        // Shuffle to mix retry and similar
        return this.shuffleArray(practiceQuestions).slice(0, count);
    },

    /**
     * Get similar questions from question bank
     */
    getSimilarQuestions(category, subtype, count, excludeIds = []) {
        const allQuestions = QuestionBank.questions[category] || [];
        const similar = [];

        for (const q of allQuestions) {
            if (excludeIds.includes(q.id)) continue;
            if (this.detectSubtype(q) === subtype) {
                similar.push(q);
                if (similar.length >= count * 2) break; // Get extra for randomization
            }
        }

        return this.shuffleArray(similar).slice(0, count);
    },

    /**
     * Get overall weakness report
     */
    getWeaknessReport() {
        const report = {
            overallWeakCategories: [],
            overallWeakSubtypes: [],
            improvementAreas: [],
            totalTracked: 0
        };

        // Analyze categories
        for (const [cat, data] of Object.entries(this.weaknessData.byCategory)) {
            if (data.total > 0) {
                const errorRate = data.wrong / data.total;
                report.overallWeakCategories.push({
                    category: cat,
                    displayName: this.formatCategoryName(cat),
                    errorRate: Math.round(errorRate * 100),
                    wrong: data.wrong,
                    total: data.total
                });
                report.totalTracked += data.total;
            }
        }

        // Analyze subtypes
        for (const [key, data] of Object.entries(this.weaknessData.bySubtype)) {
            if (data.wrong > 0) {
                const [category, subtype] = key.split(':');
                report.overallWeakSubtypes.push({
                    key,
                    category,
                    subtype,
                    displayName: this.formatSubtypeName(subtype),
                    categoryName: this.formatCategoryName(category),
                    wrong: data.wrong,
                    total: data.total || data.wrong,
                    lastWrong: data.lastWrong
                });
            }
        }

        // Sort by error count
        report.overallWeakCategories.sort((a, b) => b.errorRate - a.errorRate);
        report.overallWeakSubtypes.sort((a, b) => b.wrong - a.wrong);

        return report;
    },

    /**
     * Format subtype name for display
     */
    formatSubtypeName(subtype) {
        return subtype
            .replace(/_/g, ' ')
            .replace(/\b\w/g, c => c.toUpperCase());
    },

    /**
     * Format category name for display
     */
    formatCategoryName(category) {
        const names = {
            'arithmetic': 'Arithmetic',
            'number_sequences': 'Number Sequences',
            'word_analogies': 'Word Analogies',
            'figure_analogies': 'Figure Analogies'
        };
        return names[category] || category;
    },

    /**
     * Shuffle array helper
     */
    shuffleArray(array) {
        const arr = [...array];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    },

    /**
     * Clear all weakness data
     */
    clearData() {
        this.weaknessData = {
            byCategory: {},
            bySubtype: {},
            recentWrong: [],
            streaks: {}
        };
        this.save();
    }
};

// Initialize on load
window.WeaknessAnalyzer = WeaknessAnalyzer;
