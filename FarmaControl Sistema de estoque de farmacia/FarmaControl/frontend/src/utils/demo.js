/**
 * FarmaControl — Modo Demonstração
 * Este arquivo centraliza os dados mockados e a lógica para permitir que o sistema
 * funcione sem backend Flask e sem MySQL.
 */

'use strict';

const FarmaControlDemo = (function() {
  // 1. Configurações de Login
  const DEMO_USER = {
    email: 'admin@farmacontrol.com',
    password: '123456',
    data: {
      id: 1,
      nome: 'Admin',
      sobrenome: 'Demonstração',
      email: 'admin@farmacontrol.com',
      perfil: 'proprietario',
      perfil_nome: 'Proprietário'
    }
  };

  // 2. Dados Mockados - Dashboard
  const DASHBOARD_STATS = {
    ok: true,
    kpis: {
      total_itens: 1250,
      estoque_critico: 12,
      vencendo_30: 8,
      vencidos: 3,
      saidas_hoje: 45,
      entradas_hoje: 12,
      compras_pendentes: 5,
      fornecedores_ativos: 18,
      valor_estoque: 85400.50
    },
    movimentacoes_semana: [
      { dia: new Date(Date.now() - 6 * 86400000).toISOString(), total: 30 },
      { dia: new Date(Date.now() - 5 * 86400000).toISOString(), total: 45 },
      { dia: new Date(Date.now() - 4 * 86400000).toISOString(), total: 25 },
      { dia: new Date(Date.now() - 3 * 86400000).toISOString(), total: 60 },
      { dia: new Date(Date.now() - 2 * 86400000).toISOString(), total: 35 },
      { dia: new Date(Date.now() - 1 * 86400000).toISOString(), total: 50 },
      { dia: new Date().toISOString(), total: 45 }
    ],
    top_produtos: [
      { produto_nome: 'Amoxicilina 500mg', total_saidas: 120 },
      { produto_nome: 'Dipirona Sódica 500mg', total_saidas: 95 },
      { produto_nome: 'Ibuprofeno 600mg', total_saidas: 80 },
      { produto_nome: 'Paracetamol 750mg', total_saidas: 75 },
      { produto_nome: 'Omeprazol 20mg', total_saidas: 60 }
    ],
    produtos_criticos: [
      { id: 101, nome: 'Losartana Potássica 50mg', categoria: 'Hipertensão', lote: 'LT2024A', quantidade: 5, estoque_minimo: 20, data_validade: '2025-08-20', status_classe: 'crit' },
      { id: 102, nome: 'Sinvastatina 20mg', categoria: 'Colesterol', lote: 'LT2024B', quantidade: 8, estoque_minimo: 15, data_validade: '2025-10-15', status_classe: 'low' },
      { id: 103, nome: 'Glibenclamida 5mg', categoria: 'Diabetes', lote: 'LT2024C', quantidade: 3, estoque_minimo: 10, data_validade: '2024-12-01', status_classe: 'crit' }
    ]
  };

  // 3. Dados Mockados - Estoque
  const ESTOQUE_DATA = {
    ok: true,
    estoque: [
      { id: 1, produto_id: 10, produto_nome: 'Amoxicilina 500mg', principio_ativo: 'Amoxicilina', lote: 'L12345', quantidade: 150, estoque_minimo: 20, data_validade: '2025-12-31', categoria: 'Antibiótico', fornecedor_nome: 'Medley', preco_custo: 12.50 },
      { id: 2, produto_id: 11, produto_nome: 'Dipirona Sódica 500mg', principio_ativo: 'Dipirona', lote: 'L67890', quantidade: 500, estoque_minimo: 50, data_validade: '2026-06-15', categoria: 'Analgésico', fornecedor_nome: 'EMS', preco_custo: 2.80 },
      { id: 3, produto_id: 12, produto_nome: 'Ibuprofeno 600mg', principio_ativo: 'Ibuprofeno', lote: 'L11223', quantidade: 8, estoque_minimo: 30, data_validade: '2025-03-10', categoria: 'Anti-inflamatório', fornecedor_nome: 'Eurofarma', preco_custo: 8.90 },
      { id: 4, produto_id: 13, produto_nome: 'Paracetamol 750mg', principio_ativo: 'Paracetamol', lote: 'L44556', quantidade: 250, estoque_minimo: 40, data_validade: '2026-01-20', categoria: 'Analgésico', fornecedor_nome: 'Neo Química', preco_custo: 3.50 }
    ]
  };

  // 4. Dados Mockados - Usuários
  const USUARIOS_DATA = {
    ok: true,
    usuarios: [
      { id: 1, nome: 'Admin', sobrenome: 'Demonstração', email: 'admin@farmacontrol.com', status: 'ativo', perfil: 'proprietario', perfil_nome: 'Proprietário', ultimo_acesso: new Date().toISOString() },
      { id: 2, nome: 'Carlos', sobrenome: 'Silva', email: 'carlos@farma.com', status: 'ativo', perfil: 'farmaceutico', perfil_nome: 'Farmacêutico', ultimo_acesso: new Date(Date.now() - 3600000).toISOString() },
      { id: 3, nome: 'Mariana', sobrenome: 'Lopes', email: 'mariana@farma.com', status: 'pendente', perfil: 'atendente', perfil_nome: 'Atendente', ultimo_acesso: null }
    ],
    pendentes: [
      { id: 3, nome: 'Mariana', sobrenome: 'Lopes', email: 'mariana@farma.com', perfil: 'atendente', perfil_nome: 'Atendente', criado_em: new Date(Date.now() - 86400000).toISOString() }
    ]
  };

  // 5. Dados Mockados - Configurações
  const CONFIG_DATA = {
    ok: true,
    configuracoes: [
      { chave: 'tema', valor: 'escuro' },
      { chave: 'cor_destaque', valor: '#4a7c59' },
      { chave: 'animacoes_interface', valor: 'true' }
    ]
  };

  // Função para simular atraso de rede
  const delay = (ms = 300) => new Promise(resolve => setTimeout(resolve, ms));

  return {
    isDemo: true,
    
    // Simulação de Login
    login: async (email, password) => {
      await delay(800);
      if (email === DEMO_USER.email && password === DEMO_USER.password) {
        return { ok: true, usuario: DEMO_USER.data };
      }
      return { ok: false, status: 401, data: { mensagem: 'E-mail ou senha inválidos' } };
    },

    // Interceptador de Fetch para o Modo Demo
    mockFetch: async (url, options = {}) => {
      console.log(`[DEMO] Interceptando requisição: ${url}`);
      await delay();

      if (url.includes('/auth/login')) {
        const body = JSON.parse(options.body);
        const result = await FarmaControlDemo.login(body.email, body.password);
        return { ok: result.ok, status: result.status || 200, json: async () => result.data || result };
      }

      if (url.includes('/dashboard/stats')) return { ok: true, json: async () => DASHBOARD_STATS };
      if (url.includes('/estoque')) return { ok: true, json: async () => ESTOQUE_DATA };
      if (url.includes('/admin/usuarios')) return { ok: true, json: async () => USUARIOS_DATA };
      if (url.includes('/admin/pendentes')) return { ok: true, json: async () => ({ ok: true, pendentes: USUARIOS_DATA.pendentes }) };
      if (url.includes('/configuracoes')) return { ok: true, json: async () => CONFIG_DATA };
      
      // Resposta genérica de sucesso para POST/PUT/DELETE no modo demo
      if (options.method && options.method !== 'GET') {
        return { ok: true, json: async () => ({ ok: true, mensagem: 'Operação simulada com sucesso no Modo Demo' }) };
      }

      return { ok: true, json: async () => ({ ok: true, mensagem: 'Rota simulada' }) };
    },

    // Simulação de Logout
    logout: function() {
      sessionStorage.removeItem('farmacontrol_usuario');
      // Encontra o caminho correto para o auth.html
      const path = window.location.pathname;
      if (path.includes('/pages/')) {
        window.location.href = '../../auth/auth.html';
      } else {
        window.location.href = 'src/pages/auth/auth.html';
      }
    }
  };
})();

// Expõe globalmente para que outros scripts possam usar
window.FarmaControlDemo = FarmaControlDemo;

// Interceptação Global de Fetch
(function() {
  const originalFetch = window.fetch;
  window.fetch = async function(url, options) {
    const urlStr = typeof url === 'string' ? url : url.url;
    // Intercepta se for para o localhost:5000 (API)
    if (urlStr && (urlStr.includes('localhost:5000') || urlStr.includes('127.0.0.1:5000'))) {
      const mockRes = await FarmaControlDemo.mockFetch(urlStr, options);
      return mockRes;
    }
    return originalFetch(url, options);
  };
})();
