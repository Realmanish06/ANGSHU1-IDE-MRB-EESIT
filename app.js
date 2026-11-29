/* Static front-end demo: interaction data stays in this browser so it works on GitHub Pages. */
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const viewTitles = { home: 'Overview', simulator: 'Simulator', assistant: 'IDE assistant', library: 'Components', learn: 'Learning lab', settings: 'Settings' };
let activeProject = localStorage.getItem('anshu1-active-project') || 'Plant Monitor';
let runTimer;
const AI_ENDPOINT = String(window.ANSHU1_API_ENDPOINT || '').trim();
const CHAT_HISTORY_KEY = 'anshu1-copilot-history';

function setView(view) {
  $$('.view').forEach(item => item.classList.toggle('active', item.id === view + '-view'));
  $$('.nav-item').forEach(item => item.classList.toggle('active', item.dataset.view === view));
  $('#breadcrumb').innerHTML = '<span>Workspace</span><i data-lucide="chevron-right"></i><strong>' + viewTitles[view] + '</strong>';
  $('#sidebar').classList.remove('open');
  lucide.createIcons();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showToast(message) {
  $('#toastText').textContent = message;
  $('#toast').classList.add('show');
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 2600);
}

function openModal(id) { $('#' + id).classList.add('open'); }
function closeModals() { $$('.modal-backdrop').forEach(modal => modal.classList.remove('open')); }

function openProject(name) {
  activeProject = name;
  localStorage.setItem('anshu1-active-project', name);
  $('#projectTitle').textContent = name;
  setView('simulator');
  showToast(name + ' opened in simulator');
}

function escapeHTML(value) {
  const div = document.createElement('div');
  div.textContent = value;
  return div.innerHTML;
}

function formatAssistantReply(value) {
  return escapeHTML(value)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

function getChatHistory() {
  try {
    const history = JSON.parse(localStorage.getItem(CHAT_HISTORY_KEY) || '[]');
    return Array.isArray(history) ? history.filter(item => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string').slice(-12) : [];
  } catch {
    return [];
  }
}

function saveChatMessage(role, content) {
  const history = getChatHistory();
  history.push({ role, content, at: Date.now() });
  localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(history.slice(-24)));
}

function restoreChatHistory() {
  const history = getChatHistory();
  if (!history.length) return;

  const thread = $('#chatThread');
  thread.innerHTML = '<div class="message assistant-message"><span class="assistant-orb small"><i data-lucide="sparkles"></i></span><div class="message-content"><p>Welcome back. I kept the recent conversation for this browser. What would you like to build next?</p></div></div>';
  history.forEach(item => addMessage(item.role === 'assistant' ? formatAssistantReply(item.content) : item.content, item.role));
}

function addMessage(text, type) {
  const thread = $('#chatThread');
  const message = document.createElement('div');
  message.className = 'message ' + (type === 'user' ? 'user-message' : 'assistant-message');
  message.innerHTML = type === 'user'
    ? '<div class="message-content"><p>' + escapeHTML(text) + '</p></div><span class="avatar">AS</span>'
    : '<span class="assistant-orb small"><i data-lucide="sparkles"></i></span><div class="message-content"><p>' + text + '</p></div>';
  thread.appendChild(message);
  thread.scrollTop = thread.scrollHeight;
  lucide.createIcons();
}

function addThinking() {
  const thread = $('#chatThread');
  const message = document.createElement('div');
  message.className = 'message assistant-message thinking-message';
  message.id = 'copilotThinking';
  message.innerHTML = '<span class="assistant-orb small"><i data-lucide="sparkles"></i></span><div class="message-content"><span>Copilot is considering your circuit</span><i></i><i></i><i></i></div>';
  thread.appendChild(message);
  thread.scrollTop = thread.scrollHeight;
  lucide.createIcons();
}

function removeThinking() {
  $('#copilotThinking')?.remove();
}

function answerFor(text) {
  const lower = text.toLowerCase();
  if (lower.includes('power') || lower.includes('battery')) return 'For lower power draw, use <strong>deep sleep</strong> between sensor readings, power the DHT22 only while sampling, and avoid keeping Wi-Fi connected. For a 10-minute reporting interval, this circuit can typically run for months on a small Li-ion cell.';
  if (lower.includes('wifi') || lower.includes('connect')) return 'Start by confirming the network is 2.4 GHz, then print <strong>WiFi.status()</strong> and the RSSI after connection. Your ESP32 board has enough power headroom; the next likely cause is credentials or an access-point channel issue.';
  if (lower.includes('circuit') || lower.includes('review')) return 'Your circuit has no conflicts. I would add a <strong>100 nF ceramic decoupling capacitor</strong> close to the DHT22 and use a 4.7 kΩ pull-up on SDA/SCL if the I²C wires become longer than a few centimetres.';
  if (lower.includes('code') || lower.includes('firmware')) return 'I can generate firmware directly from the parts on your board. I would use non-blocking timing with <strong>millis()</strong>, validate DHT reads before rendering, and keep the OLED refresh interval separate from sensor sampling.';
  return 'I can help map pins, check electrical constraints, write firmware, or turn this into a reusable simulator project. Tell me which board or component you want to focus on.';
}

async function requestCopilot(message) {
  if (!AI_ENDPOINT) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch(AI_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        messages: getChatHistory(),
        project: {
          name: activeProject,
          board: 'ESP32 DevKit V1',
          components: ['ESP32 DevKit', 'DHT22', '0.96 OLED', 'LED', '220Ω Resistor']
        }
      })
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || typeof body.content !== 'string') throw new Error(body.error || 'The NVIDIA service did not return a reply.');
    return body.content.trim();
  } finally {
    clearTimeout(timeout);
  }
}

async function sendChat(text) {
  const message = text || $('#chatInput').value.trim();
  if (!message) return;
  addMessage(message, 'user');
  $('#chatInput').value = '';
  saveChatMessage('user', message);
  addThinking();
  try {
    const response = await requestCopilot(message);
    const reply = response || answerFor(message);
    removeThinking();
    addMessage(formatAssistantReply(reply), 'assistant');
    saveChatMessage('assistant', reply);
  } catch {
    removeThinking();
    const fallback = 'I could not reach the hosted NVIDIA Copilot right now. Here is a local engineering suggestion: ' + answerFor(message);
    addMessage(fallback, 'assistant');
    saveChatMessage('assistant', fallback.replace(/<[^>]*>/g, ''));
  }
}

document.addEventListener('DOMContentLoaded', () => {
  lucide.createIcons();
  $('#projectTitle').textContent = activeProject;
  restoreChatHistory();

  $$('[data-view]').forEach(button => button.addEventListener('click', event => {
    const view = event.currentTarget.dataset.view;
    if (view) setView(view);
  }));
  $('#openSidebar').addEventListener('click', () => $('#sidebar').classList.add('open'));
  $('#closeSidebar').addEventListener('click', () => $('#sidebar').classList.remove('open'));

  ['newProject', 'newProjectCard'].forEach(id => $('#' + id).addEventListener('click', () => openModal('projectModal')));
  $$('.open-project').forEach(button => button.addEventListener('click', event => openProject(event.currentTarget.dataset.project)));
  $('#startBuilding').addEventListener('click', () => openModal('projectModal'));
  $$('.prompt-options button, .suggestion-row button').forEach(button => button.addEventListener('click', event => {
    setView('assistant');
    setTimeout(() => void sendChat(event.currentTarget.dataset.prompt), 250);
  }));

  $$('.modal-close, [data-close-modal]').forEach(button => button.addEventListener('click', closeModals));
  $$('.modal-backdrop').forEach(backdrop => backdrop.addEventListener('click', event => {
    if (event.target === backdrop) closeModals();
  }));
  $('#createProject').addEventListener('click', () => {
    const name = $('#newProjectName').value.trim() || 'Untitled IoT Project';
    closeModals();
    openProject(name);
  });

  $$('.open-auth').forEach(button => button.addEventListener('click', () => openModal('authModal')));
  $('#loginButton').addEventListener('click', () => {
    const email = $('#authEmail').value.trim();
    const name = (email.split('@')[0] || 'Anshu').replace(/^./, char => char.toUpperCase());
    $('#userName').textContent = name;
    closeModals();
    showToast('Demo workspace signed in');
  });

  $('#runSimulation').addEventListener('click', () => {
    const led = $('#ledLight');
    const isRunning = !led.classList.contains('on');
    led.classList.toggle('on', isRunning);
    $('#runSimulation').innerHTML = isRunning ? '<i data-lucide="square"></i><span>Stop</span>' : '<i data-lucide="play"></i><span>Run</span>';
    $('#consoleOutput').innerHTML += '<br><span>' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '</span> <b>' + (isRunning ? 'Simulation started' : 'Simulation stopped') + '</b> · LED ' + (isRunning ? 'on' : 'off');
    if (isRunning) {
      clearInterval(runTimer);
      runTimer = setInterval(() => { $('#oledValue').textContent = (24 + Math.random() * 2).toFixed(1) + '°C'; }, 1500);
    } else clearInterval(runTimer);
    lucide.createIcons();
  });
  $('#saveProject').addEventListener('click', () => showToast(activeProject + ' saved locally'));
  $$('.part').forEach(part => part.addEventListener('click', event => {
    $('#addedPart').textContent = event.currentTarget.dataset.part;
    $('#addPop').classList.add('show');
    setTimeout(() => $('#addPop').classList.remove('show'), 1700);
  }));
  $('#componentSearch').addEventListener('input', event => {
    const query = event.target.value.toLowerCase();
    $$('.part').forEach(part => part.style.display = part.textContent.toLowerCase().includes(query) ? 'flex' : 'none');
  });
  $$('.component-cat').forEach(cat => cat.addEventListener('click', event => {
    $$('.component-cat').forEach(item => item.classList.remove('active'));
    event.currentTarget.classList.add('active');
  }));
  $('.clear-console').addEventListener('click', () => { $('#consoleOutput').innerHTML = '<span>11:45:10</span> Console cleared.'; });

  $('#sendChat').addEventListener('click', () => void sendChat());
  $('#chatInput').addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendChat(); }
  });
  $('#newChat').addEventListener('click', () => {
    $('#chatThread').innerHTML = '<div class="message assistant-message"><span class="assistant-orb small"><i data-lucide="sparkles"></i></span><div class="message-content"><p>New conversation started. What would you like to build?</p></div></div>';
    localStorage.removeItem(CHAT_HISTORY_KEY);
    lucide.createIcons();
  });
  $('#sendToSimulator').addEventListener('click', () => { setView('simulator'); showToast('Firmware linked to ' + activeProject); });
  $$('.copy-code').forEach(button => button.addEventListener('click', () => {
    navigator.clipboard?.writeText('#include <DHT.h>\n#include <Adafruit_SSD1306.h>\n#define DHTPIN 4');
    showToast('Code copied to clipboard');
  }));
  $('#clearLocalData').addEventListener('click', () => {
    localStorage.removeItem('anshu1-active-project');
    localStorage.removeItem('anshu1-last-chat');
    localStorage.removeItem(CHAT_HISTORY_KEY);
    showToast('Local demo data cleared');
  });
  document.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openModal('projectModal'); }
    if (event.key === 'Escape') closeModals();
  });
});
