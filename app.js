/**
 * Asistencia 1003 - Web App Logic
 */

// --- CONFIGURATION ---
const API_URL = "https://script.google.com/macros/s/AKfycbxhJgrqdUk-iDpmSWXdYSk-oOsil1Xag5svTLZmXXtmRzE-7K1-miL7eaAv3Jjp4m2Cbw/exec";

// --- STATE ---
let currentView = 'individual';
let isAuthenticated = false;
let studentsData = [];
let today = new Date();

// --- DOM ELEMENTS ---
const mainView = document.getElementById('main-view');
const navButtons = document.querySelectorAll('.nav-btn');
const dateDisplay = document.getElementById('current-date-display');
const toastEl = document.getElementById('toast');
const toastIcon = document.getElementById('toast-icon');
const toastMsg = document.getElementById('toast-message');

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
  updateDateDisplay();
  setupNavigation();
  fetchData();
});

function updateDateDisplay() {
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  let dateStr = today.toLocaleDateString('es-ES', options);
  dateStr = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
  dateDisplay.textContent = dateStr;
}

// --- NAVIGATION ---
function setupNavigation() {
  navButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const view = btn.dataset.view;

      // Check password for protected views
      if ((view === 'registro' || view === 'general') && !isAuthenticated) {
        const pin = prompt('Ingrese el PIN de acceso numérico:');
        if (pin === '9584') {
          isAuthenticated = true;
          showToast('Acceso concedido', 'success');
        } else {
          showToast('PIN incorrecto. Acceso denegado.', 'error');
          return; // Stop navigation
        }
      }

      // Update active state
      navButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Change view
      currentView = view;
      renderCurrentView();
    });
  });
}

// --- API FETCHING ---
async function fetchData() {
  try {
    mainView.innerHTML = `
      <div class="loader-container">
        <div class="spinner"></div>
        <p>Cargando lista de estudiantes...</p>
      </div>
    `;

    // El GET puede tardar unos segundos
    const response = await fetch(API_URL);
    const result = await response.json();

    if (result.success) {
      studentsData = result.data;
      renderCurrentView();
    } else {
      showToast('Error cargando datos: ' + result.error, 'error');
      mainView.innerHTML = `<div class="empty-state"><i class="ph ph-warning-circle"></i> Error al cargar. Recarga la página.</div>`;
    }
  } catch (error) {
    console.error(error);
    showToast('Error de conexión', 'error');
    mainView.innerHTML = `<div class="empty-state"><i class="ph ph-wifi-x"></i> Sin conexión. Revisa el internet.</div>`;
  }
}

// --- RENDER LOGIC ---
function renderCurrentView() {
  if (studentsData.length === 0) {
    mainView.innerHTML = `<div class="empty-state"><i class="ph ph-users-three"></i> No hay estudiantes en la lista.</div>`;
    return;
  }

  mainView.style.opacity = '0';

  setTimeout(() => {
    switch (currentView) {
      case 'registro':
        mainView.innerHTML = renderRegistroView();
        setupRegistroListeners();
        break;
      case 'individual':
        mainView.innerHTML = renderIndividualView();
        setupIndividualListeners();
        break;
      case 'general':
        mainView.innerHTML = renderGeneralView();
        break;
    }

    mainView.style.opacity = '1';
  }, 150); // Small transition
}

// --- VIEW 1: REGISTRO RAPIDO ---
function renderRegistroView() {
  let html = `<div class="student-list fade-in">`;

  // Create Date string format DD/MM/YYYY to check against existing faltas
  const todayStr = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;

  studentsData.forEach(student => {
    // Check if absent today
    const yaFalto = student.faltas.includes(todayStr);
    const btnClass = yaFalto ? 'btn-falta success' : 'btn-falta';
    const btnIcon = yaFalto ? 'ph-check-circle' : 'ph-x';
    const btnAction = yaFalto ? 'disabled' : `onclick="marcarFalta(this, '${student.numeroLista}')"`;

    html += `
      <div class="glass-card student-card">
        <div class="student-info">
          <div>
            <div class="student-name">${student.nombre}</div>
            <div class="student-stats"><i class="ph ph-warning-circle"></i> ${student.totalFaltas} inasistencias totales</div>
          </div>
        </div>
        <button class="${btnClass}" ${btnAction}>
          <i class="ph ${btnIcon}"></i>
        </button>
      </div>
    `;
  });

  html += `</div>`;
  return html;
}

function setupRegistroListeners() {
  // Attached directly via onclick for simplicity
}

async function marcarFalta(btn, numeroLista) {
  // Validación de Fin de Semana en Frontend
  const diaSemana = today.getDay(); // 0 = Sunday, 6 = Saturday
  if (diaSemana === 0 || diaSemana === 6) {
    showToast("No se pueden registrar inasistencias los fines de semana.", "error");
    return;
  }

  // Visual Loading state
  btn.classList.add('loading');

  const formattedDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const displayDate = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify({
        action: "marcarFalta",
        numeroLista: numeroLista,
        fecha: formattedDate
      })
    });

    const result = await response.json();

    btn.classList.remove('loading');

    if (result.success) {
      showToast("Inasistencia registrada.", "success");
      // Update local state without fetching all again
      btn.classList.remove('btn-falta');
      btn.classList.add('btn-falta', 'success');
      btn.innerHTML = `<i class="ph ph-check-circle"></i>`;
      btn.onclick = null;

      const st = studentsData.find(s => s.numeroLista == numeroLista);
      if (st) {
        st.faltas.push(displayDate);
        st.totalFaltas += 1;
        // Optionally update the total UI immediately
        const statsEl = btn.parentElement.querySelector('.student-stats');
        statsEl.innerHTML = `<i class="ph ph-warning-circle"></i> ${st.totalFaltas} inasistencias totales`;
      }
    } else {
      showToast(result.message || "Error al registrar.", "error");
    }
  } catch (err) {
    btn.classList.remove('loading');
    showToast("Error de conexión.", "error");
    console.error(err);
  }
}

// --- VIEW 2: INFORME INDIVIDUAL ---
function renderIndividualView() {
  let html = `
    <div class="fade-in">
      <div class="select-wrapper">
        <select id="student-select">
          <option value="" disabled selected>Selecciona un estudiante...</option>
          ${studentsData.map(s => `<option value="${s.numeroLista}">${s.numeroLista} - ${s.nombre}</option>`).join('')}
        </select>
        <i class="ph ph-caret-down"></i>
      </div>
      <div id="individual-report">
        <!-- Rendered via JS event -->
      </div>
    </div>
  `;
  return html;
}

function setupIndividualListeners() {
  const select = document.getElementById('student-select');
  const reportDiv = document.getElementById('individual-report');

  select.addEventListener('change', (e) => {
    const student = studentsData.find(s => s.numeroLista == e.target.value);

    let reportHtml = `
      <div class="glass-card report-card fade-in">
        <h2>${student.nombre}</h2>
        <p class="subtitle">Desempeño actual</p>
        
        <div class="report-stat-big">${student.totalFaltas}</div>
        <p class="subtitle">Faltas acumuladas</p>
        
        ${student.faltas.length > 0 ? `
          <div style="margin-top: 24px;">
            <p style="text-align: left; font-weight: 500;">Historial Fechas:</p>
            <div class="dates-grid">
              ${student.faltas.map(f => `<div class="date-badge"><i class="ph ph-calendar"></i> ${f}</div>`).join('')}
            </div>
          </div>
        ` : `<div style="margin-top:24px; color: #10b981"><i class="ph ph-check-circle"></i> Asistencia perfecta</div>`}
      </div>
    `;

    reportDiv.innerHTML = reportHtml;
  });
}

// --- VIEW 3: INFORME GENERAL ---
function renderGeneralView() {
  // Sort descending
  const sorted = [...studentsData].sort((a, b) => b.totalFaltas - a.totalFaltas);
  const topCritical = sorted.filter(s => s.totalFaltas >= 3).length; // Just an example metric
  const avg = (sorted.reduce((acc, s) => acc + s.totalFaltas, 0) / (sorted.length || 1)).toFixed(1);

  let html = `
    <div class="fade-in">
      <div class="glass-card report-card top-students">
        <h2>General</h2>
        <div style="display: flex; justify-content: space-around; margin-top: 16px;">
          <div>
            <div style="font-size: 2rem; font-weight: 700;">${avg}</div>
            <div class="subtitle">Promedio Faltas</div>
          </div>
          <div>
            <div style="font-size: 2rem; font-weight: 700; color: var(--danger);">${topCritical}</div>
            <div class="subtitle">Estudiantes Críticos</div>
          </div>
        </div>
      </div>
      
      <div class="student-list">
        ${sorted.map((student, index) => {
    const rank = index < 3 ? `rank-${index + 1}` : '';
    return `
            <div class="glass-card student-card ${rank}">
              <div class="student-info">
                <div class="student-number rank-badge">#${index + 1}</div>
                <div>
                  <div class="student-name">${student.nombre}</div>
                  <div class="student-stats">N° de lista: ${student.numeroLista}</div>
                </div>
              </div>
              <div style="font-size: 1.5rem; font-weight: 600; color: ${student.totalFaltas > 0 ? 'var(--danger)' : '#10b981'}">
                ${student.totalFaltas}
              </div>
            </div>
          `;
  }).join('')}
      </div>
    </div>
  `;
  return html;
}

// --- UTILS (TOAST) ---
let toastTimeout;
function showToast(message, type = 'info') {
  toastMsg.textContent = message;

  if (type === 'error') {
    toastIcon.className = "ph ph-warning-circle";
    toastEl.className = "toast show error";
  } else if (type === 'success') {
    toastIcon.className = "ph ph-check-circle";
    toastEl.className = "toast show success";
  } else {
    toastIcon.className = "ph ph-info";
    toastEl.className = "toast show";
  }

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.classList.remove('show');
  }, 3000);
}
// Expand globally for onclick usage
window.marcarFalta = marcarFalta;
