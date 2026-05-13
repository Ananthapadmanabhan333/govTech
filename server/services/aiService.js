const natural = require('natural');
const axios = require('axios');
const { Grievance } = require('../models');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000/api/ai';
// 1. NLP Classifier
let classifier;

// Seed data for training (Mocked for prototype, in real app this loads from DB)
const trainClassifier = () => {
    classifier = new natural.BayesClassifier();

    // Roads
    classifier.addDocument('pothole on the main road', 'Roads');
    classifier.addDocument('road is broken and dangerous', 'Roads');
    classifier.addDocument('traffic signal not working', 'Roads');

    // Water
    classifier.addDocument('water pipe leaking', 'Water Supply');
    classifier.addDocument('no water supply in my house', 'Water Supply');
    classifier.addDocument('dirty water coming from tap', 'Water Supply');

    // Electricity
    classifier.addDocument('street light not working', 'Electricity');
    classifier.addDocument('power cut for 5 hours', 'Electricity');
    classifier.addDocument('transformer sparks fire', 'Electricity');

    classifier.train();
};

// Initialize
trainClassifier();

// 2. Sentiment Analyzer
const analyzer = new natural.SentimentAnalyzer('English', natural.PorterStemmer, 'afinn');
const tokenizer = new natural.WordTokenizer();

const aiService = {
    /**
     * Predicts Category from Description
     */
    classify: async (text) => {
        if (!text) return null;
        const classification = classifier.getClassifications(text);
        // classification is [{ label: 'Roads', value: 0.xxx }, ...]
        if (classification.length > 0) {
            return {
                suggestedCategory: classification[0].label,
                confidence: classification[0].value
            };
        }
        return null;
    },

    /**
     * Analyze Sentiment (-1 to 1)
     */
    analyzeSentiment: (text) => {
        if (!text) return 0;
        const tokens = tokenizer.tokenize(text);
        const score = analyzer.getSentiment(tokens);
        return score; // Returns a number
    },

    /**
     * Calculate Risk Level based on Dept Load
     * Logic: If Dept has > X active tickets, Risk = High
     */
    predictRisk: async (departmentId) => {
        if (!departmentId) return 'Low';

        const activeCount = await Grievance.count({
            where: {
                departmentId,
                status: 'In Progress'
            }
        });

        // Thresholds (Static for MVP)
        if (activeCount > 20) return 'High';
        if (activeCount > 10) return 'Medium';
        return 'Low';
    },

    /**
     * AI Chatbot Logic (Rule-based for MVP)
     */
    chat: async (message, context) => {
        const lowerMsg = message.toLowerCase();
        let response = { text: "I'm sorry, I didn't understand that. I can help with Status, SLAs, or Drafting." };

        // 1. Check Status Intent
        if (lowerMsg.includes('status') || lowerMsg.includes('track')) {
            // Extract ID (e.g., "status of 45")
            const match = lowerMsg.match(/\d+/);
            if (match) {
                const id = match[0];
                const grievance = await Grievance.findByPk(id);
                if (grievance) {
                    if (context.userId && grievance.userId !== context.userId && context.role === 'Citizen') {
                        response.text = `I cannot show details for Grievance #${id} as it belongs to another user.`;
                    } else {
                        response.text = `Grievance #${id} is currently **${grievance.status}**.\nCategory: ${grievance.category}\nAssigned To: ${grievance.assignedTo ? 'Officer' : 'Pending Assignment'}`;
                    }
                } else {
                    response.text = `I couldn't find any grievance with ID #${id}.`;
                }
            } else {
                response.text = "Please provide the Grievance ID. (e.g., 'Status of #12')";
            }
        }
        // 2. SLA Inquiry Intent
        else if (lowerMsg.includes('sla') || lowerMsg.includes('time')) {
            response.text = "Standard SLAs:\n- Emergency: 12-24 Hours\n- Utilities (Water/Power): 24 Hours\n- Roads/Sanitation: 48 Hours\n- General Admin: 72 Hours.";
        }
        // 3. Greeting
        else if (lowerMsg.includes('hi') || lowerMsg.includes('hello')) {
            response.text = `Namaste! I am Sahayak, your AI Governance Assistant. How can I help you today?`;
        }

        return response;
    },

    // --- NEW NUGIP AI MICROSERVICE INTEGRATIONS ---

    getClassification: async (complaintData) => {
        try {
            const response = await axios.post(`${AI_SERVICE_URL}/classify`, complaintData);
            return response.data;
        } catch (error) {
            console.error('AI Classification Error:', error.message);
            return null;
        }
    },

    getSeverity: async (complaintData) => {
        try {
            const response = await axios.post(`${AI_SERVICE_URL}/severity`, complaintData);
            return response.data;
        } catch (error) {
            console.error('AI Severity Error:', error.message);
            return null;
        }
    },

    getSLARisk: async (complaintData) => {
        try {
            const response = await axios.post(`${AI_SERVICE_URL}/sla-risk`, complaintData);
            return response.data;
        } catch (error) {
            console.error('AI SLA Risk Error:', error.message);
            return null;
        }
    },

    checkDuplicate: async (complaintData) => {
        try {
            const response = await axios.post(`${AI_SERVICE_URL}/duplicate-check`, complaintData);
            return response.data;
        } catch (error) {
            console.error('AI Duplicate Check Error:', error.message);
            return null;
        }
    },

    enrichGrievance: async (grievance) => {
        const complaintData = {
            id: grievance.id,
            text: grievance.description,
            category: grievance.category
        };

        try {
            const [classification, severity, slaRisk, duplicate] = await Promise.all([
                aiService.getClassification(complaintData),
                aiService.getSeverity(complaintData),
                aiService.getSLARisk(complaintData),
                aiService.checkDuplicate(complaintData)
            ]);

            const updates = {};

            if (classification) {
                updates.predictedDepartment = classification.predicted_department;
                updates.confidenceScore = classification.confidence_score;
                updates.classificationExplanation = classification.explanation;
            }

            if (severity) {
                updates.severityScore = severity.severity_score;
            }

            if (slaRisk) {
                updates.slaRiskProbability = slaRisk.sla_risk_probability;
                updates.slaRiskFlag = slaRisk.sla_risk_flag;
            }

            if (duplicate) {
                updates.isDuplicate = duplicate.is_duplicate;
                updates.duplicateClusterId = duplicate.duplicate_cluster_id;
            }

            await grievance.update(updates);
            return updates;
        } catch (error) {
            console.error('AI Enrichment Failed:', error);
            return null;
        }
    },

    /**
     * Officer Performance AI Scoring
     * @param {object} metrics - { officer_id, total_assigned, resolved_in_sla, total_escalations, avg_resolution_hours }
     */
    getOfficerPerformance: async (metrics) => {
        try {
            const response = await axios.post(`${AI_SERVICE_URL}/officer-performance`, metrics);
            return response.data;
        } catch (error) {
            console.error('AI Officer Performance Error:', error.message);
            return null;
        }
    },

    /**
     * Policy Bottleneck Detection
     * @param {Array} departments - array of { department_id, department_name, total_pending, avg_pending_days, escalation_count, breach_rate }
     */
    detectBottlenecks: async (departments) => {
        try {
            const response = await axios.post(`${AI_SERVICE_URL}/bottleneck-detect`, departments);
            return response.data;
        } catch (error) {
            console.error('AI Bottleneck Detection Error:', error.message);
            return null;
        }
    },

    // ─── Phase A: New Intelligence Modules ──────────────────────────────────

    /**
     * Citizen Sentiment Intelligence
     * @param {string} text - complaint text
     * @param {number|null} districtId
     */
    getSentimentAnalysis: async (text, districtId = null) => {
        try {
            const response = await axios.post(`${AI_SERVICE_URL}/sentiment`, { text, district_id: districtId });
            return response.data;
        } catch (error) {
            console.error('AI Sentiment Error:', error.message);
            return null;
        }
    },

    /**
     * Governance Stress Index
     * @param {Array} districtMetrics - array of district objects
     */
    getGovernanceStressIndex: async (districtMetrics) => {
        try {
            const response = await axios.post(`${AI_SERVICE_URL}/governance-stress-index`, districtMetrics);
            return response.data;
        } catch (error) {
            console.error('AI GSI Error:', error.message);
            return null;
        }
    },

    /**
     * Governance Early Warning System
     * @param {Array} districtTrends - array of { district_id, district_name, complaints_last_7d, complaints_prev_7d, top_category }
     */
    getEarlyWarning: async (districtTrends) => {
        try {
            const response = await axios.post(`${AI_SERVICE_URL}/early-warning`, districtTrends);
            return response.data;
        } catch (error) {
            console.error('AI GEWS Error:', error.message);
            return null;
        }
    },

    /**
     * Resolution Recommendation Engine
     * @param {object} complaintData - { complaint_id, category, description, location }
     */
    getResolutionRecommendation: async (complaintData) => {
        try {
            const response = await axios.post(`${AI_SERVICE_URL}/resolution-recommendation`, complaintData);
            return response.data;
        } catch (error) {
            console.error('AI Resolution Recommendation Error:', error.message);
            return null;
        }
    },

    /**
     * Corruption & Anomaly Pattern Detection
     * @param {Array} officerMetrics - array of officer objects
     */
    getCorruptionAnomalyFlags: async (officerMetrics) => {
        try {
            const response = await axios.post(`${AI_SERVICE_URL}/corruption-anomaly`, officerMetrics);
            return response.data;
        } catch (error) {
            console.error('AI Corruption Anomaly Error:', error.message);
            return null;
        }
    }
};

module.exports = aiService;
