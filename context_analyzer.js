// 🧠 Smart Context Analyzer - Bonus Innovation Feature
// Analyzes browsing patterns and provides AI-powered insights

class ContextAnalyzer {
    constructor() {
        this.browsingData = [];
        this.topics = new Map();
        this.patterns = new Map();
        this.insights = [];
    }

    // Analyze page content and extract topics
    async analyzePage(pageData) {
        const { url, title, content, timestamp } = pageData;
        
        // Extract keywords and topics
        const keywords = this.extractKeywords(content);
        const domain = new URL(url).hostname;
        const timeOfDay = new Date(timestamp).getHours();
        
        // Store browsing data
        this.browsingData.push({
            url,
            title,
            domain,
            keywords,
            timestamp,
            timeOfDay,
            contentLength: content.length
        });
        
        // Update topic tracking
        this.updateTopics(keywords);
        
        // Update pattern tracking
        this.updatePatterns(domain, timeOfDay);
        
        // Generate insights if we have enough data
        if (this.browsingData.length >= 10) {
            this.generateInsights();
        }
        
        return {
            keywords,
            suggestedTopics: this.getSuggestedTopics(keywords),
            relatedPages: this.findRelatedPages(keywords)
        };
    }

    // Extract meaningful keywords from content
    extractKeywords(content) {
        // Simple keyword extraction (in production, use NLP library)
        const words = content.toLowerCase()
            .replace(/[^\w\s]/g, ' ')
            .split(/\s+/)
            .filter(word => word.length > 3);
        
        // Remove common stop words
        const stopWords = new Set([
            'this', 'that', 'with', 'have', 'will', 'from', 'they', 'been',
            'said', 'each', 'which', 'their', 'time', 'would', 'there',
            'could', 'other', 'more', 'very', 'what', 'know', 'just',
            'first', 'into', 'over', 'think', 'also', 'your', 'work',
            'life', 'only', 'can', 'still', 'should', 'after', 'being',
            'now', 'made', 'before', 'here', 'through', 'when', 'where'
        ]);
        
        const filtered = words.filter(word => !stopWords.has(word));
        
        // Count frequency
        const frequency = {};
        filtered.forEach(word => {
            frequency[word] = (frequency[word] || 0) + 1;
        });
        
        // Return top keywords
        return Object.entries(frequency)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([word]) => word);
    }

    // Update topic tracking
    updateTopics(keywords) {
        keywords.forEach(keyword => {
            this.topics.set(keyword, (this.topics.get(keyword) || 0) + 1);
        });
    }

    // Update browsing pattern tracking
    updatePatterns(domain, timeOfDay) {
        const key = `${domain}_${Math.floor(timeOfDay / 4)}`; // 4-hour blocks
        this.patterns.set(key, (this.patterns.get(key) || 0) + 1);
    }

    // Get suggested topics based on current interests
    getSuggestedTopics(currentKeywords) {
        const topTopics = Array.from(this.topics.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([topic]) => topic);
        
        // Find topics related to current keywords
        const related = topTopics.filter(topic => 
            currentKeywords.some(keyword => 
                this.calculateSimilarity(topic, keyword) > 0.6
            )
        );
        
        return related.slice(0, 3);
    }

    // Find pages related to current keywords
    findRelatedPages(currentKeywords) {
        return this.browsingData
            .filter(page => {
                const similarity = this.calculatePageSimilarity(currentKeywords, page.keywords);
                return similarity > 0.3;
            })
            .sort((a, b) => {
                const simA = this.calculatePageSimilarity(currentKeywords, a.keywords);
                const simB = this.calculatePageSimilarity(currentKeywords, b.keywords);
                return simB - simA;
            })
            .slice(0, 5);
    }

    // Calculate similarity between two strings
    calculateSimilarity(str1, str2) {
        const longer = str1.length > str2.length ? str1 : str2;
        const shorter = str1.length > str2.length ? str2 : str1;
        
        if (longer.length === 0) return 1.0;
        
        const distance = this.levenshteinDistance(longer, shorter);
        return (longer.length - distance) / longer.length;
    }

    // Calculate similarity between keyword arrays
    calculatePageSimilarity(keywords1, keywords2) {
        const set1 = new Set(keywords1);
        const set2 = new Set(keywords2);
        const intersection = new Set([...set1].filter(x => set2.has(x)));
        const union = new Set([...set1, ...set2]);
        
        return intersection.size / union.size; // Jaccard similarity
    }

    // Levenshtein distance for string similarity
    levenshteinDistance(str1, str2) {
        const matrix = [];
        
        for (let i = 0; i <= str2.length; i++) {
            matrix[i] = [i];
        }
        
        for (let j = 0; j <= str1.length; j++) {
            matrix[0][j] = j;
        }
        
        for (let i = 1; i <= str2.length; i++) {
            for (let j = 1; j <= str1.length; j++) {
                if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1,
                        matrix[i][j - 1] + 1,
                        matrix[i - 1][j] + 1
                    );
                }
            }
        }
        
        return matrix[str2.length][str1.length];
    }

    // Generate browsing insights
    generateInsights() {
        this.insights = [];
        
        // Time-based insights
        const timePatterns = this.analyzeTimePatterns();
        if (timePatterns.length > 0) {
            this.insights.push({
                type: 'time_pattern',
                title: 'Browsing Time Patterns',
                description: timePatterns.join(', '),
                icon: '⏰'
            });
        }
        
        // Topic insights
        const topTopics = Array.from(this.topics.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3);
        
        if (topTopics.length > 0) {
            this.insights.push({
                type: 'top_topics',
                title: 'Your Main Interests',
                description: topTopics.map(([topic, count]) => `${topic} (${count})`).join(', '),
                icon: '🎯'
            });
        }
        
        // Domain diversity
        const domains = new Set(this.browsingData.map(page => page.domain));
        this.insights.push({
            type: 'diversity',
            title: 'Browsing Diversity',
            description: `You've explored ${domains.size} different websites`,
            icon: '🌐'
        });
        
        // Reading patterns
        const avgContentLength = this.browsingData.reduce((sum, page) => sum + page.contentLength, 0) / this.browsingData.length;
        const readingType = avgContentLength > 5000 ? 'deep reader' : 'quick scanner';
        
        this.insights.push({
            type: 'reading_pattern',
            title: 'Reading Style',
            description: `You appear to be a ${readingType} (avg: ${Math.round(avgContentLength)} chars)`,
            icon: '📖'
        });
    }

    // Analyze time-based browsing patterns
    analyzeTimePatterns() {
        const hourCounts = new Array(24).fill(0);
        
        this.browsingData.forEach(page => {
            hourCounts[page.timeOfDay]++;
        });
        
        const patterns = [];
        const maxHour = hourCounts.indexOf(Math.max(...hourCounts));
        
        if (maxHour >= 6 && maxHour <= 11) {
            patterns.push('Morning browsing peak');
        } else if (maxHour >= 12 && maxHour <= 17) {
            patterns.push('Afternoon browsing peak');
        } else if (maxHour >= 18 && maxHour <= 23) {
            patterns.push('Evening browsing peak');
        } else {
            patterns.push('Night owl browsing');
        }
        
        return patterns;
    }

    // Get current insights
    getInsights() {
        return this.insights;
    }

    // Get browsing statistics
    getStatistics() {
        const domains = new Set(this.browsingData.map(page => page.domain));
        const totalPages = this.browsingData.length;
        const topDomains = Array.from(
            this.browsingData.reduce((acc, page) => {
                acc.set(page.domain, (acc.get(page.domain) || 0) + 1);
                return acc;
            }, new Map())
        )
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

        return {
            totalPages,
            uniqueDomains: domains.size,
            topDomains,
            topTopics: Array.from(this.topics.entries())
                .sort((a, b) => b[1] - a[1])
                .slice(0, 10),
            insights: this.insights
        };
    }

    // Export data for backup/analysis
    exportData() {
        return {
            browsingData: this.browsingData,
            topics: Array.from(this.topics.entries()),
            patterns: Array.from(this.patterns.entries()),
            insights: this.insights,
            exportDate: new Date().toISOString()
        };
    }

    // Import data from backup
    importData(data) {
        this.browsingData = data.browsingData || [];
        this.topics = new Map(data.topics || []);
        this.patterns = new Map(data.patterns || []);
        this.insights = data.insights || [];
    }
}

// Global instance
window.contextAnalyzer = new ContextAnalyzer();

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ContextAnalyzer;
}
