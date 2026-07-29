(function () {
  'use strict';

  const API_BASE = 'http://localhost:5000';
  const STORAGE_KEY = 'farmacontrol_configuracoes';

  const palettes = {
    '#4a7c59': { sage: '#4a7c59', sage2: '#3a6447', light: '#6aaa7e', pale: 'rgba(74,124,89,0.1)', border: 'rgba(74,124,89,0.22)' },
    '#2e6da4': { sage: '#2e6da4', sage2: '#235590', light: '#4f8bc0', pale: 'rgba(46,109,164,0.1)', border: 'rgba(46,109,164,0.22)' },
    '#b87a1a': { sage: '#b87a1a', sage2: '#965f14', light: '#d59636', pale: 'rgba(184,122,26,0.1)', border: 'rgba(184,122,26,0.22)' },
    '#c03a3a': { sage: '#c03a3a', sage2: '#9b2d2d', light: '#d85c5c', pale: 'rgba(192,58,58,0.1)', border: 'rgba(192,58,58,0.22)' },
    '#6b4fbb': { sage: '#6b4fbb', sage2: '#523a97', light: '#876fd0', pale: 'rgba(107,79,187,0.1)', border: 'rgba(107,79,187,0.22)' },
    '#1a7a6e': { sage: '#1a7a6e', sage2: '#125f55', light: '#32998c', pale: 'rgba(26,122,110,0.1)', border: 'rgba(26,122,110,0.22)' }
  };

  const defaultSettings = {
    tema: 'claro',
    densidade_interface: 'normal',
    cor_destaque: '#4a7c59',
    animacoes_interface: 'true',
    sidebar_recolhida_padrao: 'false'
  };

  function parseStored() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; }
    catch (_) { return {}; }
  }

  function saveStored(cfg) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.assign(parseStored(), cfg || {})));
  }

  function getEffectiveSettings(cfg) {
    const merged = Object.assign({}, defaultSettings, parseStored(), cfg || {});
    const requestedTheme = merged.tema === 'automatico'
      ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro')
      : merged.tema;
    merged.tema_efetivo = requestedTheme || 'claro';
    return merged;
  }

  function setVar(name, value) {
    document.documentElement.style.setProperty(name, value);
  }

  /**
   * Converte hex para RGB
   */
  function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : null;
  }

  /**
   * Converte RGB para Hex
   */
  function rgbToHex(r, g, b) {
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  /**
   * Converte RGB para HSL para manipulação de luminosidade e saturação
   */
  function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;
    if (max === min) {
      h = s = 0;
    } else {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
        case g: h = ((b - r) / d + 2) / 6; break;
        case b: h = ((r - g) / d + 4) / 6; break;
      }
    }
    return { h, s, l };
  }

  /**
   * Converte HSL para RGB
   */
  function hslToRgb(h, s, l) {
    let r, g, b;
    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p, q, t) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1/6) return p + (q - p) * 6 * t;
        if (t < 1/2) return q;
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
        return p;
      };
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1/3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1/3);
    }
    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255)
    };
  }

  /**
   * Gera uma versão escura mantendo saturação reduzida (para sidebar)
   * Luminosidade: 28% com saturação reduzida para elegância
   */
  function generateDarkVariant(hexColor) {
    const rgb = hexToRgb(hexColor);
    if (!rgb) return hexColor;
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const darkHsl = { h: hsl.h, s: hsl.s * 0.6, l: 0.28 };
    const darkRgb = hslToRgb(darkHsl.h, darkHsl.s, darkHsl.l);
    return rgbToHex(darkRgb.r, darkRgb.g, darkRgb.b);
  }

  /**
   * Gera uma versão ultra escura para backgrounds premium (quase preto com tonalidade)
   * Luminosidade: 8% com saturação muito reduzida
   */
  function generateUltraDarkVariant(hexColor) {
    const rgb = hexToRgb(hexColor);
    if (!rgb) return hexColor;
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const ultraDarkHsl = { h: hsl.h, s: hsl.s * 0.3, l: 0.08 };
    const ultraDarkRgb = hslToRgb(ultraDarkHsl.h, ultraDarkHsl.s, ultraDarkHsl.l);
    return rgbToHex(ultraDarkRgb.r, ultraDarkRgb.g, ultraDarkRgb.b);
  }

  /**
   * Gera uma versão muito escura para superfícies secundárias
   * Luminosidade: 12% com saturação reduzida
   */
  function generateVeryDarkVariant(hexColor) {
    const rgb = hexToRgb(hexColor);
    if (!rgb) return hexColor;
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const veryDarkHsl = { h: hsl.h, s: hsl.s * 0.4, l: 0.12 };
    const veryDarkRgb = hslToRgb(veryDarkHsl.h, veryDarkHsl.s, veryDarkHsl.l);
    return rgbToHex(veryDarkRgb.r, veryDarkRgb.g, veryDarkRgb.b);
  }

  /**
   * Gera uma versão clara/light de uma cor com saturação reduzida
   * Luminosidade: 50% para hover e destaques discretos
   */
  function generateLightVariant(hexColor) {
    const rgb = hexToRgb(hexColor);
    if (!rgb) return hexColor;
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const lightHsl = { h: hsl.h, s: hsl.s * 0.7, l: 0.50 };
    const lightRgb = hslToRgb(lightHsl.h, lightHsl.s, lightHsl.l);
    return rgbToHex(lightRgb.r, lightRgb.g, lightRgb.b);
  }

  /**
   * Gera uma versão com transparência (pale/background)
   */
  function generatePaleVariant(hexColor, opacity = 0.1) {
    const rgb = hexToRgb(hexColor);
    if (!rgb) return hexColor;
    return `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity})`;
  }

  /**
   * Gera uma variante para borders
   */
  function generateBorderVariant(hexColor, opacity = 0.22) {
    return generatePaleVariant(hexColor, opacity);
  }

  /**
   * Gera a paleta completa com tons dark premium ultra-escuros
   */
  function generateColorPalette(hexColor) {
    return {
      sage: hexColor,
      sage2: generateDarkVariant(hexColor),
      light: generateLightVariant(hexColor),
      pale: generatePaleVariant(hexColor, 0.1),
      border: generateBorderVariant(hexColor, 0.22),
      surface: generateUltraDarkVariant(hexColor),
      surface2: generateVeryDarkVariant(hexColor)
    };
  }

  function ensureStyle() {
    let style = document.getElementById('fc-global-visual-settings');
    if (style) return style;
    style = document.createElement('style');
    style.id = 'fc-global-visual-settings';
    style.textContent = `
      .sb-logo, .tb-btn.primary, .primary-btn, .btn-save, .row-btn, .modal-primary, .btn-primary { background: var(--sage) !important; }
      .sb-item.active { background: var(--sage-pale) !important; }
      .sb-item.active .sb-icon, .config-nav-item.active, .config-nav-item.active .cni-icon { color: var(--sage-light) !important; }
      .badge, .pill, .status-badge.ok { border-color: var(--sage-border); }
      .fc-density-compact { font-size: 13px; }
      .fc-density-compact .topbar { height: 50px; min-height: 50px; }
      .fc-density-compact .sb-head { padding: 14px 12px 10px; }
      .fc-density-compact .sb-search { height: 28px; margin: 10px 12px; }
      .fc-density-compact .sb-item { padding: 6px 8px; gap: 8px; }
      .fc-density-compact .card-body { padding: 12px 14px; gap: 10px; }
      .fc-density-compact .card-head { padding: 10px 14px; }
      .fc-density-compact .form-input, .fc-density-compact .form-select { height: 32px; }
      .fc-density-compact .toggle-row { padding: 7px 0; }
      .fc-density-compact .page-body { gap: 10px; }
      .fc-density-compact .page-main { padding: 14px; }
      .fc-density-spaced .card-body { padding: 20px 22px; gap: 18px; }
      .fc-density-spaced .page-main { padding: 22px; }
      .fc-no-animations *, .fc-no-animations *::before, .fc-no-animations *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
    `;
    document.head.appendChild(style);
    return style;
  }

  function applySettings(cfg) {
    ensureStyle();
    const settings = getEffectiveSettings(cfg);
    
    // Gera automaticamente as variações de cor para a cor selecionada
    const selectedColor = String(settings.cor_destaque || '').toLowerCase();
    const palette = palettes[selectedColor] || generateColorPalette(selectedColor) || generateColorPalette('#4a7c59');

    setVar('--sage', palette.sage);
    setVar('--sage-2', palette.sage2);
    setVar('--sage-light', palette.light);
    setVar('--sage-pale', palette.pale);
    setVar('--sage-border', palette.border);

    if (settings.tema_efetivo === 'escuro') {
      // Tema escuro: usa paleta ultra-escura e profunda da cor selecionada
      const darkSurface = palette.surface || generateUltraDarkVariant(palette.sage);
      const darkSurface2 = palette.surface2 || generateVeryDarkVariant(palette.sage);
      
      setVar('--ink', '#edf5ef');
      setVar('--ink-60', 'rgba(237,245,239,0.68)');
      setVar('--ink-35', 'rgba(237,245,239,0.42)');
      setVar('--ink-12', 'rgba(237,245,239,0.16)');
      setVar('--ink-06', 'rgba(237,245,239,0.08)');
      setVar('--cream', darkSurface);
      setVar('--cream-2', darkSurface2);
      setVar('--white', darkSurface2);
      setVar('--surface', darkSurface);
      setVar('--surface-2', darkSurface2);
    } else {
      // Tema claro: usa paleta escura da cor selecionada para backgrounds
      const lightSurface = palette.surface || generateUltraDarkVariant(palette.sage);
      const lightSurface2 = palette.surface2 || generateVeryDarkVariant(palette.sage);
      
      setVar('--ink', '#0d1510');
      setVar('--ink-60', 'rgba(13,21,16,0.6)');
      setVar('--ink-35', 'rgba(13,21,16,0.35)');
      setVar('--ink-12', 'rgba(13,21,16,0.12)');
      setVar('--ink-06', 'rgba(13,21,16,0.06)');
      setVar('--cream', '#faf8f4');
      setVar('--cream-2', '#f4f1eb');
      setVar('--white', '#ffffff');
      setVar('--surface', lightSurface);
      setVar('--surface-2', lightSurface2);
    }

    document.body?.classList.toggle('fc-dark', settings.tema_efetivo === 'escuro');
    document.body?.classList.toggle('fc-density-compact', settings.densidade_interface === 'compacta');
    document.body?.classList.toggle('fc-density-spaced', settings.densidade_interface === 'espacada');
    document.body?.classList.toggle('fc-no-animations', String(settings.animacoes_interface) === 'false');

    const sb = document.getElementById('sidebar');
    const isMobile = () => window.innerWidth <= 860;
    if (sb && !isMobile() && String(settings.sidebar_recolhida_padrao) === 'true' && localStorage.getItem('fc_sb') === null) {
      sb.classList.add('collapsed');
    }
  }

  function getCurrentUser() {
    try { return JSON.parse(sessionStorage.getItem('farmacontrol_usuario') || '{}') || {}; }
    catch (_) { return {}; }
  }

  function formatRole(user) {
    return user.perfil_nome || user.cargo || user.funcao || user.perfil || 'Usuário';
  }

  function userInitials(user) {
    const full = [user.nome, user.sobrenome].filter(Boolean).join(' ').trim() || user.email || 'U';
    const parts = full.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return full.slice(0, 2).toUpperCase();
  }

  function applyUser() {
    const user = getCurrentUser();
    const fullName = [user.nome, user.sobrenome].filter(Boolean).join(' ').trim() || user.nome || user.email || 'Usuário';
    document.querySelectorAll('#user-name, .sb-user-name').forEach(el => { el.textContent = fullName; });
    document.querySelectorAll('#user-role, .sb-user-role').forEach(el => { el.textContent = formatRole(user); });
    document.querySelectorAll('#user-avatar, .sb-avatar').forEach(el => { el.textContent = userInitials(user); });
  }

  async function loadRemoteSettings() {
    // Modo Demonstração
    if (window.FarmaControlDemo) {
      const res = await window.FarmaControlDemo.mockFetch(`${API_BASE}/configuracoes`);
      const result = await res.json();
      if (!result.ok) return parseStored();
      const cfg = {};
      (result.configuracoes || []).forEach(item => { cfg[item.chave] = item.valor; });
      saveStored(cfg);
      return cfg;
    }

    try {
      const res = await fetch(`${API_BASE}/configuracoes`);
      const result = await res.json();
      if (!result.ok) return parseStored();
      const cfg = {};
      (result.configuracoes || []).forEach(item => { cfg[item.chave] = item.valor; });
      saveStored(cfg);
      return cfg;
    } catch (_) {
      return parseStored();
    }
  }

  async function init() {
    applyUser();
    applySettings(parseStored());
    const remote = await loadRemoteSettings();
    applySettings(remote);
    applyUser();
  }

  window.FarmaControlSettings = {
    API_BASE,
    STORAGE_KEY,
    defaults: defaultSettings,
    apply: applySettings,
    applyUser,
    loadRemote: loadRemoteSettings,
    saveLocal: saveStored,
    readLocal: parseStored,
    palettes,
    generateColorPalette,
    generateDarkVariant,
    generateUltraDarkVariant,
    generateVeryDarkVariant,
    generateLightVariant,
    generatePaleVariant,
    generateBorderVariant
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  if (window.matchMedia) {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const reapply = () => applySettings(parseStored());
    if (media.addEventListener) media.addEventListener('change', reapply);
    else if (media.addListener) media.addListener(reapply);
  }
})();
