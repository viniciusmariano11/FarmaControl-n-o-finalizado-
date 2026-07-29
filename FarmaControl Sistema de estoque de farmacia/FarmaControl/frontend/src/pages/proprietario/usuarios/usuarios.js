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

const API_BASE = window.FarmaControlSettings ? window.FarmaControlSettings.API_BASE : 'http://localhost:5000';
const EASE = t => t < 0.5 ? 2*t*t : -1+(4-2*t)*t;

let allUsers = [];

async function fetchUsuarios() {
  try {
    // Modo Demonstração (interceptado globalmente)
    const res = await fetch(`${API_BASE}/admin/usuarios`);

    const data = await res.json();
    if (data.ok) {
      allUsers = data.usuarios;
      renderUserGrid();
      updateKPIs();
      loadLogs();
    }
  } catch (err) {
    console.error('Erro ao buscar usuários:', err);
  }
}

function renderUserGrid() {
  const grid = document.querySelector('.user-grid');
  if (!grid) return;
  
  grid.innerHTML = '';
  
  const searchTerm = document.getElementById('table-search')?.value.toLowerCase() || '';
  const activeType = document.querySelector('.ftab.active')?.dataset.type || 'all';

  const filtered = allUsers.filter(u => {
    const matchSearch = u.nome.toLowerCase().includes(searchTerm) || u.email.toLowerCase().includes(searchTerm);
    const matchType = activeType === 'all' || 
                     (activeType === 'pendentes' && u.status === 'pendente') ||
                     (activeType === 'saida' && u.status === 'ativo') ||
                     (activeType === 'entrada' && u.status === 'inativo');
    return matchSearch && matchType;
  });

  document.querySelector('.card-head-l .badge').textContent = `${filtered.length} usuários`;

  filtered.forEach(u => {
    const initials = u.nome.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    const statusClass = u.status === 'ativo' ? '' : (u.status === 'inativo' ? 'offline' : 'pendente');
    const roleClass = u.perfil_id === 1 ? 'admin' : (u.perfil_id === 4 ? 'viewer' : '');
    const avatarClass = u.perfil_id === 1 ? '' : (u.perfil_id === 2 ? 'blue' : (u.perfil_id === 3 ? 'amber' : 'red'));

    const card = document.createElement('div');
    card.className = 'user-card';
    card.dataset.type = u.status === 'ativo' ? 'saida' : (u.status === 'inativo' ? 'entrada' : 'pendentes');
    
    let actionsHtml = '';
    if (u.status === 'pendente') {
      actionsHtml = `
        <button class="user-action-btn" style="background: var(--sage-pale); color: var(--sage); border-color: var(--sage-border);" onclick="analisarCadastro(${u.id}, 'aprovado')">Aprovar</button>
        <button class="user-action-btn danger" onclick="analisarCadastro(${u.id}, 'rejeitado')">Rejeitar</button>
      `;
    } else {
      actionsHtml = `
        <button class="user-action-btn" onclick="openEditModal(${u.id})">Editar</button>
        <button class="user-action-btn ${u.status === 'ativo' ? 'danger' : ''}" onclick="toggleUserStatus(${u.id}, '${u.status}')">
          ${u.status === 'ativo' ? 'Desativar' : 'Ativar'}
        </button>
      `;
    }

    card.innerHTML = `
      <div class="user-card-status ${statusClass}"></div>
      <div class="user-card-avatar ${avatarClass}">${initials}</div>
      <div class="user-card-name">${u.nome}</div>
      <span class="user-card-role ${roleClass}">${u.perfil_nome}</span>
      <div class="user-card-meta">${u.email}</div>
      <div class="user-card-meta">Último acesso: ${u.ultimo_acesso ? new Date(u.ultimo_acesso).toLocaleString('pt-BR') : 'Nunca'}</div>
      <div class="user-card-actions">
        ${actionsHtml}
      </div>
    `;
    grid.appendChild(card);
  });
}

async function toggleUserStatus(id, currentStatus) {
  const newStatus = currentStatus === 'ativo' ? 'inativo' : 'ativo';
  try {
    // Modo Demonstração (interceptado globalmente)
    const res = await fetch(`${API_BASE}/admin/usuarios/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    });

    const data = await res.json();
    if (data.ok) {
      toast(`Usuário ${newStatus === 'ativo' ? 'ativado' : 'desativado'}!`, 'success');
      fetchUsuarios();
    }
  } catch (err) {
    toast('Erro ao alterar status.', 'error');
  }
}

function updateKPIs() {
  const ativos = allUsers.filter(u => u.status === 'ativo').length;
  const pendentes = allUsers.filter(u => u.status === 'pendente').length;
  
  const elAtivos = document.querySelector('.kpi-card.sage .kpi-value');
  const elPendentes = document.querySelector('.kpi-card.blue .kpi-value');
  
  if (elAtivos) elAtivos.dataset.target = ativos;
  if (elPendentes) elPendentes.dataset.target = pendentes;
  
  // Atualizar badge da sidebar
  const sbBadge = document.getElementById('sb-badge-pendentes');
  if (sbBadge) {
    sbBadge.textContent = pendentes;
    sbBadge.style.display = pendentes > 0 ? 'block' : 'none';
  }
  
  initCounters();
}

async function loadLogs() {
  try {
    // Modo Demonstração (interceptado globalmente)
    const res = await fetch(`${API_BASE}/admin/logs?limit=10`);

    const data = await res.json();
    if (data.ok) {
      const list = document.querySelector('.log-list');
      if (!list) return;
      list.innerHTML = data.logs.map(log => {
        const initials = log.usuario_nome.split(' ').map(n => n[0]).join('').toUpperCase();
        return `
          <div class="log-item">
            <div class="log-avatar">${initials}</div>
            <div class="log-body">
              <div class="log-action"><strong>${log.usuario_nome}</strong> ${log.acao}</div>
              <div class="log-meta">${log.detalhes || ''}</div>
            </div>
            <div class="log-time">${new Date(log.criado_em).toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'})}</div>
          </div>
        `;
      }).join('');
    }
  } catch (err) {
    console.error('Erro ao carregar logs:', err);
  }
}

function openEditModal(id) {
  const u = allUsers.find(x => x.id === id);
  if (!u) return;
  
  const modal = document.getElementById('modal-edit-user');
  modal.dataset.userId = id;
  
  modal.querySelector('input[placeholder="Nome completo"]').value = u.nome;
  modal.querySelector('input[placeholder="email@farmacia.com"]').value = u.email;
  modal.querySelector('select').value = u.perfil_nome;
  
  modal.classList.add('open');
}

async function saveUserChanges() {
  const modal = document.getElementById('modal-edit-user');
  const id = modal.dataset.userId;
  
  const payload = {
    nome: modal.querySelector('input[placeholder="Nome completo"]').value,
    email: modal.querySelector('input[placeholder="email@farmacia.com"]').value,
    perfil: modal.querySelector('select').value,
    senha: modal.querySelector('#user-password').value || null
  };

  try {
    const res = await fetch(`${API_BASE}/admin/usuarios/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.ok) {
      toast('Alterações salvas!', 'success');
      modal.classList.remove('open');
      fetchUsuarios();
    } else {
      toast(data.mensagem, 'error');
    }
  } catch (err) {
    toast('Erro ao salvar alterações.', 'error');
  }
}

async function analisarCadastro(id, decisao) {
  try {
    const res = await fetch(`${API_BASE}/admin/analisar-cadastro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario_id: id, decisao })
    });
    const data = await res.json();
    if (data.ok) {
      toast(data.mensagem, 'success');
      fetchPendentes();
    } else {
      toast(data.mensagem, 'error');
    }
  } catch (err) {
    toast('Erro ao processar solicitação.', 'error');
  }
}

window.analisarCadastro = analisarCadastro;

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
      // e.preventDefault(); // Comentado para permitir navegação real entre páginas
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
      if (sub) sub.textContent = `Gerenciamento de acesso e permissões do sistema · 4 usuários ativos`;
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

/* ══ USER GRID FILTER ══ */
function initUserGridFilter() {
  const cards = [...document.querySelectorAll('.user-grid .user-card')];
  let activeType = 'all';
  let searchTerm = '';

  function applyFilters() {
    let visible = 0;
    cards.forEach(card => {
      const cardType = card.dataset.type || 'all';
      const typeOk = activeType === 'all' || cardType === activeType;
      const nameEl = card.querySelector('.user-card-name');
      const nameOk = !searchTerm || (nameEl && nameEl.textContent.toLowerCase().includes(searchTerm));
      const show = typeOk && nameOk;
      card.style.display = show ? '' : 'none';
      if (show) visible++;
    });
  }

  // Filtros por tipo (Todos, Ativos, Inativos, Pendentes)
  document.querySelectorAll('.ftabs .ftab[data-type]').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.ftabs .ftab[data-type]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeType = tab.dataset.type;
      applyFilters();
    });
  });

  // Busca por nome
  const searchInput = document.getElementById('table-search');
  if (searchInput) {
    searchInput.addEventListener('input', e => {
      searchTerm = e.target.value.toLowerCase().trim();
      applyFilters();
    });
  }
}

/* ══ MODALS MANAGEMENT ══ */
function initModals() {
  // Fechar modal ao clicar no overlay
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) {
        overlay.classList.remove('open');
      }
    });
  });

  // Fechar modal ao pressionar Escape
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.open').forEach(modal => {
        modal.classList.remove('open');
      });
    }
  });
}

/* ══ PERMISSIONS MODAL ══ */
function initPermissionsModal() {
  // Bolinhas de permissões selecionáveis
  document.querySelectorAll('#modal-permissions .perm-item').forEach(item => {
    item.addEventListener('click', e => {
      // Evita que o clique no checkbox interfira
      if (e.target.tagName === 'INPUT') return;
      
      e.preventDefault();
      item.classList.toggle('active');
      const checkbox = item.querySelector('input[type="checkbox"]');
      if (checkbox) {
        checkbox.checked = item.classList.contains('active');
      }
    });
  });

  // Também permitir clique direto no checkbox
  document.querySelectorAll('#modal-permissions .perm-item input[type="checkbox"]').forEach(checkbox => {
    checkbox.addEventListener('change', () => {
      const item = checkbox.closest('.perm-item');
      if (item) {
        if (checkbox.checked) {
          item.classList.add('active');
        } else {
          item.classList.remove('active');
        }
      }
    });
  });
}

/* ══ USER ACTIONS ══ */
function initReportButtons() {
  const actionNames = {
    'rpt-estoque': 'Novo Usuário',

    'rpt-venc':    'Redefinir Senhas',
    'rpt-fin':     'Exportar Log Completo',
  };
  Object.entries(actionNames).forEach(([id, name]) => {
    const item = document.getElementById(id);
    if (!item) return;
    const btn = item.querySelector('.report-dl');
    item.addEventListener('click', () => toast(`Abrindo: ${name}…`, 'info'));
    btn?.addEventListener('click', e => { e.stopPropagation(); toast(`Processando: ${name}`, 'success'); });
  });

  // Botões de ação dos cartões de usuário
  document.querySelectorAll('.user-action-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const modalType = btn.dataset.modal;
      const userName = btn.dataset.user;

      if (modalType === 'edit') {
        document.getElementById('modal-edit-user')?.classList.add('open');
        toast(`Editando: ${userName}`, 'info');
      } else if (modalType === 'permissions') {
        document.getElementById('modal-permissions')?.classList.add('open');
        toast(`Permissões de: ${userName}`, 'info');
      } else if (modalType === 'deactivate') {
        toast(`${userName} foi desativado.`, 'error');
      }
    });
  });

  // Botões de ação globais com modais
  document.querySelectorAll('[data-modal]').forEach(btn => {
    if (btn.classList.contains('user-action-btn')) return; // já tratado acima
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const modalId = btn.dataset.modal;
      const modalMap = {
        'edit-profiles': 'modal-edit-profiles',
        'manage-profiles': 'modal-manage-profiles',
        'full-history': 'modal-full-history'
      };

      if (modalMap[modalId]) {
        document.getElementById(modalMap[modalId])?.classList.add('open');
      }
    });
  });

  // Encerrar sessões
  document.querySelectorAll('.exp-hist-dl').forEach(btn => {
    btn.addEventListener('click', () => toast('Sessão encerrada com sucesso.', 'success'));
  });

  document.getElementById('btn-export')?.addEventListener('click', () => {
    toast('Exportando lista de usuários (PDF)…', 'success');
  });
  document.getElementById('btn-new-user')?.addEventListener('click', () => {
    document.getElementById('modal-new-user')?.classList.add('open');
  });

  // Fechar modal ao clicar no overlay
  document.getElementById('modal-new-user')?.addEventListener('click', e => {
    if (e.target === document.getElementById('modal-new-user')) {
      document.getElementById('modal-new-user').classList.remove('open');
    }
  });

  // Botão criar usuário no modal
  document.querySelector('.modal-foot .btn-save')?.addEventListener('click', () => {
    document.getElementById('modal-new-user')?.classList.remove('open');
    toast('Usuário criado com sucesso!', 'success');
  });
}

/* ══ CARREGAR KPIs DE USUÁRIOS DO BANCO ══ */
async function loadUsuariosKPIs() {
  try {
    const res    = await fetch(`${API_BASE}/admin/pendentes`);
    const result = await res.json();
    if (!result.ok) return;
    const pendentes = (result.pendentes || []).length;
    // Atualiza badge de pendentes se existir
    document.querySelectorAll('.kpi-value[data-target]').forEach(el => {
      const card = el.closest('.kpi-card');
      if (!card) return;
      if (card.textContent.includes('Pendentes') || card.textContent.includes('pendente')) {
        el.dataset.target = pendentes;
      }
    });
    initCounters();
  } catch (err) {
    console.error('Erro ao carregar KPIs de usuários:', err);
  }
}

/* ══ REFRESH ─ recarrega dados reais do banco ══ */
document.getElementById('btn-refresh')?.addEventListener('click', async () => {
  const svg = document.querySelector('#btn-refresh svg');
  if (svg) {
    svg.style.transition = 'transform 0.6s';
    svg.style.transform  = 'rotate(360deg)';
    setTimeout(() => { svg.style.transition = 'none'; svg.style.transform = 'rotate(0deg)'; }, 650);
  }
  await Promise.all([fetchPendentes(), loadUsuariosKPIs()]);
  toast('Dados atualizados com sucesso.', 'success');
});

document.getElementById('btn-notif')?.addEventListener('click', () => toast('4 alertas não lidos.', 'info'));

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

/* ══ PROFILE TABS ══ */
function switchProfileTab(btn) {
  const profileId = btn.dataset.profile;
  
  // Remover aba ativa anterior
  document.querySelectorAll('.profile-tab').forEach(tab => {
    tab.classList.remove('active');
    tab.style.color = 'var(--ink-35)';
    tab.style.borderBottomColor = 'transparent';
  });
  
  // Ativar aba clicada
  btn.classList.add('active');
  btn.style.color = 'var(--sage)';
  btn.style.borderBottomColor = 'var(--sage)';
  
  // Esconder todos os conteúdos
  document.querySelectorAll('.profile-content').forEach(content => {
    content.style.display = 'none';
  });
  
  // Mostrar conteúdo da aba selecionada
  document.getElementById('profile-' + profileId).style.display = 'block';
}

/* ══ PROFILE PERMISSIONS ══ */
function initProfilePermissions() {
  document.querySelectorAll('#modal-edit-profiles .profile-perm').forEach(item => {
    item.addEventListener('click', e => {
      if (e.target.tagName === 'INPUT') return;
      
      e.preventDefault();
      item.classList.toggle('active');
      const checkbox = item.querySelector('input[type="checkbox"]');
      if (checkbox && !checkbox.disabled) {
        checkbox.checked = item.classList.contains('active');
      }
    });
  });
  
  document.querySelectorAll('#modal-edit-profiles .profile-perm input[type="checkbox"]').forEach(checkbox => {
    if (checkbox.disabled) return;
    checkbox.addEventListener('change', () => {
      const item = checkbox.closest('.profile-perm');
      if (item) {
        if (checkbox.checked) {
          item.classList.add('active');
        } else {
          item.classList.remove('active');
        }
      }
    });
  });
}

/* ══ PASSWORD MANAGEMENT ══ */
function togglePasswordVisibility() {
  const input = document.getElementById('user-password');
  const btn = document.getElementById('toggle-password');
  if (input.type === 'password') {
    input.type = 'text';
    btn.textContent = 'Ocultar';
  } else {
    input.type = 'password';
    btn.textContent = 'Mostrar';
  }
}

function generatePassword() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%';
  let password = '';
  for (let i = 0; i < 12; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  const input = document.getElementById('user-password');
  if (input) {
    input.value = password;
    input.type = 'text';
    const btn = document.getElementById('toggle-password');
    if (btn) btn.textContent = 'Ocultar';
    toast('Senha gerada com sucesso!', 'success');
  }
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
  // O global-settings.js já cuida da identidade do usuário e configurações básicas.
  // Vamos apenas garantir que a sidebar local funcione se necessário, mas o global-settings já faz o applyUser.
  
  initSidebar();
  initDate();
  initCounters();
  initCategoryBars();
  initPeriodSelector();
  initChartTabs();
  
  document.getElementById('table-search')?.addEventListener('input', renderUserGrid);
  document.getElementById('sidebar-search')?.addEventListener('input', (e) => {
    const tableSearch = document.getElementById('table-search');
    if (tableSearch) {
      tableSearch.value = e.target.value;
      renderUserGrid();
    }
  });
  document.querySelectorAll('.ftab[data-type]').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.ftab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      renderUserGrid();
    });
  });

  initModals();
  initPermissionsModal();
  initProfilePermissions();
  initReportButtons();
  fetchUsuarios();
  
  document.querySelector('#modal-edit-user .btn-save')?.addEventListener('click', saveUserChanges);

  // Garantir que o usuário logado apareça na sidebar
  if (window.FarmaControlSettings) {
    window.FarmaControlSettings.applyUser();
  }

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
