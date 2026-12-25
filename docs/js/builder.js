(() => {
  'use strict';

  const RTL_LANGS = new Set(['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi']);
  const GROUP_KINDS = ['everyone', 'family', 'friends', 'colleagues', 'honoree'];
  const WARN_URL_LEN = 1500;
  const DANGER_URL_LEN = 2000;

  const FALLBACK_LABELS = {
    heading: 'Create your greeting card',
    subtitle: 'Customize every detail and share a single link.',
    reset: 'Reset',
    sectionMessage: 'Message',
    sectionStyle: 'Appearance & animation',
    category: 'Category',
    catAll: 'All categories',
    catPersonal: 'Personal & Family',
    catSeasonal: 'Seasonal',
    catGlobal: 'Global',
    catCultural: 'Cultural',
    festival: 'Festival',
    language: 'Language',
    autoLang: "Automatic (recipient's browser)",
    year: 'Year',
    to: 'To',
    toPlaceholder: 'e.g. Alex',
    from: 'From',
    fromPlaceholder: 'e.g. Sam',
    presetMessage: 'Preset message',
    optionLabel: 'Option',
    customMessage: 'Custom dedication (optional)',
    customMessagePlaceholder: 'Overrides the preset message above...',
    theme: 'Theme',
    themeAuto: 'Auto (device)',
    themeLight: 'Light',
    themeDark: 'Dark',
    background: 'Background',
    intro: 'Opening',
    introDefault: 'Package default',
    introEnvelope: 'Envelope',
    introGift: 'Gift box',
    introSeal: 'Wax seal',
    introNone: 'None (direct)',
    effect: 'Effect',
    effectDefault: 'Package default',
    effectConfetti: 'Confetti',
    effectSnow: 'Snow',
    effectFireworks: 'Fireworks',
    effectSparkles: 'Sparkles',
    effectPetals: 'Cherry petals',
    effectLanterns: 'Floating lanterns',
    effectHearts: 'Floating hearts',
    effectNone: 'None',
    font: 'Font style',
    fontDefault: 'Package default',
    fontSans: 'Sans-serif',
    fontSerif: 'Serif',
    fontElegant: 'Elegant',
    fontHandwriting: 'Handwriting',
    fontDisplay: 'Display',
    fontMono: 'Monospace',
    anim: 'Motion',
    animAuto: 'Auto (system)',
    animOn: 'Always on',
    animOff: 'Off',
    previewTitle: 'Live preview',
    showCard: 'Card',
    replayOpening: 'Replay opening',
    shareLink: 'Shareable link',
    copy: 'Copy link',
    copied: 'Copied!',
    share: 'Share',
    openCard: 'Open',
    charsUnit: 'chars',
    urlWarn: 'This link is getting long; some messaging apps may shorten or trim it.',
    urlDanger: 'Very long link (over 2,000 characters). Try shortening your custom dedication.',
    loadError: 'Could not load the festival catalog.',
    uiLanguage: 'Interface language',
    uiTheme: 'Interface theme',
    uiLangAuto: 'Automatic',
    audience: 'Who is it for?',
    audPerson: 'One person',
    audGroup: 'A group',
    groupKind: 'Type of group',
    kindEveryone: 'Everyone',
    kindFamily: 'Family',
    kindFriends: 'Friends',
    kindColleagues: 'Colleagues',
    kindHonoree: "Someone we're celebrating",
    groupName: 'Group name (optional)',
    groupNamePlaceholder: 'e.g. The Smith family',
    honoreeName: 'Who are you celebrating?',
    groupFromPlaceholder: 'e.g. All of us',
    suggestedMessages: 'Suggested messages',
    chatMessage: 'Message for the group chat',
    copyMessage: 'Copy message'
  };

  function getBrowserLanguages() {
    return navigator.languages?.length
      ? Array.from(navigator.languages)
      : [navigator.language || 'en'];
  }

  function resolveLangKey(preferredList, dictionary) {
    const available = Object.keys(dictionary || {});
    if (!available.length) return 'en';

    const candidates = [];
    for (const item of preferredList) {
      if (!item) continue;
      const n = item.toLowerCase();
      candidates.push(n, n.split('-')[0]);
    }
    candidates.push('en');

    for (const c of candidates) {
      if (available.includes(c)) return c;
    }
    return available[0];
  }

  function getAutoYear() {
    const now = new Date();
    return String(now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear());
  }

  function formatBgLabel(key) {
    return key
      .replaceAll('-', ' ')
      .replace(/^./, (ch) => ch.toUpperCase());
  }

  function getNativeLangName(code) {
    try {
      const display = new Intl.DisplayNames([code], { type: 'language' });
      const label = display.of(code);
      if (label && label !== code) {
        return `${label} (${code})`;
      }
    } catch {
      // Fallback per browser datati
    }
    return code.toUpperCase();
  }

  function hasYearPlaceholder(festival) {
    const dict = festival?.translations || {};
    return Object.values(dict).some((entry) => {
      if (entry.title?.includes('{year}')) return true;
      if (Array.isArray(entry.messages) && entry.messages.some((m) => m.includes('{year}'))) {
        return true;
      }
      return false;
    });
  }

  function copyFallback(text) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }

  async function init(uiDict, options = {}) {
    const prefs = window.GreetingPrefs;
    const uiLangs = Object.keys(uiDict);
    const requested = (options.requestedLang || '').split('-')[0];
    let langChoice = uiLangs.includes(requested) ? requested : prefs.lang;
    let uiLang = 'en';
    let labels = FALLBACK_LABELS;

    document.body.classList.add('mode-builder');

    const el = (id) => document.getElementById(id);

    // Applica testi UI localizzati (anche al cambio manuale di lingua)
    function applyUiLanguage() {
      uiLang = resolveLangKey([langChoice, ...getBrowserLanguages()], uiDict);
      const uiRoot = uiDict[uiLang] || {};
      labels = {
        ...FALLBACK_LABELS,
        ...(uiDict.en?.builder || {}),
        ...(uiRoot.builder || {})
      };

      document.documentElement.lang = uiLang;
      document.documentElement.dir = uiRoot.dir || (RTL_LANGS.has(uiLang.split('-')[0]) ? 'rtl' : 'ltr');
      document.title = labels.heading;

      el('b-heading').textContent = labels.heading;
      el('b-subtitle').textContent = labels.subtitle;
      el('b-reset-btn').textContent = labels.reset;
      el('b-sec-message').textContent = labels.sectionMessage;
      el('b-sec-style').textContent = labels.sectionStyle;
      el('b-lbl-category').textContent = labels.category;
      el('b-opt-cat-all').textContent = labels.catAll;
      el('b-opt-cat-personal').textContent = labels.catPersonal;
      el('b-opt-cat-seasonal').textContent = labels.catSeasonal;
      el('b-opt-cat-global').textContent = labels.catGlobal;
      el('b-opt-cat-cultural').textContent = labels.catCultural;
      el('b-lbl-festival').textContent = labels.festival;
      el('b-lbl-lang').textContent = labels.language;
      el('b-lbl-year').textContent = labels.year;
      el('b-lbl-from').textContent = labels.from;
      el('b-lbl-audience').textContent = labels.audience;
      el('b-aud-person').textContent = labels.audPerson;
      el('b-aud-group').textContent = labels.audGroup;
      el('b-lbl-group-kind').textContent = labels.groupKind;
      for (const opt of el('b-group-kind').options) {
        opt.textContent = labels[`kind${opt.value[0].toUpperCase()}${opt.value.slice(1)}`];
      }
      el('b-lbl-chat').textContent = labels.chatMessage;
      el('b-copy-chat-btn').textContent = labels.copyMessage;
      el('b-lbl-msg').textContent = labels.customMessage;
      el('b-msg').placeholder = labels.customMessagePlaceholder;
      el('b-lbl-theme').textContent = labels.theme;
      el('b-opt-theme-auto').textContent = labels.themeAuto;
      el('b-opt-theme-light').textContent = labels.themeLight;
      el('b-opt-theme-dark').textContent = labels.themeDark;
      el('b-lbl-bg').textContent = labels.background;
      el('b-lbl-intro').textContent = labels.intro;
      el('b-opt-intro-default').textContent = labels.introDefault;
      el('b-opt-intro-envelope').textContent = labels.introEnvelope;
      el('b-opt-intro-gift').textContent = labels.introGift;
      el('b-opt-intro-seal').textContent = labels.introSeal;
      el('b-opt-intro-none').textContent = labels.introNone;
      el('b-lbl-effect').textContent = labels.effect;
      el('b-opt-effect-default').textContent = labels.effectDefault;
      el('b-opt-effect-confetti').textContent = labels.effectConfetti;
      el('b-opt-effect-snow').textContent = labels.effectSnow;
      el('b-opt-effect-fireworks').textContent = labels.effectFireworks;
      el('b-opt-effect-sparkles').textContent = labels.effectSparkles;
      el('b-opt-effect-petals').textContent = labels.effectPetals;
      el('b-opt-effect-lanterns').textContent = labels.effectLanterns;
      el('b-opt-effect-hearts').textContent = labels.effectHearts;
      el('b-opt-effect-none').textContent = labels.effectNone;
      el('b-lbl-font').textContent = labels.font;
      el('b-opt-font-default').textContent = labels.fontDefault;
      el('b-opt-font-sans').textContent = labels.fontSans;
      el('b-opt-font-serif').textContent = labels.fontSerif;
      el('b-opt-font-elegant').textContent = labels.fontElegant;
      el('b-opt-font-handwriting').textContent = labels.fontHandwriting;
      el('b-opt-font-display').textContent = labels.fontDisplay;
      el('b-opt-font-mono').textContent = labels.fontMono;
      el('b-lbl-anim').textContent = labels.anim;
      el('b-opt-anim-auto').textContent = labels.animAuto;
      el('b-opt-anim-on').textContent = labels.animOn;
      el('b-opt-anim-off').textContent = labels.animOff;
      el('b-preview-title').textContent = labels.previewTitle;
      el('b-show-card-btn').textContent = labels.showCard;
      el('b-replay-intro-btn').textContent = labels.replayOpening;
      el('b-lbl-share-url').textContent = labels.shareLink;
      el('b-copy-btn').textContent = labels.copy;
      el('b-share-btn').textContent = labels.share;
      el('b-open-link').textContent = labels.openCard;
    }

    applyUiLanguage();
    prefs.applyUiTheme(prefs.resolveTheme());
    el('b-year').placeholder = getAutoYear();

    if (typeof navigator.share === 'function') {
      el('b-share-btn').classList.remove('hidden');
    }

    const festivalCache = new Map();
    const state = {
      audience: options.initialGroup ? 'group' : 'person',
      // '' = tipo di gruppo consigliato dal pacchetto festa
      groupKind: GROUP_KINDS.includes(options.initialGroup) ? options.initialGroup : '',
      category: 'all',
      festivalId: '',
      lang: '',
      theme: 'auto',
      bg: '',
      intro: '',
      effect: '',
      font: '',
      anim: 'auto',
      year: '',
      messageIndex: 0,
      to: '',
      from: '',
      msg: '',
      previewMode: 'card'
    };

    const baseUrl = new URL(window.location.pathname, window.location.origin);
    const frame = el('b-preview-frame');
    let reloadTimer = null;

    function showBuilderError(message) {
      const box = el('b-error');
      box.textContent = message;
      box.classList.remove('hidden');
    }

    // I toggle restano utilizzabili anche se il catalogo non si carica
    let ready = false;
    const setPrefsLabels = prefs.mount({
      languages: uiLangs,
      lang: langChoice,
      theme: prefs.theme,
      labels,
      onLang(lang) {
        langChoice = lang;
        // La scelta manuale prevale su ?lang= anche dopo un ricaricamento
        const url = new URL(window.location.href);
        if (url.searchParams.has('lang')) {
          url.searchParams.delete('lang');
          window.history.replaceState(null, '', url);
        }
        applyUiLanguage();
        setPrefsLabels(labels);
        if (!ready) return;
        populateFestivals();
        syncAllControlsForFestival();
        updateShareBar();
        reloadPreview();
      },
      onTheme() {
        prefs.applyUiTheme(prefs.resolveTheme());
        if (!ready || state.theme !== 'auto') return;
        populateBackgrounds();
        reloadPreview();
      }
    });

    let catalog = [];
    try {
      const res = await fetch('festivals/index.json');
      if (!res.ok) throw new Error('Catalog HTTP error');
      const data = await res.json();
      catalog = Array.isArray(data.festivals) ? data.festivals : [];
    } catch {
      showBuilderError(labels.loadError);
      return;
    }

    await Promise.all(catalog.map(async (item) => {
      try {
        const res = await fetch(item.file || `festivals/${item.id}.json`);
        if (res.ok) {
          festivalCache.set(item.id, await res.json());
        }
      } catch {
        // Ignora pacchetti non raggiungibili
      }
    }));

    const loadedFestivals = catalog.filter((item) => festivalCache.has(item.id));
    if (!loadedFestivals.length) {
      showBuilderError(labels.loadError);
      return;
    }

    const festSelect = el('b-festival');
    const catSelect = el('b-category');

    function populateFestivals() {
      const filtered = state.category === 'all'
        ? loadedFestivals
        : loadedFestivals.filter((item) => item.category === state.category);

      const list = filtered.length ? filtered : loadedFestivals;
      const prevId = state.festivalId;

      festSelect.textContent = '';
      for (const item of list) {
        const fest = festivalCache.get(item.id);
        const tLang = resolveLangKey([uiLang, ...getBrowserLanguages()], fest.translations);
        const rawTitle = fest.translations?.[tLang]?.title || fest.translations?.en?.title || item.id;
        const cleanTitle = rawTitle.replaceAll('{year}', getAutoYear());

        const opt = document.createElement('option');
        opt.value = item.id;
        opt.textContent = `${item.icon || '🎉'} ${cleanTitle}`;
        festSelect.appendChild(opt);
      }

      if (!list.some((item) => item.id === state.festivalId)) {
        state.festivalId = list[0].id;
      }
      festSelect.value = state.festivalId;

      return prevId !== state.festivalId;
    }

    const initialId = options.initialFestivalId && festivalCache.has(options.initialFestivalId)
      ? options.initialFestivalId
      : loadedFestivals[0].id;
    state.festivalId = initialId;
    populateFestivals();

    function getCurrentFestival() {
      return festivalCache.get(state.festivalId);
    }

    function populateLanguages() {
      const fest = getCurrentFestival();
      const select = el('b-lang');
      const langs = Object.keys(fest.translations || {});

      if (state.lang && !langs.includes(state.lang)) {
        state.lang = '';
      }

      select.textContent = '';
      const autoOpt = document.createElement('option');
      autoOpt.value = '';
      autoOpt.textContent = labels.autoLang;
      select.appendChild(autoOpt);

      for (const code of langs) {
        const opt = document.createElement('option');
        opt.value = code;
        opt.textContent = getNativeLangName(code);
        select.appendChild(opt);
      }
      select.value = state.lang;
    }

    function populateBackgrounds() {
      const fest = getCurrentFestival();
      const select = el('b-bg');
      const primaryTheme = prefs.resolveTheme(state.theme);

      const keys = [];
      const addKeysFrom = (themeObj) => {
        for (const k of Object.keys(themeObj?.backgrounds || {})) {
          if (!keys.includes(k)) keys.push(k);
        }
      };

      addKeysFrom(fest.themes?.[primaryTheme]);
      if (state.theme === 'auto') {
        addKeysFrom(fest.themes?.[primaryTheme === 'dark' ? 'light' : 'dark']);
      }

      if (state.bg && !keys.includes(state.bg)) {
        state.bg = '';
      }

      select.textContent = '';
      for (const key of keys) {
        const opt = document.createElement('option');
        opt.value = key === 'default' ? '' : key;
        opt.textContent = formatBgLabel(key);
        select.appendChild(opt);
      }
      select.value = state.bg;
    }

    // Tipo di gruppo attivo, oppure '' se il biglietto è per una persona
    function getGroupKind() {
      if (state.audience !== 'group') return '';
      if (state.groupKind) return state.groupKind;
      const suggested = getCurrentFestival().defaults?.group;
      return GROUP_KINDS.includes(suggested) ? suggested : 'everyone';
    }

    // Lingua dei testi destinati a chi riceve (biglietto e chat)
    function getCardLang() {
      return resolveLangKey([state.lang, uiLang], uiDict);
    }

    function getGroupMessages() {
      const kind = getGroupKind();
      return uiDict[getCardLang()]?.group?.messages?.[kind] || uiDict.en?.group?.messages?.[kind] || [];
    }

    function syncAudience() {
      const kind = getGroupKind();
      for (const [id, active] of [['b-aud-person', !kind], ['b-aud-group', Boolean(kind)]]) {
        el(id).classList.toggle('is-active', active);
        el(id).setAttribute('aria-pressed', String(active));
      }
      for (const id of ['b-group-kind-field', 'b-suggestions', 'b-chat-box']) {
        el(id).classList.toggle('hidden', !kind);
      }
      el('b-preset').classList.toggle('hidden', Boolean(kind));
      if (kind) el('b-group-kind').value = kind;

      const forHonoree = kind === 'honoree';
      el('b-lbl-to').textContent = !kind ? labels.to : (forHonoree ? labels.honoreeName : labels.groupName);
      el('b-to').placeholder = !kind || forHonoree ? labels.toPlaceholder : labels.groupNamePlaceholder;
      el('b-from').placeholder = forHonoree ? labels.groupFromPlaceholder : labels.fromPlaceholder;
      el('b-lbl-preset').textContent = kind ? labels.suggestedMessages : labels.presetMessage;
    }

    function markSuggestion() {
      Array.from(el('b-suggestions').children).forEach((btn, index) => {
        const active = !state.msg && index === state.messageIndex;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }

    function populateSuggestions() {
      const list = getGroupMessages();
      if (state.messageIndex >= list.length) state.messageIndex = 0;

      el('b-suggestions').replaceChildren(...list.map((text, index) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'b-suggestion';
        btn.lang = getCardLang();
        btn.dir = 'auto';
        btn.textContent = text;
        btn.addEventListener('click', () => {
          state.messageIndex = index;
          markSuggestion();
          updateShareBar();
          reloadPreview();
        });
        return btn;
      }));
      markSuggestion();
    }

    function getCardTitle() {
      const dict = getCurrentFestival()?.translations || {};
      const title = dict[getCardLang()]?.title || dict.en?.title || labels.heading;
      return title.replaceAll('{year}', /^\d{4}$/.test(state.year) ? state.year : getAutoYear());
    }

    // Testo da incollare nel gruppo: si legge anche senza aprire il link
    function buildChatMessage(url) {
      const lang = getCardLang();
      const strings = { ...uiDict.en, ...uiDict[lang] };
      const group = strings.group || {};
      const forHonoree = getGroupKind() === 'honoree';
      const recipient = state.to
        ? `${strings.forRecipient || ''} ${state.to}`.trim()
        : (forHonoree ? '' : group.toAll);

      const heading = [`${getCurrentFestival().icon || '🎉'} ${getCardTitle()}`, recipient].filter(Boolean).join('\n');
      const body = state.msg || getGroupMessages()[state.messageIndex] || '';
      const invite = forHonoree ? group.chatInviteHonoree : group.chatInvite;
      return [heading, body, [invite, url].filter(Boolean).join('\n')].filter(Boolean).join('\n\n');
    }

    function populatePresets() {
      if (getGroupKind()) {
        populateSuggestions();
        return;
      }

      const fest = getCurrentFestival();
      const select = el('b-preset');
      const previewLang = resolveLangKey([state.lang, uiLang, ...getBrowserLanguages()], fest.translations);
      const t = fest.translations?.[previewLang] || fest.translations?.en || {};
      const list = Array.isArray(t.messages) && t.messages.length
        ? t.messages
        : (t.defaultMessage ? [t.defaultMessage] : []);

      if (state.messageIndex >= list.length) {
        state.messageIndex = 0;
      }

      const displayYear = /^\d{4}$/.test(state.year) ? state.year : getAutoYear();
      select.textContent = '';

      list.forEach((msg, index) => {
        const text = msg.replaceAll('{year}', displayYear);
        const snippet = text.length > 52 ? `${text.slice(0, 52)}…` : text;
        const opt = document.createElement('option');
        opt.value = String(index);
        opt.textContent = `${labels.optionLabel} ${index + 1}: ${snippet}`;
        select.appendChild(opt);
      });
      select.value = String(state.messageIndex);
    }

    function updateYearVisibility() {
      const show = hasYearPlaceholder(getCurrentFestival());
      el('b-year-group').classList.toggle('hidden', !show);
      if (!show) {
        state.year = '';
        el('b-year').value = '';
      }
    }

    function buildParams(forPreview = false) {
      const params = new URLSearchParams();
      params.set('f', state.festivalId);
      if (getGroupKind()) params.set('g', getGroupKind());

      // In automatico l'anteprima segue lingua e tema scelti per l'interfaccia
      const lang = state.lang || (forPreview ? uiLang : '');
      const theme = forPreview ? prefs.resolveTheme(state.theme) : state.theme;
      if (lang) params.set('lang', lang);
      if (theme !== 'auto') params.set('theme', theme);
      if (state.bg) params.set('bg', state.bg);

      if (forPreview) {
        params.set('preview', '1');
        if (state.previewMode === 'card') {
          params.set('intro', 'none');
        } else if (state.intro) {
          params.set('intro', state.intro);
        }
      } else if (state.intro) {
        params.set('intro', state.intro);
      }

      if (state.effect) params.set('effect', state.effect);
      if (state.font) params.set('font', state.font);
      if (state.anim !== 'auto') params.set('anim', state.anim);
      if (/^\d{4}$/.test(state.year)) params.set('year', state.year);

      if (state.msg) params.set('msg', state.msg);
      // L'anteprima riceve sempre la frase scelta: serve se la dedica viene cancellata
      if (state.messageIndex > 0 && (forPreview || !state.msg)) {
        params.set('m', String(state.messageIndex));
      }

      if (state.to) params.set('to', state.to);
      if (state.from) params.set('from', state.from);

      return params;
    }

    function buildUrl(forPreview = false, cacheBust = false) {
      const params = buildParams(forPreview);
      if (cacheBust) {
        params.set('r', String(Date.now()));
      }
      return `${baseUrl.href}?${params.toString()}`;
    }

    function updateShareBar() {
      const shareUrl = buildUrl(false);
      el('b-url-output').value = shareUrl;
      el('b-open-link').href = shareUrl;

      if (getGroupKind()) {
        const chatText = buildChatMessage(shareUrl);
        el('b-chat-output').value = chatText;
        el('b-whatsapp-link').href = `https://wa.me/?text=${encodeURIComponent(chatText)}`;
      }

      const len = shareUrl.length;
      el('b-url-length').textContent = `${len} ${labels.charsUnit}`;

      const warnBox = el('b-url-warning');
      if (len > DANGER_URL_LEN) {
        warnBox.textContent = labels.urlDanger;
        warnBox.classList.remove('hidden');
        warnBox.classList.add('is-danger');
      } else if (len > WARN_URL_LEN) {
        warnBox.textContent = labels.urlWarn;
        warnBox.classList.remove('hidden', 'is-danger');
      } else {
        warnBox.classList.add('hidden');
        warnBox.classList.remove('is-danger');
      }
    }

    function updatePreviewChips() {
      for (const [id, mode] of [['b-show-card-btn', 'card'], ['b-replay-intro-btn', 'intro']]) {
        const active = state.previewMode === mode;
        el(id).classList.toggle('is-active', active);
        el(id).setAttribute('aria-pressed', String(active));
      }
    }

    function reloadPreview(forceBust = false) {
      clearTimeout(reloadTimer);
      reloadTimer = setTimeout(() => {
        // replace(): non riempie la cronologia, così "Indietro" funziona
        frame.contentWindow.location.replace(buildUrl(true, forceBust));
      }, forceBust ? 0 : 120);
    }

    function sendLiveText() {
      if (frame.contentWindow) {
        frame.contentWindow.postMessage({
          type: 'preview-update',
          to: state.to,
          from: state.from,
          msg: state.msg
        }, window.location.origin);
      }
    }

    function syncLiveText() {
      updateShareBar();
      sendLiveText();
    }

    // Recupera il testo digitato mentre l'anteprima si stava ricaricando
    window.addEventListener('message', (event) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== frame.contentWindow) return;
      if (event.data?.type === 'preview-ready') sendLiveText();
    });

    function syncAllControlsForFestival() {
      syncAudience();
      updateYearVisibility();
      populateLanguages();
      populateBackgrounds();
      populatePresets();
    }

    function changeAudience() {
      state.messageIndex = 0;
      syncAudience();
      populatePresets();
      updateShareBar();
      reloadPreview();
    }

    // --- Event Listeners ---
    for (const [id, audience] of [['b-aud-person', 'person'], ['b-aud-group', 'group']]) {
      el(id).addEventListener('click', () => {
        if (state.audience === audience) return;
        state.audience = audience;
        changeAudience();
      });
    }

    el('b-group-kind').addEventListener('change', (e) => {
      state.groupKind = e.target.value;
      changeAudience();
    });

    catSelect.addEventListener('change', (e) => {
      state.category = e.target.value;
      const changed = populateFestivals();
      if (changed) {
        state.messageIndex = 0;
        state.bg = '';
        syncAllControlsForFestival();
        updateShareBar();
        reloadPreview();
      }
    });

    festSelect.addEventListener('change', () => {
      state.festivalId = festSelect.value;
      state.messageIndex = 0;
      state.bg = '';
      syncAllControlsForFestival();
      updateShareBar();
      reloadPreview();
    });

    el('b-lang').addEventListener('change', (e) => {
      state.lang = e.target.value;
      populatePresets();
      updateShareBar();
      reloadPreview();
    });

    el('b-year').addEventListener('input', (e) => {
      state.year = e.target.value.trim();
      populatePresets();
      updateShareBar();
      reloadPreview();
    });

    el('b-preset').addEventListener('change', (e) => {
      state.messageIndex = Number.parseInt(e.target.value, 10) || 0;
      updateShareBar();
      reloadPreview();
    });

    el('b-to').addEventListener('input', (e) => {
      state.to = e.target.value.trim();
      syncLiveText();
    });

    el('b-from').addEventListener('input', (e) => {
      state.from = e.target.value.trim();
      syncLiveText();
    });

    el('b-msg').addEventListener('input', (e) => {
      const raw = e.target.value;
      el('b-msg-count').textContent = `${raw.length} / 500`;
      state.msg = raw.trim();
      markSuggestion();
      syncLiveText();
    });

    el('b-theme').addEventListener('change', (e) => {
      state.theme = e.target.value;
      populateBackgrounds();
      updateShareBar();
      reloadPreview();
    });

    el('b-bg').addEventListener('change', (e) => {
      state.bg = e.target.value;
      updateShareBar();
      reloadPreview();
    });

    el('b-intro').addEventListener('change', (e) => {
      state.intro = e.target.value;
      updateShareBar();
      if (state.previewMode === 'intro') {
        reloadPreview(true);
      }
    });

    el('b-effect').addEventListener('change', (e) => {
      state.effect = e.target.value;
      updateShareBar();
      reloadPreview();
    });

    el('b-font').addEventListener('change', (e) => {
      state.font = e.target.value;
      updateShareBar();
      reloadPreview();
    });

    el('b-anim').addEventListener('change', (e) => {
      state.anim = e.target.value;
      updateShareBar();
      reloadPreview();
    });

    el('b-show-card-btn').addEventListener('click', () => {
      state.previewMode = 'card';
      updatePreviewChips();
      reloadPreview(true);
    });

    el('b-replay-intro-btn').addEventListener('click', () => {
      state.previewMode = 'intro';
      updatePreviewChips();
      reloadPreview(true);
    });

    function bindCopy(btnId, outputId, labelKey) {
      const btn = el(btnId);
      let timer = null;
      btn.addEventListener('click', async () => {
        const text = el(outputId).value;
        let copied = false;
        try {
          await navigator.clipboard.writeText(text);
          copied = true;
        } catch {
          copied = copyFallback(text);
        }
        if (!copied) return;
        btn.textContent = labels.copied;
        btn.classList.add('is-copied');
        clearTimeout(timer);
        timer = setTimeout(() => {
          btn.textContent = labels[labelKey];
          btn.classList.remove('is-copied');
        }, 1800);
      });
    }

    bindCopy('b-copy-btn', 'b-url-output', 'copy');
    bindCopy('b-copy-chat-btn', 'b-chat-output', 'copyMessage');

    el('b-share-btn').addEventListener('click', async () => {
      const url = el('b-url-output').value;
      try {
        // Nei gruppi si condivide il messaggio completo, che contiene già il link
        await navigator.share(getGroupKind()
          ? { title: getCardTitle(), text: el('b-chat-output').value }
          : { title: getCardTitle(), url });
      } catch {
        // Utente ha annullato la condivisione
      }
    });

    el('b-reset-btn').addEventListener('click', () => {
      state.audience = 'person';
      state.groupKind = '';
      state.category = 'all';
      state.lang = '';
      state.theme = 'auto';
      state.bg = '';
      state.intro = '';
      state.effect = '';
      state.font = '';
      state.anim = 'auto';
      state.year = '';
      state.messageIndex = 0;
      state.to = '';
      state.from = '';
      state.msg = '';
      state.previewMode = 'card';

      el('b-form').reset();
      catSelect.value = 'all';
      populateFestivals();
      el('b-msg-count').textContent = '0 / 500';
      syncAllControlsForFestival();
      updatePreviewChips();
      updateShareBar();
      reloadPreview(true);
    });

    ready = true;
    syncAllControlsForFestival();
    updatePreviewChips();
    updateShareBar();
    reloadPreview(true);
  }

  window.GreetingBuilder = { init };
})();