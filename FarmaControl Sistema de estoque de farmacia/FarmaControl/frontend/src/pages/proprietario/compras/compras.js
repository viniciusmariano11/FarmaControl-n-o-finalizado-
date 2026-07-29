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

const API_BASE = 'http://localhost:5000';
const EASE = t => t < 0.5 ? 2*t*t : -1+(4-2*t)*t;

function getUsuarioId() {
  try {
    const raw = sessionStorage.getItem('farmacontrol_usuario');
    return raw ? JSON.parse(raw).id : null;
  } catch { return null; }
}

/* ══ CARREGAR KPIs E GRÁFICOS DE COMPRAS DO BANCO ══ */
async function loadComprasStats() {
  try {
    // Modo Demonstração
    let res;
    if (window.FarmaControlDemo) {
      res = await window.FarmaControlDemo.mockFetch(`${API_BASE}/relatorios/compras`);
    } else {
      res = await fetch(`${API_BASE}/relatorios/compras`);
    }

    const result = await res.json();
    if (!result.ok) return;
    
    const k = result.kpis;

    // 1. Atualiza os KPIs
    const kpiTextMap = [
      { text: 'Total de Pedidos',      key: 'total_pedidos'       },
      { text: 'Valor Total Comprado',  key: 'valor_comprado'      },
      { text: 'Pedidos Pendentes',     key: 'pedidos_pendentes'   },
      { text: 'Fornecedores Ativos',   key: 'fornecedores_ativos' },
    ];
    document.querySelectorAll('.kpi-value[data-target]').forEach(el => {
      const card = el.closest('.kpi-card');
      if (!card) return;
      const cardText = card.textContent;
      for (const { text, key } of kpiTextMap) {
        if (cardText.includes(text) && k[key] !== undefined) {
          el.dataset.target = k[key];
          break;
        }
      }
    });
    initCounters();

    // 2. Renderiza Compras por Categoria
    const catContainer = document.getElementById('category-chart');
    if (catContainer && result.categorias) {
      if (result.categorias.length === 0) {
        catContainer.innerHTML = '<div style="text-align:center;padding:20px;color:rgba(13,21,16,0.4);font-size:12px">Nenhum dado de categoria.</div>';
      } else {
        const maxVal = Math.max(...result.categorias.map(c => c.valor)) || 1;
        catContainer.innerHTML = result.categorias.map(c => {
          const pct = Math.round((c.valor / maxVal) * 100);
          return `
            <div class="cat-row" data-pct="${pct}">
              <div class="cat-label">${c.categoria}</div>
              <div class="cat-bar-wrap"><div class="cat-bar" style="--pct:${pct}%"></div></div>
              <div class="cat-val">R$ ${c.valor.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}</div>
            </div>`;
        }).join('');
        initCategoryBars();
      }
    }

    // 3. Renderiza Top Fornecedores
    const rankList = document.getElementById('rank-list');
    if (rankList && result.fornecedores) {
      if (result.fornecedores.length === 0) {
        rankList.innerHTML = '<li style="text-align:center;padding:20px;color:rgba(13,21,16,0.4);font-size:12px">Nenhum fornecedor registrado.</li>';
      } else {
        const maxForn = Math.max(...result.fornecedores.map(f => f.valor)) || 1;
        rankList.innerHTML = result.fornecedores.map((f, i) => {
          const pct = Math.round((f.valor / maxForn) * 100);
          return `
            <li class="rank-item">
              <span class="rank-pos">${i + 1}</span>
              <div class="rank-info">
                <span class="rank-name">${f.nome}</span>
                <div class="rank-bar-wrap"><div class="rank-bar" style="--w:${pct}%"></div></div>
              </div>
              <span class="rank-val">R$ ${f.valor.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}</span>
              <span class="rank-trend neutral">—</span>
            </li>`;
        }).join('');
      }
    }

    // 4. Renderiza Resumo do Período (Sidebar)
    const summaryList = document.getElementById('summary-list');
    if (summaryList && k) {
      const ticketMedio = k.total_pedidos > 0 ? k.valor_comprado / k.total_pedidos : 0;
      summaryList.innerHTML = `
        <div class="summary-row">
          <span class="summary-label">Total de pedidos</span>
          <span class="summary-val">${k.total_pedidos} pedidos</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">Pedidos pendentes</span>
          <span class="summary-val rv">${k.pedidos_pendentes} pedidos</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">Valor total comprado</span>
          <span class="summary-val">R$ ${k.valor_comprado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">Ticket médio</span>
          <span class="summary-val">R$ ${ticketMedio.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">Fornecedores ativos</span>
          <span class="summary-val">${k.fornecedores_ativos} fornecedores</span>
        </div>
      `;
    }

    // 5. Atualiza dados do gráfico mensal
    if (result.evolucao && result.evolucao.length > 0) {
      const months = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
      const evolData = result.evolucao.slice(-12); // últimos 12 meses
      
      chartData.saidas = evolData.map(e => e.valor_total);
      chartData.entradas = evolData.map(e => e.qtd_pedidos);
      
      // Atualiza labels do gráfico
      const mcBars = document.getElementById('mc-bars');
      if (mcBars) {
        const maxValor = Math.max(...chartData.saidas) || 1;
        const maxPedidos = Math.max(...chartData.entradas) || 1;
        
        mcBars.innerHTML = evolData.map((e, i) => {
          const [year, month] = e.mes.split('-');
          const label = months[parseInt(month) - 1];
          const isToday = i === evolData.length - 1;
          const h = Math.round((e.valor_total / maxValor) * 100);
          
          return `
            <div class="mc-col ${isToday ? 'today' : ''}">
              <div class="mc-bar-group">
                <div class="mc-bar saidas ${isToday ? 'today' : ''}" style="--h:${h}%">
                  <span class="mc-tip">R$ ${e.valor_total.toLocaleString('pt-BR')}</span>
                </div>
              </div>
              <span class="mc-label">${label}</span>
            </div>`;
        }).join('');
        
        // Atualiza tips globais para as funções de troca de tab
        chartTips.saidas = evolData.map(e => 'R$ ' + e.valor_total.toLocaleString('pt-BR'));
        chartTips.entradas = evolData.map(e => e.qtd_pedidos + ' ped.');
        
        // Normaliza chartData para porcentagem para as funções de animação
        const rawSaidas = [...chartData.saidas];
        const rawEntradas = [...chartData.entradas];
        chartData.saidas = rawSaidas.map(v => (v / maxValor) * 100);
        chartData.entradas = rawEntradas.map(v => (v / maxPedidos) * 100);
      }
    }

  } catch (err) {
    console.error('Erro ao carregar KPIs de compras:', err);
  }
}

/* ══ CARREGAR TABELA DE COMPRAS DO BANCO ══ */
async function loadComprasTable() {
  const tbody  = document.getElementById('mov-table-body');
  const countEl = document.getElementById('mov-filter-count');
  if (!tbody) return;

  try {
    // Modo Demonstração
    let res;
    if (window.FarmaControlDemo) {
      res = await window.FarmaControlDemo.mockFetch(`${API_BASE}/compras`);
    } else {
      res = await fetch(`${API_BASE}/compras`);
    }

    const result = await res.json();
    if (!result.ok) return;

    const compras = result.compras || [];
    if (compras.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:rgba(13,21,16,0.4)">Nenhuma compra registrada.</td></tr>';
      if (countEl) countEl.textContent = 'Exibindo 0 de 0 registros';
      return;
    }

    const statusLabel = { pendente: 'Pendente', recebido: 'Recebido', cancelado: 'Cancelado', parcial: 'Parcial' };
    const statusCls   = { pendente: 'warn', recebido: 'ok', cancelado: 'err', parcial: 'info' };

    tbody.innerHTML = compras.map(c => {
      const dataBr = c.data_pedido
        ? new Date(c.data_pedido).toLocaleDateString('pt-BR')
        : (c.criado_em ? new Date(c.criado_em).toLocaleDateString('pt-BR') : '—');
      
      const valorTotal = c.valor_total
        ? 'R$ ' + parseFloat(c.valor_total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
        : '—';
      
      const st  = c.status || 'pendente';
      const cls = st === 'recebido' ? 'out' : (st === 'pendente' ? 'in' : 'err');
      const label = statusLabel[st] || st;
      
      // Como a rota /compras não traz o produto principal (pois uma compra pode ter vários), 
      // vamos exibir o fornecedor na coluna de produto ou indicar "Múltiplos itens"
      const resumoProdutos = c.itens_count > 1 ? `${c.itens_count} itens` : (c.itens_count === 1 ? '1 item' : 'Sem itens');

      return `<tr data-type="${st}" data-id="${c.id}">
        <td class="mono">${dataBr}</td>
        <td class="prod-cell">
          <span class="dot ${st === 'recebido' ? 'g' : 'a'}"></span>
          <span class="prod-name">${resumoProdutos}</span>
        </td>
        <td><span class="cat-tag">${c.fornecedor_nome || '—'}</span></td>
        <td class="mono">PC-${c.id.toString().padStart(4, '0')}</td>
        <td class="c"><span class="pill-type ${cls}">${label}</span></td>
        <td class="r fw6">${c.itens_count || 0}</td>
        <td class="r muted">—</td>
        <td class="r fw6">${valorTotal}</td>
        <td>${c.usuario_nome || '—'}</td>
      </tr>`;
    }).join('');

    if (countEl) countEl.textContent = `Exibindo ${compras.length} de ${compras.length} registros`;

    // Bind detalhes
    tbody.querySelectorAll('[data-id]').forEach(row => {
      row.querySelector('.row-btn')?.addEventListener('click', async () => {
        const id  = row.dataset.id;
        const res2 = await fetch(`${API_BASE}/compras/${id}`);
        const r2   = await res2.json();
        if (r2.ok) {
          const c2 = r2.compra;
          const itensHtml = (c2.itens || []).map(it =>
            `<tr><td>${it.produto_nome || '—'}</td><td class="r">${it.quantidade}</td><td class="r">R$ ${parseFloat(it.preco_unitario||0).toFixed(2)}</td></tr>`
          ).join('');
          toast(`Compra #${id} — ${c2.fornecedor_nome} — ${statusLabel[c2.status] || c2.status}`, 'info');
        }
      });
    });

  } catch (err) {
    console.error('Erro ao carregar tabela de compras:', err);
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
      if (sub) sub.textContent = `Gestão de pedidos e fornecedores · ${labels[period]}`;
      toast(`Período alterado: ${btn.textContent}`, 'info');
    });
  });
}

/* ══ CHART TABS ══ */
const chartData = {
  saidas:   [0,0,0,0,0,0,0,0,0,0,0,0],
  entradas: [0,0,0,0,0,0,0,0,0,0,0,0],
};
const chartLabels = ['','','','','','','','','','','',''];
const chartTips   = {
  saidas:   ['R$ 0','R$ 0','R$ 0','R$ 0','R$ 0','R$ 0','R$ 0','R$ 0','R$ 0','R$ 0','R$ 0','R$ 0'],
  entradas: ['0 ped.','0 ped.','0 ped.','0 ped.','0 ped.','0 ped.','0 ped.','0 ped.','0 ped.','0 ped.','0 ped.','0 ped.'],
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
    const currentRows = [...document.querySelectorAll('#mov-table-body tr')];
    let visible = 0;
    currentRows.forEach(r => {
      if (r.cells.length < 2) return; // Pula linhas de "Carregando" ou "Vazio"
      const typeOk = activeType === 'all' || r.dataset.type === activeType;
      const nameEl = r.querySelector('.prod-name');
      const fornEl = r.querySelector('.cat-tag');
      const nameOk = !searchTerm || 
                     (nameEl && nameEl.textContent.toLowerCase().includes(searchTerm)) ||
                     (fornEl && fornEl.textContent.toLowerCase().includes(searchTerm));
      const show   = typeOk && nameOk;
      r.style.display = show ? '' : 'none';
      if (show) visible++;
    });
    if (countEl) countEl.textContent = `Exibindo ${visible} de ${currentRows.length} registros`;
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

/* ══ ACTION BUTTONS ══ */
function initReportButtons() {
  const reportNames = {
    'rpt-estoque': 'Novo Pedido de Compra',
    'rpt-saidas':  'Agendamento de Entrega',
    'rpt-venc':    'Pedidos Pendentes',
    'rpt-fin':     'Relatório de Compras',
  };
  Object.entries(reportNames).forEach(([id, name]) => {
    const item = document.getElementById(id);
    if (!item) return;
    const btn = item.querySelector('.report-dl');
    item.addEventListener('click', () => toast(`Abrindo: ${name}…`, 'info'));
    btn?.addEventListener('click', e => { e.stopPropagation(); toast(`Processando: ${name}`, 'success'); });
  });

  document.querySelectorAll('.exp-hist-dl').forEach(btn => {
    btn.addEventListener('click', () => toast('Baixando arquivo…', 'info'));
  });

  document.getElementById('btn-export')?.addEventListener('click', () => {
    toast('Exportando relatório de compras (PDF)…', 'success');
  });
  document.getElementById('btn-new-order')?.addEventListener('click', () => {
    toast('Abrindo formulário de nova compra…', 'info');
  });
}

/* ══ REFRESH ═─ recarrega dados reais do banco ══ */
document.getElementById('btn-refresh')?.addEventListener('click', async () => {
  const svg = document.querySelector('#btn-refresh svg');
  if (svg) {
    svg.style.transition = 'transform 0.6s';
    svg.style.transform  = 'rotate(360deg)';
    setTimeout(() => { svg.style.transition = 'none'; svg.style.transform = 'rotate(0deg)'; }, 650);
  }
  await Promise.all([loadComprasStats(), loadComprasTable()]);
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

  // Carrega dados reais do banco
  loadComprasStats();
  loadComprasTable();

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
