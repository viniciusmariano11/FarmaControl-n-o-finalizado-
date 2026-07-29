// ── Guard de sessão ──────────────────────────────────────────────────────────
(function() {
  const raw = sessionStorage.getItem('farmacontrol_usuario');
  if (!raw) {
    window.location.replace('../../auth/auth.html');
    throw new Error('Redirecionando para login');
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

let _dashboardKpis = {};

async function loadDashboardStats() {
  try {
    // Modo Demonstração (interceptado globalmente)
    const res = await fetch(`${API_BASE}/dashboard/stats`);
    
    const result = await res.json();
    if (result.ok) {
      const { kpis, movimentacoes_semana, top_produtos, produtos_criticos } = result;
      _dashboardKpis = kpis;

      // Renderiza Tabela de Produtos Críticos
      const tbody = document.getElementById('table-body');
      if (tbody && produtos_criticos) {
        tbody.innerHTML = produtos_criticos.map(p => {
          const statusLabel = p.status_classe === 'crit' ? 'Crítico' : 'Baixo';
          const validade = p.data_validade ? new Date(p.data_validade).toLocaleDateString('pt-BR', { month: '2-digit', year: 'numeric' }) : '—';
          return `
            <tr data-status="${p.status_classe}">
              <td><span class="prod-name">${p.nome}</span></td>
              <td>${p.categoria}</td>
              <td><span class="lot-pill">${p.lote}</span></td>
              <td class="r">${p.quantidade}</td>
              <td class="r">${p.estoque_minimo}</td>
              <td>${validade}</td>
              <td><span class="status-badge ${p.status_classe}">${statusLabel}</span></td>
              <td class="c"><button class="row-btn" onclick="window.location.href='../estoque/estoque.html'">Repor</button></td>
            </tr>`;
        }).join('');

        // Atualiza o contador de itens críticos no cabeçalho da tabela
        const badge = document.querySelector('.card-head-l .badge');
        if (badge) badge.textContent = `${produtos_criticos.length} itens`;
      }

      // Mapeamento de texto do card → chave do KPI
      const kpiTextMap = [
        { text: 'Total em Estoque',    key: 'total_itens'        },
        { text: 'Estoque Crítico',     key: 'estoque_critico'    },
        { text: 'Vencem em 30 dias',   key: 'vencendo_30'        },
        { text: 'Saídas Hoje',         key: 'saidas_hoje'        },
        { text: 'Entradas Hoje',       key: 'entradas_hoje'      },
        { text: 'Compras Pendentes',   key: 'compras_pendentes'  },
        { text: 'Fornecedores Ativos', key: 'fornecedores_ativos'},
        { text: 'Valor em Estoque',    key: 'valor_estoque'      },
      ];

      document.querySelectorAll('.kpi-value[data-target]').forEach(el => {
        const card = el.closest('.kpi-card');
        if (!card) return;
        const cardText = card.textContent;
        for (const { text, key } of kpiTextMap) {
          if (cardText.includes(text) && kpis[key] !== undefined) {
            el.dataset.target = kpis[key];
            break;
          }
        }
      });

      // Reinicializa os contadores com os novos valores
      initCounters();

      // Renderiza Ranking de Produtos (Top Dispensados)
      const rankList = document.getElementById('rank-list');
      if (rankList && top_produtos) {
        const maxSaidas = top_produtos.length > 0 ? Math.max(...top_produtos.map(p => p.total_saidas)) : 1;
        rankList.innerHTML = top_produtos.map((p, i) => {
          const pct = (p.total_saidas / maxSaidas) * 100;
          return `
            <li class="rank-item">
              <span class="rank-pos">${i + 1}</span>
              <div class="rank-info">
                <span class="rank-name">${p.produto_nome}</span>
                <div class="rank-bar-wrap"><div class="rank-bar" style="width:${pct}%"></div></div>
              </div>
              <span class="rank-val">${p.total_saidas}</span>
            </li>`;
        }).join('');
      }

      // Renderiza Alertas Ativos (Painel Lateral)
      const palerts = document.getElementById('palerts');
      if (palerts && produtos_criticos) {
        palerts.innerHTML = produtos_criticos.slice(0, 5).map(p => {
          const icon = p.status_classe === 'crit' ? 
            `<svg viewBox="0 0 14 14" fill="none"><path d="M7 1.5L13.5 12.5H.5L7 1.5Z" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/><path d="M7 6v2.5M7 10v.5" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>` :
            `<svg viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.5" stroke="currentColor" stroke-width="1.1"/><path d="M7 4.5v3M7 9v.5" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>`;
          
          return `
            <div class="palert ${p.status_classe}">
              <div class="palert-icon ${p.status_classe}">${icon}</div>
              <div class="palert-body">
                <p class="palert-title">${p.nome} — ${p.status_classe === 'crit' ? 'crítico' : 'baixo'}</p>
                <p class="palert-desc">${p.quantidade} unidades restantes · mín: ${p.estoque_minimo}</p>
              </div>
              <span class="palert-time">agora</span>
            </div>`;
        }).join('');
        
        // Atualiza badge de alertas no painel
        const alertBadge = document.querySelector('.panel-hd .badge.red');
        if (alertBadge) alertBadge.textContent = produtos_criticos.length;
      }

      // Renderiza Gráfico de Saídas (7 dias)
      const barsGroup = document.getElementById('bars-group');
      if (barsGroup && movimentacoes_semana) {
        const maxVal = Math.max(...movimentacoes_semana.map(m => m.total), 10);
        barsGroup.innerHTML = movimentacoes_semana.map(m => {
          const pct = (m.total / maxVal) * 100;
          const date = new Date(m.dia);
          const label = date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
          const isToday = new Date().toDateString() === date.toDateString();
          return `
            <div class="bar-col ${isToday ? 'today' : ''}">
              <div class="bar-tip">${label} · ${m.total}</div>
              <div class="bar-fill" style="--pct:${pct}%"></div>
              <span class="bar-label">${isToday ? 'Hoje' : label}</span>
            </div>`;
        }).join('');
      }

      // Atualiza badges de alerta na sidebar
      const totalAlertas = (kpis.estoque_critico || 0) + (kpis.vencendo_30 || 0) + (kpis.vencidos || 0);
      document.querySelectorAll('.nav-badge, .sb-badge').forEach(b => {
        b.textContent = totalAlertas;
        b.style.display = totalAlertas > 0 ? '' : 'none';
      });

    } else {
      throw new Error('Resposta da API não foi ok');
    }
  } catch (err) {
    console.error('Erro ao carregar estatísticas do dashboard:', err);
    throw err;
  }
}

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

  /* Atalho de teclado Ctrl+B */
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'b') { e.preventDefault(); btnC?.click(); }
    if (e.key === 'Escape') closeMobile();
  });
}

function initCounters() {
  document.querySelectorAll('.kpi-value[data-target]').forEach(el => {
    const target = +el.dataset.target; 
    let done = false;
    const obs = new IntersectionObserver(([e]) => { 
      if (e.isIntersecting && !done) { 
        done = true; 
        obs.disconnect(); 
        const t0 = performance.now(); 
        (function s(now) { 
          const p = Math.min((now-t0)/900,1); 
          el.textContent = Math.round(EASE(p)*target).toLocaleString('pt-BR'); 
          if(p<1) requestAnimationFrame(s); 
        })(t0); 
      } 
    }, {threshold:0.1});
    obs.observe(el);
  });
}

function initFilter() {
  const tableBody = document.getElementById('table-body');
  if (!tableBody) return;
  
  const rows = [...tableBody.querySelectorAll('tr')];
  const cnt = document.getElementById('filter-count');
  
  document.querySelectorAll('.ftab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.ftab').forEach(t => t.classList.remove('active')); 
      tab.classList.add('active');
      
      const f = tab.dataset.filter; 
      let v = 0;
      rows.forEach(r => { 
        const ok = f === 'all' || r.dataset.status === f; 
        r.style.display = ok ? '' : 'none'; 
        if(ok) v++; 
      });
      if(cnt) cnt.textContent = `Exibindo ${v} de ${rows.length} itens`;
    });
  });
}

let toastT;
function toast(msg, type='success') {
  let el = document.getElementById('fc-toast');
  if (!el) { 
    el = document.createElement('div'); 
    el.id = 'fc-toast'; 
    el.setAttribute('role','status'); 
    el.style.cssText = 'position:fixed;bottom:22px;right:22px;display:flex;align-items:center;gap:8px;padding:10px 15px;border-radius:9px;font-family:Outfit,sans-serif;font-size:12.5px;font-weight:500;color:white;z-index:9999;pointer-events:none;opacity:0;transform:translateY(10px) scale(0.97);transition:all 0.25s cubic-bezier(0.23,1,0.32,1);max-width:300px;box-shadow:0 6px 20px rgba(0,0,0,0.18);'; 
    document.body.appendChild(el); 
  }
  const bg = {
    success: 'linear-gradient(135deg,#4a7c59,#3a6447)',
    error: 'linear-gradient(135deg,#c03a3a,#a02e2e)',
    info: 'linear-gradient(135deg,#2e6da4,#235590)'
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

function initEvents() {
  // Botão Atualizar — recarrega dados reais do banco
  document.getElementById('btn-refresh')?.addEventListener('click', async () => {
    const svg = document.querySelector('#btn-refresh svg');
    if (svg) {
      svg.style.transition = 'transform 0.6s';
      svg.style.transform  = 'rotate(360deg)';
      setTimeout(() => { svg.style.transition = 'none'; svg.style.transform = 'rotate(0deg)'; }, 650);
    }
    try {
      await loadDashboardStats();
      initCounters();
      toast('Dados atualizados com sucesso.', 'success');
    } catch (err) {
      toast('Erro ao atualizar dados.', 'error');
    }
  });

  // Botão Exportar
  document.querySelectorAll('.ghost-btn').forEach(btn => {
    if (btn.textContent.includes('Exportar')) {
      btn.addEventListener('click', () => {
        handleExport();
      });
    }
  });

  // Botão Nova Entrada
  document.querySelectorAll('.tb-btn').forEach(btn => {
    if (btn.textContent.includes('Nova entrada')) {
      btn.addEventListener('click', () => {
        handleNewEntry();
      });
    }
  });

  // Botão Registrar Saída
  document.querySelectorAll('.tb-btn.primary').forEach(btn => {
    if (btn.textContent.includes('Registrar saída')) {
      btn.addEventListener('click', () => {
        handleRegisterExit();
      });
    }
  });

  // Botões da tabela
  document.querySelectorAll('.row-btn').forEach(btn => btn.addEventListener('click', e => {
    const name = e.target.closest('tr')?.querySelector('.prod-name')?.textContent || 'produto';
    toast(btn.textContent === 'Repor' ? `Reposição criada: ${name}` : `Abrindo ficha: ${name}`, btn.textContent === 'Repor' ? 'success' : 'info');
  }));

  // Botão Notificações
  document.getElementById('btn-notif')?.addEventListener('click', () => toast('4 alertas não lidos.', 'info'));

  // Botões de link (Ver todos, Ver relatório, Ver análise)
  document.querySelectorAll('.card-link, .panel-link').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const text = btn.textContent.trim();
      handleLinkClick(text, btn);
    });
  });
}

function handleExport() {
  const k = _dashboardKpis;
  const csv = [
    `Dashboard FarmaControl — Exportado em ${new Date().toLocaleString('pt-BR')}`,
    '',
    'KPI,Valor',
    `Total de Itens em Estoque,${k.total_itens ?? ''}`,
    `Valor Total em Estoque (R$),${k.valor_estoque ?? ''}`,
    `Itens com Estoque Crítico,${k.estoque_critico ?? ''}`,
    `Itens com Estoque Baixo,${k.estoque_baixo ?? ''}`,
    `Lotes Vencidos,${k.vencidos ?? ''}`,
    `Lotes Vencendo em 30 dias,${k.vencendo_30 ?? ''}`,
    `Lotes Vencendo em 60 dias,${k.vencendo_60 ?? ''}`,
    `Saídas Hoje,${k.saidas_hoje ?? ''}`,
    `Entradas Hoje,${k.entradas_hoje ?? ''}`,
    `Compras Pendentes,${k.compras_pendentes ?? ''}`,
    `Fornecedores Ativos,${k.fornecedores_ativos ?? ''}`,
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url  = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `dashboard-export-${new Date().toISOString().slice(0,10)}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  toast('Dados exportados com sucesso!', 'success');
}

function handleNewEntry() {
  // Abre modal ou formulário para nova entrada
  const modal = createModal('Nova Entrada de Medicamento', `
    <form id="new-entry-form" style="display: flex; flex-direction: column; gap: 12px;">
      <div>
        <label style="display: block; font-size: 12px; font-weight: 500; margin-bottom: 4px; color: #0d1510;">Nome do Medicamento</label>
        <input type="text" placeholder="Ex: Dipirona 500mg" style="width: 100%; padding: 8px; border: 1px solid #e0e0e0; border-radius: 6px; font-size: 12px; font-family: Outfit, sans-serif;">
      </div>
      <div>
        <label style="display: block; font-size: 12px; font-weight: 500; margin-bottom: 4px; color: #0d1510;">Quantidade</label>
        <input type="number" placeholder="0" min="0" style="width: 100%; padding: 8px; border: 1px solid #e0e0e0; border-radius: 6px; font-size: 12px; font-family: Outfit, sans-serif;">
      </div>
      <div>
        <label style="display: block; font-size: 12px; font-weight: 500; margin-bottom: 4px; color: #0d1510;">Data de Vencimento</label>
        <input type="date" style="width: 100%; padding: 8px; border: 1px solid #e0e0e0; border-radius: 6px; font-size: 12px; font-family: Outfit, sans-serif;">
      </div>
      <div style="display: flex; gap: 8px; margin-top: 8px;">
        <button type="submit" style="flex: 1; padding: 8px; background: #4a7c59; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 500; font-family: Outfit, sans-serif;">Registrar</button>
        <button type="button" onclick="this.closest('[data-modal]').remove()" style="flex: 1; padding: 8px; background: #f4f1eb; color: #0d1510; border: 1px solid #e0e0e0; border-radius: 6px; cursor: pointer; font-weight: 500; font-family: Outfit, sans-serif;">Cancelar</button>
      </div>
    </form>
  `);

  modal.querySelector('#new-entry-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    toast('Medicamento registrado com sucesso!', 'success');
    modal.remove();
  });
}

function handleRegisterExit() {
  // Abre modal ou formulário para registrar saída
  const modal = createModal('Registrar Saída de Medicamento', `
    <form id="register-exit-form" style="display: flex; flex-direction: column; gap: 12px;">
      <div>
        <label style="display: block; font-size: 12px; font-weight: 500; margin-bottom: 4px; color: #0d1510;">Medicamento</label>
        <select style="width: 100%; padding: 8px; border: 1px solid #e0e0e0; border-radius: 6px; font-size: 12px; font-family: Outfit, sans-serif;">
          <option>Selecione um medicamento...</option>
          <option>Dipirona 500mg</option>
          <option>Amoxicilina 500mg</option>
          <option>Ibuprofeno 200mg</option>
        </select>
      </div>
      <div>
        <label style="display: block; font-size: 12px; font-weight: 500; margin-bottom: 4px; color: #0d1510;">Quantidade</label>
        <input type="number" placeholder="0" min="0" style="width: 100%; padding: 8px; border: 1px solid #e0e0e0; border-radius: 6px; font-size: 12px; font-family: Outfit, sans-serif;">
      </div>
      <div>
        <label style="display: block; font-size: 12px; font-weight: 500; margin-bottom: 4px; color: #0d1510;">Motivo da Saída</label>
        <select style="width: 100%; padding: 8px; border: 1px solid #e0e0e0; border-radius: 6px; font-size: 12px; font-family: Outfit, sans-serif;">
          <option>Dispensação</option>
          <option>Devolução</option>
          <option>Perda</option>
          <option>Ajuste</option>
        </select>
      </div>
      <div style="display: flex; gap: 8px; margin-top: 8px;">
        <button type="submit" style="flex: 1; padding: 8px; background: #4a7c59; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 500; font-family: Outfit, sans-serif;">Registrar</button>
        <button type="button" onclick="this.closest('[data-modal]').remove()" style="flex: 1; padding: 8px; background: #f4f1eb; color: #0d1510; border: 1px solid #e0e0e0; border-radius: 6px; cursor: pointer; font-weight: 500; font-family: Outfit, sans-serif;">Cancelar</button>
      </div>
    </form>
  `);

  modal.querySelector('#register-exit-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    toast('Saída registrada com sucesso!', 'success');
    modal.remove();
  });
}

function handleLinkClick(linkText, btn) {
  const actions = {
    'Ver todos →': () => handleVerTodos(btn),
    'Ver relatório →': () => handleVerRelatorio(),
    'Ver análise →': () => handleVerAnalise()
  };
  if (actions[linkText]) actions[linkText]();
  else toast(`Abrindo: ${linkText}`, 'info');
}

function handleVerTodos(btn) {
  // Detecta contexto: painel de alertas ou tabela de medicamentos
  const isPanelAlerts = btn?.closest('.panel-section') !== null;
  const isTable = btn?.closest('.card') !== null && !isPanelAlerts;

  if (isPanelAlerts) {
    openVerTodosAlertas();
  } else {
    // Contexto da tabela — expande para mostrar todos os itens
    const tbody = document.getElementById('table-body');
    if (!tbody) return;
    const hidden = [...tbody.querySelectorAll('tr')].filter(r => r.style.display === 'none');
    if (hidden.length) {
      hidden.forEach(r => r.style.display = '');
      btn.textContent = 'Ver menos ←';
      const cnt = document.getElementById('filter-count');
      if (cnt) cnt.textContent = `Exibindo todos os itens`;
    } else {
      // Volta ao estado padrão
      const rows = [...tbody.querySelectorAll('tr')];
      rows.forEach((r, i) => r.style.display = i >= 6 ? 'none' : '');
      btn.textContent = 'Ver todos →';
      const cnt = document.getElementById('filter-count');
      if (cnt) cnt.textContent = `Exibindo 6 de ${rows.length} itens`;
    }
  }
}

function openVerTodosAlertas() {
  const alertas = [
    { tipo: 'crit', titulo: 'Dipirona 500mg — estoque crítico', desc: 'Apenas 8 unidades restantes, 84% abaixo do mínimo operacional.', detail: 'Lote LP-2041 · Validade: 12/2025 · Fornecedor: Farmoquímica · Sugestão IA: repor 92 unidades', tempo: 'agora', acao: 'Repor' },
    { tipo: 'crit', titulo: 'Ibuprofeno 600mg — crítico', desc: '5 unidades restantes, 89% abaixo do mínimo. Alta demanda prevista pela IA.', detail: 'Lote IB-3391 · Validade: 05/2026 · Fornecedor: EMS · Sugestão IA: repor 80 unidades', tempo: '2m', acao: 'Repor' },
    { tipo: 'crit', titulo: 'Lote LP-2041 vence em 18 dias', desc: 'Dipirona 500mg · 24 unidades do lote LP-2041 vencem em 07/04/2026.', detail: 'Valor em risco: R$ 288,00 · Ação: acelerar dispensação ou devolver ao fornecedor', tempo: '4h', acao: 'Ver lote' },
    { tipo: 'warn', titulo: 'Lote OM-3310 vence em 26 dias', desc: 'Omeprazol 20mg · 60 unidades com validade próxima.', detail: 'Lote OM-3310 · Validade: 15/04/2026 · Valor em risco: R$ 420,00', tempo: '1h', acao: 'Ver lote' },
    { tipo: 'warn', titulo: 'Losartana 50mg — abaixo do mínimo', desc: '14 unidades restantes contra mínimo de 60. Risco de ruptura em 3 dias.', detail: 'Lote LS-1187 · Validade: 08/2026 · Sugestão IA: repor 46 unidades imediatamente', tempo: '2h', acao: 'Repor' },
    { tipo: 'warn', titulo: 'Amoxicilina 500mg — baixo estoque', desc: '22 unidades restantes, mínimo é 40. Antibiótico de alta rotatividade.', detail: 'Lote AM-0932 · Validade: 03/2026 · Fornecedor: Medley · Sugestão: repor 40 unidades', tempo: '3h', acao: 'Repor' },
    { tipo: 'info', titulo: 'IA prevê pico de demanda — Gripe', desc: 'Modelo detectou padrão sazonal. Dipirona e Ibuprofeno devem ter alta de 48–65% nas próximas 2 semanas.', detail: 'Confiança do modelo: 91% · Baseado em histórico 2023–2025 e dados climáticos · Ação recomendada: antecipar compras', tempo: 'IA', acao: 'Ver previsão' },
    { tipo: 'info', titulo: 'Pedido de reposição pendente', desc: 'Losartana 50mg aguarda aprovação do gestor há 6 horas.', detail: 'Pedido #REP-2241 · Criado por: Sistema IA · Valor estimado: R$ 310,00 · Fornecedor: Biolab', tempo: '5h', acao: 'Aprovar' }
  ];

  const cores = {
    crit: { label: 'Crítico', lbg: 'rgba(192,58,58,0.1)', lclr: '#c03a3a' },
    warn: { label: 'Alerta',  lbg: 'rgba(184,122,26,0.1)', lclr: '#b87a1a' },
    info: { label: 'Info',    lbg: 'rgba(46,109,164,0.1)', lclr: '#2e6da4' }
  };

  const crits = alertas.filter(a => a.tipo === 'crit').length;
  const warns = alertas.filter(a => a.tipo === 'warn').length;
  const infos = alertas.filter(a => a.tipo === 'info').length;

  const statsHtml = `<div class="fc-stat-grid">
    <div class="fc-stat"><p>Total de alertas</p><span class="fc-stat-val">8</span><small>ativos agora</small></div>
    <div class="fc-stat"><p>Críticos</p><span class="fc-stat-val down">${crits}</span><small>ação imediata</small></div>
    <div class="fc-stat"><p>Alertas</p><span class="fc-stat-val warn">${warns}</span><small>atenção necessária</small></div>
    <div class="fc-stat"><p>Informativos</p><span class="fc-stat-val">${infos}</span><small>monitoramento</small></div>
  </div>`;

  const rows = alertas.map(a => {
    const c = cores[a.tipo];
    return `<div class="fc-alerta-row ${a.tipo}">
      <div style="padding-top:1px">
        <span class="fc-pill ${a.tipo === 'crit' ? 'crit' : a.tipo === 'warn' ? 'warn' : 'info'}">${c.label}</span>
      </div>
      <div class="fc-alerta-body">
        <h4>${a.titulo}</h4>
        <p>${a.desc}</p>
        <p class="fc-alerta-detail">${a.detail}</p>
      </div>
      <div class="fc-alerta-meta">
        <span>${a.tempo}</span>
        <button class="fc-btn-sm" onclick="toast('Ação: ${a.acao}','success')">${a.acao}</button>
      </div>
    </div>`;
  }).join('');

  createModal(
    'Alertas Ativos',
    'Central de notificações do sistema · Última atualização: agora',
    statsHtml + '<p class="fc-section-title">Todos os alertas</p>' + rows,
    'lg'
  );
}

function handleVerRelatorio() {
  const itens = [
    { pos: 1, nome: 'Dipirona 500mg',    cat: 'Analgésico',        qtd: 480, receita: 2880, ticket: 6.00,  var: +14, estoque: 8,   min: 50  },
    { pos: 2, nome: 'Metformina 850mg',  cat: 'Antidiabético',     qtd: 392, receita: 3136, ticket: 8.00,  var: -5,  estoque: 91,  min: 80  },
    { pos: 3, nome: 'Losartana 50mg',    cat: 'Anti-hipertensivo', qtd: 358, receita: 2506, ticket: 7.00,  var: +2,  estoque: 14,  min: 60  },
    { pos: 4, nome: 'Omeprazol 20mg',    cat: 'Antiácido',         qtd: 310, receita: 2170, ticket: 7.00,  var: +9,  estoque: 37,  min: 50  },
    { pos: 5, nome: 'Amoxicilina 500mg', cat: 'Antibiótico',       qtd: 274, receita: 3288, ticket: 12.00, var: -3,  estoque: 22,  min: 40  },
    { pos: 6, nome: 'Ibuprofeno 600mg',  cat: 'Anti-inflamatório', qtd: 231, receita: 1848, ticket: 8.00,  var: +22, estoque: 5,   min: 45  },
    { pos: 7, nome: 'Atenolol 25mg',     cat: 'Anti-hipertensivo', qtd: 198, receita: 1188, ticket: 6.00,  var: 0,   estoque: 63,  min: 50  },
    { pos: 8, nome: 'Sinvastatina 20mg', cat: 'Hipolipemiante',    qtd: 172, receita: 1548, ticket: 9.00,  var: -8,  estoque: 55,  min: 40  },
    { pos: 9, nome: 'Metoprolol 50mg',   cat: 'Anti-hipertensivo', qtd: 143, receita: 1001, ticket: 7.00,  var: +4,  estoque: 44,  min: 35  },
    { pos: 10, nome: 'Dexametasona 4mg', cat: 'Corticosteroide',   qtd: 128, receita: 896,  ticket: 7.00,  var: +31, estoque: 29,  min: 30  }
  ];

  const total = itens.reduce((s, i) => s + i.qtd, 0);
  const receita = itens.reduce((s, i) => s + i.receita, 0);
  const maxQtd = itens[0].qtd;

  const statsHtml = `<div class="fc-stat-grid">
    <div class="fc-stat"><p>Total dispensado</p><span class="fc-stat-val">${total.toLocaleString('pt-BR')}</span><small>unidades no mês</small></div>
    <div class="fc-stat"><p>Receita estimada</p><span class="fc-stat-val up">R$ ${receita.toLocaleString('pt-BR')}</span><small>março 2026</small></div>
    <div class="fc-stat"><p>vs. fevereiro</p><span class="fc-stat-val up">↑ 8,4%</span><small>+188 unidades</small></div>
    <div class="fc-stat"><p>Ticket médio</p><span class="fc-stat-val">R$ 7,43</span><small>por dispensação</small></div>
  </div>`;

  const chartBars = itens.slice(0,6).map(it => {
    const w = Math.round((it.qtd / maxQtd) * 100);
    const clr = it.var > 10 ? 'red' : it.var < 0 ? 'amber' : '';
    return `<div class="fc-progress-row">
      <span class="lbl" title="${it.nome}">${it.nome}</span>
      <div class="fc-bar-wrap" style="flex:1"><div class="fc-bar-fill ${clr}" style="width:${w}%"></div></div>
      <span class="val">${it.qtd}</span>
    </div>`;
  }).join('');

  const tableRows = itens.map(it => {
    const varClr = it.var > 0 ? '#3a6447' : it.var < 0 ? '#c03a3a' : 'rgba(13,21,16,0.4)';
    const varIcon = it.var > 0 ? '↑' : it.var < 0 ? '↓' : '→';
    const estStatus = it.estoque < it.min * 0.3 ? 'crit' : it.estoque < it.min ? 'warn' : 'ok';
    return `<tr>
      <td style="font-weight:600">${it.pos}</td>
      <td style="font-weight:500">${it.nome}</td>
      <td><span style="font-size:11px;color:rgba(13,21,16,0.5)">${it.cat}</span></td>
      <td class="r" style="font-weight:600">${it.qtd}</td>
      <td class="r">R$ ${it.receita.toLocaleString('pt-BR')}</td>
      <td class="r">R$ ${it.ticket.toFixed(2)}</td>
      <td class="r" style="font-weight:600;color:${varClr}">${varIcon} ${Math.abs(it.var)}%</td>
      <td class="r"><span class="fc-pill ${estStatus}">${it.estoque} un.</span></td>
    </tr>`;
  }).join('');

  createModal(
    'Relatório de Dispensações — Março 2026',
    'Top 10 medicamentos · Período: 01/03 – 20/03/2026',
    statsHtml +
    '<p class="fc-section-title">Ranking por volume (top 6)</p>' +
    '<div style="margin-bottom:20px">' + chartBars + '</div>' +
    '<hr class="fc-divider">' +
    '<p class="fc-section-title">Tabela completa</p>' +
    '<div style="overflow-x:auto"><table class="fc-table"><thead><tr>' +
    '<th>#</th><th>Medicamento</th><th>Categoria</th>' +
    '<th class="r">Qtd.</th><th class="r">Receita</th><th class="r">Ticket</th>' +
    '<th class="r">Var. mês</th><th class="r">Estoque</th>' +
    '</tr></thead><tbody>' + tableRows + '</tbody></table></div>',
    'xl'
  );
}

function handleVerAnalise() {
  const previsoes = [
    {
      nome: 'Dipirona 500mg', cat: 'Analgésico', pct: '+65%', dir: 'up',
      estoque: 8, min: 50, sugestao: 92, confianca: 91,
      razao: 'Sazonalidade detectada: histórico dos últimos 3 anos mostra pico de demanda em março–abril associado à temporada de gripe. Correlação com dados climáticos e registros de atendimento hospitalar.',
      demanda7d: 56, demanda30d: 480, demandaPrev: 792,
      risco: 'crit', acaoLabel: 'Repor urgente'
    },
    {
      nome: 'Ibuprofeno 600mg', cat: 'Anti-inflamatório', pct: '+48%', dir: 'up',
      estoque: 5, min: 45, sugestao: 80, confianca: 87,
      razao: 'Alta correlação com Dipirona 500mg (r=0.87). Padrão de co-dispensação frequente no histórico. Demanda tende a subir em conjunto com pico gripal.',
      demanda7d: 33, demanda30d: 231, demandaPrev: 342,
      risco: 'crit', acaoLabel: 'Repor urgente'
    },
    {
      nome: 'Losartana 50mg', cat: 'Anti-hipertensivo', pct: '+5%', dir: 'up',
      estoque: 14, min: 60, sugestao: 46, confianca: 79,
      razao: 'Demanda crônica com leve tendência de alta. Base de pacientes em tratamento contínuo apresenta crescimento mensal de 1–2% no último trimestre.',
      demanda7d: 51, demanda30d: 358, demandaPrev: 376,
      risco: 'warn', acaoLabel: 'Repor'
    },
    {
      nome: 'Omeprazol 20mg', cat: 'Antiácido', pct: '+18%', dir: 'up',
      estoque: 37, min: 50, sugestao: 35, confianca: 74,
      razao: 'Aumento associado ao período de stress pós-carnaval e mudanças alimentares. Padrão recorrente em março nos últimos 2 anos.',
      demanda7d: 44, demanda30d: 310, demandaPrev: 366,
      risco: 'warn', acaoLabel: 'Acompanhar'
    },
    {
      nome: 'Amoxicilina 500mg', cat: 'Antibiótico', pct: '~0%', dir: 'mid',
      estoque: 22, min: 40, sugestao: 20, confianca: 82,
      razao: 'Tendência estável. Nenhum sinal de variação sazonal significativa detectado para o próximo mês. Demanda consistente com média histórica.',
      demanda7d: 39, demanda30d: 274, demandaPrev: 276,
      risco: 'warn', acaoLabel: 'Monitorar'
    },
    {
      nome: 'Metformina 850mg', cat: 'Antidiabético', pct: '-12%', dir: 'down',
      estoque: 91, min: 80, sugestao: 0, confianca: 76,
      razao: 'Redução esperada pós campanha de diabetes de fevereiro. Pacientes receberam estoques maiores no mês anterior. Retorno à demanda normal previsto para abril.',
      demanda7d: 56, demanda30d: 392, demandaPrev: 345,
      risco: 'ok', acaoLabel: 'Normal'
    }
  ];

  const corDir  = { up: '#c03a3a', mid: '#b87a1a', down: '#3a6447' };
  const bgDir   = { up: 'rgba(192,58,58,0.07)', mid: 'rgba(184,122,26,0.07)', down: 'rgba(74,124,89,0.07)' };
  const iconDir = { up: '↑', mid: '→', down: '↓' };

  const urgentes = previsoes.filter(p => p.risco === 'crit').length;
  const atencao  = previsoes.filter(p => p.risco === 'warn').length;

  const statsHtml = `<div class="fc-stat-grid">
    <div class="fc-stat"><p>Medicamentos analisados</p><span class="fc-stat-val">${previsoes.length}</span><small>na base ativa</small></div>
    <div class="fc-stat"><p>Precisão do modelo</p><span class="fc-stat-val up">87%</span><small>últimos 90 dias</small></div>
    <div class="fc-stat"><p>Ação urgente</p><span class="fc-stat-val down">${urgentes}</span><small>repor imediatamente</small></div>
    <div class="fc-stat"><p>Atenção necessária</p><span class="fc-stat-val warn">${atencao}</span><small>monitorar</small></div>
  </div>`;

  const iaBanner = `<div class="fc-ia-banner">
    <span class="ia-tag">IA</span>
    <p>Modelo LSTM treinado com <strong>18 meses</strong> de histórico de dispensações, dados sazonais e correlações entre medicamentos. Confiança média das previsões: <strong>82%</strong>. Próxima atualização automática: amanhã às 06h00.</p>
  </div>`;

  const cards = previsoes.map(p => {
    const confColor = p.confianca >= 85 ? '#3a6447' : p.confianca >= 75 ? '#b87a1a' : '#c03a3a';
    const estoqueStatus = p.risco === 'crit' ? 'crit' : p.risco === 'warn' ? 'warn' : 'ok';
    return `<div class="fc-forecast-card">
      <div class="fc-forecast-card-head">
        <h4>${p.nome}</h4>
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:11px;color:rgba(13,21,16,0.4)">${p.cat}</span>
          <span style="padding:3px 10px;border-radius:5px;font-size:13px;font-weight:700;background:${bgDir[p.dir]};color:${corDir[p.dir]}">${iconDir[p.dir]} ${p.pct}</span>
          <button class="fc-btn-sm" onclick="toast('${p.acaoLabel}: ${p.nome}','success')">${p.acaoLabel}</button>
        </div>
      </div>
      <p>${p.razao}</p>
      <div class="fc-forecast-meters">
        <div class="fc-forecast-meter">
          <span>Dispensado 7d</span>
          <strong>${p.demanda7d}</strong>
        </div>
        <div class="fc-forecast-meter">
          <span>Dispensado mês</span>
          <strong>${p.demanda30d}</strong>
        </div>
        <div class="fc-forecast-meter">
          <span>Prev. próx. mês</span>
          <strong class="${p.dir}">${p.demandaPrev}</strong>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:16px;margin-top:10px;padding-top:10px;border-top:1px solid rgba(13,21,16,0.06)">
        <span style="font-size:11.5px;color:rgba(13,21,16,0.5)">Estoque atual: <strong style="color:#0d1510">${p.estoque}</strong> / mínimo: <strong style="color:#0d1510">${p.min}</strong></span>
        <span class="fc-pill ${estoqueStatus}" style="font-size:10px">${p.estoque < p.min ? 'Abaixo do mínimo' : 'Estoque ok'}</span>
        ${p.sugestao > 0 ? `<span style="font-size:11.5px;color:rgba(13,21,16,0.5)">Sugestão IA: repor <strong style="color:#4a7c59">${p.sugestao} un.</strong></span>` : ''}
        <span style="margin-left:auto;font-size:11px;color:rgba(13,21,16,0.35)">Confiança: <strong style="color:${confColor}">${p.confianca}%</strong></span>
      </div>
    </div>`;
  }).join('');

  createModal(
    'Previsão de Demanda — IA',
    'Análise preditiva para as próximas 4 semanas',
    statsHtml + iaBanner +
    '<p class="fc-section-title">Análise por medicamento</p>' + cards,
    'xl'
  );
}

function createModal(title, subtitle, content, size) {
  size = size || 'lg';
  document.querySelector('[data-modal-overlay]')?.remove();

  if (!document.getElementById('modal-styles')) {
    const style = document.createElement('style');
    style.id = 'modal-styles';
    style.textContent = [
      '@keyframes mdFadeIn{from{opacity:0}to{opacity:1}}',
      '@keyframes mdSlideUp{from{transform:translateY(24px);opacity:0}to{transform:translateY(0);opacity:1}}',
      '.fc-modal-overlay{position:fixed;inset:0;background:rgba(13,21,16,0.52);display:flex;align-items:center;justify-content:center;z-index:1000;animation:mdFadeIn 0.2s ease;padding:20px}',
      '.fc-modal{background:#fff;border-radius:14px;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(13,21,16,0.2);animation:mdSlideUp 0.3s cubic-bezier(0.23,1,0.32,1);overflow:hidden}',
      '.fc-modal.lg{width:100%;max-width:720px;max-height:88vh}',
      '.fc-modal.xl{width:100%;max-width:860px;max-height:90vh}',
      '.fc-modal-head{display:flex;align-items:flex-start;justify-content:space-between;padding:22px 26px 18px;border-bottom:1px solid rgba(13,21,16,0.07);flex-shrink:0}',
      '.fc-modal-head-l h2{font-family:"Cormorant Garamond",serif;font-size:22px;font-weight:600;color:#0d1510;margin:0 0 3px}',
      '.fc-modal-head-l p{font-size:12px;color:rgba(13,21,16,0.45);margin:0}',
      '.fc-modal-close{width:30px;height:30px;border:none;background:rgba(13,21,16,0.06);border-radius:7px;cursor:pointer;display:flex;align-items:center;justify-content:center;color:rgba(13,21,16,0.4);flex-shrink:0;margin-left:16px;margin-top:2px;transition:background 0.15s,color 0.15s}',
      '.fc-modal-close:hover{background:rgba(13,21,16,0.11);color:#0d1510}',
      '.fc-modal-body{overflow-y:auto;padding:22px 26px 26px;flex:1;min-height:0}',
      '.fc-modal-body::-webkit-scrollbar{width:5px}',
      '.fc-modal-body::-webkit-scrollbar-thumb{background:rgba(13,21,16,0.12);border-radius:3px}',
      '.fc-stat-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:22px}',
      '.fc-stat{background:#faf8f4;border-radius:9px;padding:13px 15px}',
      '.fc-stat p{font-size:11px;color:rgba(13,21,16,0.45);margin:0 0 4px}',
      '.fc-stat-val{font-size:20px;font-weight:600;color:#0d1510}',
      '.fc-stat-val.up{color:#3a6447}.fc-stat-val.down{color:#c03a3a}.fc-stat-val.warn{color:#b87a1a}',
      '.fc-stat small{display:block;font-size:10.5px;color:rgba(13,21,16,0.4);margin-top:2px}',
      '.fc-section-title{font-size:10.5px;font-weight:600;letter-spacing:0.07em;text-transform:uppercase;color:rgba(13,21,16,0.33);margin:22px 0 10px}',
      '.fc-table{width:100%;border-collapse:collapse;font-size:12.5px}',
      '.fc-table th{padding:9px 11px;text-align:left;font-weight:600;color:rgba(13,21,16,0.4);background:#faf8f4;border-bottom:1px solid rgba(13,21,16,0.07);white-space:nowrap}',
      '.fc-table th.r,.fc-table td.r{text-align:right}.fc-table th.c,.fc-table td.c{text-align:center}',
      '.fc-table td{padding:10px 11px;border-bottom:1px solid rgba(13,21,16,0.05);color:#0d1510;vertical-align:middle}',
      '.fc-table tr:last-child td{border-bottom:none}.fc-table tr:hover td{background:#faf8f4}',
      '.fc-pill{display:inline-block;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:600;white-space:nowrap}',
      '.fc-pill.crit{background:rgba(192,58,58,0.1);color:#c03a3a}',
      '.fc-pill.warn{background:rgba(184,122,26,0.1);color:#b87a1a}',
      '.fc-pill.ok{background:rgba(58,100,71,0.1);color:#3a6447}',
      '.fc-pill.info{background:rgba(46,109,164,0.1);color:#2e6da4}',
      '.fc-pill.ai{background:rgba(83,74,183,0.1);color:#534ab7}',
      '.fc-bar-wrap{background:rgba(13,21,16,0.07);border-radius:2px;height:5px;min-width:60px;overflow:hidden}',
      '.fc-bar-fill{height:100%;border-radius:2px;background:linear-gradient(90deg,#4a7c59,#6aaa7e)}',
      '.fc-bar-fill.red{background:linear-gradient(90deg,#c03a3a,#d96060)}',
      '.fc-bar-fill.amber{background:linear-gradient(90deg,#b87a1a,#d4962e)}',
      '.fc-bar-fill.blue{background:linear-gradient(90deg,#2e6da4,#4a8fc4)}',
      '.fc-alerta-row{display:flex;align-items:flex-start;gap:12px;padding:13px 15px;border-radius:9px;border:1px solid;margin-bottom:8px}',
      '.fc-alerta-row.crit{background:rgba(192,58,58,0.04);border-color:rgba(192,58,58,0.18)}',
      '.fc-alerta-row.warn{background:rgba(184,122,26,0.04);border-color:rgba(184,122,26,0.18)}',
      '.fc-alerta-row.info{background:rgba(46,109,164,0.04);border-color:rgba(46,109,164,0.18)}',
      '.fc-alerta-body{flex:1;min-width:0}',
      '.fc-alerta-body h4{font-size:13px;font-weight:600;color:#0d1510;margin:0 0 3px}',
      '.fc-alerta-body p{font-size:12px;color:rgba(13,21,16,0.5);margin:0 0 6px}',
      '.fc-alerta-body .fc-alerta-detail{font-size:11.5px;color:rgba(13,21,16,0.45);margin:0}',
      '.fc-alerta-meta{font-size:11px;color:rgba(13,21,16,0.35);white-space:nowrap;display:flex;flex-direction:column;gap:5px;align-items:flex-end;min-width:60px}',
      '.fc-two-col{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px}',
      '.fc-info-box{background:#faf8f4;border-radius:9px;padding:14px 16px}',
      '.fc-info-box h4{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:rgba(13,21,16,0.35);margin:0 0 12px}',
      '.fc-progress-row{display:flex;align-items:center;gap:8px;margin-bottom:9px}',
      '.fc-progress-row .lbl{font-size:12px;color:#0d1510;min-width:130px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.fc-progress-row .val{font-size:12px;font-weight:600;color:#0d1510;min-width:32px;text-align:right}',
      '.fc-divider{border:none;border-top:1px solid rgba(13,21,16,0.07);margin:18px 0}',
      '.fc-ia-banner{background:rgba(83,74,183,0.05);border:1px solid rgba(83,74,183,0.18);border-radius:9px;padding:13px 15px;margin-bottom:18px;display:flex;gap:10px;align-items:flex-start}',
      '.fc-ia-banner .ia-tag{font-size:10px;font-weight:700;background:rgba(83,74,183,0.12);color:#534ab7;padding:2px 8px;border-radius:4px;flex-shrink:0;margin-top:1px}',
      '.fc-ia-banner p{font-size:12px;color:rgba(13,21,16,0.6);margin:0;line-height:1.55}',
      '.fc-forecast-card{border:1px solid rgba(13,21,16,0.08);border-radius:9px;padding:14px 16px;margin-bottom:10px}',
      '.fc-forecast-card-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}',
      '.fc-forecast-card-head h4{font-size:13.5px;font-weight:600;color:#0d1510;margin:0}',
      '.fc-forecast-card p{font-size:12px;color:rgba(13,21,16,0.5);margin:0 0 10px;line-height:1.5}',
      '.fc-forecast-meters{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}',
      '.fc-forecast-meter{background:#faf8f4;border-radius:7px;padding:9px 11px;text-align:center}',
      '.fc-forecast-meter span{display:block;font-size:10px;color:rgba(13,21,16,0.4);margin-bottom:3px}',
      '.fc-forecast-meter strong{font-size:15px;font-weight:600;color:#0d1510}',
      '.fc-forecast-meter strong.up{color:#c03a3a}.fc-forecast-meter strong.down{color:#3a6447}.fc-forecast-meter strong.mid{color:#b87a1a}',
      '.fc-btn-sm{padding:5px 12px;border:1.5px solid rgba(13,21,16,0.12);background:#fff;border-radius:7px;font-family:Outfit,sans-serif;font-size:11px;font-weight:500;color:rgba(13,21,16,0.6);cursor:pointer;transition:border-color 0.15s,color 0.15s,background 0.15s}',
      '.fc-btn-sm:hover{border-color:#4a7c59;color:#fff;background:#4a7c59}',
      '.fc-badge-count{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:5px;font-size:11px;font-weight:600}',
    ].join('');
    document.head.appendChild(style);
  }

  const overlay = document.createElement('div');
  overlay.className = 'fc-modal-overlay';
  overlay.setAttribute('data-modal-overlay', 'true');

  const modal = document.createElement('div');
  modal.className = 'fc-modal ' + size;
  modal.setAttribute('data-modal', 'true');
  modal.innerHTML = '<div class="fc-modal-head"><div class="fc-modal-head-l"><h2>' + title + '</h2>' + (subtitle ? '<p>' + subtitle + '</p>' : '') + '</div><button class="fc-modal-close" aria-label="Fechar"><svg width="11" height="11" viewBox="0 0 11 11" fill="none"><path d="M1 1l9 9M10 1L1 10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></div><div class="fc-modal-body">' + content + '</div>';

  overlay.appendChild(modal);
  document.body.appendChild(overlay);
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
  modal.querySelector('.fc-modal-close').addEventListener('click', () => overlay.remove());
  return modal;
}

function initClock() {
  const el = document.querySelector('.page-subtitle');
  const dateChip = document.querySelector('.date-chip span');
  
  const t = () => { 
    const n = new Date(); 
    if (el) {
      el.textContent = `Situação do estoque em tempo real · Última atualização: ${String(n.getHours()).padStart(2,'0')}:${String(n.getMinutes()).padStart(2,'0')}:${String(n.getSeconds()).padStart(2,'0')}`; 
    }
    if (dateChip) {
      const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
      dateChip.textContent = n.toLocaleDateString('pt-BR', options);
    }
  };
  t(); 
  setInterval(t, 1000);
}

function initAnimations() {
  const elements = [...document.querySelectorAll('.kpi-card, .card')];
  elements.forEach((el, i) => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(10px)';
    el.style.transition = `opacity 0.35s ease ${i * 0.04}s, transform 0.35s ease ${i * 0.04}s`;
    
    setTimeout(() => { 
      el.style.opacity = '1'; 
      el.style.transform = 'translateY(0)'; 
    }, 50 + i * 30);
  });
}

// Inicialização segura
async function initDashboard() {
  initSidebar(); 
  initFilter(); 
  initClock();
  initEvents();
  initAnimations();
  try {
    await loadDashboardStats();
  } catch (err) {
    console.error('Erro ao carregar dados do dashboard:', err);
  }
  initCounters(); // Deve ser chamado APÓS loadDashboardStats para evitar piscada
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initDashboard);
} else {
  initDashboard();
}

// Atalhos de teclado
document.addEventListener('keydown', e => {
  if((e.ctrlKey || e.metaKey) && e.key === 'b'){ 
    e.preventDefault(); 
    document.getElementById('btn-collapse')?.click(); 
  }
  if(e.key === 'Escape') {
    document.getElementById('sidebar')?.classList.remove('mobile-open');
    document.querySelector('[data-modal]')?.remove();
  }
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
