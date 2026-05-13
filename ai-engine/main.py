from fastapi import FastAPI
from pydantic import BaseModel
from typing import List, Optional
import random
import uuid

app = FastAPI(title="NUGIP AI Engine", version="1.0.0")


class ComplaintInput(BaseModel):
    id: int
    text: str
    category: Optional[str] = None


class ClassificationResponse(BaseModel):
    predicted_department: str
    confidence_score: float
    explanation: dict

class SeverityResponse(BaseModel):
    severity_score: int

class SLARiskResponse(BaseModel):
    sla_risk_probability: float
    sla_risk_flag: bool

class DuplicateCheckResponse(BaseModel):
    is_duplicate: bool
    duplicate_cluster_id: Optional[str] = None

@app.post("/api/ai/classify", response_model=ClassificationResponse)
async def classify_complaint(complaint: ComplaintInput):
    # Simulated ML model
    departments = ["PWD", "Water Board", "Electricity Board", "Sanitation", "Health"]
    return {
        "predicted_department": random.choice(departments),
        "confidence_score": round(random.uniform(0.4, 0.99), 2),
        "explanation": {"keywords": ["road", "pothole", "damage"]}
    }

@app.post("/api/ai/severity", response_model=SeverityResponse)
async def predict_severity(complaint: ComplaintInput):
    # Simulated Severity scoring
    return {
        "severity_score": random.randint(10, 95)
    }

@app.post("/api/ai/sla-risk", response_model=SLARiskResponse)
async def predict_sla_risk(complaint: ComplaintInput):
    # Simulated SLA Risk
    prob = round(random.uniform(0.1, 0.9), 2)
    return {
        "sla_risk_probability": prob,
        "sla_risk_flag": prob > 0.7
    }

@app.post("/api/ai/duplicate-check", response_model=DuplicateCheckResponse)
async def check_duplicate(complaint: ComplaintInput):
    # Simulated Duplicate check
    is_dup = random.choice([True, False, False, False])
    return {
        "is_duplicate": is_dup,
        "duplicate_cluster_id": str(uuid.uuid4()) if is_dup else None
    }

# ─── Officer Performance AI Scoring ──────────────────────────────────────────

class OfficerPerformanceInput(BaseModel):
    officer_id: int
    total_assigned: int
    resolved_in_sla: int
    total_escalations: int
    avg_resolution_hours: float

class OfficerPerformanceResponse(BaseModel):
    officer_id: int
    performance_score: float          # 0-100
    sla_compliance_rate: float        # 0-1
    escalation_ratio: float           # 0-1
    efficiency_rating: str            # Excellent / Good / Average / Poor

@app.post("/api/ai/officer-performance", response_model=OfficerPerformanceResponse)
async def score_officer_performance(data: OfficerPerformanceInput):
    sla_rate = round(data.resolved_in_sla / max(data.total_assigned, 1), 2)
    esc_ratio = round(data.total_escalations / max(data.total_assigned, 1), 2)
    speed_score = max(0, 100 - (data.avg_resolution_hours / 2))  # faster = higher
    score = round((sla_rate * 50) + ((1 - esc_ratio) * 30) + (speed_score * 0.2), 1)
    if score >= 80:
        rating = "Excellent"
    elif score >= 60:
        rating = "Good"
    elif score >= 40:
        rating = "Average"
    else:
        rating = "Poor"
    return {
        "officer_id": data.officer_id,
        "performance_score": min(score, 100),
        "sla_compliance_rate": sla_rate,
        "escalation_ratio": esc_ratio,
        "efficiency_rating": rating
    }

# ─── Policy Bottleneck Detection ─────────────────────────────────────────────

class DepartmentMetrics(BaseModel):
    department_id: int
    department_name: str
    total_pending: int
    avg_pending_days: float
    escalation_count: int
    breach_rate: float               # 0-1; proportion of SLA breaches

class BottleneckResponse(BaseModel):
    department_id: int
    department_name: str
    bottleneck_score: float          # 0-100; higher = worse
    risk_level: str                  # Critical / High / Medium / Low
    intervention_flag: bool
    suggested_action: str

@app.post("/api/ai/bottleneck-detect", response_model=list)
async def detect_policy_bottleneck(departments: List[DepartmentMetrics]):
    results = []
    for dept in departments:
        score = round(
            (dept.breach_rate * 40) +
            (min(dept.avg_pending_days / 30, 1) * 30) +
            (min(dept.escalation_count / 50, 1) * 20) +
            (min(dept.total_pending / 200, 1) * 10),
            1
        )
        if score >= 70:
            risk = "Critical"
            action = "Immediate intervention: assign additional officers and escalate to State Admin."
            flag = True
        elif score >= 50:
            risk = "High"
            action = "Schedule review with Department Head within 48 hours."
            flag = True
        elif score >= 30:
            risk = "Medium"
            action = "Monitor closely. Generate weekly performance report."
            flag = False
        else:
            risk = "Low"
            action = "No immediate action required."
            flag = False
        results.append({
            "department_id": dept.department_id,
            "department_name": dept.department_name,
            "bottleneck_score": score,
            "risk_level": risk,
            "intervention_flag": flag,
            "suggested_action": action
        })
    # Sort by score descending so worst offenders appear first
    results.sort(key=lambda x: x["bottleneck_score"], reverse=True)
    return results

# ─── Citizen Sentiment Intelligence ──────────────────────────────────────────

class SentimentInput(BaseModel):
    text: str
    district_id: Optional[int] = None

class SentimentResponse(BaseModel):
    tone: str              # Urgent / Frustrated / Escalated / Normal
    intensity: float       # 0–1 where 1 = most intense
    district_sentiment_score: Optional[float] = None  # 0–100; higher = worse mood

SENTIMENT_KEYWORDS = {
    "Urgent": ["immediate", "emergency", "danger", "critical", "severe", "life", "death", "accident", "flood", "fire"],
    "Frustrated": ["repeatedly", "no action", "nobody", "ignored", "failed", "useless", "pathetic", "still", "again", "months"],
    "Escalated": ["escalate", "collector", "minister", "court", "media", "complaint", "formal", "authority", "demand"]
}

@app.post("/api/ai/sentiment", response_model=SentimentResponse)
async def analyze_sentiment(data: SentimentInput):
    lower = data.text.lower()
    scores = {tone: sum(1 for kw in kws if kw in lower) for tone, kws in SENTIMENT_KEYWORDS.items()}
    dominant = max(scores, key=scores.get)
    tone = dominant if scores[dominant] > 0 else "Normal"
    intensity = round(min(scores.get(tone, 0) / 5.0, 1.0), 2)
    district_score = round(random.uniform(30, 85), 1) if data.district_id else None
    return {"tone": tone, "intensity": intensity, "district_sentiment_score": district_score}

# ─── Governance Stress Index (GSI) ────────────────────────────────────────────

class DistrictMetrics(BaseModel):
    district_id: int
    district_name: str
    complaint_growth_rate: float   # % growth in complaints vs last period
    sla_breach_rate: float         # 0–1
    escalation_frequency: float    # avg escalations per week
    repeat_complaint_density: float # 0–1; proportion of repeat complaints

class GSIResponse(BaseModel):
    district_id: int
    district_name: str
    gsi_score: float              # 0–100; higher = more stressed
    risk_band: str                # Green / Yellow / Orange / Red
    dominant_factor: str

@app.post("/api/ai/governance-stress-index", response_model=list)
async def calculate_gsi(districts: List[DistrictMetrics]):
    results = []
    for d in districts:
        score = round(
            (min(d.complaint_growth_rate / 100, 1) * 30) +
            (d.sla_breach_rate * 30) +
            (min(d.escalation_frequency / 10, 1) * 20) +
            (d.repeat_complaint_density * 20),
            1
        )
        factors = {
            "Complaint Growth": min(d.complaint_growth_rate / 100, 1) * 30,
            "SLA Breach": d.sla_breach_rate * 30,
            "Escalations": min(d.escalation_frequency / 10, 1) * 20,
            "Repeat Complaints": d.repeat_complaint_density * 20
        }
        dominant = max(factors, key=factors.get)
        if score >= 70:   band = "Red"
        elif score >= 50: band = "Orange"
        elif score >= 30: band = "Yellow"
        else:             band = "Green"
        results.append({"district_id": d.district_id, "district_name": d.district_name,
                         "gsi_score": score, "risk_band": band, "dominant_factor": dominant})
    results.sort(key=lambda x: x["gsi_score"], reverse=True)
    return results

# ─── Governance Early Warning System (GEWS) ───────────────────────────────────

class DistrictTrend(BaseModel):
    district_id: int
    district_name: str
    complaints_last_7d: int
    complaints_prev_7d: int
    top_category: Optional[str] = None

class EarlyWarningResponse(BaseModel):
    district_id: int
    district_name: str
    risk_probability: float     # 0–1
    risk_level: str             # Low / Medium / High / Critical
    predicted_issue: str
    recommended_action: str

@app.post("/api/ai/early-warning", response_model=list)
async def early_warning_system(trends: List[DistrictTrend]):
    results = []
    for t in trends:
        prev = max(t.complaints_prev_7d, 1)
        growth = (t.complaints_last_7d - prev) / prev
        prob = round(min(max(growth, 0) * 0.6 + random.uniform(0.05, 0.2), 1.0), 2)
        if prob >= 0.75:   level, action = "Critical", "Immediate deployment of rapid response team."
        elif prob >= 0.55: level, action = "High",     "Alert district administration and increase patrol."
        elif prob >= 0.35: level, action = "Medium",   "Schedule review with department heads."
        else:              level, action = "Low",       "Continue regular monitoring."
        results.append({
            "district_id": t.district_id, "district_name": t.district_name,
            "risk_probability": prob, "risk_level": level,
            "predicted_issue": t.top_category or "General Civic Stress",
            "recommended_action": action
        })
    results.sort(key=lambda x: x["risk_probability"], reverse=True)
    return results

# ─── AI Resolution Recommendation Engine ─────────────────────────────────────

class ResolutionInput(BaseModel):
    complaint_id: int
    category: str
    description: str
    location: Optional[str] = None

class ResolutionRecommendation(BaseModel):
    complaint_id: int
    category: str
    recommended_steps: List[str]
    estimated_resolution_hours: int
    best_officer_strategy: str
    similar_cases_resolved: int

RESOLUTION_PLAYBOOKS = {
    "Roads": {
        "steps": ["Inspect site within 24h", "Deploy road repair crew", "Close pothole using hot-mix asphalt", "Take post-repair photo evidence", "Update status to Resolved"],
        "hours": 48, "strategy": "Field-first: Assign most senior PWD officer in ward"
    },
    "Water Supply": {
        "steps": ["Halt supply and isolate faulty pipe", "Deploy tanker as temporary supply", "Repair/replace pipe", "Flush and test water quality", "Resume supply"],
        "hours": 24, "strategy": "Parallel action: Maintenance + Citizen communication simultaneously"
    },
    "Electricity": {
        "steps": ["Dispatch lineman within 4h", "Isolate faulty transformer/line", "Replace component", "Test load and reconnect", "Log outage time for SLA"],
        "hours": 12, "strategy": "Emergency protocol: Night-shift if outage >6h"
    },
    "Sanitation": {
        "steps": ["Deploy sanitation squad", "Clear waste/blockage", "Disinfect area", "Document with geotagged photos", "Issue advisory to residents"],
        "hours": 36, "strategy": "Volume-based: Batch similar nearby complaints to same crew"
    }
}

@app.post("/api/ai/resolution-recommendation", response_model=ResolutionRecommendation)
async def recommend_resolution(data: ResolutionInput):
    playbook = RESOLUTION_PLAYBOOKS.get(data.category, {
        "steps": ["Review complaint", "Assign to relevant department", "Inspect site", "Resolve and document"],
        "hours": 72, "strategy": "Standard protocol: Department-specific officer assignment"
    })
    return {
        "complaint_id": data.complaint_id,
        "category": data.category,
        "recommended_steps": playbook["steps"],
        "estimated_resolution_hours": playbook["hours"],
        "best_officer_strategy": playbook["strategy"],
        "similar_cases_resolved": random.randint(5, 120)
    }

# ─── Corruption & Anomaly Pattern Detection ───────────────────────────────────

class OfficerAnomalyInput(BaseModel):
    officer_id: int
    officer_name: str
    avg_resolution_days: float
    dept_avg_resolution_days: float
    reassignment_rate: float        # 0–1; how often they reassign cases
    status_update_frequency: float  # avg updates per case (low = suspicious)
    pending_over_10d: int           # cases pending > 10 days

class AnomalyFlagResponse(BaseModel):
    officer_id: int
    officer_name: str
    anomaly_probability: float     # 0–1
    risk_indicator: str            # None / Moderate / Elevated / High
    flag_reason: str
    note: str                      # Disclaimer: statistical only

@app.post("/api/ai/corruption-anomaly", response_model=list)
async def detect_anomaly_patterns(officers: List[OfficerAnomalyInput]):
    results = []
    for o in officers:
        delay_ratio = o.avg_resolution_days / max(o.dept_avg_resolution_days, 1)
        score = round(
            (min(delay_ratio - 1, 1) * 0.35) +
            (o.reassignment_rate * 0.25) +
            (max(1 - o.status_update_frequency / 5, 0) * 0.20) +
            (min(o.pending_over_10d / 20, 1) * 0.20),
            2
        )
        if score >= 0.65:   indicator, reason = "High",     "Significantly above-average delay with high reassignment rate"
        elif score >= 0.45: indicator, reason = "Elevated",  "Above-average delay; low update frequency detected"
        elif score >= 0.25: indicator, reason = "Moderate",  "Minor statistical irregularity; within tolerable range"
        else:               indicator, reason = "None",      "No significant anomaly detected"
        results.append({
            "officer_id": o.officer_id,
            "officer_name": o.officer_name,
            "anomaly_probability": score,
            "risk_indicator": indicator,
            "flag_reason": reason,
            "note": "STATISTICAL ANALYSIS ONLY. This is NOT an accusation. Review required before any administrative action."
        })
    results.sort(key=lambda x: x["anomaly_probability"], reverse=True)
    return results

# ─── Health ───────────────────────────────────────────────────────────────────

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "NUGIP AI Engine",
        "version": "2.0.0",
        "modules": [
            "classify", "severity", "sla-risk", "duplicate-check",
            "officer-performance", "bottleneck-detect", "sentiment",
            "governance-stress-index", "early-warning",
            "resolution-recommendation", "corruption-anomaly"
        ]
    }
