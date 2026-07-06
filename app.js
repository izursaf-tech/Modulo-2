// --- CONFIGURACIÓN & ESTADO GLOBAL ---
let state = {
  prompts: [],
  filteredPrompts: [],
  categories: [],
  activeCategory: 'all',
  searchQuery: '',
  gasUrl: localStorage.getItem('promptly_gas_url') || '',
  isDemoMode: true,
  theme: localStorage.getItem('promptly_theme') || 'dark'
};

// Datos iniciales de prueba (Mock Database) para el modo Demo
const DEFAULT_PROMPTS = [
  {
    id: "demo-1",
    category: "Programación",
    name: "Refactorizador de Código JavaScript",
    prompt: "Actúa como un desarrollador senior experto en refactorización de JavaScript. Analiza el siguiente código y optimízalo buscando limpieza, eficiencia y legibilidad. Explica brevemente los cambios realizados.\n\nCódigo:\n[Inserta tu código aquí]",
    examples: "Entrada: const f = (a) => { return a.filter(x => x > 5); }\n\nSalida:\nconst filterGreaterThanFive = numbers => numbers.filter(n => n > 5);"
  },
  {
    id: "demo-2",
    category: "Redacción",
    name: "Corrector de Estilo Profesional",
    prompt: "Revisa el siguiente texto para corregir faltas de ortografía, mejorar la cohesión gramatical y adaptar el tono a uno profesional, claro y persuasivo. Mantén el mensaje original intacto.\n\nTexto:\n\"[Texto aquí]\"",
    examples: "Entrada: hola queria saber si me podes mandar el presupuesto de ayer\n\nSalida: Estimado/a, me pongo en contacto con usted para solicitarle el envío del presupuesto discutido en el día de ayer."
  },
  {
    id: "demo-3",
    category: "Marketing",
    name: "Creador de Hilos de Twitter (X)",
    prompt: "Crea un hilo de Twitter de 5 posts sobre el tema provisto. Cada post debe tener menos de 280 caracteres. El primer post debe actuar como gancho de atención y utilizar emojis. El último debe incluir una llamada a la acción clara.\n\nTema: [Inserta tema aquí]",
    examples: "Entrada: Técnicas de Gestión del Tiempo\n\nSalida:\n1/ ¿Sientes que el día no te alcanza? La gestión del tiempo no es hacer más cosas, sino hacer las correctas. Hilo corto sobre cómo duplicar tu productividad..."
  },
  {
    id: "demo-4",
    category: "Diseño de Prompts",
    name: "Generador de Prompts en Cadena (Few-shot)",
    prompt: "Ayúdame a estructurar un prompt con la técnica few-shot. Necesito que crees un rol claro, el contexto de la tarea, y proporciones al menos 3 ejemplos estructurados de entrada y salida para que el modelo responda consistentemente.\n\nTarea requerida: [Insertar tarea]",
    examples: "Entrada: Clasificación de reseñas de restaurantes.\n\nSalida: Actúa como clasificador de sentimientos de comida. Ejemplos:\nReseña: Riquísimo todo -> Positiva\nReseña: Tardaron mucho -> Negativa..."
  }
];

// --- DOM ELEMENTS ---
const elements = {
  themeToggle: document.getElementById('theme-toggle'),
  settingsToggle: document.getElementById('settings-toggle'),
  btnNewPrompt: document.getElementById('btn-new-prompt'),
  searchInput: document.getElementById('search-input'),
  categoriesList: document.getElementById('categories-list'),
  promptsGrid: document.getElementById('prompts-grid'),
  emptyState: document.getElementById('empty-state'),
  btnEmptyCreate: document.getElementById('btn-empty-create'),
  loadingSpinner: document.getElementById('loading-spinner'),
  demoBanner: document.getElementById('demo-banner'),
  closeDemoBanner: document.getElementById('close-demo-banner'),
  
  // Modal Prompt
  promptModal: document.getElementById('prompt-modal'),
  promptForm: document.getElementById('prompt-form'),
  promptIdInput: document.getElementById('prompt-id'),
  promptCategoryInput: document.getElementById('prompt-category'),
  promptNameInput: document.getElementById('prompt-name'),
  promptTextInput: document.getElementById('prompt-text'),
  promptExamplesInput: document.getElementById('prompt-examples'),
  modalTitle: document.getElementById('modal-title'),
  categorySuggestions: document.getElementById('category-suggestions'),
  
  // Modal Settings
  settingsModal: document.getElementById('settings-modal'),
  gasUrlInput: document.getElementById('gas-url-input'),
  btnSaveSettings: document.getElementById('btn-save-settings'),
  btnTestConnection: document.getElementById('btn-test-connection'),
  settingsStatus: document.getElementById('settings-status'),
  
  // Modal Delete
  deleteModal: document.getElementById('delete-modal'),
  deletePromptName: document.getElementById('delete-prompt-name'),
  btnConfirmDelete: document.getElementById('btn-confirm-delete'),
  
  // Toast Container
  toastContainer: document.getElementById('toast-container')
};

// Variable para almacenar el ID del prompt a borrar temporalmente
let promptIdToDelete = null;

// --- INICIALIZACIÓN ---
document.addEventListener('DOMContentLoaded', () => {
  setupTheme();
  checkDemoMode();
  setupEventListeners();
  loadData();
});

// --- TEMAS (CLARO / OSCURO) ---
function setupTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  // Sincronizar iconos
  lucide.createIcons();
}

function toggleTheme() {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('promptly_theme', state.theme);
  document.documentElement.setAttribute('data-theme', state.theme);
  showToast(`Tema ${state.theme === 'dark' ? 'Oscuro' : 'Claro'} activado`, 'info');
}

// --- CONFIGURACIÓN DE MODO DEMO ---
function checkDemoMode() {
  if (state.gasUrl && state.gasUrl.trim() !== "") {
    state.isDemoMode = false;
    elements.demoBanner.classList.add('hidden');
  } else {
    state.isDemoMode = true;
    elements.demoBanner.classList.remove('hidden');
    // Inicializar localStorage si está vacío
    if (!localStorage.getItem('promptly_local_data')) {
      localStorage.setItem('promptly_local_data', JSON.stringify(DEFAULT_PROMPTS));
    }
  }
}

// --- EVENT LISTENERS ---
function setupEventListeners() {
  // Theme Toggle
  elements.themeToggle.addEventListener('click', toggleTheme);
  
  // Modals Open/Close
  elements.settingsToggle.addEventListener('click', () => openModal(elements.settingsModal));
  elements.btnNewPrompt.addEventListener('click', () => openPromptModal());
  elements.btnEmptyCreate.addEventListener('click', () => openPromptModal());
  elements.closeDemoBanner.addEventListener('click', () => elements.demoBanner.classList.add('hidden'));
  
  // Close Modals on overlay click or cancel button
  document.querySelectorAll('.modal-overlay, [data-close]').forEach(element => {
    element.addEventListener('click', (e) => {
      if (e.target.classList.contains('modal-overlay') || e.target.hasAttribute('data-close') || e.target.closest('[data-close]')) {
        closeAllModals();
      }
    });
  });
  
  // Forms & Actions
  elements.promptForm.addEventListener('submit', handlePromptFormSubmit);
  elements.btnSaveSettings.addEventListener('click', saveSettings);
  elements.btnTestConnection.addEventListener('click', testGASConnection);
  elements.btnConfirmDelete.addEventListener('click', confirmDeletePrompt);
  
  // Search & Filtering
  elements.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.toLowerCase();
    filterAndRender();
  });
  
  // Category Suggestion Logic
  elements.promptCategoryInput.addEventListener('input', showCategorySuggestions);
  document.addEventListener('click', (e) => {
    if (!elements.promptCategoryInput.contains(e.target) && !elements.categorySuggestions.contains(e.target)) {
      elements.categorySuggestions.classList.add('hidden');
    }
  });
}

// --- MODALS ---
function openModal(modal) {
  modal.classList.add('open');
  // Refresh lucide icons inside modals
  lucide.createIcons();
}

function closeAllModals() {
  document.querySelectorAll('.modal-overlay').forEach(modal => {
    modal.classList.remove('open');
  });
  elements.promptForm.reset();
  elements.promptIdInput.value = '';
  elements.settingsStatus.className = 'settings-status-indicator';
  elements.settingsStatus.innerHTML = '';
}

function openPromptModal(promptData = null) {
  if (promptData) {
    elements.modalTitle.innerText = "Editar Prompt";
    elements.promptIdInput.value = promptData.id;
    elements.promptCategoryInput.value = promptData.category;
    elements.promptNameInput.value = promptData.name;
    elements.promptTextInput.value = promptData.prompt;
    elements.promptExamplesInput.value = promptData.examples;
  } else {
    elements.modalTitle.innerText = "Nuevo Prompt";
    elements.promptIdInput.value = "";
    elements.promptForm.reset();
  }
  openModal(elements.promptModal);
}

// --- CARGA DE DATOS ---
async function loadData() {
  showLoading(true);
  try {
    if (state.isDemoMode) {
      // Cargar de LocalStorage
      const localData = localStorage.getItem('promptly_local_data');
      state.prompts = localData ? JSON.parse(localData) : [];
      processLoadedData();
    } else {
      // Cargar del Web App de Google Apps Script
      // Usamos GET simple
      const response = await fetch(state.gasUrl);
      if (!response.ok) throw new Error("Respuesta de red no válida.");
      const data = await response.json();
      
      if (Array.isArray(data)) {
        state.prompts = data;
      } else if (data && data.success === false) {
        throw new Error(data.message || data.error || "Error desconocido del backend.");
      } else {
        state.prompts = [];
      }
      processLoadedData();
    }
  } catch (error) {
    console.error("Error al cargar los prompts:", error);
    showToast("Error al conectar con la base de datos. Usando modo offline.", "error");
    // Fallback temporal a datos locales en caso de error de red
    const localData = localStorage.getItem('promptly_local_data') || JSON.stringify(DEFAULT_PROMPTS);
    state.prompts = JSON.parse(localData);
    processLoadedData();
  } finally {
    showLoading(false);
  }
}

function processLoadedData() {
  // Extraer categorías únicas
  const allCats = state.prompts.map(p => p.category);
  state.categories = ['all', ...new Set(allCats)].filter(c => c && c.trim() !== "");
  
  renderCategoryChips();
  filterAndRender();
}

// --- FILTRADO Y RENDERIZADO ---
function filterAndRender() {
  // Filtrado
  state.filteredPrompts = state.prompts.filter(prompt => {
    const matchesCategory = state.activeCategory === 'all' || prompt.category === state.activeCategory;
    const matchesSearch = 
      prompt.name.toLowerCase().includes(state.searchQuery) ||
      prompt.prompt.toLowerCase().includes(state.searchQuery) ||
      prompt.category.toLowerCase().includes(state.searchQuery) ||
      (prompt.examples && prompt.examples.toLowerCase().includes(state.searchQuery));
      
    return matchesCategory && matchesSearch;
  });
  
  // Renderizado
  renderPromptsGrid();
}

function renderCategoryChips() {
  elements.categoriesList.innerHTML = '';
  
  state.categories.forEach(cat => {
    const button = document.createElement('button');
    button.className = `chip ${state.activeCategory === cat ? 'active' : ''}`;
    button.innerText = cat === 'all' ? 'Todas' : cat;
    button.dataset.category = cat;
    
    button.addEventListener('click', () => {
      // Cambiar chip activa
      document.querySelectorAll('.categories-container .chip').forEach(c => c.classList.remove('active'));
      button.classList.add('active');
      
      state.activeCategory = cat;
      filterAndRender();
    });
    
    elements.categoriesList.appendChild(button);
  });
}

function renderPromptsGrid() {
  elements.promptsGrid.innerHTML = '';
  
  if (state.filteredPrompts.length === 0) {
    elements.promptsGrid.classList.add('hidden');
    elements.emptyState.classList.remove('hidden');
    return;
  }
  
  elements.emptyState.classList.add('hidden');
  elements.promptsGrid.classList.remove('hidden');
  
  state.filteredPrompts.forEach(prompt => {
    const card = document.createElement('div');
    card.className = 'prompt-card';
    card.dataset.id = prompt.id;
    
    // Truncamiento del prompt original (límite 160 caracteres)
    const rawPromptText = prompt.prompt;
    const needsTruncate = rawPromptText.length > 160;
    
    card.innerHTML = `
      <div class="prompt-card-header">
        <div class="prompt-card-title-area">
          <span class="tag-category">${escapeHtml(prompt.category)}</span>
          <h3 class="prompt-card-title">${escapeHtml(prompt.name)}</h3>
        </div>
        <div class="card-actions">
          <button class="btn-card-action edit-action" title="Editar Prompt">
            <i data-lucide="edit-3"></i>
          </button>
          <button class="btn-card-action delete-action" title="Eliminar Prompt">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </div>
      
      <div class="prompt-card-body">
        <div class="prompt-section">
          <div class="section-label"><i data-lucide="terminal" style="width:12px; height:12px;"></i> Prompt</div>
          <div class="prompt-code-container ${needsTruncate ? '' : 'expanded'}">
            <pre class="prompt-code"><code>${escapeHtml(rawPromptText)}</code></pre>
            ${needsTruncate ? '<div class="prompt-fade-overlay"></div>' : ''}
          </div>
          ${needsTruncate ? `
            <button class="btn-expand-prompt">
              <i data-lucide="chevron-down" style="width:14px; height:14px;"></i> Ver más
            </button>
          ` : ''}
        </div>
        
        ${prompt.examples ? `
          <div class="prompt-section prompt-examples-container">
            <div class="section-label"><i data-lucide="list-checks" style="width:12px; height:12px;"></i> Ejemplos</div>
            <div class="prompt-examples-text">${escapeHtml(prompt.examples)}</div>
          </div>
        ` : ''}
      </div>
      
      <div class="prompt-card-footer">
        <button class="btn-copy-prompt">
          <i data-lucide="copy"></i> Copiar Prompt
        </button>
      </div>
    `;
    
    // Eventos del Prompt
    // Copiar Prompt
    card.querySelector('.btn-copy-prompt').addEventListener('click', (e) => {
      copyToClipboard(prompt.prompt, e.currentTarget);
    });
    
    // Editar
    card.querySelector('.edit-action').addEventListener('click', () => {
      openPromptModal(prompt);
    });
    
    // Borrar
    card.querySelector('.delete-action').addEventListener('click', () => {
      openDeleteConfirmModal(prompt);
    });
    
    // Ver más / menos (Toggle Expandir)
    if (needsTruncate) {
      const expandBtn = card.querySelector('.btn-expand-prompt');
      const codeContainer = card.querySelector('.prompt-code-container');
      expandBtn.addEventListener('click', () => {
        const isExpanded = codeContainer.classList.toggle('expanded');
        if (isExpanded) {
          expandBtn.innerHTML = `<i data-lucide="chevron-up" style="width:14px; height:14px;"></i> Ver menos`;
        } else {
          expandBtn.innerHTML = `<i data-lucide="chevron-down" style="width:14px; height:14px;"></i> Ver más`;
        }
        lucide.createIcons();
      });
    }
    
    elements.promptsGrid.appendChild(card);
  });
  
  lucide.createIcons();
}

// --- CONTROL DE ACCIONES CRUD ---
async function handlePromptFormSubmit(e) {
  e.preventDefault();
  
  const id = elements.promptIdInput.value;
  const category = elements.promptCategoryInput.value.trim();
  const name = elements.promptNameInput.value.trim();
  const prompt = elements.promptTextInput.value;
  const examples = elements.promptExamplesInput.value;
  
  const promptData = { category, name, prompt, examples };
  
  // Agregar o Editar en LocalStorage / API
  showLoading(true);
  try {
    if (state.isDemoMode) {
      let localData = JSON.parse(localStorage.getItem('promptly_local_data') || '[]');
      
      if (id) {
        // Modo Edición
        promptData.id = id;
        localData = localData.map(p => p.id === id ? promptData : p);
        showToast("Prompt actualizado con éxito en modo Demo", "success");
      } else {
        // Modo Creación
        promptData.id = "local-" + Date.now();
        localData.push(promptData);
        showToast("Prompt creado con éxito en modo Demo", "success");
      }
      
      localStorage.setItem('promptly_local_data', JSON.stringify(localData));
      state.prompts = localData;
      processLoadedData();
      closeAllModals();
    } else {
      // Modo Conectado a Google Apps Script
      // Importante: No establecemos la cabecera Content-Type para evitar la solicitud preflight OPTIONS de CORS.
      // GAS procesa el JSON sin preflight.
      const payload = {
        action: id ? 'update' : 'create',
        data: id ? { id, ...promptData } : promptData
      };
      
      const response = await fetch(state.gasUrl, {
        method: 'POST',
        mode: 'cors',
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) throw new Error("Error en la conexión.");
      const result = await response.json();
      
      if (result.success) {
        showToast(result.message || "Guardado exitoso.", "success");
        await loadData(); // Recargar datos frescos del sheet
        closeAllModals();
      } else {
        throw new Error(result.message || "Error al procesar la solicitud en el servidor.");
      }
    }
  } catch (error) {
    console.error("Error al guardar prompt:", error);
    showToast("Error al guardar: " + error.message, "error");
  } finally {
    showLoading(false);
  }
}

function openDeleteConfirmModal(prompt) {
  promptIdToDelete = prompt.id;
  elements.deletePromptName.innerText = prompt.name;
  openModal(elements.deleteModal);
}

async function confirmDeletePrompt() {
  if (!promptIdToDelete) return;
  
  showLoading(true);
  try {
    if (state.isDemoMode) {
      let localData = JSON.parse(localStorage.getItem('promptly_local_data') || '[]');
      localData = localData.filter(p => p.id !== promptIdToDelete);
      
      localStorage.setItem('promptly_local_data', JSON.stringify(localData));
      state.prompts = localData;
      processLoadedData();
      showToast("Prompt eliminado con éxito", "success");
      closeAllModals();
    } else {
      const payload = {
        action: 'delete',
        data: { id: promptIdToDelete }
      };
      
      const response = await fetch(state.gasUrl, {
        method: 'POST',
        mode: 'cors',
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) throw new Error("Error al conectar con la base de datos.");
      const result = await response.json();
      
      if (result.success) {
        showToast(result.message || "Prompt eliminado.", "success");
        await loadData();
        closeAllModals();
      } else {
        throw new Error(result.message || "No se pudo eliminar el prompt.");
      }
    }
  } catch (error) {
    console.error("Error al eliminar prompt:", error);
    showToast("Error al eliminar: " + error.message, "error");
  } finally {
    showLoading(false);
    promptIdToDelete = null;
  }
}

// --- AJUSTES Y CONFIGURACIÓN ---
function saveSettings() {
  const url = elements.gasUrlInput.value.trim();
  
  if (url === "") {
    // Si limpia el campo, restaurar el modo Demo
    state.gasUrl = "";
    localStorage.removeItem('promptly_gas_url');
    checkDemoMode();
    loadData();
    closeAllModals();
    showToast("Configuración limpia. Modo Demo activado.", "info");
  } else {
    // Intentar configurar e inicializar
    state.gasUrl = url;
    localStorage.setItem('promptly_gas_url', url);
    checkDemoMode();
    loadData();
    closeAllModals();
    showToast("Configuración guardada. Conectando...", "success");
  }
}

async function testGASConnection() {
  const url = elements.gasUrlInput.value.trim();
  if (url === "") {
    showSettingsStatus("Por favor, introduce una URL para probar.", "error");
    return;
  }
  
  showSettingsStatus("Probando conexión e inicializando base de datos...", "testing");
  
  try {
    // El backend tiene la acción setup en GET (?action=setup)
    const testUrl = `${url}${url.includes('?') ? '&' : '?'}action=setup`;
    const response = await fetch(testUrl);
    
    if (!response.ok) throw new Error("Error en la conexión. Código de respuesta no exitoso.");
    const data = await response.json();
    
    if (data && data.success) {
      showSettingsStatus(`¡Conexión Exitosa! ${data.message}`, "success");
    } else {
      showSettingsStatus(`Error en el servidor: ${data.message || "Configuración incorrecta."}`, "error");
    }
  } catch (error) {
    console.error("Error al probar la conexión con Apps Script:", error);
    showSettingsStatus("Fallo de conexión. Revisa que la URL sea correcta y que la implementación tenga acceso público ('Cualquiera').", "error");
  }
}

function showSettingsStatus(msg, type) {
  elements.settingsStatus.className = `settings-status-indicator ${type}`;
  
  let iconName = 'info';
  if (type === 'testing') iconName = 'refresh-cw';
  if (type === 'success') iconName = 'check-circle';
  if (type === 'error') iconName = 'alert-triangle';
  
  elements.settingsStatus.innerHTML = `<i data-lucide="${iconName}"></i> <span>${msg}</span>`;
  lucide.createIcons();
}

// --- SUGERENCIAS DE CATEGORÍA (AUTOCOMPLETE) ---
function showCategorySuggestions(e) {
  const query = e.target.value.toLowerCase().trim();
  elements.categorySuggestions.innerHTML = '';
  
  if (!query) {
    elements.categorySuggestions.classList.add('hidden');
    return;
  }
  
  // Filtrar categorías del estado que coincidan con lo ingresado (excluyendo 'all')
  const matchedCategories = state.categories
    .filter(cat => cat !== 'all' && cat.toLowerCase().includes(query));
    
  if (matchedCategories.length === 0) {
    elements.categorySuggestions.classList.add('hidden');
    return;
  }
  
  matchedCategories.forEach(cat => {
    const item = document.createElement('div');
    item.className = 'suggestion-item';
    item.innerText = cat;
    item.addEventListener('click', () => {
      elements.promptCategoryInput.value = cat;
      elements.categorySuggestions.classList.add('hidden');
    });
    elements.categorySuggestions.appendChild(item);
  });
  
  elements.categorySuggestions.classList.remove('hidden');
}

// --- UTILIDADES ---
function showLoading(show) {
  if (show) {
    elements.loadingSpinner.classList.remove('hidden');
  } else {
    elements.loadingSpinner.classList.add('hidden');
  }
}

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let iconName = 'info';
  if (type === 'success') iconName = 'check';
  if (type === 'error') iconName = 'x-circle';
  
  toast.innerHTML = `
    <i data-lucide="${iconName}"></i>
    <div class="toast-message">${escapeHtml(message)}</div>
  `;
  
  elements.toastContainer.appendChild(toast);
  lucide.createIcons();
  
  // Desvanecer y remover después de 3.5 segundos
  setTimeout(() => {
    toast.style.animation = 'slideOut 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards';
    toast.addEventListener('animationend', () => {
      toast.remove();
    });
  }, 3500);
}

async function copyToClipboard(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    
    // Cambiar estado visual del botón
    const originalContent = button.innerHTML;
    button.className = 'btn-copy-prompt copied';
    button.innerHTML = `<i data-lucide="check"></i> ¡Copiado!`;
    lucide.createIcons();
    
    showToast("Prompt copiado al portapapeles.", "success");
    
    // Restaurar botón después de 2 segundos
    setTimeout(() => {
      button.className = 'btn-copy-prompt';
      button.innerHTML = originalContent;
      lucide.createIcons();
    }, 2000);
    
  } catch (err) {
    console.error("No se pudo copiar el texto:", err);
    showToast("Error al copiar al portapapeles.", "error");
  }
}

function escapeHtml(text) {
  if (!text) return '';
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, function(m) { return map[m]; });
}
