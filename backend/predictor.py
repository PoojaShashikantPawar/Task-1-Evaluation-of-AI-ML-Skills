import os
import json
import datetime
import requests
from typing import Dict, Any

# Path to save configuration (like Gemini API key) locally
CONFIG_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "config.json")

def load_api_key() -> str:
    """Load Gemini API Key from environment or local config file."""
    # Check env var first
    key = os.environ.get("GEMINI_API_KEY", "")
    if key:
        return key
    
    # Check local config file
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, "r") as f:
                data = json.load(f)
                return data.get("gemini_api_key", "")
        except Exception:
            pass
    return ""

def save_api_key(key: str) -> None:
    """Save Gemini API Key to local config file."""
    os.makedirs(os.path.dirname(CONFIG_FILE), exist_ok=True)
    data = {}
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, "r") as f:
                data = json.load(f)
        except Exception:
            pass
    data["gemini_api_key"] = key
    with open(CONFIG_FILE, "w") as f:
        json.dump(data, f)

def calculate_age(dob: datetime.date) -> int:
    """Calculate age from date of birth."""
    today = datetime.date.today()
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))

def get_clinical_assessment(age: int, glucose: float, haemoglobin: float, cholesterol: float) -> Dict[str, Any]:
    """
    Evaluate blood parameters based on medical guidelines:
    - Glucose: American Diabetes Association (ADA)
    - Haemoglobin: World Health Organization (WHO)
    - Cholesterol: American Heart Association (AHA)
    """
    # 1. Glucose Evaluation (Fasting)
    if glucose < 70:
        glucose_status = "Hypoglycemia (Low)"
        glucose_risk = "High Risk of fainting/shocks. Needs immediate sugar intake."
        glucose_color = "warning"
    elif glucose < 100:
        glucose_status = "Normal (Fasting)"
        glucose_risk = "Optimal glucose levels."
        glucose_color = "success"
    elif glucose < 126:
        glucose_status = "Prediabetes"
        glucose_risk = "Moderate Risk. Elevated blood sugar. Consider diet changes."
        glucose_color = "warning"
    else:
        glucose_status = "Diabetes Range"
        glucose_risk = "High Risk. Consult physician for HbA1c testing."
        glucose_color = "danger"

    # 2. Haemoglobin Evaluation
    # Note: Normal range typically 12-16 g/dL for females, 13.5-17.5 g/dL for males.
    # Since sex is not collected, we use a general average threshold of 12.0 - 17.0 g/dL.
    if haemoglobin < 9.0:
        hb_status = "Severe Anemia"
        hb_risk = "Critical. Oxygen transport compromised. Consult doctor immediately."
        hb_color = "danger"
    elif haemoglobin < 12.0:
        hb_status = "Anemia / Low Haemoglobin"
        hb_risk = "Moderate Risk. Iron deficiency likely. Focus on iron-rich diet."
        hb_color = "warning"
    elif haemoglobin <= 17.5:
        hb_status = "Normal"
        hb_risk = "Optimal red blood cell count."
        hb_color = "success"
    else:
        hb_status = "High Haemoglobin (Polycythemia)"
        hb_risk = "Elevated blood viscosity. Monitor hydration and blood pressure."
        hb_color = "warning"

    # 3. Cholesterol Evaluation
    if cholesterol < 200:
        chol_status = "Desirable / Normal"
        chol_risk = "Optimal cardiovascular health."
        chol_color = "success"
    elif cholesterol < 240:
        chol_status = "Borderline High"
        chol_risk = "Moderate Risk. Limit saturated fats and exercise regularly."
        chol_color = "warning"
    else:
        chol_status = "High Cholesterol"
        chol_risk = "High Cardiovascular Risk. Potential plaque build-up. Seek advice."
        chol_color = "danger"

    # Overall health score and main summary
    risk_points = 0
    if glucose_color == "danger": risk_points += 3
    elif glucose_color == "warning": risk_points += 1

    if hb_color == "danger": risk_points += 3
    elif hb_color == "warning": risk_points += 1

    if chol_color == "danger": risk_points += 3
    elif chol_color == "warning": risk_points += 1

    if risk_points >= 5:
        overall_risk = "High Health Risk"
        general_recommendation = "Multiple vital markers (Glucose/Cholesterol/Haemoglobin) are outside optimal limits. Urgent medical consultation and lifestyle intervention are highly recommended."
    elif risk_points >= 2:
        overall_risk = "Moderate Health Risk"
        general_recommendation = "Borderline markers detected. Recommend improving dietary habits, increasing physical activity, and retesting in 3 months."
    else:
        overall_risk = "Low Health Risk"
        general_recommendation = "All vital markers are within normal or healthy ranges. Maintain a balanced diet, stay active, and complete annual check-ups."

    return {
        "glucose": {"status": glucose_status, "risk": glucose_risk, "color": glucose_color},
        "haemoglobin": {"status": hb_status, "risk": hb_risk, "color": hb_color},
        "cholesterol": {"status": chol_status, "risk": chol_risk, "color": chol_color},
        "overall_risk": overall_risk,
        "recommendation": general_recommendation
    }

def generate_local_remarks(patient_name: str, age: int, assessment: Dict[str, Any]) -> str:
    """Generate local clinical analysis text."""
    remarks = (
        f"Health Analysis for {patient_name} (Age {age}):\n"
        f"• Glucose: {assessment['glucose']['status']} — {assessment['glucose']['risk']}\n"
        f"• Haemoglobin: {assessment['haemoglobin']['status']} — {assessment['haemoglobin']['risk']}\n"
        f"• Cholesterol: {assessment['cholesterol']['status']} — {assessment['cholesterol']['risk']}\n"
        f"• Conclusion: {assessment['overall_risk']}. {assessment['recommendation']}"
    )
    return remarks

def generate_patient_prediction(patient_data: Dict[str, Any]) -> str:
    """
    Generate health assessment remarks using Gemini LLM if key exists,
    otherwise falling back to local clinical expert logic.
    """
    full_name = patient_data["full_name"]
    dob = patient_data["date_of_birth"]
    glucose = patient_data["glucose"]
    haemoglobin = patient_data["haemoglobin"]
    cholesterol = patient_data["cholesterol"]
    
    age = calculate_age(dob)
    assessment = get_clinical_assessment(age, glucose, haemoglobin, cholesterol)
    
    api_key = load_api_key()
    if not api_key:
        return "[Local Clinical Engine] " + generate_local_remarks(full_name, age, assessment)
    
    # Attempt to call external Gemini API
    try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={api_key}"
        headers = {"Content-Type": "application/json"}
        prompt = (
            f"You are an AI Medical Assistant. Analyze the following blood test results and provide a concise, "
            f"professional clinical prediction, health summary, and lifestyle suggestions. Keep it brief, "
            f"empathetic, and clear (under 120 words). Do not include any HTML markdown headers (# or ##), but bullet points are fine. "
            f"Format it beautifully.\n\n"
            f"Patient Details:\n"
            f"- Name: {full_name}\n"
            f"- Age: {age} years\n"
            f"- Fasting Glucose: {glucose} mg/dL (Normal: 70-99, Prediabetes: 100-125, Diabetes >= 126)\n"
            f"- Haemoglobin: {haemoglobin} g/dL (Normal: 12.0-17.5)\n"
            f"- Total Cholesterol: {cholesterol} mg/dL (Normal: < 200, Borderline: 200-239, High >= 240)\n\n"
            f"Provide: 1. Risk/Condition Prediction, 2. Summary of abnormal markers (if any), 3. Next steps."
        )
        
        payload = {
            "contents": [{
                "parts": [{"text": prompt}]
            }],
            "generationConfig": {
                "maxOutputTokens": 250,
                "temperature": 0.3
            }
        }
        
        response = requests.post(url, json=payload, headers=headers, timeout=10)
        
        if response.status_code == 200:
            result = response.json()
            # Extract content from response structure
            parts = result.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])
            ai_text = parts[0].get("text", "")
            if ai_text:
                return "[Gemini AI] " + ai_text.strip()
                
        # If API call succeeded but response was invalid, log and use fallback
        return f"[Local Engine + API Error {response.status_code}] " + generate_local_remarks(full_name, age, assessment)
        
    except Exception as e:
        return f"[Local Engine + API Exception] {generate_local_remarks(full_name, age, assessment)}"
