/* ============================================================
   Theme toggle + Live clock + Add-site + Edit mode
   ============================================================ */

const DAYS   = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

/* ============================================================
   CLOCK
   ============================================================ */
const GREETINGS = {
  dawn:  [ // 05–08
    'SYS.BOOT — REINITIALIZING CORTEX',
    'SIGNAL LOCK ░░▒▓ ACQUIRED',
    '▓▒░ NEURAL SYNC... 04%',
    'WAKE SEQUENCE > INITIATED',
    'ERR: DREAM_STATE.exe TERMINATED',
  ],
  morning: [ // 08–12
    'UPLINK ██░░ STABLE',
    'CHRONO-NODE CALIBRATED',
    'OBJ: SURVIVE THE CYCLE',
    '▒▓ COGNITIVE LOAD: NOMINAL',
    'SECTOR CLEAR — PROCEED',
  ],
  afternoon: [ // 12–18
    'MID-CYCLE ANOMALY DETECTED',
    'ENTROPY: INCREASING ░░▓',
    'TRANSMISSION: HALF-LIFE',
    'CORE TEMP ▓▓▒░ CRITICAL',
    '// TODO: DO NOT CRASH',
  ],
  night: [ // 18–22
    'GRID GOING DARK ▓▒░',
    'SIGNAL DEGRADED — HOLD',
    'CYCLE END PROTOCOL: ACTIVE',
    'MEMORY DUMP IN PROGRESS…',
    'DISCONNECT > Y / N █',
  ],
  latenight: [ // 22–05
    'ERR: REALITY.dll NOT FOUND',
    '░▒▓ VOID MODE ENGAGED ▓▒░',
    'UNAUTHORIZED SESSION DETECTED',
    'SYS.SLEEP OVERRIDE — WHY?',
    '■■■■■■■■■■■■■■■■',
  ],
};

function getGreeting() {
  const h = new Date().getHours();
  const pool =
    h >= 5  && h < 8  ? GREETINGS.dawn      :
    h >= 8  && h < 12 ? GREETINGS.morning   :
    h >= 12 && h < 18 ? GREETINGS.afternoon :
    h >= 18 && h < 22 ? GREETINGS.night     :
                        GREETINGS.latenight;
  return pool[Math.floor(Math.random() * pool.length)];
}

function updateClock() {
  const now      = new Date();
  const clockH   = document.getElementById('clock-h');
  const clockM   = document.getElementById('clock-m');
  const date     = document.getElementById('date');
  const greeting = document.getElementById('greeting');

  if (clockH) clockH.textContent = String(now.getHours()).padStart(2, '0');
  if (clockM) clockM.textContent = String(now.getMinutes()).padStart(2, '0');
  if (date)   date.textContent   = `${DAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`;
  if (greeting) greeting.textContent = getGreeting();
}

updateClock();
const msToNextMinute = (60 - new Date().getSeconds()) * 1000;
setTimeout(() => { updateClock(); setInterval(updateClock, 60_000); }, msToNextMinute);


/* ============================================================
   THEME
   ============================================================ */
const themeBtn          = document.querySelector('[data-theme-toggle]');
const localStorageTheme = localStorage.getItem('theme');
const systemSettingDark = window.matchMedia('(prefers-color-scheme: dark)');
let currentTheme        = localStorageTheme ?? (systemSettingDark.matches ? 'dark' : 'light');

function applyThemeUI(isDark) {
  const label = themeBtn.querySelector('.toggle-label');
  if (label) label.textContent = isDark ? 'Escuro' : 'Claro';
  themeBtn.setAttribute('aria-label', isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro');
}

document.documentElement.setAttribute('data-theme', currentTheme);
applyThemeUI(currentTheme === 'dark');

themeBtn.addEventListener('click', () => {
  const next = currentTheme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', next);
  document.documentElement.setAttribute('data-theme', next);
  applyThemeUI(next === 'dark');
  currentTheme = next;
});


/* ============================================================
   TOAST
   ============================================================ */
let toastTimer = null;

function showToast(msg) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  if (toastTimer) clearTimeout(toastTimer);

  toast.textContent = msg;
  toast.hidden = false;
  toast.classList.remove('toast-exit');
  void toast.offsetWidth; // force reflow so animation re-triggers
  toast.classList.add('toast-enter');

  toastTimer = setTimeout(() => {
    toast.classList.replace('toast-enter', 'toast-exit');
    setTimeout(() => { toast.hidden = true; }, 220);
  }, 2500);
}


/* ============================================================
   DATA LAYER  (single source of truth: localStorage 'siteData')
   ============================================================
   Shape:
   {
     categories: [
       { id: string, name: string, links: [{ id, url, name }] }
     ]
   }
   ============================================================ */

function uid() { return crypto.randomUUID(); }

/** Parse the hardcoded HTML into siteData (runs only on first ever load). */
function parseDOMIntoSiteData() {
  const categories = [];

  document.querySelectorAll('.group').forEach(group => {
    const labelEl = group.querySelector('.group-label');
    if (!labelEl) return;
    const links = [...group.querySelectorAll('.btn')].map(a => ({
      id:   uid(),
      url:  a.href,
      name: a.textContent.trim(),
    }));
    categories.push({ id: uid(), name: labelEl.textContent.trim(), links });
  });

  // Migrate legacy customLinks key if it exists
  try {
    const legacy = JSON.parse(localStorage.getItem('customLinks') || '[]');
    legacy.forEach(({ url, name, category }) => {
      let cat = categories.find(c => c.name === category);
      if (!cat) { cat = { id: uid(), name: category, links: [] }; categories.push(cat); }
      cat.links.push({ id: uid(), url, name });
    });
    localStorage.removeItem('customLinks');
  } catch { /* ignore */ }

  return { categories };
}

function loadSiteData() {
  try {
    const stored = localStorage.getItem('siteData');
    if (stored) return JSON.parse(stored);
  } catch { /* ignore */ }
  return parseDOMIntoSiteData();
}

function saveSiteData() {
  localStorage.setItem('siteData', JSON.stringify(siteData));
}

/** Re-read category/link order from the live DOM and persist. Used after drag-drops. */
function syncFromDOM() {
  siteData.categories = [...grid.querySelectorAll('.group[data-cat-id]')].map(group => ({
    id:    group.dataset.catId,
    name:  group.querySelector('.group-label').textContent.trim(),
    links: [...group.querySelectorAll('.link-item[data-link-id]')].map(item => ({
      id:   item.dataset.linkId,
      url:  item.querySelector('.btn').href,
      name: item.querySelector('.btn').textContent.trim(),
    })),
  }));
  saveSiteData();
}

let siteData  = loadSiteData();
let isEditing = false;


/* ============================================================
   RENDERING
   ============================================================ */
const grid = document.querySelector('.link-grid');

function createLinkItemEl({ id, url, name }, catId) {
  const item = document.createElement('div');
  item.className       = 'link-item';
  item.dataset.linkId  = id;
  item.dataset.catId   = catId;
  item.draggable       = isEditing; // respect current edit state

  const handle = document.createElement('span');
  handle.className = 'drag-handle';
  handle.textContent = '⠿';
  handle.setAttribute('aria-hidden', 'true');
  handle.title = 'Arrastar';

  const a = document.createElement('a');
  a.className   = 'btn';
  a.href        = url;
  a.target      = '_blank';
  a.rel         = 'noopener noreferrer';
  a.textContent = name;

  const del = document.createElement('button');
  del.className        = 'delete-btn';
  del.type             = 'button';
  del.dataset.linkId   = id;
  del.textContent      = '×';
  del.setAttribute('aria-label', `Remover ${name}`);

  item.append(handle, a, del);
  return item;
}

function createGroupEl({ id, name, links }) {
  const section = document.createElement('section');
  section.className    = 'group';
  section.dataset.catId = id;

  // Header
  const header = document.createElement('header');
  header.className = 'group-header';

  const catHandle = document.createElement('span');
  catHandle.className = 'drag-handle cat-drag-handle';
  catHandle.textContent = '⠿';
  catHandle.setAttribute('aria-hidden', 'true');
  catHandle.title = 'Arrastar categoria';

  const label = document.createElement('span');
  label.className   = 'group-label';
  label.textContent = name;

  const rule = document.createElement('span');
  rule.className = 'group-rule';

  const delCat = document.createElement('button');
  delCat.className      = 'delete-btn delete-cat-btn';
  delCat.type           = 'button';
  delCat.dataset.catId  = id;
  delCat.textContent    = '×';
  delCat.setAttribute('aria-label', `Remover categoria ${name}`);

  header.append(catHandle, label, rule, delCat);

  // Links
  const linksDiv = document.createElement('div');
  linksDiv.className    = 'group-links';
  linksDiv.dataset.catId = id;

  links.forEach(link => linksDiv.appendChild(createLinkItemEl(link, id)));

  section.append(header, linksDiv);
  return section;
}

function renderGrid() {
  grid.innerHTML = '';
  siteData.categories.forEach(cat => grid.appendChild(createGroupEl(cat)));
}

renderGrid();


/* ============================================================
   EDIT MODE
   ============================================================ */
const editBtn = document.getElementById('toggle-edit');

function setEditMode(active) {
  if (active) {
    isEditing = true;
    grid.classList.add('is-editing');
    grid.classList.remove('is-editing-exit');
    editBtn.textContent = 'Pronto';
    editBtn.classList.add('is-active');
    editBtn.setAttribute('aria-pressed', 'true');
    grid.querySelectorAll('.link-item').forEach(item => { item.draggable = true; });
  } else {
    isEditing = false; // stop interactions immediately
    editBtn.textContent = 'Editar';
    editBtn.classList.remove('is-active');
    editBtn.setAttribute('aria-pressed', 'false');

    // Play exit animation, then fully remove edit state
    grid.classList.add('is-editing-exit');
    setTimeout(() => {
      grid.classList.remove('is-editing', 'is-editing-exit');
      grid.querySelectorAll('.link-item').forEach(item => { item.draggable = false; });
    }, 180);
  }
}

editBtn.addEventListener('click', () => setEditMode(!isEditing));


/* ============================================================
   GRID EVENTS — delegation
   ============================================================ */
grid.addEventListener('click', e => {
  // Block link navigation in edit mode
  if (isEditing && e.target.closest('.btn')) {
    e.preventDefault();
  }

  if (!isEditing) return;

  const delLink = e.target.closest('.delete-btn:not(.delete-cat-btn)');
  if (delLink?.dataset.linkId) {
    e.stopPropagation();
    deleteLinkById(delLink.dataset.linkId);
    return;
  }

  const delCat = e.target.closest('.delete-cat-btn');
  if (delCat?.dataset.catId) {
    e.stopPropagation();
    deleteCategoryById(delCat.dataset.catId);
  }
});


/* ============================================================
   DELETE OPERATIONS
   ============================================================ */
function animateOut(el, cb) {
  el.style.transition = 'opacity 0.15s ease, transform 0.15s ease';
  el.style.opacity    = '0';
  el.style.transform  = 'scale(0.92)';
  setTimeout(cb, 160);
}

function deleteLinkById(linkId) {
  const item = grid.querySelector(`.link-item[data-link-id="${linkId}"]`);
  if (!item) return;
  animateOut(item, () => {
    item.remove();
    siteData.categories = siteData.categories.map(cat => ({
      ...cat,
      links: cat.links.filter(l => l.id !== linkId),
    }));
    saveSiteData();
  });
}

function deleteCategoryById(catId) {
  const group = grid.querySelector(`.group[data-cat-id="${catId}"]`);
  if (!group) return;
  const cat = siteData.categories.find(c => c.id === catId);
  const n   = cat?.links.length ?? 0;
  if (n > 0 && !confirm(`Remover "${cat.name}" e ${n} link${n !== 1 ? 's' : ''}?`)) return;
  animateOut(group, () => {
    group.remove();
    siteData.categories = siteData.categories.filter(c => c.id !== catId);
    saveSiteData();
  });
}


/* ============================================================
   DRAG & DROP
   ============================================================ */
let dragState = null; // { type: 'link'|'category', el: Element }

function clearDropIndicators() {
  grid.querySelectorAll('.drop-before, .drop-after, .drag-over-links').forEach(el => {
    el.classList.remove('drop-before', 'drop-after', 'drag-over-links');
  });
}

// Category dragging: only activated when user grabs the cat-drag-handle
grid.addEventListener('mousedown', e => {
  if (!isEditing) return;
  const handle = e.target.closest('.cat-drag-handle');
  if (handle) {
    handle.closest('.group').draggable = true;
  }
});

grid.addEventListener('dragstart', e => {
  if (!isEditing) return;

  const linkItem = e.target.closest('.link-item[draggable="true"]');
  if (linkItem) {
    dragState = { type: 'link', el: linkItem };
    linkItem.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.stopPropagation(); // prevent group from also starting drag
    return;
  }

  const group = e.target.closest('.group[draggable="true"]');
  if (group) {
    dragState = { type: 'category', el: group };
    group.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
    return;
  }

  e.preventDefault();
});

grid.addEventListener('dragend', () => {
  if (dragState) {
    dragState.el.classList.remove('is-dragging');
    if (dragState.type === 'category') dragState.el.draggable = false;
    dragState = null;
  }
  clearDropIndicators();
});

grid.addEventListener('dragover', e => {
  if (!isEditing || !dragState) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  clearDropIndicators();

  if (dragState.type === 'link') {
    const targetLink = e.target.closest('.link-item');
    if (targetLink && targetLink !== dragState.el) {
      const { top, height } = targetLink.getBoundingClientRect();
      targetLink.classList.add(e.clientY < top + height / 2 ? 'drop-before' : 'drop-after');
      return;
    }
    const targetLinksDiv = e.target.closest('.group-links');
    if (targetLinksDiv) targetLinksDiv.classList.add('drag-over-links');
    return;
  }

  if (dragState.type === 'category') {
    const targetGroup = e.target.closest('.group');
    if (targetGroup && targetGroup !== dragState.el) {
      const { left, width } = targetGroup.getBoundingClientRect();
      targetGroup.classList.add(e.clientX < left + width / 2 ? 'drop-before' : 'drop-after');
    }
  }
});

grid.addEventListener('dragleave', e => {
  if (!grid.contains(e.relatedTarget)) clearDropIndicators();
});

grid.addEventListener('drop', e => {
  if (!isEditing || !dragState) return;
  e.preventDefault();
  clearDropIndicators();

  if (dragState.type === 'link') {
    const targetLink     = e.target.closest('.link-item');
    const targetLinksDiv = e.target.closest('.group-links');
    if (targetLink && targetLink !== dragState.el) {
      const { top, height } = targetLink.getBoundingClientRect();
      e.clientY < top + height / 2
        ? targetLink.before(dragState.el)
        : targetLink.after(dragState.el);
    } else if (targetLinksDiv) {
      targetLinksDiv.appendChild(dragState.el);
    }
  }

  if (dragState.type === 'category') {
    const targetGroup = e.target.closest('.group');
    if (targetGroup && targetGroup !== dragState.el) {
      const { left, width } = targetGroup.getBoundingClientRect();
      e.clientX < left + width / 2
        ? targetGroup.before(dragState.el)
        : targetGroup.after(dragState.el);
    }
  }

  syncFromDOM();
});


/* ============================================================
   DIALOG — Add site
   ============================================================ */
const dialog      = document.getElementById('add-dialog');
const openBtn     = document.getElementById('open-dialog');
const closeBtn    = document.getElementById('close-dialog');
const addForm     = document.getElementById('add-form');
const urlInput    = document.getElementById('site-url');
const nameInput   = document.getElementById('site-name');
const catSelect   = document.getElementById('site-category');
const newCatField = document.getElementById('new-category-field');
const newCatInput = document.getElementById('new-category-name');

function showError(id, visible) { document.getElementById(id).hidden = !visible; }
function clearErrors() {
  ['url-error', 'name-error', 'cat-error', 'newcat-error'].forEach(id => showError(id, false));
}

function populateCategories() {
  const placeholder = catSelect.options[0];
  const newOpt      = catSelect.options[catSelect.options.length - 1];
  catSelect.innerHTML = '';
  catSelect.appendChild(placeholder);
  siteData.categories.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat.name;
    opt.textContent = cat.name;
    catSelect.appendChild(opt);
  });
  catSelect.appendChild(newOpt);
}

urlInput.addEventListener('blur', () => {
  if (!urlInput.value || nameInput.value) return;
  try {
    const host = new URL(urlInput.value).hostname.replace(/^www\./, '');
    const base = host.split('.')[0];
    nameInput.value = base.charAt(0).toUpperCase() + base.slice(1);
  } catch { /* ignore */ }
});

catSelect.addEventListener('change', () => {
  newCatField.hidden = catSelect.value !== '__new__';
  if (!newCatField.hidden) newCatInput.focus();
});

openBtn.addEventListener('click', () => {
  clearErrors();
  addForm.reset();
  newCatField.hidden = true;
  populateCategories();
  dialog.showModal();
});

closeBtn.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });

addForm.addEventListener('submit', e => {
  e.preventDefault();
  clearErrors();

  const rawUrl   = urlInput.value.trim();
  const name     = nameInput.value.trim();
  const catVal   = catSelect.value;
  const newCat   = newCatInput.value.trim();
  const catName  = catVal === '__new__' ? newCat : catVal;

  let valid = true;
  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
  } catch {
    showError('url-error', true); urlInput.focus(); valid = false;
  }
  if (!name)   { showError('name-error', true); if (valid) { nameInput.focus(); } valid = false; }
  if (!catVal) { showError('cat-error', true);  if (valid) { catSelect.focus(); } valid = false; }
  if (catVal === '__new__' && !newCat) {
    showError('newcat-error', true); if (valid) { newCatInput.focus(); } valid = false;
  }
  if (!valid) return;

  const url  = parsedUrl.href;
  const link = { id: uid(), url, name };

  // Find or create the category in siteData
  let cat = siteData.categories.find(c => c.name === catName);
  if (!cat) {
    cat = { id: uid(), name: catName, links: [] };
    siteData.categories.push(cat);
    // Render new group in DOM
    grid.appendChild(createGroupEl(cat));
  }
  cat.links.push(link);
  saveSiteData();

  // Append link to the existing DOM group
  const groupEl = grid.querySelector(`.group[data-cat-id="${cat.id}"]`);
  const linksDiv = groupEl?.querySelector('.group-links');
  if (linksDiv) {
    const itemEl = createLinkItemEl(link, cat.id);
    itemEl.draggable = isEditing;
    linksDiv.appendChild(itemEl);
  }

  dialog.close();
  showToast('Site adicionado');
});
