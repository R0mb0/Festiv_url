(() => {
  'use strict';

  // Preferenze manuali dell'interfaccia (lingua e tema), salvate sul dispositivo.
  // Caricato nell'<head> per applicare il tema prima del primo disegno della pagina.
  const KEYS = { lang: 'festiv-url:lang', theme: 'festiv-url:theme' };
  const THEMES = new Set(['light', 'dark']);
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  // Copia in memoria: i toggle funzionano anche se localStorage è bloccato
  const values = { lang: read('lang'), theme: read('theme') };
  if (!THEMES.has(values.theme)) values.theme = '';

  function read(name) {
    try {
      return localStorage.getItem(KEYS[name]) || '';
    } catch {
      return '';
    }
  }

  function save(name, value) {
    values[name] = value;
    try {
      if (value) localStorage.setItem(KEYS[name], value);
      else localStorage.removeItem(KEYS[name]);
    } catch {
      // Resta valida solo per questa visita
    }
  }

  // Scelta esplicita -> preferenza salvata -> dispositivo
  function resolveTheme(requested) {
    if (THEMES.has(requested)) return requested;
    return values.theme || (darkQuery.matches ? 'dark' : 'light');
  }

  function applyUiTheme(name) {
    document.documentElement.dataset.uiTheme = name;
  }

  function getLangName(code) {
    try {
      const label = new Intl.DisplayNames([code], { type: 'language' }).of(code);
      if (label && label !== code) {
        return label.charAt(0).toLocaleUpperCase(code) + label.slice(1);
      }
    } catch {
      // Fallback per browser datati
    }
    return code.toUpperCase();
  }

  /**
   * Collega la barra dei toggle alla modalità corrente.
   * lang/theme: scelta iniziale ('' = automatica). Restituisce setLabels().
   */
  function mount({ slot, languages, lang, theme, labels, onLang, onTheme }) {
    const bar = document.getElementById('prefs-bar');
    const select = document.getElementById('pref-lang');
    const buttons = Array.from(bar.querySelectorAll('[data-theme-choice]'));
    let currentTheme = THEMES.has(theme) ? theme : '';

    if (slot) slot.prepend(bar);

    const autoOpt = document.createElement('option');
    autoOpt.value = '';
    select.replaceChildren(autoOpt, ...languages.map((code) => {
      const opt = document.createElement('option');
      opt.value = code;
      opt.lang = code;
      opt.textContent = getLangName(code);
      return opt;
    }));
    select.value = languages.includes(lang) ? lang : '';

    function markTheme() {
      for (const btn of buttons) {
        const active = btn.dataset.themeChoice === currentTheme;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      }
    }

    function setLabels(t) {
      autoOpt.textContent = t.uiLangAuto;
      select.setAttribute('aria-label', t.uiLanguage);
      select.title = t.uiLanguage;
      document.getElementById('pref-theme').setAttribute('aria-label', t.uiTheme);
      const names = { '': t.themeAuto, light: t.themeLight, dark: t.themeDark };
      for (const btn of buttons) {
        const name = names[btn.dataset.themeChoice];
        btn.setAttribute('aria-label', name);
        btn.title = name;
      }
    }

    select.addEventListener('change', () => {
      save('lang', select.value);
      onLang(select.value);
    });

    for (const btn of buttons) {
      btn.addEventListener('click', () => {
        if (btn.dataset.themeChoice === currentTheme) return;
        currentTheme = btn.dataset.themeChoice;
        save('theme', currentTheme);
        markTheme();
        onTheme(currentTheme);
      });
    }

    // In automatico segue il dispositivo anche a pagina aperta
    darkQuery.addEventListener('change', () => {
      if (!currentTheme) onTheme('');
    });

    setLabels(labels);
    markTheme();
    bar.classList.remove('hidden');
    return setLabels;
  }

  applyUiTheme(resolveTheme(new URLSearchParams(window.location.search).get('theme')));

  window.GreetingPrefs = {
    get lang() { return values.lang; },
    get theme() { return values.theme; },
    resolveTheme,
    applyUiTheme,
    mount
  };
})();
