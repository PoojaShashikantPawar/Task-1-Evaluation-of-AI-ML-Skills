import os
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import date

from .database import engine, get_db, Base
from .models import Patient
from .schemas import PatientCreate, PatientResponse, PatientUpdate, APIConfig
from .predictor import generate_patient_prediction, calculate_age, get_clinical_assessment, save_api_key, load_api_key

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Health Prediction API",
    description="Backend API for managing patient health records and predicting health risks.",
    version="1.0.0"
)

# Enable CORS for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# CRUD Endpoints

@app.post("/api/patients", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
def create_patient(patient: PatientCreate, db: Session = Depends(get_db)):
    """Create a new patient record and generate health remarks."""
    # Convert schema to dict for predictor
    patient_dict = patient.model_dump()
    
    # Generate Remarks
    try:
        remarks = generate_patient_prediction(patient_dict)
    except Exception as e:
        remarks = f"[Prediction Error] Unable to run prediction logic: {str(e)}"
        
    db_patient = Patient(
        full_name=patient.full_name,
        date_of_birth=patient.date_of_birth,
        email=patient.email,
        glucose=patient.glucose,
        haemoglobin=patient.haemoglobin,
        cholesterol=patient.cholesterol,
        remarks=remarks
    )
    db.add(db_patient)
    db.commit()
    db.refresh(db_patient)
    return db_patient

@app.get("/api/patients", response_model=List[PatientResponse])
def get_patients(search: Optional[str] = None, db: Session = Depends(get_db)):
    """Retrieve all patients, with optional search filter."""
    query = db.query(Patient)
    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            (Patient.full_name.like(search_filter)) | 
            (Patient.email.like(search_filter)) |
            (Patient.remarks.like(search_filter))
        )
    # Return sorted by newest created first
    return query.order_by(Patient.created_at.desc()).all()

@app.get("/api/patients/{patient_id}", response_model=PatientResponse)
def get_patient(patient_id: int, db: Session = Depends(get_db)):
    """Retrieve a single patient record by ID."""
    db_patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not db_patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return db_patient

@app.put("/api/patients/{patient_id}", response_model=PatientResponse)
def update_patient(patient_id: int, patient_update: PatientUpdate, db: Session = Depends(get_db)):
    """Update an existing patient record. Re-generates health remarks if metrics are modified."""
    db_patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not db_patient:
        raise HTTPException(status_code=404, detail="Patient not found")
        
    # Check if metrics or demographic details changed
    metrics_changed = (
        db_patient.glucose != patient_update.glucose or
        db_patient.haemoglobin != patient_update.haemoglobin or
        db_patient.cholesterol != patient_update.cholesterol or
        db_patient.date_of_birth != patient_update.date_of_birth or
        db_patient.full_name != patient_update.full_name
    )
    
    # Update fields
    db_patient.full_name = patient_update.full_name
    db_patient.date_of_birth = patient_update.date_of_birth
    db_patient.email = patient_update.email
    db_patient.glucose = patient_update.glucose
    db_patient.haemoglobin = patient_update.haemoglobin
    db_patient.cholesterol = patient_update.cholesterol
    
    if metrics_changed:
        patient_dict = patient_update.model_dump()
        try:
            db_patient.remarks = generate_patient_prediction(patient_dict)
        except Exception as e:
            db_patient.remarks = f"[Prediction Error] Unable to run prediction logic: {str(e)}"
            
    db.commit()
    db.refresh(db_patient)
    return db_patient

@app.delete("/api/patients/{patient_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_patient(patient_id: int, db: Session = Depends(get_db)):
    """Delete a patient record."""
    db_patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not db_patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    db.delete(db_patient)
    db.commit()
    return None

# Statistics & Dashboard Insights Endpoint

@app.get("/api/stats")
def get_stats(db: Session = Depends(get_db)):
    """Calculate dashboard clinical analytics and health distribution statistics."""
    patients = db.query(Patient).all()
    total = len(patients)
    
    if total == 0:
        return {
            "total_patients": 0,
            "avg_glucose": 0.0,
            "avg_haemoglobin": 0.0,
            "avg_cholesterol": 0.0,
            "risk_distribution": {"Low Risk": 0, "Moderate Risk": 0, "High Risk": 0},
            "abnormal_counts": {"glucose": 0, "haemoglobin": 0, "cholesterol": 0}
        }
        
    avg_glucose = sum(p.glucose for p in patients) / total
    avg_hb = sum(p.haemoglobin for p in patients) / total
    avg_chol = sum(p.cholesterol for p in patients) / total
    
    risk_dist = {"Low Risk": 0, "Moderate Risk": 0, "High Risk": 0}
    abnormal_counts = {"glucose": 0, "haemoglobin": 0, "cholesterol": 0}
    
    for p in patients:
        age = calculate_age(p.date_of_birth)
        assessment = get_clinical_assessment(age, p.glucose, p.haemoglobin, p.cholesterol)
        
        # Aggregate Risk Distribution
        overall = assessment["overall_risk"]
        if "High" in overall:
            risk_dist["High Risk"] += 1
        elif "Moderate" in overall:
            risk_dist["Moderate Risk"] += 1
        else:
            risk_dist["Low Risk"] += 1
            
        # Aggregate Abnormal Counts
        if assessment["glucose"]["color"] != "success":
            abnormal_counts["glucose"] += 1
        if assessment["haemoglobin"]["color"] != "success":
            abnormal_counts["haemoglobin"] += 1
        if assessment["cholesterol"]["color"] != "success":
            abnormal_counts["cholesterol"] += 1
            
    return {
        "total_patients": total,
        "avg_glucose": round(avg_glucose, 1),
        "avg_haemoglobin": round(avg_hb, 1),
        "avg_cholesterol": round(avg_chol, 1),
        "risk_distribution": risk_dist,
        "abnormal_counts": abnormal_counts
    }

# API Configuration Endpoints

@app.get("/api/config/key")
def check_key():
    """Check if the Gemini API Key is configured."""
    key = load_api_key()
    return {"configured": len(key) > 0}

@app.post("/api/config/key")
def update_key(config: APIConfig):
    """Set or remove the Gemini API Key."""
    save_api_key(config.gemini_api_key or "")
    return {"message": "API key updated successfully", "configured": len(config.gemini_api_key or "") > 0}

# Serve Frontend static files

FRONTEND_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend")

@app.get("/")
def read_root():
    """Serve the index.html landing page."""
    index_path = os.path.join(FRONTEND_DIR, "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
    return {"message": "Health Prediction API is running. Frontend directory index.html not found."}

# Mount static files (style.css, app.js, etc.)
if os.path.exists(FRONTEND_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIR), name="frontend")
