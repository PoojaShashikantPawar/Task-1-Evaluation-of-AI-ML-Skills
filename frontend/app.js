// --- APP CONFIGURATION & STATE ---
const API_BASE_URL = window.location.origin;

const state = {
    patients: [],
    stats: {},
    isEditing: false,
    currentPatientId: null,
    charts: {
        risk: null,
        abnormal: null
    }
};

// --- DOM ELEMENTS ---
const elements = {
    // Navigation
    btnDashboard: document.getElementById('btn-dashboard'),
    btnPatients: document.getElementById('btn-patients'),
    btnSettingsNav: document.getElementById('btn-settings-nav'),
    dashboardView: document.getElementById('dashboard-view'),
    patientsView: document.getElementById('patients-view'),
    pageTitle: document.getElementById('page-title'),
    pageSubtitle: document.getElementById('page-subtitle'),
    
    // Status Bar
    aiStatusDot: document.getElementById('ai-status-dot'),
    aiStatusText: document.getElementById('ai-status-text'),
    
    // Header Actions
    btnConfigKey: document.getElementById('btn-config-key'),
    btnAddPatient: document.getElementById('btn-add-patient'),
    
    // Stats Cards
    statTotalPatients: document.getElementById('stat-total-patients'),
    statAvgGlucose: document.getElementById('stat-avg-glucose'),
    statAvgHb: document.getElementById('stat-avg-hb'),
    statAvgChol: document.getElementById('stat-avg-chol'),
    
    // Search
    searchInput: document.getElementById('search-input'),
    btnClearSearch: document.getElementById('btn-clear-search'),
    
    // Table & Empty State
    patientTableBody: document.getElementById('patient-table-body'),
    emptyState: document.getElementById('empty-state'),
    btnEmptyAdd: document.getElementById('btn-empty-add'),
    
    // Patient Modal
    patientModal: document.getElementById('patient-modal'),
    patientForm: document.getElementById('patient-form'),
    patientIdInput: document.getElementById('patient-id'),
    modalTitle: document.getElementById('modal-title'),
    saveBtnText: document.getElementById('save-btn-text'),
    btnCloseModal: document.getElementById('btn-close-modal'),
    btnCancelModal: document.getElementById('btn-cancel-modal'),
    
    // API Modal
    apiModal: document.getElementById('api-modal'),
    apiForm: document.getElementById('api-form'),
    geminiApiKeyInput: document.getElementById('gemini_api_key'),
    btnToggleKeyVisibility: document.getElementById('btn-toggle-key-visibility'),
    btnCloseApiModal: document.getElementById('btn-close-api-modal'),
    btnCancelApi: document.getElementById('btn-cancel-api'),
    
    // Toast
    toastContainer: document.getElementById('toast-container')
};

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    checkAPIKeyStatus();
    loadDashboardData();
    // Restrict date picker to past dates
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('date_of_birth').setAttribute('max', today);
});

// --- API KEY STATUS ---
async function checkAPIKeyStatus() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/config/key`);
        const data = await response.json();
        
        if (data.configured) {
            elements.aiStatusDot.className = "status-dot active pulsing";
            elements.aiStatusText.innerText = "Gemini AI Active";
            elements.aiStatusDot.style.backgroundColor = "var(--success)";
        } else {
            elements.aiStatusDot.className = "status-dot fallback pulsing";
            elements.aiStatusText.innerText = "Local Engine Active";
            elements.aiStatusDot.style.backgroundColor = "var(--warning)";
        }
    } catch (error) {
        console.error("Error checking API status:", error);
        elements.aiStatusText.innerText = "Connection Error";
        elements.aiStatusDot.style.backgroundColor = "var(--danger)";
    }
}

// --- NAVIGATION & VIEWS ---
function setupEventListeners() {
    // Menu navigation
    elements.btnDashboard.addEventListener('click', (e) => {
        e.preventDefault();
        switchView('dashboard');
    });
    
    elements.btnPatients.addEventListener('click', (e) => {
        e.preventDefault();
        switchView('patients');
    });

    elements.btnSettingsNav.addEventListener('click', (e) => {
        e.preventDefault();
        openApiModal();
    });
    
    // Header Actions
    elements.btnConfigKey.addEventListener('click', openApiModal);
    elements.btnAddPatient.addEventListener('click', () => openPatientModal());
    elements.btnEmptyAdd.addEventListener('click', () => openPatientModal());
    
    // Search
    elements.searchInput.addEventListener('input', handleSearch);
    elements.btnClearSearch.addEventListener('click', clearSearch);
    
    // Modal Close buttons
    elements.btnCloseModal.addEventListener('click', closePatientModal);
    elements.btnCancelModal.addEventListener('click', closePatientModal);
    elements.btnCloseApiModal.addEventListener('click', closeApiModal);
    elements.btnCancelApi.addEventListener('click', closeApiModal);
    
    // Form Submissions
    elements.patientForm.addEventListener('submit', handlePatientFormSubmit);
    elements.apiForm.addEventListener('submit', handleApiFormSubmit);
    
    // Toggle key visibility
    elements.btnToggleKeyVisibility.addEventListener('click', toggleApiKeyVisibility);

    // Form real-time input validations
    setupInputValidations();
}

function switchView(viewName) {
    if (viewName === 'dashboard') {
        elements.btnDashboard.classList.add('active');
        elements.btnPatients.classList.remove('active');
        elements.dashboardView.classList.remove('hidden');
        elements.patientsView.classList.add('hidden');
        elements.pageTitle.innerText = "Dashboard Overview";
        elements.pageSubtitle.innerText = "Track patient blood reports and generate instant clinical remarks using Generative AI.";
        loadDashboardData();
    } else if (viewName === 'patients') {
        elements.btnDashboard.classList.remove('active');
        elements.btnPatients.classList.add('active');
        elements.dashboardView.classList.add('hidden');
        elements.patientsView.classList.remove('hidden');
        elements.pageTitle.innerText = "Patients Database";
        elements.pageSubtitle.innerText = "Manage patient blood reports, search medical remarks, and view detailed diagnostics.";
        loadPatients();
    }
}

// --- DATA FETCHING & RENDERING ---

async function loadDashboardData() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/stats`);
        const stats = await response.json();
        state.stats = stats;
        
        // Populate stats cards
        elements.statTotalPatients.innerText = stats.total_patients;
        elements.statAvgGlucose.innerHTML = `${stats.avg_glucose} <span class="unit">mg/dL</span>`;
        elements.statAvgHb.innerHTML = `${stats.avg_haemoglobin} <span class="unit">g/dL</span>`;
        elements.statAvgChol.innerHTML = `${stats.avg_chol} <span class="unit">mg/dL</span>`;
        
        // Render charts
        renderCharts(stats);
    } catch (error) {
        showToast("Error loading statistics", "Unable to contact backend server.", "error");
    }
}

async function loadPatients(searchQuery = '') {
    try {
        let url = `${API_BASE_URL}/api/patients`;
        if (searchQuery) {
            url += `?search=${encodeURIComponent(searchQuery)}`;
        }
        
        const response = await fetch(url);
        const patients = await response.json();
        state.patients = patients;
        
        renderPatientsTable(patients);
    } catch (error) {
        showToast("Error loading patient database", "Unable to fetch records.", "error");
    }
}

function calculateAge(dobStr) {
    const dob = new Date(dobStr);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
        age--;
    }
    return age;
}

function getGlucoseBadge(val) {
    if (val < 70) return `<span class="metric-badge warning" title="Hypoglycemia (<70 mg/dL)">${val} <i class="fa-solid fa-arrow-down"></i></span>`;
    if (val < 100) return `<span class="metric-badge success" title="Normal fasting (70-99 mg/dL)">${val}</span>`;
    if (val < 126) return `<span class="metric-badge warning" title="Prediabetes (100-125 mg/dL)">${val} <i class="fa-solid fa-minus"></i></span>`;
    return `<span class="metric-badge danger" title="Diabetes Range (>=126 mg/dL)">${val} <i class="fa-solid fa-arrow-up"></i></span>`;
}

function getHaemoglobinBadge(val) {
    if (val < 9.0) return `<span class="metric-badge danger" title="Severe Anemia (<9 g/dL)">${val} <i class="fa-solid fa-arrow-down-long"></i></span>`;
    if (val < 12.0) return `<span class="metric-badge warning" title="Anemia / Low Hb (<12 g/dL)">${val} <i class="fa-solid fa-arrow-down"></i></span>`;
    if (val <= 17.5) return `<span class="metric-badge success" title="Normal Range (12-17.5 g/dL)">${val}</span>`;
    return `<span class="metric-badge warning" title="High Hb (>17.5 g/dL)">${val} <i class="fa-solid fa-arrow-up"></i></span>`;
}

function getCholesterolBadge(val) {
    if (val < 200) return `<span class="metric-badge success" title="Desirable (<200 mg/dL)">${val}</span>`;
    if (val < 240) return `<span class="metric-badge warning" title="Borderline High (200-239 mg/dL)">${val} <i class="fa-solid fa-minus"></i></span>`;
    return `<span class="metric-badge danger" title="High Cholesterol (>=240 mg/dL)">${val} <i class="fa-solid fa-arrow-up"></i></span>`;
}

function formatRemarks(remarksText) {
    if (!remarksText) return `<span class="text-muted">Generating...</span>`;
    
    // Highlight Prefix
    let html = remarksText;
    if (remarksText.startsWith("[Gemini AI]")) {
        html = `<span class="ai-prefix"><i class="fa-solid fa-wand-magic-sparkles"></i> Gemini AI</span>` + remarksText.substring(11);
    } else if (remarksText.startsWith("[Local Clinical Engine]")) {
        html = `<span class="local-prefix"><i class="fa-solid fa-heart-pulse"></i> Local Engine</span>` + remarksText.substring(23);
    }
    
    // Truncation check
    if (html.length > 200) {
        const uniqueId = `rem-${Math.random().toString(36).substr(2, 9)}`;
        return `
            <div class="remarks-content">
                <span id="${uniqueId}-short">${html.substring(0, 180)}...</span>
                <span id="${uniqueId}-full" class="hidden">${html}</span>
                <button onclick="toggleRemarks('${uniqueId}')" class="read-more-btn" id="${uniqueId}-btn">Read More</button>
            </div>
        `;
    }
    
    return `<div class="remarks-content">${html}</div>`;
}

window.toggleRemarks = function(id) {
    const shortEl = document.getElementById(`${id}-short`);
    const fullEl = document.getElementById(`${id}-full`);
    const btnEl = document.getElementById(`${id}-btn`);
    
    if (fullEl.classList.contains('hidden')) {
        fullEl.classList.remove('hidden');
        shortEl.classList.add('hidden');
        btnEl.innerText = "Read Less";
    } else {
        fullEl.classList.add('hidden');
        shortEl.classList.remove('hidden');
        btnEl.innerText = "Read More";
    }
};

function renderPatientsTable(patients) {
    elements.patientTableBody.innerHTML = '';
    
    if (patients.length === 0) {
        elements.emptyState.classList.remove('hidden');
        elements.patientTableBody.parentElement.classList.add('hidden');
        return;
    }
    
    elements.emptyState.classList.add('hidden');
    elements.patientTableBody.parentElement.classList.remove('hidden');
    
    patients.forEach(patient => {
        const row = document.createElement('tr');
        row.id = `patient-row-${patient.id}`;
        
        const age = calculateAge(patient.date_of_birth);
        const dobFormatted = new Date(patient.date_of_birth).toLocaleDateString('en-US', {
            year: 'numeric', month: 'short', day: 'numeric'
        });
        
        row.innerHTML = `
            <td>
                <div class="patient-name-cell">${patient.full_name}</div>
            </td>
            <td>
                <div class="patient-age-cell">${age} years <br><small class="text-muted">${dobFormatted}</small></div>
            </td>
            <td>
                <div class="patient-email-cell">${patient.email}</div>
            </td>
            <td>${getGlucoseBadge(patient.glucose)}</td>
            <td>${getHaemoglobinBadge(patient.haemoglobin)}</td>
            <td>${getCholesterolBadge(patient.cholesterol)}</td>
            <td class="remarks-cell">${formatRemarks(patient.remarks)}</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn edit" onclick="editPatient(${patient.id})" title="Edit Profile"><i class="fa-solid fa-pencil"></i></button>
                    <button class="action-btn delete" onclick="deletePatient(${patient.id})" title="Delete Record"><i class="fa-solid fa-trash"></i></button>
                </div>
            </td>
        `;
        
        elements.patientTableBody.appendChild(row);
    });
}

// --- SEARCH & FILTER ---
let searchTimeout;
function handleSearch(e) {
    const val = e.target.value;
    if (val.length > 0) {
        elements.btnClearSearch.style.display = 'block';
    } else {
        elements.btnClearSearch.style.display = 'none';
    }
    
    // Debounce search requests by 300ms
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        loadPatients(val);
    }, 300);
}

function clearSearch() {
    elements.searchInput.value = '';
    elements.btnClearSearch.style.display = 'none';
    loadPatients();
}

// --- CHARTS CONFIGURATION ---
function renderCharts(stats) {
    // 1. Risk Distribution Chart (Doughnut)
    const riskCtx = document.getElementById('riskChart').getContext('2d');
    
    if (state.charts.risk) {
        state.charts.risk.destroy();
    }
    
    const riskData = [
        stats.risk_distribution["Low Risk"] || 0,
        stats.risk_distribution["Moderate Risk"] || 0,
        stats.risk_distribution["High Risk"] || 0
    ];
    
    state.charts.risk = new Chart(riskCtx, {
        type: 'doughnut',
        data: {
            labels: ['Low Risk', 'Moderate Risk', 'High Risk'],
            datasets: [{
                data: riskData,
                backgroundColor: [
                    'rgba(16, 185, 129, 0.7)',  // success
                    'rgba(245, 158, 11, 0.7)',  // warning
                    'rgba(244, 63, 94, 0.7)'   // danger
                ],
                borderColor: [
                    '#10b981',
                    '#f59e0b',
                    '#f43f5e'
                ],
                borderWidth: 1.5,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#94a3b8',
                        font: { family: 'Outfit', size: 12 },
                        padding: 20
                    }
                }
            },
            cutout: '65%'
        }
    });

    // 2. Abnormal Markers Breakdown Chart (Bar)
    const abnormalCtx = document.getElementById('abnormalChart').getContext('2d');
    
    if (state.charts.abnormal) {
        state.charts.abnormal.destroy();
    }
    
    const abnormalData = [
        stats.abnormal_counts.glucose || 0,
        stats.abnormal_counts.haemoglobin || 0,
        stats.abnormal_counts.cholesterol || 0
    ];
    
    state.charts.abnormal = new Chart(abnormalCtx, {
        type: 'bar',
        data: {
            labels: ['Glucose', 'Haemoglobin', 'Cholesterol'],
            datasets: [{
                label: 'Abnormal Counts',
                data: abnormalData,
                backgroundColor: [
                    'rgba(244, 63, 94, 0.55)',
                    'rgba(245, 158, 11, 0.55)',
                    'rgba(99, 102, 241, 0.55)'
                ],
                borderColor: [
                    '#f43f5e',
                    '#f59e0b',
                    '#6366f1'
                ],
                borderWidth: 1.5,
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#94a3b8', font: { family: 'Plus Jakarta Sans' }, stepSize: 1 },
                    border: { dash: [4, 4] }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: '#94a3b8', font: { family: 'Outfit', size: 12 } }
                }
            }
        }
    });
}

// --- PATIENT MODAL ACTIONS ---
function openPatientModal(patient = null) {
    resetFormErrors();
    elements.patientForm.reset();
    
    if (patient) {
        state.isEditing = true;
        state.currentPatientId = patient.id;
        elements.patientIdInput.value = patient.id;
        elements.modalTitle.innerText = "Edit Patient Profile";
        elements.saveBtnText.innerText = "Save Changes";
        
        // Populate inputs
        document.getElementById('full_name').value = patient.full_name;
        document.getElementById('date_of_birth').value = patient.date_of_birth;
        document.getElementById('email').value = patient.email;
        document.getElementById('glucose').value = patient.glucose;
        document.getElementById('haemoglobin').value = patient.haemoglobin;
        document.getElementById('cholesterol').value = patient.cholesterol;
        
        // Pre-run validation classes
        const inputs = elements.patientForm.querySelectorAll('input:not([type="hidden"])');
        inputs.forEach(input => input.classList.add('valid'));
    } else {
        state.isEditing = false;
        state.currentPatientId = null;
        elements.patientIdInput.value = '';
        elements.modalTitle.innerText = "Add Patient Profile";
        elements.saveBtnText.innerText = "Save Profile";
    }
    
    elements.patientModal.classList.remove('hidden');
}

function closePatientModal() {
    elements.patientModal.classList.add('hidden');
    elements.patientForm.reset();
    resetFormErrors();
}

// Global scope action mappings called from dynamically rendered buttons
window.editPatient = async function(id) {
    try {
        const response = await fetch(`${API_BASE_URL}/api/patients/${id}`);
        const patient = await response.json();
        openPatientModal(patient);
    } catch (error) {
        showToast("Error retrieving details", "Could not fetch patient info.", "error");
    }
};

window.deletePatient = async function(id) {
    if (confirm("Are you sure you want to permanently delete this patient record?")) {
        try {
            const response = await fetch(`${API_BASE_URL}/api/patients/${id}`, {
                method: 'DELETE'
            });
            
            if (response.ok || response.status === 204) {
                showToast("Patient record deleted", "The patient files have been purged successfully.", "success");
                loadPatients(elements.searchInput.value);
                loadDashboardData();
            } else {
                throw new Error("Failed to delete");
            }
        } catch (error) {
            showToast("Failed to delete", "Please try again later.", "error");
        }
    }
};

// --- API MODAL ACTIONS ---
function openApiModal() {
    // Check key status first to pre-fill
    elements.geminiApiKeyInput.value = '';
    elements.apiModal.classList.remove('hidden');
}

function closeApiModal() {
    elements.apiModal.classList.add('hidden');
}

function toggleApiKeyVisibility() {
    const type = elements.geminiApiKeyInput.getAttribute('type') === 'password' ? 'text' : 'password';
    elements.geminiApiKeyInput.setAttribute('type', type);
    elements.btnToggleKeyVisibility.querySelector('i').classList.toggle('fa-eye');
    elements.btnToggleKeyVisibility.querySelector('i').classList.toggle('fa-eye-slash');
}

// --- CLINICAL DATA INPUT VALIDATIONS ---
const validationRules = {
    full_name: (val) => {
        if (!val.trim()) return "Full name is required.";
        if (val.trim().length < 2) return "Name must be at least 2 characters.";
        return "";
    },
    date_of_birth: (val) => {
        if (!val) return "Date of birth is required.";
        const selectedDate = new Date(val);
        const today = new Date();
        if (selectedDate >= today) {
            return "Date of birth must be in the past.";
        }
        const age = today.getFullYear() - selectedDate.getFullYear();
        if (age > 130) {
            return "Invalid birth date (age limit exceeded).";
        }
        return "";
    },
    email: (val) => {
        if (!val.trim()) return "Email address is required.";
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(val)) return "Please enter a valid email format.";
        return "";
    },
    glucose: (val) => {
        const num = parseFloat(val);
        if (isNaN(num)) return "Glucose level must be a numeric value.";
        if (num < 10 || num > 1000) return "Glucose must be between 10 and 1000 mg/dL.";
        return "";
    },
    haemoglobin: (val) => {
        const num = parseFloat(val);
        if (isNaN(num)) return "Haemoglobin level must be a numeric value.";
        if (num < 1 || num > 30) return "Haemoglobin must be between 1 and 30 g/dL.";
        return "";
    },
    cholesterol: (val) => {
        const num = parseFloat(val);
        if (isNaN(num)) return "Cholesterol level must be a numeric value.";
        if (num < 50 || num > 1000) return "Cholesterol must be between 50 and 1000 mg/dL.";
        return "";
    }
};

function setupInputValidations() {
    const inputs = elements.patientForm.querySelectorAll('input:not([type="hidden"])');
    
    inputs.forEach(input => {
        input.addEventListener('input', () => {
            validateInputField(input);
        });
        
        input.addEventListener('blur', () => {
            validateInputField(input);
        });
    });
}

function validateInputField(input) {
    const id = input.id;
    const val = input.value;
    const rule = validationRules[id];
    
    if (rule) {
        const errorMsg = rule(val);
        const errorEl = document.getElementById(`error-${id}`);
        
        if (errorMsg) {
            input.classList.add('invalid');
            input.classList.remove('valid');
            errorEl.innerText = errorMsg;
            return false;
        } else {
            input.classList.remove('invalid');
            input.classList.add('valid');
            errorEl.innerText = '';
            return true;
        }
    }
    return true;
}

function resetFormErrors() {
    const errors = elements.patientForm.querySelectorAll('.error-message');
    errors.forEach(err => err.innerText = '');
    
    const inputs = elements.patientForm.querySelectorAll('input');
    inputs.forEach(input => {
        input.classList.remove('invalid');
        input.classList.remove('valid');
    });
}

// --- FORM SUBMISSIONS ---

async function handlePatientFormSubmit(e) {
    e.preventDefault();
    
    const inputs = elements.patientForm.querySelectorAll('input:not([type="hidden"])');
    let isValid = true;
    
    inputs.forEach(input => {
        const fieldValid = validateInputField(input);
        if (!fieldValid) isValid = false;
    });
    
    if (!isValid) {
        showToast("Validation Error", "Please correct all highlighted fields.", "error");
        return;
    }
    
    // Build Payload
    const payload = {
        full_name: document.getElementById('full_name').value.trim(),
        date_of_birth: document.getElementById('date_of_birth').value,
        email: document.getElementById('email').value.trim(),
        glucose: parseFloat(document.getElementById('glucose').value),
        haemoglobin: parseFloat(document.getElementById('haemoglobin').value),
        cholesterol: parseFloat(document.getElementById('cholesterol').value)
    };
    
    const submitBtn = document.getElementById('btn-save-patient');
    submitBtn.disabled = true;
    elements.saveBtnText.innerText = "Analyzing Report...";
    
    try {
        let response;
        if (state.isEditing) {
            response = await fetch(`${API_BASE_URL}/api/patients/${state.currentPatientId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
        } else {
            response = await fetch(`${API_BASE_URL}/api/patients`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
        }
        
        if (response.ok) {
            const savedPatient = await response.json();
            showToast(
                state.isEditing ? "Profile Updated" : "Analysis Completed", 
                `Successfully processed blood test results for ${savedPatient.full_name}.`, 
                "success"
            );
            closePatientModal();
            loadPatients(elements.searchInput.value);
            loadDashboardData();
        } else {
            const errData = await response.json();
            // Handle validation details if returned by FastAPI
            let msg = errData.detail || "Please check patient values.";
            if (Array.isArray(errData.detail)) {
                msg = errData.detail.map(d => `${d.loc.join('.')}: ${d.msg}`).join(', ');
            }
            showToast("Failed to process", msg, "error");
        }
    } catch (error) {
        showToast("Connection Error", "Could not send report to the server.", "error");
    } finally {
        submitBtn.disabled = false;
        elements.saveBtnText.innerText = state.isEditing ? "Save Changes" : "Save Profile";
    }
}

async function handleApiFormSubmit(e) {
    e.preventDefault();
    const key = elements.geminiApiKeyInput.value.trim();
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/config/key`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ gemini_api_key: key || null })
        });
        
        if (response.ok) {
            showToast(
                "Configuration Saved", 
                key ? "Gemini AI API Key verified and saved." : "Gemini API Key cleared. Local diagnostics fallback enabled.", 
                "info"
            );
            closeApiModal();
            checkAPIKeyStatus();
            // Re-fetch statistics in case it changes comments behavior on new profiles
            loadDashboardData();
        } else {
            showToast("Failed to save key", "Backend returned an error.", "error");
        }
    } catch (error) {
        showToast("Connection Error", "Unable to update settings.", "error");
    }
}

// --- TOAST SYSTEMS ---
function showToast(title, message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let iconClass = 'fa-circle-info';
    if (type === 'success') iconClass = 'fa-circle-check';
    if (type === 'error') iconClass = 'fa-circle-xmark';
    
    toast.innerHTML = `
        <div class="toast-icon"><i class="fa-solid ${iconClass}"></i></div>
        <div class="toast-content">
            <div class="toast-title">${title}</div>
            <div class="toast-message">${message}</div>
        </div>
        <button class="toast-close" onclick="this.parentElement.remove()"><i class="fa-solid fa-xmark"></i></button>
    `;
    
    elements.toastContainer.appendChild(toast);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (toast.parentElement) {
            toast.remove();
        }
    }, 5000);
}
