# HemaSense — AI Health Prediction Application

HemaSense is a premium, modern single-page dashboard designed for tracking patient blood metrics (Glucose, Haemoglobin, Cholesterol) and generating instant health remarks using Generative AI (Google Gemini) or an offline expert clinical engine. 

---

## 🌟 Key Features

1. **Full CRUD Operations**: Create, read, update, and delete patient health files seamlessly.
2. **Double-Tier Prediction Architecture**:
   - **Gemini AI Engine**: Utilizes Google's Generative AI to compile personalized, friendly clinical summaries and dietary suggestions based on age and test levels.
   - **Local Clinical Heuristics (Fallback)**: When offline or without an API key, it uses a medical-guideline engine (ADA for Glucose, WHO for Haemoglobin, AHA for Cholesterol) to analyze risks immediately.
3. **Interactive Visual Dashboard**: Incorporates **Chart.js** charts displaying patient health risk distribution and counts of abnormal vital signs.
4. **Strict Data Validations**: Enforces robust backend validation (via Pydantic) and real-time frontend input checks:
   - Date of Birth must be in the past (and within a logical human lifespan of 130 years).
   - Email addresses must follow official RFC 5322 validation formatting.
   - Blood metrics must be valid numeric values falling within healthy/pathological limits.
5. **Obsidian Dark Mode UI**: A gorgeous, glassmorphic medical tool styling incorporating smooth gradients, glowing KPI stats, and dynamic layout scaling.

---

## 🛠️ Technology Stack

- **Backend**: Python 3.8+, **FastAPI** (Fast & asynchronous REST API, auto-docs)
- **Database**: **SQLite** (Persistent, serverless SQL database)
- **ORM**: **SQLAlchemy** (Object Relational Mapping)
- **Data Validation**: **Pydantic v2** & HTML5 standard regex
- **Frontend**: **Vanilla HTML5**, **Vanilla CSS3** (Custom properties, Glassmorphic styling), **Vanilla Javascript** (ES6+, asynchronous fetch API)
- **Visuals & Charts**: **Chart.js** (Responsive canvas charting), **FontAwesome 6** (Icons)

---

## 📁 Project Structure

```text
Task 1/
│
├── backend/
│   ├── __init__.py
│   ├── app.py             # FastAPI App configuration & REST routing
│   ├── database.py        # SQLAlchemy SQLite engine & session management
│   ├── models.py          # SQLAlchemy Database Schema (patients table)
│   ├── schemas.py         # Pydantic schemas for data parsing & validations
│   └── predictor.py       # Clinical evaluation heuristics & Gemini API client
│
├── frontend/
│   ├── index.html         # Main dashboard markup
│   ├── style.css          # Core CSS variables, layout, animations & cards
│   └── app.js             # Form actions, table rendering, alerts & Chart.js logic
│
├── data/
│   └── patients.db        # SQLite Database file (automatically created)
│
├── requirements.txt       # Python backend dependencies
└── README.md              # Setup guide and documentation
```

---

## 🚀 Setup & Execution Guide

Follow these steps to run the application locally on your Windows system:

### 1. Clone or Open Workspace
Ensure the code files are located in your target folder (`OneDrive/Desktop/Task 1` or similar).

### 2. Set Up Virtual Environment (Recommended)
Open **PowerShell** or **Command Prompt** in the project root directory and execute:
```powershell
# Create virtual environment
python -m venv venv

# Activate virtual environment
.\venv\Scripts\Activate
```

### 3. Install Dependencies
Install all required libraries specified in `requirements.txt`:
```powershell
pip install -r requirements.txt
```

### 4. Start the Application
Run the FastAPI web server using **Uvicorn**:
```powershell
uvicorn backend.app:app --reload --host 127.0.0.1 --port 8000
```

Once running, navigate to **`http://127.0.0.1:8000`** in your browser to view the application.

---

## 🛡️ API Endpoints Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| **POST** | `/api/patients` | Create a patient profile (triggers AI assessment) |
| **GET** | `/api/patients` | List all patient profiles (supports `?search=query` parameter) |
| **GET** | `/api/patients/{id}` | Retrieve details of a single patient |
| **PUT** | `/api/patients/{id}` | Update patient profile (re-triggers assessment on change) |
| **DELETE**| `/api/patients/{id}` | Delete a patient profile |
| **GET** | `/api/stats` | Retrieve metrics, risk distributions, and statistics |
| **GET** | `/api/config/key` | Check if the Gemini API key is configured |
| **POST**| `/api/config/key` | Set/update the Gemini API key |

---

## 🧠 AI Integration Config
No API keys are hardcoded in the codebase. To test Gemini predictions:
1. Click **Configure AI Key** in the top-right corner of the web interface.
2. Enter your Gemini API Key and save. The indicator on the bottom-left sidebar will change to **Gemini AI Active** (Green).
3. To reset and fallback to local clinical analysis, clear the key field and click Save.
