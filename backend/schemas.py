from pydantic import BaseModel, EmailStr, Field, field_validator
from datetime import date, datetime
from typing import Optional

class PatientBase(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=100, description="Full Name of the patient")
    date_of_birth: date = Field(..., description="Date of birth (YYYY-MM-DD)")
    email: EmailStr = Field(..., description="Patient email address")
    glucose: float = Field(..., gt=0, description="Fasting Glucose level (mg/dL)")
    haemoglobin: float = Field(..., gt=0, description="Haemoglobin level (g/dL)")
    cholesterol: float = Field(..., gt=0, description="Total Cholesterol level (mg/dL)")

    @field_validator('date_of_birth')
    @classmethod
    def validate_dob(cls, v: date) -> date:
        if v >= date.today():
            raise ValueError("Date of birth must be in the past.")
        # Sanity check: patient cannot be more than 130 years old
        if (date.today() - v).days > 130 * 365:
            raise ValueError("Date of birth is invalid (exceeds human lifespan limit).")
        return v

    @field_validator('glucose')
    @classmethod
    def validate_glucose(cls, v: float) -> float:
        if v < 10 or v > 1000:
            raise ValueError("Glucose level must be between 10 and 1000 mg/dL.")
        return v

    @field_validator('haemoglobin')
    @classmethod
    def validate_haemoglobin(cls, v: float) -> float:
        if v < 1 or v > 30:
            raise ValueError("Haemoglobin level must be between 1 and 30 g/dL.")
        return v

    @field_validator('cholesterol')
    @classmethod
    def validate_cholesterol(cls, v: float) -> float:
        if v < 50 or v > 1000:
            raise ValueError("Cholesterol level must be between 50 and 1000 mg/dL.")
        return v

class PatientCreate(PatientBase):
    pass

class PatientUpdate(PatientBase):
    # For updating, we can reuse PatientBase or let some fields be optional.
    # In a typical dashboard, they send all fields during update, so reusing PatientBase is ideal.
    pass

class PatientResponse(PatientBase):
    id: int
    remarks: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

# Simple schema for API config updates (e.g. settings key)
class APIConfig(BaseModel):
    gemini_api_key: Optional[str] = None
