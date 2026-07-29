/* ═══════════════════════════════════════════════
   FarmaControl — estoque.js
   Todas as funcionalidades dos botões e interações
   ═══════════════════════════════════════════════ */

/* ── Dados simulados ── */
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

const API_BASE = 'http://localhost:5000';
let produtos = [];

function getUsuarioId() {
  try {
    const raw = sessionStorage.getItem('farmacontrol_usuario');
    return raw ? JSON.parse(raw).id : null;
  } catch { return null; }
}

async function fetchProdutos() {
  try {
    // Modo Demonstração (interceptado globalmente)
    const res = await fetch(`${API_BASE}/estoque`);

    const data = await res.json();
    if (data.ok) {
      produtos = data.estoque.map(item => {
        // Suporta tanto os aliases antigos quanto os novos
        const minimo = item.estoque_minimo || item.produto_estoque_minimo || 10;
        const qty    = item.quantidade || 0;
        let status;
        if (qty <= 0 || qty < minimo * 0.2) status = 'err';
        else if (qty < minimo)              status = 'warn';
        else                                status = 'ok';
        return {
          id:         item.id,
          produto_id: item.produto_id,
          nome:       item.produto_nome                     || '—',
          principio:  item.principio_ativo || item.produto_principio || '',
          lote:       item.lote                             || '—',
          categoria:  item.categoria       || item.produto_categoria || '',
          qty,
          min:        minimo,
          validade:   (item.data_validade || '').split('T')[0],
          status,
          fornecedor: item.fornecedor_nome || item.produto_fabricante || '',
          custo:      parseFloat(item.preco_custo || item.produto_preco_custo) || 0,
        };
      });
      renderTable();
      updateKPIs();
    } else {
      showToast('Erro ao carregar estoque: ' + (data.mensagem || ''), 'err');
    }
  } catch (err) {
    console.error('Erro ao buscar produtos:', err);
    showToast('Erro ao carregar estoque do servidor.', 'err');
  }
}

const historico = {};

const chipMap = {
  ok:   '<span class="chip chip-ok">Normal</span>',
  warn: '<span class="chip chip-warn">Baixo</span>',
  err:  '<span class="chip chip-err">Crítico</span>',
};

/* ── Helpers ── */
function fmtDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function isExpiringSoon(iso) {
  const diff = (new Date(iso) - new Date()) / 86400000;
  return diff <= 30 && diff > 0;
}

function isExpired(iso) {
  return new Date(iso) < new Date();
}

function recalcStatus(p) {
  if (p.qty <= 0 || p.qty < p.min * 0.2) return 'err';
  if (p.qty < p.min) return 'warn';
  return 'ok';
}

function addHistorico(prodId, action, qty, obs) {
  if (!historico[prodId]) historico[prodId] = [];
  historico[prodId].unshift({
    action, qty, obs,
    date: new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
  });
}

/* ── Render Table ── */
let sortField = null;
let sortDir   = 'asc';
let currentPage = 1;
const PAGE_SIZE  = 10;

function getSorted(data) {
  if (!sortField) return data;
  return [...data].sort((a, b) => {
    let va = a[sortField], vb = b[sortField];
    if (typeof va === 'string') va = va.toLowerCase(), vb = vb.toLowerCase();
    if (va < vb) return sortDir === 'asc' ? -1 : 1;
    if (va > vb) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });
}

function getFiltered() {
  const q   = document.getElementById('search-input').value.toLowerCase();
  const cat = document.getElementById('filter-cat').value;
  const st  = document.getElementById('filter-status').value;
  return produtos.filter(p => {
    const matchQ = !q || p.nome.toLowerCase().includes(q) || p.principio.toLowerCase().includes(q) || p.lote.toLowerCase().includes(q);
    const matchC = !cat || p.categoria === cat;
    const matchS = !st  || p.status === st;
    return matchQ && matchC && matchS;
  });
}

function renderTable() {
  const filtered = getFiltered();
  const sorted   = getSorted(filtered);
  const total    = sorted.length;
  const pages    = Math.max(1, Math.ceil(total / PAGE_SIZE));
  currentPage    = Math.min(currentPage, pages);
  const slice    = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const tbody = document.getElementById('table-body');
  tbody.innerHTML = slice.map(p => {
    const rowClass = p.status === 'err' ? 'row-err' : p.status === 'warn' ? 'row-warn' : '';
    const qtyClass = p.status === 'err' ? 'crit' : p.status === 'warn' ? 'low' : '';
    const expClass = isExpired(p.validade) ? 'past' : isExpiringSoon(p.validade) ? 'soon' : '';
    return `
      <tr class="${rowClass}" data-id="${p.id}">
        <td>
          <div class="med-info">
            <span class="med-name">${p.nome}</span>
            <span class="med-meta">${p.principio}</span>
          </div>
        </td>
        <td><span class="lot-pill">${p.lote}</span></td>
        <td style="font-size:12px;color:var(--ink-35)">${p.categoria}</td>
        <td><span class="qty-cell ${qtyClass}">${p.qty}</span></td>
        <td style="font-size:12.5px;color:var(--ink-35)">${p.min}</td>
        <td class="exp-cell ${expClass}">${fmtDate(p.validade)}</td>
        <td>${chipMap[p.status]}</td>
        <td>
          <div class="row-actions">
            <button class="action-btn btn-edit"   data-id="${p.id}" title="Editar">
              <svg viewBox="0 0 16 16" fill="none"><path d="M11 2l3 3-8 8H3v-3l8-8z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <button class="action-btn btn-move"   data-id="${p.id}" title="Movimentar">
              <svg viewBox="0 0 16 16" fill="none"><path d="M8 3v10M4 9l4 4 4-4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <button class="action-btn btn-history" data-id="${p.id}" title="Histórico">
              <svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.2"/><path d="M8 5v3l2 2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
            </button>
            <button class="action-btn btn-delete" data-id="${p.id}" title="Excluir">
              <svg viewBox="0 0 16 16" fill="none"><path d="M3 4h10M5 4V3a1 1 0 011-1h4a1 1 0 011 1v1m2 0v10a1 1 0 01-1 1H4a1 1 0 01-1-1V4h10" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 7v6M10 7v6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');

  /* Update info */
  const start = total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const end   = Math.min(currentPage * PAGE_SIZE, total);
  document.getElementById('page-info').textContent = `Mostrando ${start}–${end} de ${total}`;

  renderPagination(pages);
  bindRowActions();
}

function renderPagination(pages) {
  const container = document.getElementById('page-btns');
  let html = '';
  html += `<button class="page-btn${currentPage === 1 ? ' disabled' : ''}" id="pg-prev">
    <svg viewBox="0 0 20 20" fill="none"><path d="M12 15l-5-5 5-5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
  </button>`;

  const range = [];
  if (pages <= 7) {
    for (let i = 1; i <= pages; i++) range.push(i);
  } else {
    range.push(1);
    if (currentPage > 3) range.push('…');
    for (let i = Math.max(2, currentPage - 1); i <= Math.min(pages - 1, currentPage + 1); i++) range.push(i);
    if (currentPage < pages - 2) range.push('…');
    range.push(pages);
  }

  range.forEach(v => {
    if (v === '…') {
      html += `<button class="page-btn disabled">…</button>`;
    } else {
      html += `<button class="page-btn${v === currentPage ? ' current' : ''}" data-pg="${v}">${v}</button>`;
    }
  });

  html += `<button class="page-btn${currentPage === pages ? ' disabled' : ''}" id="pg-next">
    <svg viewBox="0 0 20 20" fill="none"><path d="M8 5l5 5-5 5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
  </button>`;

  container.innerHTML = html;

  document.getElementById('pg-prev')?.addEventListener('click', () => { if (currentPage > 1) { currentPage--; renderTable(); } });
  document.getElementById('pg-next')?.addEventListener('click', () => { if (currentPage < pages) { currentPage++; renderTable(); } });
  container.querySelectorAll('[data-pg]').forEach(btn => {
    btn.addEventListener('click', () => { currentPage = parseInt(btn.dataset.pg); renderTable(); });
  });
}

/* ── Sort ── */
document.querySelectorAll('thead th.sortable').forEach(th => {
  th.addEventListener('click', () => {
    const field = th.dataset.sort;
    if (sortField === field) {
      sortDir = sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      sortField = field;
      sortDir = 'asc';
    }
    document.querySelectorAll('thead th.sortable').forEach(t => {
      t.classList.remove('sort-asc', 'sort-desc');
    });
    th.classList.add(sortDir === 'asc' ? 'sort-asc' : 'sort-desc');
    currentPage = 1;
    renderTable();
  });
});

/* ── Filters ── */
document.getElementById('search-input').addEventListener('input', () => { currentPage = 1; renderTable(); });
document.getElementById('filter-cat').addEventListener('change', () => { currentPage = 1; renderTable(); });
document.getElementById('filter-status').addEventListener('change', () => { currentPage = 1; renderTable(); });

/* ── Row action bindings ── */
function bindRowActions() {
  document.querySelectorAll('.btn-edit').forEach(btn => {
    btn.addEventListener('click', () => openEditModal(parseInt(btn.dataset.id)));
  });
  document.querySelectorAll('.btn-move').forEach(btn => {
    btn.addEventListener('click', () => openMoveModal(parseInt(btn.dataset.id)));
  });
  document.querySelectorAll('.btn-history').forEach(btn => {
    btn.addEventListener('click', () => openHistoryModal(parseInt(btn.dataset.id)));
  });
  document.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => deleteItemEstoque(parseInt(btn.dataset.id)));
  });
}

async function deleteItemEstoque(id) {
  const p = produtos.find(x => x.id === id);
  if (!p) return;
  
  if (!confirm(`Tem certeza que deseja excluir o lote "${p.lote}" do produto "${p.nome}"? Esta ação não pode ser desfeita.`)) {
    return;
  }

  try {
    // Modo Demonstração
    let res;
    if (window.FarmaControlDemo) {
      res = await window.FarmaControlDemo.mockFetch(`${API_BASE}/estoque/${id}`, {
        method: 'DELETE'
      });
    } else {
      res = await fetch(`${API_BASE}/estoque/${id}`, {
        method: 'DELETE'
      });
    }

    const result = await res.json();
    if (result.ok) {
      showToast('Item excluído com sucesso!', 'ok');
      fetchProdutos();
    } else {
      showToast(result.mensagem || 'Erro ao excluir item.', 'err');
    }
  } catch (err) {
    console.error('Erro ao excluir item:', err);
    showToast('Erro ao excluir item do servidor.', 'err');
  }
}

/* ══════════════════════════════
   ADD PRODUCT MODAL
══════════════════════════════ */
const addOverlay = document.getElementById('modal-overlay');

document.getElementById('btn-add').addEventListener('click', () => {
  clearAddForm();
  addOverlay.classList.add('open');
});
document.getElementById('modal-close').addEventListener('click',   () => addOverlay.classList.remove('open'));
document.getElementById('modal-cancel').addEventListener('click', () => addOverlay.classList.remove('open'));
addOverlay.addEventListener('click', e => { if (e.target === addOverlay) addOverlay.classList.remove('open'); });

function clearAddForm() {
  document.getElementById('add-nome').value       = '';
  document.getElementById('add-principio').value  = '';
  document.getElementById('add-categoria').value  = '';
  document.getElementById('add-lote').value       = '';
  document.getElementById('add-validade').value   = '';
  document.getElementById('add-qty').value        = '';
  document.getElementById('add-min').value        = '';
  document.getElementById('add-custo').value      = '';
  document.getElementById('add-fornecedor').value = '';
}

document.getElementById('modal-save').addEventListener('click', async () => {
  const nome = document.getElementById('add-nome').value.trim();
  if (!nome) { showToast('Preencha o nome do medicamento.', 'warn'); return; }
  const qty      = parseInt(document.getElementById('add-qty').value)      || 0;
  const min      = parseInt(document.getElementById('add-min').value)      || 0;
  const lote     = document.getElementById('add-lote').value.trim()        || 'SEM-LOTE';
  const validade = document.getElementById('add-validade').value           || '2099-01-01';
  const custo    = parseFloat(document.getElementById('add-custo').value)  || 0.01;
  const principio = document.getElementById('add-principio').value.trim();
  const fornecedor = document.getElementById('add-fornecedor').value.trim();
  if (!qty || qty <= 0) { showToast('Informe uma quantidade válida.', 'warn'); return; }
  try {
    // Modo Demonstração
    let res;
    const body = JSON.stringify({
      produto_nome:       nome,
      produto_principio:  principio || null,
      produto_preco_custo: custo,
      lote,
      quantidade:         qty,
      data_validade:      validade,
      usuario_id:         getUsuarioId(),
    });

    if (window.FarmaControlDemo) {
      res = await window.FarmaControlDemo.mockFetch(`${API_BASE}/estoque`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body
      });
    } else {
      res = await fetch(`${API_BASE}/estoque`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body
      });
    }

    const result = await res.json();
    if (result.ok) {
      addOverlay.classList.remove('open');
      fetchProdutos();
      showToast(`"${nome}" cadastrado com sucesso!`, 'ok');
    } else {
      showToast(result.mensagem || 'Erro ao cadastrar.', 'err');
    }
  } catch (err) {
    showToast('Erro ao salvar produto no servidor.', 'err');
  }
});

/* ══════════════════════════════
   EDIT MODAL
══════════════════════════════ */
const editOverlay = document.getElementById('edit-overlay');

document.getElementById('edit-close').addEventListener('click',   () => editOverlay.classList.remove('open'));
document.getElementById('edit-cancel').addEventListener('click', () => editOverlay.classList.remove('open'));
editOverlay.addEventListener('click', e => { if (e.target === editOverlay) editOverlay.classList.remove('open'); });

function openEditModal(id) {
  const p = produtos.find(x => x.id === id);
  if (!p) return;
  editOverlay.dataset.editId = id;
  document.getElementById('edit-nome').value       = p.nome;
  document.getElementById('edit-principio').value  = p.principio;
  document.getElementById('edit-categoria').value  = p.categoria;
  document.getElementById('edit-lote').value       = p.lote;
  document.getElementById('edit-validade').value   = p.validade;
  document.getElementById('edit-qty').value        = p.qty;
  document.getElementById('edit-min').value        = p.min;
  document.getElementById('edit-custo').value      = p.custo;
  document.getElementById('edit-fornecedor').value = p.fornecedor;
  editOverlay.classList.add('open');
}

document.getElementById('edit-save').addEventListener('click', async () => {
  const id   = parseInt(editOverlay.dataset.editId);
  const nome = document.getElementById('edit-nome').value.trim();
  if (!nome) { showToast('Preencha o nome do medicamento.', 'warn'); return; }
  const qty  = parseInt(document.getElementById('edit-qty').value);
  if (isNaN(qty) || qty < 0) { showToast('Quantidade inválida.', 'warn'); return; }
  try {
    // Modo Demonstração
    let res;
    const body = JSON.stringify({
      produto_nome:        nome,
      produto_principio:   document.getElementById('edit-principio').value.trim() || null,
      produto_preco_custo: parseFloat(document.getElementById('edit-custo').value) || null,
      lote:                document.getElementById('edit-lote').value.trim()       || null,
      quantidade:          qty,
      data_validade:       document.getElementById('edit-validade').value          || null,
      usuario_id:          getUsuarioId(),
    });

    if (window.FarmaControlDemo) {
      res = await window.FarmaControlDemo.mockFetch(`${API_BASE}/estoque/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body
      });
    } else {
      res = await fetch(`${API_BASE}/estoque/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body
      });
    }

    const result = await res.json();
    if (result.ok) {
      editOverlay.classList.remove('open');
      fetchProdutos();
      showToast(`"${nome}" atualizado!`, 'ok');
    } else {
      showToast(result.mensagem || 'Erro ao atualizar.', 'err');
    }
  } catch (err) {
    showToast('Erro ao atualizar produto no servidor.', 'err');
  }
});

/* ══════════════════════════════
   MOVE (MOVIMENTAÇÃO) MODAL
══════════════════════════════ */
const moveOverlay = document.getElementById('move-overlay');
let moveDirection = 'in';

document.getElementById('move-close').addEventListener('click',   () => moveOverlay.classList.remove('open'));
document.getElementById('move-cancel').addEventListener('click', () => moveOverlay.classList.remove('open'));
moveOverlay.addEventListener('click', e => { if (e.target === moveOverlay) moveOverlay.classList.remove('open'); });

document.getElementById('move-btn-in').addEventListener('click',  () => setMoveDir('in'));
document.getElementById('move-btn-out').addEventListener('click', () => setMoveDir('out'));

function setMoveDir(dir) {
  moveDirection = dir;
  document.getElementById('move-btn-in').classList.toggle('selected',  dir === 'in');
  document.getElementById('move-btn-out').classList.toggle('selected', dir === 'out');
}

function openMoveModal(id) {
  const p = produtos.find(x => x.id === id);
  if (!p) return;
  moveOverlay.dataset.moveId = id;
  document.getElementById('move-product-name').textContent = p.nome;
  document.getElementById('move-current-qty').textContent  = p.qty;
  document.getElementById('move-qty').value   = '';
  document.getElementById('move-obs').value   = '';
  setMoveDir('in');
  moveOverlay.classList.add('open');
}

document.getElementById('move-save').addEventListener('click', async () => {
  const id  = parseInt(moveOverlay.dataset.moveId);
  const p   = produtos.find(x => x.id === id);
  if (!p) return;
  const qty = parseInt(document.getElementById('move-qty').value);
  const obs = document.getElementById('move-obs').value.trim();
  const uid = getUsuarioId();

  if (!qty || qty <= 0) { showToast('Informe uma quantidade válida.', 'warn'); return; }
  if (!uid) { showToast('Sessão inválida. Faça login novamente.', 'err'); return; }

  try {
    // Modo Demonstração
    let res;
    const body = JSON.stringify({
      estoque_id:        id,
      usuario_id:        uid,
      tipo_movimentacao: moveDirection === 'in' ? 'entrada' : 'saida',
      quantidade:        qty,
      observacao:        obs || (moveDirection === 'in' ? 'Entrada manual' : 'Saída manual'),
    });

    if (window.FarmaControlDemo) {
      res = await window.FarmaControlDemo.mockFetch(`${API_BASE}/movimentacoes-estoque`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body
      });
    } else {
      res = await fetch(`${API_BASE}/movimentacoes-estoque`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body
      });
    }

    const result = await res.json();
    if (result.ok) {
      moveOverlay.classList.remove('open');
      fetchProdutos();
      showToast(moveDirection === 'in' ? `+${qty} unidades adicionadas` : `-${qty} unidades retiradas`, 'ok');
    } else {
      showToast(result.mensagem || 'Erro ao registrar movimentação.', 'err');
    }
  } catch (err) {
    showToast('Erro ao registrar movimentação no servidor.', 'err');
  }
});

/* ══════════════════════════════
   HISTORY MODAL
══════════════════════════════ */
const historyOverlay = document.getElementById('history-overlay');

document.getElementById('history-close').addEventListener('click', () => historyOverlay.classList.remove('open'));
historyOverlay.addEventListener('click', e => { if (e.target === historyOverlay) historyOverlay.classList.remove('open'); });

async function openHistoryModal(id) {
  const p = produtos.find(x => x.id === id);
  if (!p) return;
  document.getElementById('history-product-name').textContent = p.nome;
  const container = document.getElementById('history-list');
  container.innerHTML = '<div style="padding:24px;text-align:center;color:var(--ink-35);font-size:13px">Carregando…</div>';
  historyOverlay.classList.add('open');

  try {
    // Modo Demonstração
    let res;
    if (window.FarmaControlDemo) {
      res = await window.FarmaControlDemo.mockFetch(`${API_BASE}/estoque/${id}/historico`);
    } else {
      res = await fetch(`${API_BASE}/estoque/${id}/historico`);
    }

    const data = await res.json();
    const list = data.ok ? data.historico : [];

    if (list.length === 0) {
      container.innerHTML = '<div style="padding:24px;text-align:center;color:var(--ink-35);font-size:13px">Nenhuma movimentação registrada.</div>';
    } else {
      const tipoLabel = { entrada: 'Entrada', saida: 'Saída', ajuste: 'Ajuste', transferencia: 'Transferência' };
      container.innerHTML = list.map(h => {
        const tipo     = h.tipo_movimentacao || 'ajuste';
        const dotClass = tipo === 'entrada' ? 'in' : tipo === 'saida' ? 'out' : 'adj';
        const qtySign  = dotClass === 'in' ? '+' : dotClass === 'out' ? '-' : '±';
        const qtyClass = dotClass === 'in' ? 'pos' : dotClass === 'out' ? 'neg' : '';
        const dataFmt  = h.data_movimentacao
          ? new Date(h.data_movimentacao).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
          : '—';
        return `
          <div class="history-item">
            <div class="history-dot ${dotClass}"></div>
            <div class="history-info">
              <div class="history-action">${tipoLabel[tipo] || tipo}</div>
              <div class="history-detail">${h.observacao || ''} · ${h.usuario_nome || ''} · ${dataFmt}</div>
            </div>
            <div class="history-qty ${qtyClass}">${qtySign}${h.quantidade}</div>
          </div>`;
      }).join('');
    }
  } catch (e) {
    container.innerHTML = '<div style="padding:24px;text-align:center;color:var(--ink-35);font-size:13px">Erro ao carregar histórico.</div>';
  }
}

/* ══════════════════════════════
   NOTIFICATIONS PANEL
══════════════════════════════ */
const notifPanel = document.getElementById('notif-panel');
const btnNotif   = document.getElementById('btn-notif');

btnNotif.addEventListener('click', e => {
  e.stopPropagation();
  notifPanel.classList.toggle('open');
});
document.addEventListener('click', e => {
  if (!notifPanel.contains(e.target) && e.target !== btnNotif) {
    notifPanel.classList.remove('open');
  }
});
document.getElementById('notif-clear').addEventListener('click', () => {
  document.getElementById('notif-list').innerHTML = '<div class="notif-empty">Nenhuma notificação.</div>';
  btnNotif.querySelector('.dot')?.remove();
  notifPanel.classList.remove('open');
  showToast('Notificações limpas.', 'ok');
});

/* ══════════════════════════════
   EXPORT BUTTON
══════════════════════════════ */
document.getElementById('btn-export').addEventListener('click', () => {
  const data = getFiltered();
  const headers = ['Nome', 'Princípio Ativo', 'Lote', 'Categoria', 'Quantidade', 'Mínimo', 'Validade', 'Status', 'Fornecedor', 'Custo (R$)'];
  const rows = data.map(p => [
    p.nome, p.principio, p.lote, p.categoria,
    p.qty, p.min, fmtDate(p.validade),
    p.status === 'ok' ? 'Normal' : p.status === 'warn' ? 'Baixo' : 'Crítico',
    p.fornecedor, p.custo.toFixed(2)
  ]);
  const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `estoque_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Exportação CSV gerada!', 'ok');
});

/* ══════════════════════════════
   NAV ITEMS (SPA simulation) - handled by initSidebar()
══════════════════════════════ */

/* ══════════════════════════════
   KPI UPDATE
══════════════════════════════ */
function updateKPIs() {
  const total   = produtos.length;
  const criticos = produtos.filter(p => p.status === 'err');
  const baixos   = produtos.filter(p => p.status === 'warn');
  const vencendo = produtos.filter(p => isExpiringSoon(p.validade));

  document.getElementById('kpi-total').textContent    = total;
  document.getElementById('kpi-criticos').textContent = criticos.length;
  document.getElementById('kpi-baixos').textContent   = baixos.length;
  document.getElementById('kpi-vencendo').textContent = vencendo.length;

  /* Render Alertas */
  const alertList = document.getElementById('alert-list');
  const alertSubtitle = document.getElementById('alert-subtitle');
  const allAlerts = [...criticos, ...baixos, ...vencendo];
  
  if (allAlerts.length === 0) {
    alertList.innerHTML = '<div style="padding:24px;text-align:center;color:var(--ink-35);font-size:13px">Nenhum alerta no momento.</div>';
    alertSubtitle.textContent = 'Nenhum item requer atenção';
  } else {
    alertSubtitle.textContent = `${allAlerts.length} itens requerem atenção`;
    alertList.innerHTML = allAlerts.slice(0, 6).map(p => {
      const isExp = isExpiringSoon(p.validade);
      const dotClass = p.status === 'err' || isExp ? 'err' : 'warn';
      let desc = '';
      if (isExp) {
        const diff = Math.ceil((new Date(p.validade) - new Date()) / 86400000);
        desc = `Vence em ${diff} dias — Lote ${p.lote}`;
      } else {
        desc = `Estoque ${p.status === 'err' ? 'crítico' : 'baixo'}: ${p.qty} unidades`;
      }
      return `
        <div class="alert-item">
          <div class="alert-dot ${dotClass}"></div>
          <div class="alert-text">
            <div class="alert-name">${p.nome}</div>
            <div class="alert-desc">${desc}</div>
          </div>
          <span class="alert-time">agora</span>
        </div>`;
    }).join('');
  }

  /* Render Próximos ao Vencimento */
  const expiryList = document.getElementById('expiry-list');
  if (vencendo.length === 0) {
    expiryList.innerHTML = '<div style="padding:24px;text-align:center;color:var(--ink-35);font-size:13px">Nenhum item vencendo em breve.</div>';
  } else {
    expiryList.innerHTML = vencendo.slice(0, 5).map(p => {
      const diff = (new Date(p.validade) - new Date()) / 86400000;
      const progress = Math.max(5, Math.min(100, 100 - (diff / 30 * 100)));
      return `
        <div class="expiry-item">
          <div class="expiry-bar-wrap">
            <div class="expiry-meta">
              <span class="expiry-name">${p.nome}</span>
              <span class="expiry-date">${fmtDate(p.validade)}</span>
            </div>
            <div class="expiry-bar"><div class="expiry-fill" style="width:${progress}%"></div></div>
          </div>
        </div>`;
    }).join('');
  }

  /* Update alert badges in sidebar */
  const totalAlerts = criticos.length + vencendo.length; // Críticos + Vencendo
  const lowStockCount = baixos.length;

  // Badge de Estoque (Baixo/Crítico)
  const stockBadge = document.querySelector('.sb-item[href*="estoque"] .sb-badge');
  if (stockBadge) {
    const count = criticos.length + baixos.length;
    stockBadge.textContent = count;
    stockBadge.style.display = count > 0 ? '' : 'none';
  }

  // Badge de Vencimentos
  const expiryBadge = document.querySelector('.sb-item[href*="vencimentos"] .sb-badge');
  if (expiryBadge) {
    expiryBadge.textContent = vencendo.length;
    expiryBadge.style.display = vencendo.length > 0 ? '' : 'none';
  }

  // Badge global (se existir)
  const navBadge = document.querySelector('.nav-badge');
  if (navBadge) {
    navBadge.textContent = totalAlerts + lowStockCount;
    navBadge.style.display = (totalAlerts + lowStockCount) > 0 ? '' : 'none';
  }
}

/* ══════════════════════════════
   TOAST
══════════════════════════════ */
let toastTimer;
function showToast(msg, type = 'ok') {
  clearTimeout(toastTimer);
  const t     = document.getElementById('toast');
  const msgEl = document.getElementById('toast-msg');
  const icon  = t.querySelector('svg');

  t.className = 'toast';
  if (type === 'err')  { t.classList.add('toast-err');  icon.innerHTML = '<circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="1.5"/><path d="M7 13l6-6M13 13L7 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'; }
  else if (type === 'warn') { t.classList.add('toast-warn'); icon.innerHTML = '<path d="M10 3L18 17H2L10 3z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 10v3M10 15v.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'; }
  else { icon.innerHTML = '<circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="1.5"/><path d="M7 10l2 2 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'; }

  msgEl.textContent = msg;
  t.classList.add('show');
  toastTimer = setTimeout(() => t.classList.remove('show'), 3800);
}

/* ══════════════════════════════
   SIDEBAR (dashboard reference logic)
══════════════════════════════ */
function initSidebar() {
  const sb    = document.getElementById('sidebar');
  const btnC  = document.getElementById('btn-collapse');
  const btnM  = document.getElementById('btn-mobile-menu');
  if (!sb) return;

  const isMobile = () => window.innerWidth <= 860;

  // Restore collapsed state on desktop only
  if (!isMobile() && localStorage.getItem('fc_sb') === '1') sb.classList.add('collapsed');

  btnC?.addEventListener('click', () => {
    sb.classList.toggle('collapsed');
    localStorage.setItem('fc_sb', sb.classList.contains('collapsed') ? '1' : '0');
  });

  const overlay = document.getElementById('sb-overlay');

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

/* ══════════════════════════════
   SIDEBAR SEARCH
══════════════════════════════ */
function initSidebarSearch() {
  document.getElementById('sidebar-search')?.addEventListener('input', function() {
    const q = this.value.toLowerCase().trim();
    document.querySelectorAll('.sb-item').forEach(item => {
      const label = item.querySelector('.sb-label')?.textContent?.trim().toLowerCase() || '';
      item.style.display = (!q || label.includes(q)) ? '' : 'none';
    });
    document.querySelectorAll('.sb-group-label').forEach(lbl => {
      const section = lbl.parentElement;
      // check siblings after label
      let el = lbl.nextElementSibling; let anyVisible = false;
      while (el && !el.classList.contains('sb-group-label')) {
        if (el.classList.contains('sb-item') && el.style.display !== 'none') anyVisible = true;
        el = el.nextElementSibling;
      }
      lbl.style.display = anyVisible || !q ? '' : 'none';
    });
  });
}

/* ══════════════════════════════
   SIDEBAR SEARCH + LOGOUT + INIT
══════════════════════════════ */
document.getElementById('btn-logout')?.addEventListener('click', (e) => {
  e.preventDefault();
  if (window.FarmaControlDemo) {
    window.FarmaControlDemo.logout();
  } else {
    sessionStorage.removeItem('farmacontrol_usuario');
    showToast('Sessão encerrada. Redirecionando…', 'ok');
    setTimeout(() => {
      window.location.href = '../../auth/auth.html';
    }, 1000);
  }
});

/* ── INIT ── */
// Date chip
(function() {
  const el = document.getElementById('date-text');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    .replace(/^\w/, c => c.toUpperCase());
})();

initSidebar();
initSidebarSearch();
fetchProdutos();

/* ── Relógio em tempo real ── */
function updateRealtimeClock() {
  const subtitle = document.getElementById('page-subtitle');
  if (!subtitle) return;
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
  subtitle.textContent = `Situação do estoque em tempo real · Última atualização: ${time}`;
}
updateRealtimeClock();
setInterval(updateRealtimeClock, 1000);
