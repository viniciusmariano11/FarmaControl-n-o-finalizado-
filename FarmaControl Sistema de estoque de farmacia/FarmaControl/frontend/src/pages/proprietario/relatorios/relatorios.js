// ── Guard de sessão ──────────────────────────────────────────────────────────
(function() {
  const raw = sessionStorage.getItem('farmacontrol_usuario');
  if (!raw) {
    // window.location.replace('../../auth/auth.html');
    // throw new Error('Redirecionando para login');
    console.warn('Sessão não encontrada - Modo de demonstração ou desenvolvimento');
  } else {
    try {
      const user = JSON.parse(raw);
      document.getElementById('user-name').textContent = user.nome || 'Usuário';
      document.getElementById('user-role').textContent = user.cargo || user.perfil || 'Usuário';
      document.getElementById('user-avatar').textContent = (user.nome || 'U').substring(0, 2).toUpperCase();
    } catch(e) {}
  }
})();
// ────────────────────────────────────────────────────────────────────────────

'use strict';

const API_BASE = 'http://localhost:5000';
const EASE = t => t < 0.5 ? 2*t*t : -1+(4-2*t)*t;

/* ══ CARREGAR KPIs DE RELATÓRIOS DO BANCO ══ */
async function loadRelatoriosKPIs() {
  try {
    // Modo Demonstração
    const [resEst, resVenc, resComp] = await Promise.all([
      fetch(`${API_BASE}/relatorios/estoque`).catch(() => ({ ok: false })),
      fetch(`${API_BASE}/relatorios/vencimentos`).catch(() => ({ ok: false })),
      fetch(`${API_BASE}/relatorios/compras`).catch(() => ({ ok: false })),
    ]);
    
    const dEst = resEst.ok ? await resEst.json() : { ok: false };
    const dVenc = resVenc.ok ? await resVenc.json() : { ok: false };
    const dComp = resComp.ok ? await resComp.json() : { ok: false };

    const kpis = {
      ...((dEst.ok  && dEst.kpis)  || {}),
      ...((dVenc.ok && dVenc.kpis) || {}),
      ...((dComp.ok && dComp.kpis) || {}),
    };

    const kpiTextMap = [
      { text: 'Total de Saídas',       key: 'total_saidas'        },
      { text: 'Valor em Estoque',      key: 'valor_estoque'       },
      { text: 'Itens Vencidos/Alerta', key: 'itens_alerta'        },
      { text: 'Giro de Estoque',       key: 'giro_estoque'        },
    ];

    document.querySelectorAll('.kpi-value[data-target]').forEach(el => {
      const card = el.closest('.kpi-card');
      if (!card) return;
      const cardText = card.querySelector('.kpi-label')?.textContent || '';
      for (const { text, key } of kpiTextMap) {
        if (cardText.includes(text) && kpis[key] !== undefined) {
          el.dataset.target = kpis[key];
          break;
        }
      }
    });
    initCounters();

    // Atualiza distribuição por categoria
    const catContainer = document.getElementById('category-chart');
    if (catContainer && dEst.ok && dEst.por_categoria && dEst.por_categoria.length > 0) {
      const maxVal = Math.max(...dEst.por_categoria.map(c => c.qtd_total || 0), 1);
      catContainer.innerHTML = dEst.por_categoria.map(c => {
        const pct = Math.round((c.qtd_total || 0) / maxVal * 100);
        return `<div class="cat-row" data-pct="${pct}">
          <div class="cat-label">${c.categoria || 'Sem categoria'}</div>
          <div class="cat-bar-wrap"><div class="cat-bar" style="--pct:0%"></div></div>
          <div class="cat-val">${c.qtd_total || 0}</div>
        </div>`;
      }).join('');
      initCategoryBars();
    }

    // Atualiza Top Produtos
    const rankList = document.getElementById('rank-list');
    if (rankList && dEst.ok && dEst.top_produtos && dEst.top_produtos.length > 0) {
      const maxTop = Math.max(...dEst.top_produtos.map(p => p.quantidade || 0), 1);
      rankList.innerHTML = dEst.top_produtos.map((p, i) => {
        const w = (p.quantidade / maxTop * 100).toFixed(1);
        return `<li class="rank-item">
          <span class="rank-pos">${i+1}</span>
          <div class="rank-info">
            <span class="rank-name">${p.nome}</span>
            <div class="rank-bar-wrap"><div class="rank-bar" style="--w:${w}%"></div></div>
          </div>
          <span class="rank-val">${p.quantidade}</span>
          <span class="rank-trend neutral">—</span>
        </li>`;
      }).join('');
      document.getElementById('badge-top-count').textContent = `${dEst.top_produtos.length} itens`;
    }

  } catch (err) {
    console.error('Erro ao carregar KPIs de relatórios:', err);
  }
}

/* ══ CARREGAR MOVIMENTAÇÕES DO BANCO ══ */
async function loadMovimentacoesTable() {
  const tbody   = document.getElementById('mov-table-body');
  const countEl = document.getElementById('mov-filter-count');
  const badgeEl = document.getElementById('mov-count');
  if (!tbody) return;

  try {
    // Modo Demonstração
    const res = await fetch(`${API_BASE}/movimentacoes-estoque`).catch(() => ({ ok: false }));
    if (!res.ok) return;
    const result = await res.json();
    if (!result.ok) return;

    const movs = result.movimentacoes || [];
    if (movs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;padding:40px;color:rgba(13,21,16,0.4)">Nenhum dado encontrado</td></tr>';
      if (countEl) countEl.textContent = 'Exibindo 0 de 0 registros';
      if (badgeEl) badgeEl.textContent = '0 registros';
      return;
    }

    tbody.innerHTML = movs.map(m => {
      const dataBr = m.data_movimentacao
        ? new Date(m.data_movimentacao).toLocaleDateString('pt-BR')
        : '—';
      const tipo = m.tipo_movimentacao || 'saida';
      const pillCls = tipo === 'entrada' ? 'in' : 'out';
      const pillLabel = tipo === 'entrada' ? 'Entrada' : 'Saída';
      const valorUnit = m.valor_unitario || 0;
      const valorTotal = (m.quantidade * valorUnit) || 0;

      return `<tr data-type="${tipo}">
        <td class="mono">${dataBr}</td>
        <td class="prod-cell"><span class="dot g"></span><span class="prod-name">${m.produto_nome || '—'}</span></td>
        <td><span class="cat-tag">${m.categoria || '—'}</span></td>
        <td class="mono">${m.lote || '—'}</td>
        <td class="c"><span class="pill-type ${pillCls}">${pillLabel}</span></td>
        <td class="r fw6">${m.quantidade}</td>
        <td class="r muted">R$ ${valorUnit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
        <td class="r fw6">R$ ${valorTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
        <td>${m.usuario_nome || '—'}</td>
      </tr>`;
    }).join('');

    if (countEl) countEl.textContent = `Exibindo ${movs.length} de ${movs.length} registros`;
    if (badgeEl) badgeEl.textContent = `${movs.length} registros`;

  } catch (err) {
    console.error('Erro ao carregar movimentações:', err);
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

  if (!isMobile() && localStorage.getItem('fc_sb') === '1') {
    sb.classList.add('collapsed');
  }

  btnC?.addEventListener('click', () => {
    if (isMobile()) return;
    sb.classList.toggle('collapsed');
    localStorage.setItem('fc_sb', sb.classList.contains('collapsed') ? '1' : '0');
  });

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

  overlay?.addEventListener('click', closeMobile);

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

  window.addEventListener('resize', () => {
    if (!isMobile()) {
      closeMobile();
    } else {
      sb.classList.remove('collapsed');
    }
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
            el.textContent = 'R$ ' + val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
        month:   'Período atual: ' + new Date().toLocaleString('pt-BR', { month: 'long', year: 'numeric' }),
        quarter: 'Período atual: trimestre',
        year:    'Período atual: ano'
      };
      const sub = document.getElementById('page-subtitle');
      if (sub) sub.textContent = `Central de análise e exportação de dados · ${labels[period]}`;
    });
  });
}

/* ══ CHART TABS ══ */
function initChartTabs() {
  document.querySelectorAll('.ftab[data-chart]').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.ftab[data-chart]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      // renderChartMode(tab.dataset.chart); // Removido pois os dados são mockados
    });
  });
}

/* ══ TABLE FILTER ══ */
function initTableFilter() {
  const countEl = document.getElementById('mov-filter-count');
  let activeType  = 'all';
  let searchTerm  = '';

  function applyFilters() {
    const rows = [...document.querySelectorAll('#mov-table-body tr')];
    let visible = 0;
    rows.forEach(r => {
      if (r.cells.length < 2) return; // Ignora linha de "Nenhum dado"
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

/* ══ TOAST ══ */
function toast(msg, type='info') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 400);
  }, 3000);
}

/* ══ INIT ══ */
document.addEventListener('DOMContentLoaded', () => {
  initSidebar();
  initDate();
  initPeriodSelector();
  initChartTabs();
  initTableFilter();
  
  // Carrega dados reais
  loadRelatoriosKPIs();
  loadMovimentacoesTable();
});

// Evento de Logout
document.getElementById('btn-logout')?.addEventListener('click', (e) => {
  e.preventDefault();
  if (window.FarmaControlDemo) {
    window.FarmaControlDemo.logout();
  } else {
    sessionStorage.removeItem('farmacontrol_usuario');
    window.location.href = '../../auth/auth.html';
  }
});
