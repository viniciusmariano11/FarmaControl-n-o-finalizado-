// ── Guard de sessão ──────────────────────────────────────────────────────────
(function() {
  const raw = sessionStorage.getItem('farmacontrol_usuario');
  if (!raw) {
    window.location.replace('../../auth/auth.html');
    throw new Error('Redirecionando para login');
  }
})();
// ────────────────────────────────────────────────────────────────────────────

'use strict';

const API_BASE = (window.FarmaControlSettings && window.FarmaControlSettings.API_BASE) || 'http://localhost:5000';
const EASE = t => t < 0.5 ? 2*t*t : -1+(4-2*t)*t;

let savedConfigSnapshot = '{}';
let currentConfigState = {};

const VISUAL_KEYS = ['tema', 'densidade_interface', 'cor_destaque', 'animacoes_interface', 'sidebar_recolhida_padrao'];
const DEFAULT_CONFIG = Object.assign({
  tema: 'claro',
  densidade_interface: 'normal',
  cor_destaque: '#4a7c59',
  animacoes_interface: 'true',
  sidebar_recolhida_padrao: 'false'
}, (window.FarmaControlSettings && window.FarmaControlSettings.defaults) || {});

function normalizeConfigValue(value) {
  if (value === true) return 'true';
  if (value === false) return 'false';
  if (value == null) return '';
  return String(value);
}

function stableConfigString(cfg) {
  const ordered = {};
  Object.keys(cfg || {}).sort().forEach(key => { ordered[key] = normalizeConfigValue(cfg[key]); });
  return JSON.stringify(ordered);
}

function collectConfiguracoes() {
  const cfg = {};
  document.querySelectorAll('[data-config-key]').forEach(el => {
    const key = el.dataset.configKey;
    if (!key) return;
    if (el.classList.contains('color-swatch')) {
      if (el.classList.contains('active')) cfg[key] = el.dataset.configValue || '';
      return;
    }
    if (el.type === 'checkbox') {
      cfg[key] = el.checked ? 'true' : 'false';
      return;
    }
    cfg[key] = el.value || '';
  });
  Object.keys(DEFAULT_CONFIG).forEach(key => {
    if (!cfg[key]) cfg[key] = DEFAULT_CONFIG[key];
  });
  return cfg;
}

function markDirtyState() {
  currentConfigState = collectConfiguracoes();
  const dirty = stableConfigString(currentConfigState) !== savedConfigSnapshot;
  const saveBtn = document.getElementById('btn-save-all');
  if (saveBtn) saveBtn.style.display = dirty ? '' : 'none';
}

function markCleanState(cfg) {
  currentConfigState = Object.assign({}, cfg || collectConfiguracoes());
  savedConfigSnapshot = stableConfigString(currentConfigState);
  const saveBtn = document.getElementById('btn-save-all');
  if (saveBtn) saveBtn.style.display = 'none';
}

function applyConfigToFields(cfgs) {
  const merged = Object.assign({}, DEFAULT_CONFIG, cfgs || {});
  document.querySelectorAll('[data-config-key]').forEach(el => {
    const key = el.dataset.configKey;
    if (!key) return;
    const value = normalizeConfigValue(merged[key]);
    if (el.classList.contains('color-swatch')) {
      el.classList.toggle('active', (el.dataset.configValue || '').toLowerCase() === value.toLowerCase());
      return;
    }
    if (el.type === 'checkbox') {
      el.checked = value === 'true' || value === '1' || value === 'sim';
      return;
    }
    el.value = value;
  });
}

function labelForConfig(key, value) {
  const labels = {
    tema: 'Tema', densidade_interface: 'Densidade', cor_destaque: 'Cor de destaque',
    nome_farmacia: 'Nome da farmácia', cnpj: 'CNPJ', crf_responsavel: 'CRF', telefone: 'Telefone', endereco: 'Endereço',
    email_notificacao: 'E-mail para alertas', prazo_vencimento: 'Antecedência de vencimento',
    estoque_minimo_padrao: 'Estoque mínimo padrão', estoque_maximo_padrao: 'Estoque máximo padrão', ponto_reposicao: 'Ponto de reposição',
    metodo_custeio: 'Método de custeio', unidade_medida_padrao: 'Unidade padrão'
  };
  if (value === 'true') value = 'Ativo';
  if (value === 'false') value = 'Inativo';
  return { label: labels[key] || key.replaceAll('_', ' '), value };
}

function renderDynamicPanels(cfgs) {
  const summary = document.getElementById('active-config-summary');
  if (summary) {
    const entries = Object.entries(cfgs || {}).filter(([_, v]) => normalizeConfigValue(v).trim() !== '');
    summary.innerHTML = entries.length ? entries.slice(0, 8).map(([key, value]) => {
      const item = labelForConfig(key, normalizeConfigValue(value));
      return `<div class="summary-row"><span class="summary-label">${item.label}</span><span class="summary-val">${item.value}</span></div>`;
    }).join('') : '<p class="form-hint">Nenhuma configuração ativa.</p>';
  }

  const history = document.getElementById('config-history-list');
  if (history) history.innerHTML = '<p class="form-hint">Histórico ainda não disponível pela API.</p>';

  const status = document.getElementById('system-status-list');
  if (status) status.innerHTML = '<p class="form-hint">Status em tempo real ainda não disponível pela API.</p>';
}

/* ══ CONFIGURAÇÕES — BANCO DE DADOS ══ */
async function loadConfiguracoes() {
  try {
    let cfgs = {};
    // Modo Demonstração (interceptado globalmente)
    const res = await fetch(`${API_BASE}/configuracoes`);

    const result = await res.json();
    if (result.ok) {
      (result.configuracoes || []).forEach(c => { cfgs[c.chave] = normalizeConfigValue(c.valor); });
    }
    applyConfigToFields(cfgs);
    const collected = collectConfiguracoes();
    renderDynamicPanels(cfgs);
    if (window.FarmaControlSettings) {
      window.FarmaControlSettings.saveLocal(collected);
      window.FarmaControlSettings.apply(collected);
      window.FarmaControlSettings.applyUser();
    }
    markCleanState(collected);
  } catch (err) {
    const local = (window.FarmaControlSettings && window.FarmaControlSettings.readLocal()) || {};
    applyConfigToFields(local);
    renderDynamicPanels(local);
    markCleanState(collectConfiguracoes());
    console.error('Erro ao carregar configurações:', err);
  }
}

async function saveConfiguracoes() {
  const cfg = collectConfiguracoes();
  
  // Modo Demonstração (interceptado globalmente)
  const promises = Object.entries(cfg).map(([chave, valor]) => fetch(`${API_BASE}/configuracoes/${chave}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ valor: normalizeConfigValue(valor), descricao: 'Configurações do sistema' }),
  }).then(r => r.json()));
  await Promise.all(promises);

  try {
    await Promise.all(promises);
    if (window.FarmaControlSettings) {
      window.FarmaControlSettings.saveLocal(cfg);
      window.FarmaControlSettings.apply(cfg);
    }
    renderDynamicPanels(cfg);
    markCleanState(cfg);
    toast('Configurações salvas com sucesso!', 'success');
  } catch (err) {
    toast('Erro ao salvar configurações.', 'error');
  }
}

/* ══ SIDEBAR ══ */
function initSidebar() {
  const sb      = document.getElementById('sidebar');
  const overlay = document.getElementById('sb-overlay');
  const btnC    = document.getElementById('btn-collapse');
  const btnM    = document.getElementById('btn-mobile-menu');
  if (!sb) return;

  const isMobile = () => window.innerWidth <= 860;

  /* Restaura estado colapsado no desktop */
  if (!isMobile() && localStorage.getItem('fc_sb') === '1') {
    sb.classList.add('collapsed');
  }

  /* Botão colapsar (desktop) */
  btnC?.addEventListener('click', () => {
    if (isMobile()) return; // no mobile, o botão fecha o drawer
    sb.classList.toggle('collapsed');
    localStorage.setItem('fc_sb', sb.classList.contains('collapsed') ? '1' : '0');
  });

  /* Abre/fecha drawer mobile */
  function openMobile() {
    sb.classList.add('mobile-open');
    overlay?.classList.add('visible');
    document.body.style.overflow = 'hidden';
  }
  function closeMobile() {
    sb.classList.remove('mobile-open');
    overlay?.classList.remove('visible');
    document.body.style.overflow = '';
  }

  btnM?.addEventListener('click', () => {
    if (sb.classList.contains('mobile-open')) {
      closeMobile();
    } else {
      openMobile();
    }
  });

  /* Fecha ao clicar no overlay */
  overlay?.addEventListener('click', closeMobile);

  /* Fecha ao clicar fora (fallback) */
  document.addEventListener('click', e => {
    if (
      isMobile() &&
      sb.classList.contains('mobile-open') &&
      !sb.contains(e.target) &&
      e.target !== btnM &&
      e.target !== overlay
    ) {
      closeMobile();
    }
  });

  /* Limpa estado ao redimensionar */
  window.addEventListener('resize', () => {
    if (!isMobile()) {
      closeMobile();
    } else {
      sb.classList.remove('collapsed');
    }
  });

  /* Itens de nav: fecha drawer mobile ao clicar */
  document.querySelectorAll('.sb-item').forEach(item => {
    item.addEventListener('click', e => {
      if (item.getAttribute('href') && item.getAttribute('href') !== '#') return;
      e.preventDefault();
      document.querySelectorAll('.sb-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      if (isMobile()) closeMobile();
    });
  });
}

/* ══ DATE ══ */
function initDate() {
  const el = document.getElementById('date-label');
  if (!el) return;
  const days   = ['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'];
  const months = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const d = new Date();
  el.textContent = `${days[d.getDay()]}, ${d.getDate()} de ${months[d.getMonth()]} de ${d.getFullYear()}`;
}

/* ══ COUNTERS ══ */
function initCounters() {
  document.querySelectorAll('.kpi-value[data-target]').forEach(el => {
    const target     = +el.dataset.target;
    const isCurrency = el.classList.contains('kpi-currency');
    const isDecimal  = el.classList.contains('kpi-decimal');
    let done = false;

    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !done) {
        done = true; obs.disconnect();
        const t0 = performance.now();
        (function step(now) {
          const p   = Math.min((now - t0) / 900, 1);
          const val = EASE(p) * target;
          if (isCurrency) {
            el.textContent = 'R$ ' + val.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
          } else if (isDecimal) {
            el.textContent = val.toFixed(1);
          } else {
            el.textContent = Math.round(val).toLocaleString('pt-BR');
          }
          if (p < 1) requestAnimationFrame(step);
        })(t0);
      }
    }, { threshold: 0.1 });
    obs.observe(el);
  });
}

/* ══ CATEGORY BARS ANIMATION ══ */
function initCategoryBars() {
  const bars = document.querySelectorAll('.cat-bar');
  const obs  = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const bar = entry.target;
        const row = bar.closest('.cat-row');
        const pct = row?.dataset.pct || '0';
        bar.style.width = pct + '%';
        obs.unobserve(bar);
      }
    });
  }, { threshold: 0.1 });
  bars.forEach(b => obs.observe(b));
}

/* ══ PERIOD SELECTOR ══ */
function initPeriodSelector() {
  document.querySelectorAll('.period-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const period = btn.dataset.period;
      const labels = {
        month:   'Período atual: março 2026',
        quarter: 'Período atual: 1º trimestre 2026',
        year:    'Período atual: 2025–2026'
      };
      const sub = document.getElementById('page-subtitle');
      if (sub) sub.textContent = `Personalize o sistema de acordo com as necessidades da sua farmácia`;
      toast(`Período alterado: ${btn.textContent}`, 'info');
    });
  });
}

/* ══ CHART TABS ══ */
const chartData = {
  saidas:   [62,58,54,68,75,72,70,66,60,65,74,80],
  entradas: [35,40,38,45,50,48,42,38,36,40,45,55],
};
const chartLabels = ['Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez','Jan','Fev','Mar'];
const chartTips   = {
  saidas:   ['3.712','3.480','3.240','4.080','4.500','4.320','4.200','3.960','3.600','3.900','4.417','4.821'],
  entradas: ['2.100','2.400','2.280','2.700','3.000','2.880','2.520','2.280','2.160','2.400','2.700','3.300'],
};

function renderChartMode(mode) {
  const bars = document.querySelectorAll('#mc-bars .mc-bar');
  bars.forEach((bar, i) => {
    const tip = bar.querySelector('.mc-tip');
    if (mode === 'ambos') {
      bar.style.height = chartData.saidas[i] + '%';
      bar.classList.remove('entradas');
      bar.classList.add('saidas');
      if (i === 11) { bar.classList.add('today'); } else { bar.classList.remove('today'); }
      if (tip) tip.textContent = chartTips.saidas[i];
    } else {
      bar.style.height = chartData[mode][i] + '%';
      bar.classList.remove('saidas','entradas','today');
      bar.classList.add(mode);
      if (mode === 'saidas' && i === 11) bar.classList.add('today');
      if (tip) tip.textContent = chartTips[mode][i];
    }
    bar.style.animation = 'none';
    bar.offsetHeight; // reflow
    bar.style.animation = '';
  });
}

function initChartTabs() {
  document.querySelectorAll('.ftab[data-chart]').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.ftab[data-chart]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      renderChartMode(tab.dataset.chart);
    });
  });
}

/* ══ TABLE FILTER ══ */
function initTableFilter() {
  const rows    = [...document.querySelectorAll('#mov-table-body tr')];
  const countEl = document.getElementById('mov-filter-count');
  let activeType  = 'all';
  let searchTerm  = '';

  function applyFilters() {
    let visible = 0;
    rows.forEach(r => {
      const typeOk = activeType === 'all' || r.dataset.type === activeType;
      const nameEl = r.querySelector('.prod-name');
      const nameOk = !searchTerm || (nameEl && nameEl.textContent.toLowerCase().includes(searchTerm));
      const show   = typeOk && nameOk;
      r.style.display = show ? '' : 'none';
      if (show) visible++;
    });
    if (countEl) countEl.textContent = `Exibindo ${visible} de ${rows.length} registros`;
  }

  document.querySelectorAll('.ftab[data-type]').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.ftab[data-type]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeType = tab.dataset.type;
      applyFilters();
    });
  });

  const searchInput = document.getElementById('table-search');
  searchInput?.addEventListener('input', e => {
    searchTerm = e.target.value.toLowerCase().trim();
    applyFilters();
  });
}

/* ══ CONFIG ACTIONS ══ */
function initReportButtons() {
  document.querySelectorAll('.config-nav-item').forEach(item => {
    item.addEventListener('click', () => {
      document.querySelectorAll('.config-nav-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');
    });
  });

  document.querySelectorAll('[data-config-key]').forEach(field => {
    field.addEventListener('input', () => {
      if (VISUAL_KEYS.includes(field.dataset.configKey) && window.FarmaControlSettings) {
        window.FarmaControlSettings.apply(collectConfiguracoes());
      }
      markDirtyState();
    });
    field.addEventListener('change', () => {
      if (VISUAL_KEYS.includes(field.dataset.configKey) && window.FarmaControlSettings) {
        window.FarmaControlSettings.apply(collectConfiguracoes());
      }
      markDirtyState();
    });
  });

  document.querySelectorAll('.color-swatch').forEach(swatch => {
    swatch.addEventListener('click', () => {
      document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
      swatch.classList.add('active');
      if (window.FarmaControlSettings) window.FarmaControlSettings.apply(collectConfiguracoes());
      markDirtyState();
    });
  });

  document.getElementById('btn-save-all')?.addEventListener('click', saveConfiguracoes);

  document.getElementById('btn-export')?.addEventListener('click', () => {
    const data = JSON.stringify(collectConfiguracoes(), null, 2);
    const blob = new Blob([data], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'farmacontrol-configuracoes.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('Configurações exportadas em JSON.', 'success');
  });

  document.querySelectorAll('.exp-hist-dl').forEach(btn => {
    btn.addEventListener('click', () => toast('Nenhum arquivo disponível para download.', 'info'));
  });
}

/* ══ REFRESH ─ recarrega configurações do banco ══ */
document.getElementById('btn-refresh')?.addEventListener('click', async () => {
  const svg = document.querySelector('#btn-refresh svg');
  if (svg) {
    svg.style.transition = 'transform 0.6s';
    svg.style.transform  = 'rotate(360deg)';
    setTimeout(() => { svg.style.transition = 'none'; svg.style.transform = 'rotate(0deg)'; }, 650);
  }
  await loadConfiguracoes();
  toast('Configurações recarregadas com sucesso.', 'success');
});

document.getElementById('btn-notif')?.addEventListener('click', () => toast('Notificações em tempo real ainda não disponíveis.', 'info'));

/* ══ TOAST ══ */
let toastT;
function toast(msg, type = 'success') {
  let el = document.getElementById('fc-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'fc-toast';
    el.setAttribute('role', 'status');
    el.style.cssText = 'position:fixed;bottom:22px;right:22px;display:flex;align-items:center;gap:8px;padding:10px 15px;border-radius:9px;font-family:Outfit,sans-serif;font-size:12.5px;font-weight:500;color:white;z-index:9999;pointer-events:none;opacity:0;transform:translateY(10px) scale(0.97);transition:all 0.25s cubic-bezier(0.23,1,0.32,1);max-width:300px;box-shadow:0 6px 20px rgba(0,0,0,0.18);';
    document.body.appendChild(el);
  }
  const bg = {
    success: 'linear-gradient(135deg,#4a7c59,#3a6447)',
    error:   'linear-gradient(135deg,#c03a3a,#a02e2e)',
    info:    'linear-gradient(135deg,#2e6da4,#235590)'
  };
  el.style.background = bg[type] || bg.success;
  el.innerHTML = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="7" stroke="white" stroke-width="1.2"/><path d="M5.5 8l2 2 3.5-3" stroke="white" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${msg}</span>`;
  el.offsetHeight;
  el.style.opacity   = '1';
  el.style.transform = 'translateY(0) scale(1)';
  clearTimeout(toastT);
  toastT = setTimeout(() => {
    el.style.opacity   = '0';
    el.style.transform = 'translateY(8px) scale(0.97)';
  }, 3200);
}

/* ══ KEYBOARD SHORTCUTS ══ */
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
    e.preventDefault();
    document.getElementById('btn-collapse')?.click();
  }
  if (e.key === 'Escape') {
    const sb      = document.getElementById('sidebar');
    const overlay = document.getElementById('sb-overlay');
    sb?.classList.remove('mobile-open');
    overlay?.classList.remove('visible');
    document.body.style.overflow = '';
  }
});

/* ══ INIT ══ */
document.addEventListener('DOMContentLoaded', () => {
  initSidebar();
  initDate();
  initCounters();
  initCategoryBars();
  initPeriodSelector();
  initChartTabs();
  initTableFilter();
  initReportButtons();
  loadConfiguracoes();

  /* Staggered card entrance animation */
  [...document.querySelectorAll('.kpi-card,.card')].forEach((el, i) => {
    el.style.cssText += `opacity:0;transform:translateY(10px);transition:opacity 0.35s ease ${i * 0.04}s,transform 0.35s ease ${i * 0.04}s;`;
    setTimeout(() => { el.style.opacity = '1'; el.style.transform = 'translateY(0)'; }, 20 + i * 30);
  });
});

// Evento de Logout
document.getElementById('btn-logout')?.addEventListener('click', (e) => {
  e.preventDefault();
  if (window.FarmaControlDemo) {
    window.FarmaControlDemo.logout();
  } else {
    sessionStorage.removeItem('farmacontrol_usuario');
    toast('Sessão encerrada. Redirecionando…', 'success');
    setTimeout(() => {
      window.location.href = '../../auth/auth.html';
    }, 1000);
  }
});
