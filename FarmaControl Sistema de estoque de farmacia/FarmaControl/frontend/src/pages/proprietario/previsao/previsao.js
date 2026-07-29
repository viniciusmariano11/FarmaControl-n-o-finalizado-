'use strict';

/* ══════════════════════════════════════════════════════════════════════
   PREVISÃO IA — FarmaControl · previsao.js
   Padronizado com dashboard.js:
   - initSidebar() com overlay, colapso, mobile drawer, localStorage
   - toast() idêntico ao da dashboard
   - Todas as funcionalidades originais preservadas
   ══════════════════════════════════════════════════════════════════════ */

// ── Guard de sessão ──────────────────────────────────────────────────────────
(function() {
  const raw = sessionStorage.getItem('farmacontrol_usuario');
  if (!raw) {
    window.location.replace('../../auth/auth.html');
    throw new Error('Redirecionando para login');
  }
})();
// ────────────────────────────────────────────────────────────────────────────

const EASE = t => t < 0.5 ? 2*t*t : -1+(4-2*t)*t;

let forecastChart = null;

/* ══ SIDEBAR — idêntico ao dashboard.js ══ */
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
    if (isMobile()) return;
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

  /* Atalho de teclado Ctrl+B */
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'b') { e.preventDefault(); btnC?.click(); }
    if (e.key === 'Escape') closeMobile();
  });
}

/* ══ TOAST — idêntico ao dashboard.js ══ */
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
  el.style.opacity = '1';
  el.style.transform = 'translateY(0) scale(1)';
  clearTimeout(toastT);
  toastT = setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px) scale(0.97)';
  }, 3200);
}

/* ══ DATA NO TOPBAR ══ */
function initDate() {
  const el = document.getElementById('date-text');
  if (el) {
    el.textContent = new Date().toLocaleDateString('pt-BR', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
  }
}

/* ══ MOCK DATA COM INTERVALO DE CONFIANÇA ══ */
function getMockData(productId) {
  const products = {
    dipirona:    { base: 50, trend: 1.2, abc: 'A' },
    omeprazol:   { base: 30, trend: 1.0, abc: 'B' },
    amoxicilina: { base: 20, trend: 1.5, abc: 'A' }
  };

  const config = products[productId] || products.dipirona;
  const labels = [], history = [], forecast = [], upper = [], lower = [];
  const today = new Date();

  /* Histórico (30 dias) */
  for (let i = 30; i > 0; i--) {
    const d = new Date();
    d.setDate(today.getDate() - i);
    labels.push(d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }));
    history.push(Math.round(config.base + (Math.random() - 0.5) * 10));
    forecast.push(null);
    upper.push(null);
    lower.push(null);
  }

  /* Hoje */
  labels.push('Hoje');
  history.push(config.base);
  forecast.push(config.base);
  upper.push(config.base);
  lower.push(config.base);

  /* Previsão (30 dias) */
  for (let i = 1; i <= 30; i++) {
    const d = new Date();
    d.setDate(today.getDate() + i);
    labels.push(d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }));
    const val = Math.round(config.base * Math.pow(config.trend, i / 30));
    history.push(null);
    forecast.push(val);
    upper.push(Math.round(val * (1 + 0.15 * (i / 30))));
    lower.push(Math.round(val * (1 - 0.15 * (i / 30))));
  }

  return { labels, history, forecast, upper, lower };
}

/* ══ GRÁFICO ══ */
function initChart(productId) {
  const ctx = document.getElementById('forecastChart');
  if (!ctx) return;

  const data = getMockData(productId);

  const chartConfig = {
    type: 'line',
    data: {
      labels: data.labels,
      datasets: [
        {
          label: 'Histórico Real',
          data: data.history,
          borderColor: '#4a7c59',
          backgroundColor: 'transparent',
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.3
        },
        {
          label: 'Previsão IA',
          data: data.forecast,
          borderColor: '#2e6da4',
          borderDash: [5, 5],
          backgroundColor: 'transparent',
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.3
        },
        {
          label: 'Intervalo de Confiança',
          data: data.upper,
          borderColor: 'transparent',
          backgroundColor: 'rgba(46, 109, 164, 0.1)',
          fill: '+1',
          pointRadius: 0,
          tension: 0.3
        },
        {
          label: 'Limite Inferior',
          data: data.lower,
          borderColor: 'transparent',
          backgroundColor: 'rgba(46, 109, 164, 0.1)',
          fill: false,
          pointRadius: 0,
          tension: 0.3
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { mode: 'index', intersect: false }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            maxTicksLimit: 10,
            font: { family: 'Outfit', size: 11 },
            color: 'rgba(13,21,16,0.4)'
          }
        },
        y: {
          grid: { color: 'rgba(13,21,16,0.05)' },
          ticks: {
            font: { family: 'DM Mono', size: 11 },
            color: 'rgba(13,21,16,0.4)'
          }
        }
      }
    }
  };

  if (forecastChart) forecastChart.destroy();
  forecastChart = new Chart(ctx, chartConfig);
}

/* ══ TABELA DE REPOSIÇÃO ══ */
const API_BASE = 'http://localhost:5000';
let allProducts = [];

async function fetchProductsForForecast() {
  try {
    const res  = await fetch(`${API_BASE}/estoque`);
    const data = await res.json();
    if (data.ok) {
      allProducts = data.estoque.map(item => {
        const estMin  = item.estoque_minimo || 10;
        const qtd     = item.quantidade     || 0;
        // Cobertura estimada: qtd / média diária (usa saídas_30d se disponível)
        const saidas30 = item.saidas_30d || 0;
        const mediaDia = saidas30 > 0 ? saidas30 / 30 : 1;
        const coverage = Math.round(qtd / mediaDia);
        // Previsão 30d baseada na média diária real
        const prev30   = Math.round(mediaDia * 30);
        // Sugestão de reposição: cobertura de 60 dias - estoque atual
        const sug      = Math.max(0, Math.round(mediaDia * 60) - qtd);
        // Classificação ABC simples por valor de giro
        const giro = saidas30 * (item.preco_custo || 0);
        const abc  = giro > 5000 ? 'A' : giro > 1000 ? 'B' : 'C';
        // Status
        const status = qtd <= 0 ? 'Crítico'
          : qtd < estMin * 0.5 ? 'Crítico'
          : qtd < estMin       ? 'Alerta'
          : 'Estável';
        return {
          id:       item.id,
          name:     item.produto_nome || '—',
          principio: item.principio_ativo || '',
          abc,
          cat:      item.categoria || 'geral',
          stock:    qtd,
          min:      estMin,
          prev:     prev30,
          sug,
          coverage: Math.min(coverage, 999),
          supplier: item.fornecedor_nome || 'N/A',
          status,
          lote:     item.lote || '',
          validade: item.data_validade || '',
        };
      });
      renderTable();
      populateProductSelect();
    }
  } catch (err) {
    console.error('Erro ao buscar produtos para previsão:', err);
  }
}

function populateProductSelect() {
  const sel = document.getElementById('product-select');
  if (!sel || allProducts.length === 0) return;
  // Mantém a opção padrão e adiciona os produtos reais
  const current = sel.value;
  const opts = allProducts.slice(0, 20).map(p =>
    `<option value="${p.id}">${p.name}</option>`
  ).join('');
  // Preserva opções fixas se existirem
  if (sel.options.length <= 1) sel.innerHTML = opts;
}

function renderTable(filterCurve = '', filterCategory = '', searchText = '') {
  const tableBody = document.getElementById('forecast-table-body');
  if (!tableBody) return;

  const filtered = allProducts.filter(p => {
    if (filterCurve && p.abc !== filterCurve) return false;
    if (filterCategory && p.cat !== filterCategory) return false;
    if (searchText && !p.name.toLowerCase().includes(searchText.toLowerCase())) return false;
    return true;
  });

  tableBody.innerHTML = filtered.map(p => {
    const coveragePct  = Math.min(100, Math.round((p.coverage / 30) * 100));
    const coverageColor = p.coverage <= 7 ? 'var(--red)' : p.coverage <= 15 ? 'var(--amber)' : 'var(--sage)';
    const statusClass  = p.status === 'Crítico' ? 'crit' : p.status === 'Alerta' ? 'warn' : 'ok';
    const statusLabel  = p.status === 'Crítico' ? 'Crítico' : p.status === 'Alerta' ? 'Alerta' : 'Estável';
    const abcClass     = `abc-${p.abc.toLowerCase()}`;
    return `
      <tr data-id="${p.id}">
        <td class="c"><input type="checkbox" class="row-check"></td>
        <td><span class="prod-name">${p.name}</span></td>
        <td><span class="abc-tag ${abcClass}">Curva ${p.abc}</span></td>
        <td class="r">${p.stock} un.</td>
        <td class="r" style="color:var(--ink-35)">${p.min} un.</td>
        <td class="r">${p.prev} un.</td>
        <td>
          <div class="coverage-wrap">
            <span style="font-size:12px; font-weight:600; color:${coverageColor}; white-space:nowrap; min-width:28px;">${p.coverage}d</span>
            <div class="coverage-bar"><div class="coverage-fill" style="width:${coveragePct}%; background:${coverageColor};"></div></div>
          </div>
        </td>
        <td class="r"><strong style="color:${p.sug > 0 ? 'var(--sage)' : 'var(--ink-35)'}">+${p.sug} un.</strong></td>
        <td style="color:var(--ink-60); font-size:12px;">${p.supplier}</td>
        <td><span class="status-badge ${statusClass}">${statusLabel}</span></td>
      </tr>`;
  }).join('');

  /* Atualiza KPIs */
  updateForecastKPIs(filtered);

  /* Atualiza contador */
  const countEl = document.getElementById('table-count');
  if (countEl) countEl.textContent = `Exibindo ${filtered.length} itens`;

  const badgeEl = document.getElementById('sug-badge');
  if (badgeEl) badgeEl.textContent = `${filtered.length} itens`;

  /* Renderiza Painéis Laterais */
  renderSidePanels(filtered);

  /* Seleção de linhas — re-registra listeners a cada render */
  const checks     = tableBody.querySelectorAll('.row-check');
  const checkAll   = document.getElementById('check-all');
  const countSpan  = document.getElementById('selected-count');

  const updateCount = () => {
    const n = tableBody.querySelectorAll('.row-check:checked').length;
    if (countSpan) countSpan.textContent = n;
  };

  if (checkAll) {
    /* Remove listener antigo clonando o nó */
    const newCheckAll = checkAll.cloneNode(true);
    checkAll.parentNode.replaceChild(newCheckAll, checkAll);
    newCheckAll.addEventListener('change', () => {
      checks.forEach(c => {
        c.checked = newCheckAll.checked;
        c.closest('tr').classList.toggle('row-selected', c.checked);
      });
      updateCount();
    });
  }

  checks.forEach(c => {
    c.addEventListener('change', () => {
      c.closest('tr').classList.toggle('row-selected', c.checked);
      updateCount();
    });
  });
}

/* ══ HISTÓRICO DE PEDIDOS — busca do banco ══ */
let _allOrders = [];

async function loadHistoricoCompras() {
  const body    = document.getElementById('history-table-body');
  const countEl = document.getElementById('history-count');
  if (!body) return;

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

    _allOrders = (result.compras || []).map(c => ({
      id:       `PED-${String(c.id).padStart(4,'0')}`,
      rawId:    c.id,
      date:     c.criado_em ? new Date(c.criado_em).toLocaleDateString('pt-BR') : '—',
      product:  c.fornecedor_nome || '—',
      qty:      c.itens_count || 0,
      supplier: c.fornecedor_nome || '—',
      total:    c.valor_total
        ? 'R$ ' + parseFloat(c.valor_total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
        : '—',
      delivery: c.data_entrega_prevista
        ? new Date(c.data_entrega_prevista).toLocaleDateString('pt-BR')
        : '—',
      status:   c.status === 'recebido' ? 'entregue'
              : c.status === 'pendente' ? 'pendente'
              : c.status === 'cancelado' ? 'cancelado'
              : 'transito',
      user:     c.usuario_nome || '—',
    }));

    renderHistory();
  } catch (err) {
    console.error('Erro ao carregar histórico de compras:', err);
  }
}

function renderHistory(filterStatus = '') {
  const body    = document.getElementById('history-table-body');
  const countEl = document.getElementById('history-count');
  if (!body) return;

  const filtered = filterStatus
    ? _allOrders.filter(o => o.status === filterStatus)
    : _allOrders;

  const statusLabel = { entregue: 'Entregue', transito: 'Em trânsito', pendente: 'Pendente', cancelado: 'Cancelado' };

  if (filtered.length === 0) {
    body.innerHTML = '<tr><td colspan="9" style="text-align:center;padding:24px;color:rgba(13,21,16,0.4)">Nenhum pedido encontrado.</td></tr>';
    if (countEl) countEl.textContent = 'Exibindo 0 registros';
    return;
  }

  body.innerHTML = filtered.map(o => `
    <tr>
      <td style="font-size:12px; font-weight:600; color:var(--ink-60);">${o.id}</td>
      <td>${o.date}</td>
      <td><span class="prod-name">${o.product}</span></td>
      <td class="r">${o.qty} it.</td>
      <td style="font-size:12px; color:var(--ink-60);">${o.supplier}</td>
      <td class="r" style="font-weight:600;">${o.total}</td>
      <td>${o.delivery}</td>
      <td><span class="status-dot ${o.status}">${statusLabel[o.status] || o.status}</span></td>
      <td style="font-size:12px; color:var(--ink-60);">${o.user}</td>
    </tr>`).join('');

  if (countEl) countEl.textContent = `Exibindo ${filtered.length} registros`;
}

/* ══ EXPORTAR CSV ══ */
function exportTableCSV() {
  const rows = [
    ['Produto', 'Curva', 'Estoque Atual', 'Mín. Config.', 'Prev. (30d)', 'Cobertura (dias)', 'Sugestão (un.)', 'Fornecedor', 'Status']
  ];
  allProducts.forEach(p => {
    rows.push([p.name, `Curva ${p.abc}`, p.stock, p.min, p.prev, p.coverage, p.sug, p.supplier, p.status]);
  });
  const csv = rows.map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `sugestoes-reposicao-${Date.now()}.csv`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  toast('CSV exportado com sucesso!', 'success');
}

function exportHistoryCSV() {
  const rows = [
    ['Nº Pedido', 'Data', 'Fornecedor', 'Itens', 'Valor Total', 'Prev. Entrega', 'Status', 'Usuário']
  ];
  _allOrders.forEach(o => {
    rows.push([o.id, o.date, o.supplier, o.qty, o.total, o.delivery, o.status, o.user]);
  });
  const csv = '\uFEFF' + rows.map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `historico-pedidos-${new Date().toISOString().slice(0,10)}.csv`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
  toast('Histórico exportado com sucesso!', 'success');
}

/* ══ INICIALIZAÇÃO DA UI ══ */
function initUI() {
  /* Filtros de período */
  document.querySelectorAll('#filter-period .ftab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#filter-period .ftab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      toast(`Período ajustado para ${btn.dataset.val} dias.`, 'info');
    });
  });

  /* Troca de produto no gráfico */
  document.getElementById('product-select')?.addEventListener('change', e => {
    initChart(e.target.value);
    toast(`Gráfico atualizado: ${e.target.options[e.target.selectedIndex].text}`, 'info');
  });

  /* Filtros da tabela */
  const applyTableFilters = () => {
    const curve = document.getElementById('filter-curve')?.value || '';
    const cat   = document.getElementById('filter-category')?.value || '';
    const txt   = document.getElementById('search-table')?.value || '';
    renderTable(curve, cat, txt);
  };

  document.getElementById('filter-curve')?.addEventListener('change', applyTableFilters);
  document.getElementById('filter-category')?.addEventListener('change', applyTableFilters);
  document.getElementById('search-table')?.addEventListener('input', applyTableFilters);

  /* Limpar filtros */
  document.getElementById('btn-clear-filters')?.addEventListener('click', () => {
    const curve = document.getElementById('filter-curve');
    const cat   = document.getElementById('filter-category');
    const txt   = document.getElementById('search-table');
    if (curve) curve.value = '';
    if (cat)   cat.value   = '';
    if (txt)   txt.value   = '';
    document.querySelectorAll('#filter-period .ftab').forEach((b, i) => b.classList.toggle('active', i === 0));
    renderTable();
    toast('Filtros limpos.', 'info');
  });

  /* Filtro de histórico */
  document.getElementById('filter-history-status')?.addEventListener('change', e => renderHistory(e.target.value));

  /* Aprovação em lote */
  document.getElementById('btn-batch-approve')?.addEventListener('click', () => {
    const count = document.querySelectorAll('#forecast-table-body .row-check:checked').length;
    if (count > 0) {
      toast(`${count} pedido(s) de reposição gerado(s) com sucesso!`, 'success');
      /* Desmarca todas */
      document.querySelectorAll('#forecast-table-body .row-check').forEach(c => {
        c.checked = false;
        c.closest('tr').classList.remove('row-selected');
      });
      const checkAll = document.getElementById('check-all');
      if (checkAll) checkAll.checked = false;
      const countSpan = document.getElementById('selected-count');
      if (countSpan) countSpan.textContent = '0';
    } else {
      toast('Selecione ao menos um produto para reposição.', 'error');
    }
  });

  document.getElementById('btn-batch-reject')?.addEventListener('click', () => {
    const count = document.querySelectorAll('#forecast-table-body .row-check:checked').length;
    if (count > 0) {
      toast(`${count} sugestão(ões) rejeitada(s).`, 'info');
      document.querySelectorAll('#forecast-table-body .row-check').forEach(c => {
        c.checked = false;
        c.closest('tr').classList.remove('row-selected');
      });
      const checkAll = document.getElementById('check-all');
      if (checkAll) checkAll.checked = false;
      const countSpan = document.getElementById('selected-count');
      if (countSpan) countSpan.textContent = '0';
    } else {
      toast('Selecione ao menos um produto.', 'error');
    }
  });

  /* Exportar CSV */
  document.getElementById('btn-export-table')?.addEventListener('click', exportTableCSV);
  document.getElementById('btn-export-history')?.addEventListener('click', exportHistoryCSV);

  /* Botões Atualizar (topbar e page-header) — recarrega dados reais */
  const handleRefresh = async () => {
    await Promise.all([fetchProductsForForecast(), loadHistoricoCompras()]);
    toast('Dados atualizados com sucesso.', 'success');
  };
  document.getElementById('btn-refresh')?.addEventListener('click', handleRefresh);
  document.getElementById('btn-refresh-prev')?.addEventListener('click', handleRefresh);

  /* Botão Exportar topbar */
  document.getElementById('btn-export-prev')?.addEventListener('click', exportTableCSV);
  document.getElementById('btn-export')?.addEventListener('click', exportTableCSV);

  /* Botão Notificações */
  document.getElementById('btn-notif')?.addEventListener('click', () => toast('4 alertas não lidos.', 'info'));

  /* Botões "Ver todos" no painel lateral */
  document.querySelectorAll('.panel-link').forEach(btn => {
    btn.addEventListener('click', e => {
      e.preventDefault();
      toast('Abrindo visão completa…', 'info');
    });
  });
}

function updateForecastKPIs(data) {
  const sugCount = data.filter(p => p.sug > 0).length;
  const curvaA   = data.filter(p => p.abc === 'A').length;
  const rupturas = data.filter(p => p.status === 'Crítico').length;

  const sugEl = document.getElementById('sug-count');
  if (sugEl) sugEl.textContent = sugCount;

  const curvaAEl = document.getElementById('kpi-curva-a');
  if (curvaAEl) curvaAEl.textContent = curvaA;

  const rupturasEl = document.getElementById('kpi-rupturas');
  if (rupturasEl) rupturasEl.textContent = rupturas;

  // Atualiza badges da sidebar
  const criticos = allProducts.filter(p => p.status === 'Crítico').length;
  const alertas  = allProducts.filter(p => p.status === 'Alerta').length;
  const vencendo = allProducts.filter(p => {
    if (!p.validade) return false;
    const d = new Date(p.validade);
    const diff = (d - new Date()) / 86400000;
    return diff > 0 && diff <= 30;
  }).length;

  const stockBadge = document.querySelector('.sb-item[href*="estoque"] .sb-badge');
  if (stockBadge) {
    const count = criticos + alertas;
    stockBadge.textContent = count;
    stockBadge.style.display = count > 0 ? '' : 'none';
  }

  const expiryBadge = document.querySelector('.sb-item[href*="vencimentos"] .sb-badge');
  if (expiryBadge) {
    expiryBadge.textContent = vencendo;
    expiryBadge.style.display = vencendo > 0 ? '' : 'none';
  }
}

function renderSidePanels(data) {
  // Alertas de Cobertura Crítica
  const insufList = document.getElementById('insuf-list');
  if (insufList) {
    const criticos = data.filter(p => p.coverage <= 15).slice(0, 4);
    if (criticos.length === 0) {
      insufList.innerHTML = '<div style="padding:20px;text-align:center;color:var(--ink-35);font-size:12px;">Nenhum alerta crítico.</div>';
    } else {
      insufList.innerHTML = criticos.map(p => `
        <div class="palert ${p.coverage <= 7 ? 'crit' : 'warn'}">
          <div class="palert-icon ${p.coverage <= 7 ? 'crit' : 'warn'}">
            <svg viewBox="0 0 14 14" fill="none"><path d="M7 1.5L13.5 12.5H.5L7 1.5Z" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/><path d="M7 6v2.5M7 10v.5" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>
          </div>
          <div class="palert-body">
            <p class="palert-title">${p.name}</p>
            <p class="palert-desc">Cobertura: ${p.coverage} dias · mín: ${p.min}u</p>
          </div>
          <span class="palert-time">${p.coverage}d</span>
        </div>
      `).join('');
    }
  }

  // Previsão Resumida (IA List)
  const iaList = document.getElementById('ia-forecast-list');
  if (iaList) {
    const topGiro = data.sort((a, b) => b.prev - a.prev).slice(0, 4);
    if (topGiro.length === 0) {
      iaList.innerHTML = '<div style="padding:20px;text-align:center;color:var(--ink-35);font-size:12px;">Sem dados de previsão.</div>';
    } else {
      iaList.innerHTML = topGiro.map(p => {
        const trend = p.abc === 'A' ? 'high' : p.abc === 'B' ? 'mid' : 'low';
        const icon = trend === 'high' ? '<svg viewBox="0 0 14 14" fill="none"><path d="M7 2v10M3 6l4-4 4 4" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>'
                   : trend === 'mid' ? '<svg viewBox="0 0 14 14" fill="none"><path d="M2 7h10" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>'
                   : '<svg viewBox="0 0 14 14" fill="none"><path d="M7 2v10M3 8l4 4 4-4" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        return `
          <li class="ia-item ${trend}">
            <div class="ia-ico ${trend === 'mid' ? 'mid' : trend === 'low' ? 'low' : ''}">${icon}</div>
            <div class="ia-body"><p class="ia-prod">${p.name}</p><p class="ia-reason">Curva ${p.abc} · Giro: ${p.prev}u/mês</p></div>
            <div class="ia-forecast"><span class="ia-pct">${p.abc === 'A' ? '+12%' : 'Estável'}</span><span class="ia-lbl">demanda</span></div>
          </li>
        `;
      }).join('');
    }
  }
}

/* ══ INICIALIZAÇÃO ══ */
document.addEventListener('DOMContentLoaded', () => {
  initSidebar();
  initDate();
  initChart('dipirona');
  initUI();
  fetchProductsForForecast();
  loadHistoricoCompras();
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
