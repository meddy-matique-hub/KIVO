/* ==========================================================================
   KIVO CAISSE — Extension Multi-Plateforme, Abonnement Mensuel, LAN & ESC/POS
   --------------------------------------------------------------------------
   - Mode En ligne (Web / App) : abonnement mensuel global au compte + sync Supabase
     + tolérance hors-ligne ponctuelle (local-first + resynchronisation auto).
   - Mode Local & Réseau local (PC / APK) : 100 % illimité (0 quota, 0 compte requis),
     poste seul ou multi-postes supermarché temps réel (HTTP + SSE + file hors-ligne).
   - Ticket thermique brut 58/80 mm ("RECEIPT", points de conduite, Code-39 + ESC/POS).
   - Impression : Native Android Bluetooth (KivoNativePrinter) / Web Bluetooth /
     Desktop TCP-USB (KivoDesktop) / Export PDF & impression navigateur.
   - POS avancé : Paiement mixte, Ventes en attente, Dépenses session, Annulation,
     Scan caméra, Partage WhatsApp / SMS / PDF.
   ========================================================================== */
(function () {
  'use strict';
  const KC = window.KivoCaisse;
  if (!KC) return;

  const esc = KC._esc;
  const num = KC._num;
  const round2 = KC._round2;
  const uid = KC._uid;

  /* -----------------------------------------------------------------------
     1. Code-barres Code-39 SVG (monochrome net pour ticket brut & PDF)
     ----------------------------------------------------------------------- */
  const CODE39_MAP = {
    '0':'nnnwwnwnn','1':'wnnwnnnnw','2':'nnwwnnnnw','3':'wnwwnnnnn','4':'nnnwwnnnw',
    '5':'wnnwwnnnn','6':'nnwwwnnnn','7':'nnnwnnwnw','8':'wnnwnnwnn','9':'nnwwnnwnn',
    'A':'wnnnnwnnw','B':'nnwnnwnnw','C':'wnwnnwnnn','D':'nnnnwwnnw','E':'wnnnwwnnn',
    'F':'nnwnwwnnn','G':'nnnnnwwnw','H':'wnnnnwwnn','I':'nnwnnwwnn','J':'nnnnwwwnn',
    'K':'wnnnnnnww','L':'nnwnnnnww','M':'wnwnnnnwn','N':'nnnnwnnww','O':'wnnnwnnwn',
    'P':'nnwnwnnwn','Q':'nnnnnnwww','R':'wnnnnnwwn','S':'nnwnnnwwn','T':'nnnnwnwwn',
    'U':'wwnnnnnnw','V':'nwwnnnnnw','W':'wwwnnnnnn','X':'nwnnwnnnw','Y':'wwnnwnnnn',
    'Z':'nwwnwnnnn','-':'nwnnnnwnw','.':'wwnnnnwnn',' ':'nwwnnnwnn','*':'nwnnwnwnn',
    '$':'nwnwnwnnn','/':'nwnwnnnwn','+':'nwnnnwnwn','%':'nnnwnwnwn'
  };

  function barcode39Svg(text) {
    const clean = '*' + String(text || '00001').toUpperCase().replace(/[^0-9A-Z\-. $/+%]/g, '-') + '*';
    let x = 0;
    const rects = [];
    for (let i = 0; i < clean.length; i++) {
      const pat = CODE39_MAP[clean[i]] || CODE39_MAP['-'];
      for (let j = 0; j < 9; j++) {
        const w = pat[j] === 'w' ? 3 : 1;
        if (j % 2 === 0) {
          rects.push('<rect x="' + x + '" y="0" width="' + w + '" height="34" fill="#000"/>');
        }
        x += w;
      }
      x += 1;
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + x + ' 34" style="width:100%;max-width:210px;height:34px;display:block;margin:4px auto 2px;" shape-rendering="crispEdges">' +
      rects.join('') + '</svg>';
  }

  /* -----------------------------------------------------------------------
     2. QR Code compact autonome (zéro dépendance externe pour mode LAN offline)
     ----------------------------------------------------------------------- */
  const QR_GF_EXP = new Array(512);
  const QR_GF_LOG = new Array(256);
  (function initGf() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      QR_GF_EXP[i] = x;
      QR_GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) QR_GF_EXP[i] = QR_GF_EXP[i - 255];
  })();

  function qrPolyMul(p, q) {
    const out = new Array(p.length + q.length - 1).fill(0);
    for (let i = 0; i < p.length; i++) {
      for (let j = 0; j < q.length; j++) {
        if (p[i] && q[j]) out[i + j] ^= QR_GF_EXP[QR_GF_LOG[p[i]] + QR_GF_LOG[q[j]]];
      }
    }
    return out;
  }

  function qrEcc(data, eccLen) {
    let gen = [1];
    for (let i = 0; i < eccLen; i++) gen = qrPolyMul(gen, [1, QR_GF_EXP[i]]);
    const buf = data.concat(new Array(eccLen).fill(0));
    for (let i = 0; i < data.length; i++) {
      const coef = buf[i];
      if (!coef) continue;
      for (let j = 0; j < gen.length; j++) {
        if (gen[j]) buf[i + j] ^= QR_GF_EXP[QR_GF_LOG[gen[j]] + QR_GF_LOG[coef]];
      }
    }
    return buf.slice(data.length);
  }

  // Versions 2..4 Byte Mode ECC-L (max 78 chars — largement suffisant pour http://192.168.x.x:4820/caisse.html)
  const QR_VER_SPECS = [
    { v: 2, size: 25, dataBytes: 34, eccBytes: 10, align: [18] },
    { v: 3, size: 29, dataBytes: 55, eccBytes: 15, align: [22] },
    { v: 4, size: 33, dataBytes: 80, eccBytes: 20, align: [26] }
  ];

  function buildQrSvg(text, px) {
    const raw = [];
    for (let i = 0; i < text.length; i++) raw.push(text.charCodeAt(i) & 0xff);
    const spec = QR_VER_SPECS.find(function (s) { return raw.length + 2 <= s.dataBytes; }) || QR_VER_SPECS[QR_VER_SPECS.length - 1];
    const trimmed = raw.slice(0, spec.dataBytes - 2);

    const bits = [];
    const pushBits = function (val, len) {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(4, 4); // Byte mode
    pushBits(trimmed.length, 8);
    trimmed.forEach(function (b) { pushBits(b, 8); });
    pushBits(0, Math.min(4, spec.dataBytes * 8 - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);
    const dataCodewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataCodewords.push(b);
    }
    const pads = [0xec, 0x11];
    let pIdx = 0;
    while (dataCodewords.length < spec.dataBytes) {
      dataCodewords.push(pads[pIdx % 2]);
      pIdx++;
    }
    const allBytes = dataCodewords.concat(qrEcc(dataCodewords, spec.eccBytes));

    const N = spec.size;
    const mat = Array.from({ length: N }, function () { return new Array(N).fill(null); });
    const fn = Array.from({ length: N }, function () { return new Array(N).fill(false); });
    const setFn = function (r, c, v) {
      if (r >= 0 && r < N && c >= 0 && c < N) { mat[r][c] = v ? 1 : 0; fn[r][c] = true; }
    };
    const drawFinder = function (r0, c0) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || r >= N || c < 0 || c >= N) continue;
          const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const on = inside && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFn(r, c, on);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, N - 7);
    drawFinder(N - 7, 0);
    spec.align.forEach(function (a) {
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setFn(a + dr, a + dc, Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0));
        }
      }
    });
    for (let i = 8; i < N - 8; i++) {
      setFn(6, i, i % 2 === 0);
      setFn(i, 6, i % 2 === 0);
    }
    setFn(N - 8, 8, 1);

    // Format reservation
    for (let i = 0; i < 9; i++) { if (i !== 6) { setFn(8, i, 0); setFn(i, 8, 0); } }
    for (let i = 0; i < 8; i++) { setFn(8, N - 1 - i, 0); }
    for (let i = 0; i < 7; i++) { setFn(N - 1 - i, 8, 0); }

    const bitStream = [];
    allBytes.forEach(function (b) { for (let k = 7; k >= 0; k--) bitStream.push((b >> k) & 1); });

    let bCursor = 0;
    let dir = -1;
    for (let col = N - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < N; step++) {
        const r = dir === -1 ? (N - 1 - step) : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!fn[r][c]) {
            const bit = bCursor < bitStream.length ? bitStream[bCursor++] : 0;
            const mask = ((r + c) % 2 === 0) ? 1 : 0; // Mask 0
            mat[r][c] = bit ^ mask;
          }
        }
      }
      dir = -dir;
    }

    // Format info ECC-L + Mask 0 = 0x77c4 (15 bits MSB->LSB)
    const fmt = 0x77c4;
    for (let i = 0; i <= 5; i++) setFn(8, i, (fmt >> (14 - i)) & 1);
    setFn(8, 7, (fmt >> 8) & 1);
    setFn(8, 8, (fmt >> 7) & 1);
    setFn(7, 8, (fmt >> 6) & 1);
    for (let i = 9; i < 15; i++) setFn(14 - i, 8, (fmt >> (14 - i)) & 1);
    for (let i = 0; i < 8; i++) setFn(8, N - 1 - i, (fmt >> i) & 1);
    for (let i = 0; i < 7; i++) setFn(N - 7 + i, 8, (fmt >> (14 - i)) & 1);

    const rects = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (mat[r][c]) rects.push('<rect x="' + c + '" y="' + r + '" width="1" height="1" fill="#0F172A"/>');
      }
    }
    const dim = px || 156;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 ' + (N + 4) + ' ' + (N + 4) + '" width="' + dim + '" height="' + dim + '" style="background:#FFF;border:1px solid #E2E8F0;border-radius:10px;" shape-rendering="crispEdges">' +
      '<rect x="-2" y="-2" width="' + (N + 4) + '" height="' + (N + 4) + '" fill="#FFF"/>' + rects.join('') + '</svg>';
  }

  /* -----------------------------------------------------------------------
     3. Configuration externe, modes (En ligne / Local / LAN) & Abonnement
     ----------------------------------------------------------------------- */
  function extCfg() {
    return (typeof window.KivoCaisseConfig === 'object' && window.KivoCaisseConfig) || {
      subscription: {
        planId: 'caisse',
        planName: 'KIVO Caisse Mensuel',
        currency: 'FCFA',
        gatewayCurrency: 'XAF',
        monthlyPrice: 4900,
        periodDays: 30,
        graceDays: 3,
        warningDaysBeforeExpiry: 5,
        allowManualTestActivation: true,
        requireOnlineSubscription: true
      },
      receiptTemplate: {}
    };
  }

  const origOpen = KC.open;
  const origLoad = KC._load;
  const origPersist = KC.persist;
  const origSessionStats = KC.sessionStats;
  const origConfirmPayment = KC.confirmPayment;
  const origAfterOpen = KC._afterOpen;
  const origRender = KC.render;
  const origTopbarHtml = KC.topbarHtml;
  const origPosHtml = KC.posHtml;
  const origCartHtml = KC.cartHtml;
  const origRenderPaymentModal = KC.renderPaymentModal;
  const origTicketsTableHtml = KC.ticketsTableHtml;
  const origFilteredSales = KC.filteredSales;
  const origReportData = KC.reportData;
  const origZReportHtml = KC.zReportHtml;
  const origSettingsHtml = KC.settingsHtml;
  const origSessionsHtml = KC.sessionsHtml;
  const origReportsHtml = KC.reportsHtml;
  const origTicketsHtml = KC.ticketsHtml;

  Object.assign(KC, {
    _mode: null, // 'online' | 'local' | 'lan_server' | 'lan_client'
    _lanUrl: '',
    _lanInfo: null,
    _lanSse: null,
    _lanClientId: 'pos-' + Math.random().toString(36).slice(2, 8),
    _lanQueueKey: 'kivo_caisse_lan_queue_v1',
    _sub: { loaded: false, loading: false, schemaReady: true, status: 'checking', isActive: true, needsRenewal: false, daysLeft: 0, periodEnd: null, pricing: null, paymentsHistory: [], isTest: false },
    _camStream: null,
    _camTimer: null,

    getRuntimeKind: function () {
      if (window.KivoDesktop && window.KivoDesktop.isDesktop) return 'desktop';
      if (window.Capacitor && (window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) return 'capacitor';
      return 'web';
    },
    isStandaloneShell: function () {
      return this.getRuntimeKind() !== 'web' || !!window.__KIVO_CAISSE_STANDALONE__;
    },
    getRuntimeMode: function () {
      if (this._mode) return this._mode;
      let saved = '';
      try { saved = localStorage.getItem('kivo_caisse_runtime_mode') || ''; } catch (_) {}
      try {
        const qp = new URLSearchParams(window.location.search);
        const lanParam = qp.get('lan');
        if (lanParam) {
          this._lanUrl = lanParam.replace(/\/+$/, '');
          localStorage.setItem('kivo_caisse_lan_url', this._lanUrl);
          saved = 'lan_client';
        }
      } catch (_) {}
      if (!saved) {
        if (this.getRuntimeKind() !== 'web' || window.__KIVO_CAISSE_STANDALONE__) {
          saved = 'local';
        } else {
          saved = 'online';
        }
      }
      if (!this._lanUrl) {
        try { this._lanUrl = localStorage.getItem('kivo_caisse_lan_url') || ''; } catch (_) {}
      }
      this._mode = saved;
      return this._mode;
    },
    isLocalUnlimited: function () {
      const m = this.getRuntimeMode();
      return m === 'local' || m === 'lan_server' || m === 'lan_client';
    },
    setRuntimeMode: function (mode, lanUrl) {
      const valid = ['online', 'local', 'lan_server', 'lan_client'];
      if (valid.indexOf(mode) < 0) return;
      if (lanUrl != null) {
        this._lanUrl = String(lanUrl).trim().replace(/\/+$/, '');
        try { localStorage.setItem('kivo_caisse_lan_url', this._lanUrl); } catch (_) {}
      }
      this._mode = mode;
      try { localStorage.setItem('kivo_caisse_runtime_mode', mode); } catch (_) {}
      this._stopLanEvents();

      if (mode === 'lan_server') {
        this._ensureLocalServerRunning();
      } else if (mode === 'lan_client') {
        this._connectLanClient();
      } else if (mode === 'online') {
        this._loadSubscription(true);
        this._afterOpen();
      }
      if (typeof this.render === 'function' && document.getElementById('kivo-caisse-root')) {
        this.render();
      }
    },

    /* -------------------------------------------------------------------
       Passerelle Facturation (lecture seule — zéro modification Facturation)
       ------------------------------------------------------------------- */
    readFacturationSnapshot: function () {
      try {
        if (window.KivoApp && window.KivoApp.state && window.KivoApp.state.business) {
          if (typeof window.KivoApp._publishCaisseBizSnapshot === 'function') {
            window.KivoApp._publishCaisseBizSnapshot();
          }
        }
        const raw = localStorage.getItem('kivo_caisse_biz_snapshot');
        return raw ? JSON.parse(raw) : null;
      } catch (_) { return null; }
    },
    syncFacturationCompany: function (silent) {
      const snap = this.readFacturationSnapshot();
      if (!snap || !snap.company || !snap.company.name) {
        if (!silent) this.toast('Ouvrez votre compte KIVO Facturation sur cet appareil pour importer l’entreprise active.', 'info');
        return false;
      }
      const co = this.company();
      const src = snap.company;
      if (co) {
        co.name = src.name || co.name;
        co.phone = src.phone || co.phone;
        co.email = src.email || co.email;
        co.address = src.address || co.address;
        co.logoUrl = src.logoUrl || co.logoUrl || '';
        co.taxId = src.taxId || co.taxId;
        co.tradeRegister = src.tradeRegister || co.tradeRegister;
        co.legalMentions = src.legalMentions || co.legalMentions;
        co.currency = src.currency || co.currency;
        co.updatedAt = this._now();
        if (!this.data.settings.currency && src.currency) this.data.settings.currency = src.currency;
        if (!this.data.settings.receiptHeader) this.data.settings.receiptHeader = co.name;
        this.persist(['companies', 'settings']);
        if (!silent) {
          this.render();
          this.toast('Entreprise active synchronisée depuis la Facturation : ' + co.name, 'success');
        }
        return true;
      }
      return false;
    },

    /* -------------------------------------------------------------------
       Cycle d'ouverture & Abonnement mensuel En Ligne (global au compte)
       ------------------------------------------------------------------- */
    open: function () {
      this.getRuntimeMode();
      origOpen.apply(this, arguments);
      this._initOnlineSubscriptionAndReturn();
      if (this._mode === 'lan_server') this._ensureLocalServerRunning();
      if (this._mode === 'lan_client') this._connectLanClient();
      if (this._mode === 'local' || this._mode === 'online') {
        this.syncFacturationCompany(true);
      }
    },
    _scannerListening: true,
    _usbBridgeOnline: false,
    _lastScanTestResult: '',
    _afterOpen: function () {
      origAfterOpen.apply(this, arguments);
      const self = this;
      if (!this._offlineFlushBound) {
        this._offlineFlushBound = true;
        window.addEventListener('online', function () {
          self._refreshTopbarStatusDots();
          if (self._mode === 'online' && self._cloud && self._cloud.available !== true) {
            self.syncNow();
          }
          if (self._mode === 'lan_client') self._flushLanQueue();
        });
        window.addEventListener('offline', function () {
          self._refreshTopbarStatusDots();
        });
      }
      if (!this._posShortcutBound) {
        this._posShortcutBound = true;
        let scanBuf = '';
        let scanLastTs = 0;
        window.addEventListener('keydown', function (e) {
          if (!document.getElementById('kivo-caisse-root')) return;
          if (window.KivoApp && window.KivoApp.activeView && window.KivoApp.activeView !== 'caisse' && !window.__KIVO_CAISSE_STANDALONE__) return;
          if (e.key === 'F1') {
            e.preventDefault();
            const inp = document.getElementById('kc-pos-search');
            if (inp) { inp.focus(); inp.select(); }
            return;
          }
          if (!self._scannerListening || self.ui.tab !== 'pos' || document.querySelector('.kc-modal-overlay')) return;
          const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
          if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
          const nowTs = Date.now();
          if (nowTs - scanLastTs > 90) scanBuf = '';
          scanLastTs = nowTs;
          if (e.key === 'Enter' && scanBuf.length >= 3) {
            e.preventDefault();
            const code = scanBuf;
            scanBuf = '';
            self.scanLookup(code);
          } else if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            scanBuf += e.key;
          }
        });
        setInterval(function () {
          const ck = document.getElementById('kc-topbar-clock');
          if (!ck) return;
          const d = new Date();
          ck.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        }, 15000);
      }
      this.checkUsbBridge(true);
    },
    checkUsbBridge: async function (silent) {
      const s = (this.data && this.data.settings) || {};
      const url = String(s.bridgeUrl || 'http://127.0.0.1:4825').replace(/\/+$/, '');
      if (s.printerMode !== 'usb_bridge' && silent) {
        this._usbBridgeOnline = false;
        return false;
      }
      try {
        const ctrl = new AbortController();
        const tm = setTimeout(function () { ctrl.abort(); }, 1200);
        const res = await fetch(url + '/health', { signal: ctrl.signal });
        clearTimeout(tm);
        this._usbBridgeOnline = !!res.ok;
      } catch (_) {
        this._usbBridgeOnline = false;
      }
      this._refreshTopbarStatusDots();
      if (!silent) {
        this.toast(this._usbBridgeOnline ? 'Bridge USB local détecté.' : 'Bridge USB local non détecté sur ' + url, this._usbBridgeOnline ? 'success' : 'warning');
      }
      return this._usbBridgeOnline;
    },
    _refreshTopbarStatusDots: function () {
      const s = (this.data && this.data.settings) || {};
      const scannerBtn = document.getElementById('kc-btn-scanner-hw');
      if (scannerBtn) {
        const dot = scannerBtn.querySelector('.kc-hw-dot');
        const on = this._scannerListening !== false || !!this._camStream;
        if (dot) { dot.classList.toggle('on', on); dot.classList.toggle('off', !on); }
      }
      const printerBtn = document.getElementById('kc-btn-printer-hw');
      if (printerBtn) {
        const dot = printerBtn.querySelector('.kc-hw-dot');
        const on = !!(
          (this._bt && this._bt.characteristic) ||
          (window.KivoNativePrinter && typeof window.KivoNativePrinter.isAvailable === 'function' && window.KivoNativePrinter.isAvailable()) ||
          (s.printerMode === 'desktop_tcp' && s.printerHost) ||
          (s.printerMode === 'usb_bridge' && this._usbBridgeOnline)
        );
        if (dot) { dot.classList.toggle('on', on); dot.classList.toggle('off', !on); }
      }
      const netPill = document.getElementById('kc-net-pill');
      if (netPill) {
        const online = (typeof navigator === 'undefined' || navigator.onLine !== false) ||
          this._mode === 'lan_server' ||
          (this._mode === 'lan_client' && !!this._lanSse);
        netPill.classList.toggle('online', online);
        netPill.classList.toggle('offline', !online);
        const span = netPill.querySelector('span');
        if (span) span.textContent = online ? 'En ligne' : 'Hors ligne';
      }
    },
    _getAuthToken: async function () {
      try {
        if (window.KivoApp && typeof window.KivoApp._getAuthAccessToken === 'function') {
          const t = await window.KivoApp._getAuthAccessToken();
          if (t) return t;
        }
      } catch (_) {}
      try {
        if (window.KivoDb && window.KivoDb.supabase && window.KivoDb.supabase.auth) {
          const res = await window.KivoDb.supabase.auth.getSession();
          return (res && res.data && res.data.session && res.data.session.access_token) || null;
        }
      } catch (_) {}
      return null;
    },
    _apiBase: function () {
      if (window.__KIVO_API_BASE__) return String(window.__KIVO_API_BASE__).replace(/\/+$/, '');
      if (window.KivoDesktop && window.KivoDesktop.apiBase) return String(window.KivoDesktop.apiBase).replace(/\/+$/, '');
      return '';
    },
    _subCacheKey: function () {
      return 'kivo_caisse_sub_cache_' + (this._scope || 'guest');
    },
    _loadSubFromCache: function () {
      try {
        const raw = localStorage.getItem(this._subCacheKey());
        if (!raw) return null;
        return JSON.parse(raw);
      } catch (_) { return null; }
    },
    _saveSubToCache: function (payload) {
      try { localStorage.setItem(this._subCacheKey(), JSON.stringify(payload)); } catch (_) {}
    },
    _initOnlineSubscriptionAndReturn: async function () {
      if (this.isLocalUnlimited()) return;
      try {
        const params = new URLSearchParams(window.location.search);
        const ref = params.get('ref');
        const kind = params.get('kind');
        if (ref && (kind === 'caisse' || String(ref).indexOf('caisse-') === 0)) {
          try { window.history.replaceState(null, '', window.location.pathname + '#caisse'); } catch (_) {}
          await this._verifyCaisseReturnPayment(ref);
          return;
        }
      } catch (_) {}
      await this._loadSubscription(false);
    },
    _verifyCaisseReturnPayment: async function (ref) {
      const token = await this._getAuthToken();
      if (!token) return;
      this.toast('Vérification de votre paiement KIVO Caisse…', 'info');
      for (let attempt = 0; attempt < 15; attempt++) {
        try {
          const res = await fetch(this._apiBase() + '/api/payments/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
            body: JSON.stringify({ ref: ref, kind: 'caisse' })
          });
          const data = await res.json().catch(function () { return {}; });
          if (data.status === 'SUCCESS') {
            this.toast('Abonnement KIVO Caisse activé avec succès !', 'success');
            await this._loadSubscription(true);
            return;
          }
          if (data.status === 'FAILED') {
            this.toast('Le paiement n’a pas abouti.', 'error');
            await this._loadSubscription(true);
            return;
          }
        } catch (_) {}
        await new Promise(function (r) { setTimeout(r, 3000); });
      }
      await this._loadSubscription(true);
    },
    _loadSubscription: async function (force) {
      if (this.isLocalUnlimited()) return;
      if (this._sub.loading && !force) return;
      const cached = this._loadSubFromCache();
      if (cached && !this._sub.loaded) {
        this._sub = Object.assign({}, this._sub, cached, { loaded: true });
      }
      const token = await this._getAuthToken();
      if (!token) {
        if (!navigator.onLine && cached) return;
        this._sub.loaded = true;
        this._sub.loading = false;
        return;
      }
      this._sub.loading = true;
      try {
        const res = await fetch(this._apiBase() + '/api/caisse/subscription?scope=' + encodeURIComponent(this._scope || ''), {
          headers: { 'Authorization': 'Bearer ' + token }
        });
        if (res.ok) {
          const data = await res.json();
          const s = data.subscription || {};
          this._sub = {
            loaded: true,
            loading: false,
            schemaReady: data.schemaReady !== false,
            status: s.status || 'inactive',
            isActive: !!s.isActive,
            isExpired: !!s.isExpired,
            isInGrace: !!s.isInGrace,
            needsRenewal: !!s.needsRenewal,
            daysLeft: Number(s.daysLeft || 0),
            periodStart: s.periodStart || null,
            periodEnd: s.periodEnd || null,
            isTest: !!s.isTest,
            pricing: data.pricing || extCfg().subscription,
            paymentsHistory: Array.isArray(data.paymentsHistory) ? data.paymentsHistory : []
          };
          this._saveSubToCache(this._sub);
        } else {
          this._sub.loading = false;
          this._sub.loaded = true;
        }
      } catch (_) {
        // Hors ligne ponctuel : si l'utilisateur avait déjà un abonnement actif en cache, il continue de vendre
        this._sub.loading = false;
        this._sub.loaded = true;
      }
      if (document.getElementById('kivo-caisse-root') && ((window.KivoApp && window.KivoApp.activeView === 'caisse') || window.__KIVO_CAISSE_STANDALONE__)) {
        if (!document.querySelector('.kc-modal-overlay')) this.render();
      }
    },
    isOnlineAccessAllowed: function () {
      if (this.isLocalUnlimited()) return true;
      const cfg = extCfg().subscription || {};
      if (cfg.requireOnlineSubscription === false) return true;
      if (!this._sub.loaded && !this._sub.status) return true; // En cours de chargement initial sans cache expiré
      if (this._sub.schemaReady === false) return true; // Ne bloque pas si SQL pas encore déployé en dev
      return !!this._sub.isActive;
    },
    getCaissePricing: function () {
      return this._sub.pricing || (extCfg().subscription || {});
    },
    startCaisseCheckout: async function () {
      const token = await this._getAuthToken();
      if (!token) {
        this.toast('Connectez-vous à votre compte KIVO pour payer l’abonnement caisse.', 'warning');
        return;
      }
      this.toast('Préparation du paiement mensuel KIVO Caisse…', 'info');
      try {
        const res = await fetch(this._apiBase() + '/api/payments/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
          body: JSON.stringify({ planId: 'caisse', cycle: 'monthly', forceNew: true })
        });
        const data = await res.json().catch(function () { return {}; });
        if (!res.ok || !data.checkoutUrl) {
          this.toast(data.error || 'Paiement en ligne indisponible pour le moment.', 'error', 6000);
          return;
        }
        window.location.href = data.checkoutUrl;
      } catch (_) {
        this.toast('Impossible de joindre le serveur de paiement. Vérifiez votre connexion.', 'error');
      }
    },
    activateTestSubscription: async function () {
      const token = await this._getAuthToken();
      if (!token) {
        this.toast('Connectez-vous pour activer le mode test.', 'warning');
        return;
      }
      try {
        const res = await fetch(this._apiBase() + '/api/caisse/subscription', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
          body: JSON.stringify({ action: 'activate_test', scope: this._scope || '' })
        });
        const data = await res.json().catch(function () { return {}; });
        if (!res.ok) {
          this.toast(data.error || 'Activation test impossible.', 'error', 5500);
          return;
        }
        this.toast(data.message || 'Abonnement KIVO Caisse activé (mode test).', 'success');
        await this._loadSubscription(true);
      } catch (_) {
        this.toast('Erreur réseau lors de l’activation test.', 'error');
      }
    },
    subscriptionGateHtml: function () {
      const pricing = this.getCaissePricing();
      const priceStr = Math.round(num(pricing.monthlyPrice, 0)).toLocaleString('fr-FR').replace(/[\u202F\u00A0]/g, ' ') + ' ' + esc(pricing.currency || 'FCFA');
      const isExpired = this._sub.status === 'expired';
      const allowTest = pricing.allowManualTestActivation !== false;
      const canUpgradeLocal = this.isStandaloneShell();
      return '<div class="kc-card kc-card-pad" style="max-width:620px;margin:1.5rem auto;">' +
        '<div style="display:flex;align-items:center;gap:0.85rem;margin-bottom:1rem;">' +
          '<div style="width:50px;height:50px;border-radius:14px;background:linear-gradient(135deg,#059669,#10B981);color:#FFF;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.25rem;">KC</div>' +
          '<div>' +
            '<h2 style="margin:0;font-size:1.25rem;color:#0F172A;">' + (isExpired ? 'Abonnement KIVO Caisse expiré' : 'Activer KIVO Caisse En Ligne') + '</h2>' +
            '<div class="kc-muted">Abonnement mensuel global au compte — toutes vos données restent conservées.</div>' +
          '</div>' +
        '</div>' +
        '<div class="kc-kpi" style="margin-bottom:1rem;background:linear-gradient(135deg,#F0FDF4,#ECFDF5);border-color:#A7F3D0;">' +
          '<div class="kc-kpi-label">Tarif mensuel</div>' +
          '<div class="kc-kpi-value green">' + priceStr + ' <span style="font-size:0.7em;font-weight:600;color:#475569;">/ mois (' + esc(pricing.periodDays || 30) + ' jours)</span></div>' +
          '<div class="kc-kpi-sub">Ventes, tickets, produits, sessions et postes illimités · Synchronisation cloud · Impression thermique Bluetooth</div>' +
        '</div>' +
        (pricing.priceStatusNote ? '<div class="kc-notice kc-notice-slate" style="margin-bottom:1rem;"><span>' + esc(pricing.priceStatusNote) + '</span></div>' : '') +
        '<div class="kc-row" style="gap:0.6rem;flex-wrap:wrap;">' +
          '<button type="button" class="kc-btn kc-btn-primary kc-btn-big" onclick="KivoCaisse.startCaisseCheckout()">' + (isExpired ? 'Renouveler maintenant (' + priceStr + ')' : 'Payer et activer (' + priceStr + ')') + '</button>' +
          (allowTest ? '<button type="button" class="kc-btn kc-btn-light kc-btn-big" onclick="KivoCaisse.activateTestSubscription()">Activer mode test (30j)</button>' : '') +
          (canUpgradeLocal ? '<button type="button" class="kc-btn kc-btn-light kc-btn-big" onclick="KivoCaisse.setRuntimeMode(\'local\')">Passer en Mode Local (gratuit & illimité)</button>' : '') +
        '</div>' +
        (this._sub.paymentsHistory && this._sub.paymentsHistory.length
          ? '<div style="margin-top:1.25rem;"><div class="kc-muted" style="font-weight:700;margin-bottom:0.4rem;">Derniers paiements caisse</div>' +
            '<div class="kc-table-wrap"><table class="kc-table"><thead><tr><th>Date</th><th>Montant</th><th>Statut</th><th>Mode</th></tr></thead><tbody>' +
            this._sub.paymentsHistory.slice(0, 5).map(function (p) {
              return '<tr><td>' + esc(KC._fmtDateTime(p.created_at)) + '</td><td><strong>' + esc(p.amount) + ' ' + esc(p.currency) + '</strong></td><td>' + esc(p.status) + '</td><td>' + (p.is_test ? 'Test' : 'En ligne') + '</td></tr>';
            }).join('') + '</tbody></table></div></div>'
          : '') +
      '</div>';
    },

    /* -------------------------------------------------------------------
       LAN Multi-Postes (Serveur / Client temps réel SSE + Queue hors-ligne)
       ------------------------------------------------------------------- */
    _ensureLocalServerRunning: async function () {
      if (window.KivoDesktop && typeof window.KivoDesktop.startLanServer === 'function') {
        try {
          const info = await window.KivoDesktop.startLanServer();
          if (info && info.ok) {
            this._lanInfo = info;
            this._lanUrl = 'http://127.0.0.1:' + info.port;
            this._connectLanClient(this._lanUrl);
          }
        } catch (e) { console.warn('[KivoCaisse] startLanServer:', e); }
      } else if (window.location && window.location.protocol && window.location.protocol.indexOf('http') === 0 && window.location.pathname.indexOf('caisse') >= 0) {
        this._lanUrl = window.location.origin;
        this._connectLanClient(this._lanUrl);
      }
    },
    _stopLanEvents: function () {
      try { if (this._lanSse) this._lanSse.close(); } catch (_) {}
      this._lanSse = null;
    },
    _connectLanClient: async function (urlOverride) {
      const base = (urlOverride || this._lanUrl || '').replace(/\/+$/, '');
      if (!base) return;
      this._lanUrl = base;
      const self = this;
      try {
        const infoRes = await fetch(base + '/api/lan/info');
        if (infoRes.ok) self._lanInfo = await infoRes.json();
      } catch (_) {}

      await this._flushLanQueue();
      await this._pullFromLan();

      this._stopLanEvents();
      try {
        if (typeof EventSource === 'function') {
          const es = new EventSource(base + '/api/lan/events');
          es.addEventListener('sync', function (ev) {
            try {
              const d = JSON.parse(ev.data || '{}');
              if (d.by && d.by === self._lanClientId) return;
            } catch (_) {}
            self._pullFromLan();
          });
          this._lanSse = es;
        }
      } catch (_) {}
    },
    _pullFromLan: async function () {
      if (!this._lanUrl) return false;
      try {
        const res = await fetch(this._lanUrl + '/api/lan/state');
        if (!res.ok) return false;
        const json = await res.json();
        const st = json && json.store;
        if (!st) return false;
        this._mergeRemoteStore(st);
        return true;
      } catch (_) { return false; }
    },
    _mergeRemoteStore: function (st) {
      const cols = ['companies', 'establishments', 'registers', 'products', 'sessions', 'sales', 'heldSales', 'expenses', 'returns', 'movements'];
      cols.forEach((key) => {
        const remote = Array.isArray(st[key]) ? st[key] : [];
        if (!remote.length) return;
        const map = new Map();
        (this.data[key] || []).forEach((it) => { if (it && it.id) map.set(it.id, it); });
        remote.forEach((it) => {
          if (!it || !it.id) return;
          const cur = map.get(it.id);
          const tNew = Date.parse(it.updatedAt || it.createdAt || it.date || 0) || 0;
          const tCur = cur ? (Date.parse(cur.updatedAt || cur.createdAt || cur.date || 0) || 0) : -1;
          if (!cur || tNew >= tCur) map.set(it.id, it);
        });
        this.data[key] = Array.from(map.values());
      });
      if (st.settings) {
        const tNew = Date.parse(st.settings.updatedAt || 0) || 0;
        const tCur = Date.parse((this.data.settings && this.data.settings.updatedAt) || 0) || 0;
        if (tNew > tCur) this.data.settings = Object.assign({}, this.data.settings, st.settings);
      }
      if (st.counters) {
        ['ticket', 'return'].forEach((ck) => {
          const v = Number(st.counters[ck]) || 1;
          if (v > (Number(this.data.counters[ck]) || 1)) this.data.counters[ck] = v;
        });
      }
      this.ensureContext();
      this._saveLocal();
      if (document.getElementById('kivo-caisse-root') && !document.querySelector('.kc-modal-overlay')) {
        this.render();
      }
    },
    _enqueueLanPayload: function (payload) {
      try {
        const raw = localStorage.getItem(this._lanQueueKey);
        const q = raw ? JSON.parse(raw) : [];
        q.push(payload);
        localStorage.setItem(this._lanQueueKey, JSON.stringify(q.slice(-200)));
      } catch (_) {}
    },
    _flushLanQueue: async function () {
      if (!this._lanUrl) return;
      let q = [];
      try { q = JSON.parse(localStorage.getItem(this._lanQueueKey) || '[]'); } catch (_) { q = []; }
      if (!Array.isArray(q) || !q.length) return;
      const remaining = [];
      for (let i = 0; i < q.length; i++) {
        try {
          const res = await fetch(this._lanUrl + '/api/lan/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(q[i])
          });
          if (!res.ok) remaining.push(q[i]);
        } catch (_) {
          for (let j = i; j < q.length; j++) remaining.push(q[j]);
          break;
        }
      }
      try { localStorage.setItem(this._lanQueueKey, JSON.stringify(remaining)); } catch (_) {}
    },
    _pushToLan: async function (types, stockDeltas) {
      if (!this._lanUrl) return false;
      const payload = { clientId: this._lanClientId, counters: this.data.counters };
      const list = Array.isArray(types) ? types : Object.keys(this.data);
      list.forEach((k) => {
        if (k === 'settings') payload.settings = this.data.settings;
        else if (Array.isArray(this.data[k])) payload[k] = this.data[k];
      });
      if (Array.isArray(stockDeltas) && stockDeltas.length) payload.stockDeltas = stockDeltas;
      try {
        const res = await fetch(this._lanUrl + '/api/lan/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error('LAN HTTP ' + res.status);
        const json = await res.json();
        if (json && json.store) this._mergeRemoteStore(json.store);
        return true;
      } catch (_) {
        this._enqueueLanPayload(payload);
        return false;
      }
    },
    _allocateTicketLan: async function (kind) {
      if (!this._lanUrl) return null;
      const reg = this.register();
      const s = this.data.settings || {};
      const prefix = kind === 'return' ? 'R-' : (s.ticketPrefix == null ? 'T-' : String(s.ticketPrefix));
      try {
        const ctrl = new AbortController();
        const tm = setTimeout(function () { ctrl.abort(); }, 1800);
        const res = await fetch(this._lanUrl + '/api/lan/allocate-ticket', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind: kind || 'ticket', prefix: prefix, registerCode: reg ? reg.code : 'C1', registerId: reg ? reg.id : '' }),
          signal: ctrl.signal
        });
        clearTimeout(tm);
        if (res.ok) {
          const data = await res.json();
          if (data && data.number) return data.number;
        }
      } catch (_) {}
      return null;
    },
    persist: function (types, extraOpts) {
      this._saveLocal();
      const mode = this.getRuntimeMode();
      const list = !types ? [] : (Array.isArray(types) ? types : [types]);
      if (mode === 'online') {
        if (list.length) this._scheduleSync(list);
      } else if ((mode === 'lan_server' || mode === 'lan_client') && list.length) {
        this._pushToLan(list, extraOpts && extraOpts.stockDeltas);
      }
    },

    /* -------------------------------------------------------------------
       Rendu coquille avec Gate Abonnement En Ligne + Bandeau Renouvellement
       ------------------------------------------------------------------- */
    render: function () {
      const root = document.getElementById('kivo-caisse-root');
      if (!root || !this.data) return;
      this.ensureContext();
      this.getRuntimeMode();
      if (!this.isOnlineAccessAllowed()) {
        root.innerHTML = this.topbarHtml() + '<div class="kc-tab-content">' + this.subscriptionGateHtml() + '</div>';
        return;
      }
      origRender.apply(this, arguments);
      if (this._mode === 'online' && this._sub && this._sub.needsRenewal && !this.isMember()) {
        const contentEl = root.querySelector('.kc-tab-content');
        if (contentEl) {
          const pricing = this.getCaissePricing();
          const priceStr = Math.round(num(pricing.monthlyPrice, 0)).toLocaleString('fr-FR').replace(/[\u202F\u00A0]/g, ' ') + ' ' + esc(pricing.currency || 'FCFA');
          const b = document.createElement('div');
          b.className = 'kc-notice kc-notice-amber';
          b.style.marginBottom = '0.85rem';
          b.innerHTML = '<span><strong>Renouvellement KIVO Caisse :</strong> il reste ' + esc(this._sub.daysLeft) + ' jour(s) sur votre période en ligne (' + esc(this._fmtDate(this._sub.periodEnd)) + '). Renouvelez sans perdre aucune donnée.</span>' +
            '<span class="kc-spacer"></span>' +
            '<button type="button" class="kc-btn kc-btn-primary kc-btn-sm" onclick="KivoCaisse.startCaisseCheckout()">Renouveler (' + priceStr + ')</button>';
          contentEl.insertBefore(b, contentEl.firstChild);
        }
      }
    },
    topbarHtml: function () {
      let html = origTopbarHtml.apply(this, arguments);
      const mode = this.getRuntimeMode();
      let modePill = '<span class="kc-tag amber" style="font-size:0.62rem;">Local illimité</span>';
      if (mode === 'online') {
        const subLbl = this._sub.isActive
          ? ('Abo actif' + (this._sub.daysLeft ? ' · ' + this._sub.daysLeft + 'j' : ''))
          : 'Abonnement requis';
        modePill = '<span class="kc-tag ' + (this._sub.isActive ? 'green' : 'amber') + '" style="font-size:0.62rem;" title="Abonnement mensuel compte KIVO">' + esc(subLbl) + '</span>';
      } else if (mode === 'lan_server') {
        modePill = '<span class="kc-tag blue" style="font-size:0.62rem;">Serveur LAN</span>';
      } else if (mode === 'lan_client') {
        modePill = '<span class="kc-tag blue" style="font-size:0.62rem;">Poste LAN</span>';
      }
      const modeBtn = this.isStandaloneShell()
        ? ' <button type="button" class="kc-btn kc-btn-on-dark kc-btn-sm" onclick="KivoCaisse.openModeModal()">Mode</button>'
        : '';
      return html.replace('<span class="kc-mode-slot"></span>', modePill + modeBtn);
    },
    openModeModal: function () {
      const m = this.getRuntimeMode();
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal" style="width:min(520px,100%);">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">Mode de fonctionnement</h3><p class="kc-modal-sub">Choisissez comment fonctionne cette caisse.</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button></div>' +
            '<div class="kc-modal-body">' +
              '<div class="kc-stack" style="gap:0.65rem;">' +
                '<button type="button" class="kc-entity' + (m === 'local' ? ' active' : '') + '" onclick="KivoCaisse.setRuntimeMode(\'local\');KivoCaisse.closeModal();">' +
                  '<div style="text-align:left;"><div class="kc-entity-name">Mode Local — Poste seul (Illimité)</div><div class="kc-entity-meta">Aucun compte requis, fonctionne hors ligne, zéro limite.</div></div>' +
                '</button>' +
                '<button type="button" class="kc-entity' + (m === 'lan_server' ? ' active' : '') + '" onclick="KivoCaisse.setRuntimeMode(\'lan_server\');KivoCaisse.closeModal();KivoCaisse.onTab(\'settings\');">' +
                  '<div style="text-align:left;"><div class="kc-entity-name">Serveur Local — Réseau Supermarché (Wi-Fi)</div><div class="kc-entity-meta">Ce poste héberge la caisse et partage tickets/stocks aux autres postes PC & mobiles.</div></div>' +
                '</button>' +
                '<div class="kc-entity' + (m === 'lan_client' ? ' active' : '') + '" style="flex-direction:column;align-items:stretch;">' +
                  '<div class="kc-entity-name">Poste Client — Se connecter à un serveur local Wi-Fi</div>' +
                  '<div class="kc-row" style="margin-top:0.45rem;">' +
                    '<input type="text" id="kc-mode-lan-url" class="kc-input" placeholder="http://192.168.1.25:4820" value="' + esc(this._lanUrl || '') + '">' +
                    '<button type="button" class="kc-btn kc-btn-primary kc-btn-sm" onclick="KivoCaisse.setRuntimeMode(\'lan_client\', document.getElementById(\'kc-mode-lan-url\').value);KivoCaisse.closeModal();">Connecter</button>' +
                  '</div>' +
                '</div>' +
                '<button type="button" class="kc-entity' + (m === 'online' ? ' active' : '') + '" onclick="KivoCaisse.setRuntimeMode(\'online\');KivoCaisse.closeModal();">' +
                  '<div style="text-align:left;"><div class="kc-entity-name">Mode En ligne — Compte KIVO + Cloud Supabase</div><div class="kc-entity-meta">Synchronisation cloud + abonnement mensuel caisse.</div></div>' +
                '</button>' +
              '</div>' +
            '</div>' +
            '<div class="kc-modal-foot"><button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Fermer</button></div>' +
          '</div>' +
        '</div>'
      );
    },

    /* -------------------------------------------------------------------
       POS : Remise, Dernier ticket, Tiroirs Scanner & Imprimante
       ------------------------------------------------------------------- */
    posHtml: function () {
      return origPosHtml.apply(this, arguments);
    },
    cartHtml: function () {
      return origCartHtml.apply(this, arguments);
    },
    openDiscountModal: function () {
      const curPct = num(this.ui.cartDiscountPct, 0);
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal" style="width:min(420px,100%);">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">Remise sur le panier</h3><p class="kc-modal-sub">Appliquer une réduction en pourcentage (%).</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button></div>' +
            '<div class="kc-modal-body">' +
              '<div class="kc-field"><label>Remise (%)</label><input type="number" id="kc-disc-input" class="kc-input" min="0" max="100" step="1" value="' + esc(curPct) + '" style="font-size:1.2rem;font-weight:800;text-align:right;"></div>' +
              '<div class="kc-quick-amounts">' +
                '<button type="button" onclick="document.getElementById(\'kc-disc-input\').value=0">0%</button>' +
                '<button type="button" onclick="document.getElementById(\'kc-disc-input\').value=5">5%</button>' +
                '<button type="button" onclick="document.getElementById(\'kc-disc-input\').value=10">10%</button>' +
                '<button type="button" onclick="document.getElementById(\'kc-disc-input\').value=15">15%</button>' +
                '<button type="button" onclick="document.getElementById(\'kc-disc-input\').value=20">20%</button>' +
              '</div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.setCartDiscount(document.getElementById(\'kc-disc-input\').value);KivoCaisse.closeModal();">Appliquer</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
      setTimeout(function () { const el = document.getElementById('kc-disc-input'); if (el) { el.focus(); el.select(); } }, 60);
    },
    openLastTicketOrModal: function () {
      const sales = this.filteredSales({ ignoreFilters: true });
      if (!sales.length) {
        this.toast('Aucun ticket enregistré pour cette entreprise pour le moment.', 'info');
        return;
      }
      this.openTicketModal(sales[0].id);
    },
    toggleScannerListener: function (enabled) {
      this._scannerListening = !!enabled;
      this._refreshTopbarStatusDots();
      const st = document.getElementById('kc-scanner-hw-status');
      if (st) {
        st.innerHTML = this._scannerListening
          ? '<span class="kc-badge kc-badge-green">Écoute active</span> Scannez un code-barres avec votre douchette USB ou Bluetooth.'
          : '<span class="kc-badge kc-badge-slate">En pause</span> Activez l’écoute ou lancez la caméra.';
      }
    },
    testScannerCode: function (code) {
      const c = String(code || '').trim();
      const resEl = document.getElementById('kc-scanner-test-result');
      if (!c) return;
      const s = c.toLowerCase();
      const p = this.activeProducts().find(function (x) {
        return String(x.barcode || '').toLowerCase() === s || String(x.sku || '').toLowerCase() === s;
      });
      if (resEl) {
        resEl.innerHTML = p
          ? '<div class="kc-notice kc-notice-green"><span><strong>Produit trouvé :</strong> ' + esc(p.name) + ' · ' + esc(this.money(p.price)) + '</span></div>'
          : '<div class="kc-notice kc-notice-amber"><span>Code lu : <strong>' + esc(c) + '</strong> — aucun produit associé dans le catalogue.</span></div>';
      }
    },
    openScannerModal: function () {
      const active = this._scannerListening !== false;
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal" style="width:min(490px,100%);">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">Scanner code-barres</h3><p class="kc-modal-sub">Douchette USB / sans fil (clavier HID) ou caméra mobile/webcam.</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button></div>' +
            '<div class="kc-modal-body kc-stack">' +
              '<div id="kc-scanner-hw-status" class="kc-notice ' + (active ? 'kc-notice-green' : 'kc-notice-slate') + '">' +
                (active
                  ? '<span class="kc-badge kc-badge-green">Écoute active</span> Scannez un code-barres avec votre douchette USB ou Bluetooth.'
                  : '<span class="kc-badge kc-badge-slate">En pause</span> Activez l’écoute ou lancez la caméra.') +
              '</div>' +
              '<label class="kc-checkbox"><input type="checkbox"' + (active ? ' checked' : '') + ' onchange="KivoCaisse.toggleScannerListener(this.checked)"> Activer l’écoute automatique douchette USB / sans fil sur l’écran Vente</label>' +
              '<div class="kc-field"><label>Test de scan en direct (cliquez puis bipez un produit)</label>' +
                '<div class="kc-row">' +
                  '<input type="text" id="kc-scanner-test-inp" class="kc-input" placeholder="Scannez un code-barres ici…" onkeydown="if(event.key===\'Enter\'){event.preventDefault();KivoCaisse.testScannerCode(this.value);}">' +
                  '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.testScannerCode(document.getElementById(\'kc-scanner-test-inp\').value)">Tester</button>' +
                '</div>' +
              '</div>' +
              '<div id="kc-scanner-test-result"></div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.openCameraScanner()">Lancer le scan caméra</button>' +
              '<span class="kc-spacer"></span>' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Fermer</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
      setTimeout(function () { const el = document.getElementById('kc-scanner-test-inp'); if (el) el.focus(); }, 60);
    },
    openCashDrawer: async function () {
      const s = (this.data && this.data.settings) || {};
      const kick = new Uint8Array([0x1B, 0x40, 0x1B, 0x70, 0x00, 0x19, 0xFA]);
      if (window.KivoNativePrinter && typeof window.KivoNativePrinter.printBytes === 'function') {
        window.KivoNativePrinter.printBytes(Array.from(kick), function () {
          KC.toast('Commande d’ouverture du tiroir-caisse envoyée.', 'success');
        }, function (err) {
          KC.toast('Tiroir-caisse : ' + (err || 'imprimante non appairée'), 'warning');
        });
        return;
      }
      if (window.KivoDesktop && typeof window.KivoDesktop.printEscPosTcp === 'function' && s.printerMode === 'desktop_tcp' && s.printerHost) {
        const ok = await window.KivoDesktop.printEscPosTcp(s.printerHost, Number(s.printerPort) || 9100, Array.from(kick));
        this.toast(ok ? 'Tiroir-caisse ouvert (TCP ' + s.printerHost + ').' : 'Échec connexion TCP pour le tiroir-caisse.', ok ? 'success' : 'warning');
        return;
      }
      if (this._bt && this._bt.characteristic) {
        try {
          await this._btWrite(kick);
          this.toast('Impulsion tiroir-caisse envoyée (Bluetooth).', 'success');
          return;
        } catch (_) {}
      }
      if (s.printerMode === 'usb_bridge' && s.bridgeUrl) {
        try {
          const res = await fetch(String(s.bridgeUrl).replace(/\/+$/, '') + '/drawer', { method: 'POST' });
          if (res.ok) { this.toast('Tiroir-caisse ouvert (Bridge USB).', 'success'); return; }
        } catch (_) {}
      }
      this.toast('Connectez une imprimante ESC/POS (Bluetooth, USB ou Réseau IP:9100) pour déclencher le tiroir-caisse.', 'info');
    },
    testReceiptPrint: function () {
      const co = this.company();
      const s = (this.data && this.data.settings) || {};
      if (this._bt && this._bt.characteristic) {
        this.btTestPrint();
        return;
      }
      const fakeSale = {
        id: 'test-receipt',
        number: 'TEST-0001',
        companyId: co && co.id,
        establishmentId: (this.establishment() || {}).id,
        registerId: (this.register() || {}).id,
        date: this._now(),
        userName: this.actor().name,
        items: [{ name: 'Article test KIVO', qty: 1, price: 1500, lineTotal: 1500 }],
        subtotal: 1500, discount: 0, tax: 0, total: 1500,
        payments: [{ method: 'cash', amount: 1500, received: 2000, change: 500 }],
        change: 500, status: 'paid'
      };
      if (window.KivoNativePrinter && typeof window.KivoNativePrinter.printBytes === 'function') {
        const bytes = this.receiptEscPos(fakeSale);
        window.KivoNativePrinter.printBytes(Array.from(bytes), function () {
          KC.toast('Ticket test imprimé.', 'success');
        }, function () {
          KC.printHtml(KC.receiptHtml(fakeSale));
        });
        return;
      }
      if (window.KivoDesktop && typeof window.KivoDesktop.printEscPosTcp === 'function' && s.printerMode === 'desktop_tcp' && s.printerHost) {
        const bytes = this.receiptEscPos(fakeSale);
        window.KivoDesktop.printEscPosTcp(s.printerHost, Number(s.printerPort) || 9100, Array.from(bytes)).then(function (ok) {
          if (ok) KC.toast('Ticket test envoyé vers ' + s.printerHost + '.', 'success');
          else KC.printHtml(KC.receiptHtml(fakeSale));
        });
        return;
      }
      this.printHtml(this.receiptHtml(fakeSale));
    },
    testBarcodeLabelPrint: function () {
      const s = (this.data && this.data.settings) || {};
      const firstProd = this.products()[0] || { name: 'Riz Parfumé 5kg', price: 4800, barcode: '618000100042' };
      const code = firstProd.barcode || firstProd.sku || 'KIVO-0001';
      const wLabel = s.labelPrinterWidth || '50x30';
      const html = '<div class="kc-receipt" style="width:' + (wLabel === '40x30' ? '40mm' : (wLabel === '58' ? '58mm' : '50mm')) + ';padding:6px;text-align:center;">' +
        '<div style="font-weight:800;font-size:11px;margin-bottom:2px;">' + esc(firstProd.name) + '</div>' +
        '<div style="font-weight:800;font-size:13px;margin-bottom:4px;">' + esc(this.money(firstProd.price)) + '</div>' +
        barcode39Svg(code) +
        '<div style="font-size:10px;letter-spacing:1px;">' + esc(code) + '</div>' +
      '</div>';
      this.printHtml(html);
    },
    openPrinterModal: function () {
      const s = (this.data && this.data.settings) || {};
      const mode = s.printerMode || 'browser';
      const btReady = !!(this._bt && this._bt.characteristic);
      const nativeReady = !!(window.KivoNativePrinter && typeof window.KivoNativePrinter.isAvailable === 'function' && window.KivoNativePrinter.isAvailable());
      const tcpReady = (mode === 'desktop_tcp' && !!s.printerHost);
      const usbReady = (mode === 'usb_bridge' && this._usbBridgeOnline);
      const anyConnected = btReady || nativeReady || tcpReady || usbReady;
      const modeOptions = [
        ['browser', 'Navigateur / PDF'],
        ['bluetooth', 'Bluetooth BLE / APK'],
        ['usb_bridge', 'Bridge local USB'],
        ['desktop_tcp', 'Réseau TCP (IP:9100)']
      ].map(function (o) {
        return '<option value="' + o[0] + '"' + (mode === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('');
      const lblOpts = [
        ['40x30', 'Étiquette 40 × 30 mm'],
        ['50x30', 'Étiquette 50 × 30 mm'],
        ['58', 'Rouleau thermique 58 mm']
      ].map(function (o) {
        return '<option value="' + o[0] + '"' + ((s.labelPrinterWidth || '50x30') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('');

      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal wide" style="width:min(620px,100%);">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">Imprimante de tickets &amp; tiroir-caisse</h3><p class="kc-modal-sub">Connectez votre imprimante thermique 58/80 mm ou configurez les étiquettes.</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button></div>' +
            '<div class="kc-modal-body kc-stack">' +
              '<div class="kc-notice ' + (anyConnected ? 'kc-notice-green' : 'kc-notice-slate') + '">' +
                '<div id="kc-printer-status">' +
                  (btReady ? '<span class="kc-badge kc-badge-green">Connectée</span> ' + esc(this._bt.name || 'Bluetooth ESC/POS')
                    : (nativeReady ? '<span class="kc-badge kc-badge-green">Bluetooth Android prêt</span> Plugin natif actif'
                    : (tcpReady ? '<span class="kc-badge kc-badge-green">Réseau prêt</span> ' + esc(s.printerHost + ':' + (s.printerPort || 9100))
                    : (usbReady ? '<span class="kc-badge kc-badge-green">Bridge USB connecté</span>'
                    : '<span class="kc-badge kc-badge-slate">Mode navigateur / PDF</span> Connectez une imprimante matérielle ci-dessous ou imprimez via PDF.')))) +
                '</div>' +
              '</div>' +
              '<div class="kc-form-grid">' +
                '<div class="kc-field"><label>Mode d’impression tickets</label><select class="kc-select" onchange="KivoCaisse.setSetting(\'printerMode\', this.value);KivoCaisse.openPrinterModal();">' + modeOptions + '</select></div>' +
                '<div class="kc-field"><label>Largeur du papier</label><select class="kc-select" onchange="KivoCaisse.setSetting(\'printerWidth\', this.value)">' +
                  '<option value="80"' + ((s.printerWidth || '80') === '80' ? ' selected' : '') + '>80 mm (48 col.)</option>' +
                  '<option value="58"' + (s.printerWidth === '58' ? ' selected' : '') + '>58 mm (32 col.)</option>' +
                '</select></div>' +
                '<div class="kc-field"><label>IP Imprimante réseau (TCP 9100)</label><input type="text" class="kc-input" placeholder="Ex. 192.168.1.90" value="' + esc(s.printerHost || '') + '" onchange="KivoCaisse.setSetting(\'printerHost\', this.value)"></div>' +
                '<div class="kc-field"><label>Port TCP / URL Bridge USB</label><input type="text" class="kc-input" placeholder="9100 ou http://127.0.0.1:4825" value="' + esc(mode === 'usb_bridge' ? (s.bridgeUrl || 'http://127.0.0.1:4825') : (s.printerPort || 9100)) + '" onchange="KivoCaisse.setSetting(\'' + (mode === 'usb_bridge' ? 'bridgeUrl' : 'printerPort') + '\', this.value)"></div>' +
              '</div>' +
              '<div class="kc-row" style="gap:0.5rem;flex-wrap:wrap;">' +
                '<button type="button" class="kc-btn kc-btn-primary kc-btn-sm" onclick="KivoCaisse.connectBluetooth()">Connecter Bluetooth</button>' +
                '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.checkUsbBridge(false)">Tester Bridge USB</button>' +
                '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.testReceiptPrint()">Imprimer ticket test</button>' +
                '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openCashDrawer()">Ouvrir tiroir-caisse</button>' +
              '</div>' +
              '<hr class="kc-divider">' +
              '<div class="kc-form-grid">' +
                '<div class="kc-field"><label>Imprimante étiquettes code-barres</label><select class="kc-select" onchange="KivoCaisse.setSetting(\'labelPrinterWidth\', this.value)">' + lblOpts + '</select></div>' +
                '<div class="kc-field" style="justify-content:flex-end;"><button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.testBarcodeLabelPrint()">Imprimer étiquette test</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<label class="kc-checkbox"><input type="checkbox"' + (s.autoPrint ? ' checked' : '') + ' onchange="KivoCaisse.setSetting(\'autoPrint\', this.checked)"> Impression auto après paiement</label>' +
              '<span class="kc-spacer"></span>' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Fermer</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    },
    holdCurrentCart: function () {
      const totals = this.cartCalc();
      if (!totals.lines.length) { this.toast('Le panier est vide.', 'info'); return; }
      const co = this.company();
      const now = this._now();
      this.data.heldSales = this.data.heldSales || [];
      this.data.heldSales.unshift({
        id: uid(),
        companyId: co.id,
        date: now,
        userName: this.actor().name,
        items: this.ui.cart.slice(),
        discountPct: num(this.ui.cartDiscountPct, 0),
        total: totals.total,
        updatedAt: now
      });
      this.ui.cart = [];
      this.ui.cartDiscountPct = 0;
      this.persist(['heldSales']);
      this.render();
      this.toast('Vente mise en attente (' + this.money(totals.total) + ').', 'info');
    },
    openHeldSalesModal: function () {
      const co = this.company();
      const list = (this.data.heldSales || []).filter(function (h) { return h.companyId === co.id; });
      const rows = list.map(function (h) {
        return '<div class="kc-entity">' +
          '<div><div class="kc-entity-name">' + esc(KC.money(h.total)) + ' · ' + esc((h.items || []).length) + ' ligne(s)</div>' +
          '<div class="kc-entity-meta">' + esc(KC._fmtDateTime(h.date)) + ' · ' + esc(h.userName || 'Caissier') + '</div></div>' +
          '<div class="kc-row" style="gap:0.35rem;">' +
            '<button type="button" class="kc-btn kc-btn-primary kc-btn-sm" onclick="KivoCaisse.resumeHeldSale(\'' + esc(h.id) + '\')">Reprendre</button>' +
            '<button type="button" class="kc-btn kc-btn-danger kc-btn-sm" onclick="KivoCaisse.deleteHeldSale(\'' + esc(h.id) + '\')">Suppr.</button>' +
          '</div></div>';
      }).join('') || '<div class="kc-empty"><span>Aucune vente en attente.</span></div>';
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal" style="width:min(520px,100%);">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">Ventes en attente</h3></div><button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()">✕</button></div>' +
            '<div class="kc-modal-body"><div class="kc-entity-list" style="grid-template-columns:1fr;">' + rows + '</div></div>' +
            '<div class="kc-modal-foot"><button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Fermer</button></div>' +
          '</div></div>'
      );
    },
    resumeHeldSale: function (id) {
      const idx = (this.data.heldSales || []).findIndex(function (h) { return h.id === id; });
      if (idx < 0) return;
      const held = this.data.heldSales.splice(idx, 1)[0];
      this.ui.cart = Array.isArray(held.items) ? held.items : [];
      this.ui.cartDiscountPct = num(held.discountPct, 0);
      this.persist(['heldSales']);
      this.closeModal();
      this.render();
      this.toast('Vente reprise dans le panier.', 'success');
    },
    deleteHeldSale: function (id) {
      this.data.heldSales = (this.data.heldSales || []).filter(function (h) { return h.id !== id; });
      this.persist(['heldSales']);
      this.openHeldSalesModal();
    },

    /* --- Caméra Scan Code-barres --- */
    stopCameraScanner: function () {
      if (this._camTimer) { clearInterval(this._camTimer); this._camTimer = null; }
      if (this._camStream) {
        try { this._camStream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
        this._camStream = null;
      }
    },
    openCameraScanner: function () {
      const self = this;
      this.stopCameraScanner();
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this){KivoCaisse.stopCameraScanner();KivoCaisse.closeModal();}">' +
          '<div class="kc-modal" style="width:min(460px,100%);">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">Scanner un code-barres</h3><p class="kc-modal-sub">Placez le code-barres devant la caméra.</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.stopCameraScanner();KivoCaisse.closeModal();" aria-label="Fermer">✕</button></div>' +
            '<div class="kc-modal-body">' +
              '<video id="kc-cam-video" playsinline autoplay muted style="width:100%;max-height:260px;background:#0F172A;border-radius:12px;object-fit:cover;"></video>' +
              '<div id="kc-cam-status" class="kc-muted" style="text-align:center;">Initialisation de la caméra…</div>' +
              '<div class="kc-row"><input type="text" id="kc-cam-manual" class="kc-input" placeholder="Ou saisir le code manuellement…">' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.scanLookup(document.getElementById(\'kc-cam-manual\').value);KivoCaisse.stopCameraScanner();KivoCaisse.closeModal();">OK</button></div>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const st = document.getElementById('kc-cam-status');
        if (st) st.textContent = 'Caméra indisponible ici : utilisez une douchette USB/Bluetooth ou saisissez le code ci-dessous.';
        return;
      }
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (stream) {
        self._camStream = stream;
        const video = document.getElementById('kc-cam-video');
        if (!video) { self.stopCameraScanner(); return; }
        video.srcObject = stream;
        const st = document.getElementById('kc-cam-status');
        if (typeof window.BarcodeDetector === 'function') {
          const detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'qr_code'] });
          if (st) st.textContent = 'Caméra active — lecture automatique…';
          self._camTimer = setInterval(function () {
            if (!video || video.readyState < 2) return;
            detector.detect(video).then(function (codes) {
              if (codes && codes.length && codes[0].rawValue) {
                const code = codes[0].rawValue;
                self.stopCameraScanner();
                self.closeModal();
                self.scanLookup(code);
              }
            }).catch(function () {});
          }, 260);
        } else {
          if (st) st.textContent = 'Caméra ouverte (détection auto non supportée par ce navigateur : utilisez douchette ou saisie manuelle).';
        }
      }).catch(function () {
        const st = document.getElementById('kc-cam-status');
        if (st) st.textContent = 'Accès caméra refusé : vérifiez les permissions ou utilisez une douchette.';
      });
    },

    /* --- Paiement Mixte + Numérotation LAN atomique --- */
    renderPaymentModal: function () {
      const pay = this.ui.payment;
      if (!pay) return;
      if (pay.method !== 'mixed') {
        origRenderPaymentModal.apply(this, arguments);
        return;
      }
      const totals = this.cartCalc();
      if (!pay.splitCash && !pay.splitMobile && !pay.splitCard) {
        pay.splitCash = Math.round(totals.total / 2);
        pay.splitMobile = round2(totals.total - pay.splitCash);
        pay.splitCard = 0;
      }
      const methodsHtml = this.METHODS.map(function (m) {
        return '<button type="button" class="kc-method' + (pay.method === m.id ? ' active' : '') + '" onclick="KivoCaisse.setPaymentMethod(\'' + m.id + '\')">' +
          '<span style="font-size:0.95rem;">' + esc(m.label) + '</span></button>';
      }).join('');
      const sumSplit = round2(num(pay.splitCash, 0) + num(pay.splitMobile, 0) + num(pay.splitCard, 0));
      const diff = round2(sumSplit - totals.total);
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal" style="width:min(540px,100%);">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">Encaisser (Paiement mixte)</h3><p class="kc-modal-sub">' + totals.lines.length + ' ligne(s)</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()">✕</button></div>' +
            '<div class="kc-modal-body">' +
              '<div class="kc-pay-total"><div class="kc-pay-total-label">Total à encaisser</div><div class="kc-pay-total-val">' + esc(this.money(totals.total)) + '</div></div>' +
              '<div class="kc-field"><label>Moyen de paiement</label><div class="kc-methods">' + methodsHtml + '</div></div>' +
              '<div class="kc-form-grid">' +
                '<div class="kc-field"><label>Part Espèces</label><input type="number" id="kc-mix-cash" class="kc-input" min="0" step="1" value="' + esc(pay.splitCash || 0) + '" oninput="KivoCaisse._updateMixedSplit()"></div>' +
                '<div class="kc-field"><label>Part Mobile Money</label><input type="number" id="kc-mix-mobile" class="kc-input" min="0" step="1" value="' + esc(pay.splitMobile || 0) + '" oninput="KivoCaisse._updateMixedSplit()"></div>' +
                '<div class="kc-field"><label>Part Carte</label><input type="number" id="kc-mix-card" class="kc-input" min="0" step="1" value="' + esc(pay.splitCard || 0) + '" oninput="KivoCaisse._updateMixedSplit()"></div>' +
                '<div class="kc-field"><label>Réf. (optionnel)</label><input type="text" class="kc-input" value="' + esc(pay.reference || '') + '" oninput="KivoCaisse.setPaymentField(\'reference\', this.value)"></div>' +
              '</div>' +
              '<div class="kc-change-box' + (diff < 0 ? ' short' : '') + '" id="kc-pay-change-box"><span>' + (diff < 0 ? 'Reste à répartir' : 'Monnaie à rendre (espèces)') + '</span><span class="val">' + esc(this.money(Math.abs(diff))) + '</span></div>' +
              '<div class="kc-form-grid">' +
                '<div class="kc-field"><label>Nom du client (optionnel)</label><input type="text" class="kc-input" value="' + esc(pay.customerName || '') + '" oninput="KivoCaisse.setPaymentField(\'customerName\', this.value)"></div>' +
                '<div class="kc-field"><label>Téléphone (optionnel)</label><input type="text" class="kc-input" value="' + esc(pay.customerPhone || '') + '" oninput="KivoCaisse.setPaymentField(\'customerPhone\', this.value)"></div>' +
              '</div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" id="kc-pay-confirm-btn" class="kc-btn kc-btn-primary kc-btn-big" onclick="KivoCaisse.confirmPayment()"' + (diff < 0 ? ' disabled' : '') + '>Valider le paiement</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    },
    _updateMixedSplit: function () {
      const pay = this.ui.payment;
      if (!pay) return;
      pay.splitCash = Math.max(0, num((document.getElementById('kc-mix-cash') || {}).value, 0));
      pay.splitMobile = Math.max(0, num((document.getElementById('kc-mix-mobile') || {}).value, 0));
      pay.splitCard = Math.max(0, num((document.getElementById('kc-mix-card') || {}).value, 0));
      const totals = this.cartCalc();
      const sumSplit = round2(pay.splitCash + pay.splitMobile + pay.splitCard);
      const diff = round2(sumSplit - totals.total);
      const box = document.getElementById('kc-pay-change-box');
      const btn = document.getElementById('kc-pay-confirm-btn');
      if (box) {
        box.classList.toggle('short', diff < 0);
        box.innerHTML = '<span>' + (diff < 0 ? 'Reste à répartir' : 'Monnaie à rendre (espèces)') + '</span><span class="val">' + this.money(Math.abs(diff)) + '</span>';
      }
      if (btn) btn.disabled = diff < 0;
    },
    confirmPayment: async function () {
      const pay = this.ui.payment;
      if (!pay) return;
      const totals = this.cartCalc();
      if (!totals.lines.length) { this.toast('Le panier est vide.', 'info'); return; }
      const session = this.activeSession();
      if (!session) { this.toast('Aucune session de caisse ouverte.', 'warning'); return; }

      let payments = [];
      let change = 0;
      if (pay.method === 'mixed') {
        const cashAmt = Math.max(0, num(pay.splitCash, 0));
        const mobAmt = Math.max(0, num(pay.splitMobile, 0));
        const cardAmt = Math.max(0, num(pay.splitCard, 0));
        const sum = round2(cashAmt + mobAmt + cardAmt);
        if (sum < totals.total - 0.01) { this.toast('Répartition insuffisante.', 'warning'); return; }
        change = round2(Math.max(0, sum - totals.total));
        const netCash = round2(Math.max(0, cashAmt - change));
        if (cashAmt > 0) payments.push({ method: 'cash', amount: netCash, received: cashAmt, change: change });
        if (mobAmt > 0) payments.push({ method: 'mobile', amount: mobAmt, received: mobAmt, change: 0, reference: String(pay.reference || '').trim() });
        if (cardAmt > 0) payments.push({ method: 'card', amount: cardAmt, received: cardAmt, change: 0 });
        if (!payments.length) payments.push({ method: 'cash', amount: totals.total, received: totals.total, change: 0 });
      } else {
        // Pour modes simples, préparer avant persist
        const isCash = pay.method === 'cash';
        const received = isCash ? num(pay.received, 0) : totals.total;
        if (isCash && round2(received - totals.total) < 0) { this.toast('Montant reçu insuffisant.', 'warning'); return; }
        change = isCash ? round2(received - totals.total) : 0;
        payments = [{ method: pay.method, amount: totals.total, received: received, change: change, reference: String(pay.reference || '').trim() }];
      }

      const mode = this.getRuntimeMode();
      let number = null;
      if (mode === 'lan_server' || mode === 'lan_client') {
        number = await this._allocateTicketLan('ticket');
      }
      if (!number) number = this.nextTicketNumber();

      const co = this.company();
      const est = this.establishment();
      const reg = this.register();
      const actor = this.actor();
      const now = this._now();
      const sale = {
        id: uid(),
        number: number,
        companyId: co.id,
        establishmentId: est.id,
        registerId: reg.id,
        registerName: reg.name,
        sessionId: session.id,
        date: now,
        items: totals.lines.map(function (l) {
          return { productId: l.productId || null, name: l.name, qty: l.qty, price: l.price, taxRate: l.taxRate, lineTotal: l.lineTotal, returnedQty: 0 };
        }),
        subtotal: totals.subtotal,
        discount: totals.discount,
        discountPct: totals.discountPct,
        tax: totals.tax,
        total: totals.total,
        payments: payments,
        change: change,
        status: 'paid',
        returnedTotal: 0,
        customer: { name: String(pay.customerName || '').trim(), phone: String(pay.customerPhone || '').trim() },
        note: String(pay.note || '').trim(),
        userId: actor.userId || '',
        userName: actor.name || 'Caissier',
        updatedAt: now
      };
      this.data.sales.unshift(sale);

      const self = this;
      const stockDeltas = [];
      sale.items.forEach(function (it) {
        if (!it.productId) return;
        const p = self.findProduct(it.productId);
        if (!p || !p.stockManaged) return;
        stockDeltas.push({ productId: p.id, delta: -it.qty });
        self.applyStockDelta(p, -it.qty, {
          type: 'sale',
          qty: -it.qty,
          reason: 'Vente ' + sale.number,
          refId: sale.id,
          date: now,
          userName: sale.userName
        });
      });

      this.ui.cart = [];
      this.ui.cartDiscountPct = 0;
      this.ui.payment = null;
      this.persist(['sales', 'products', 'movements'], { stockDeltas: stockDeltas });
      this.closeModal();
      this.render();
      this.openTicketModal(sale.id, { justPaid: true, change: change });
      if (this.data.settings.autoPrint) {
        const sid = sale.id;
        setTimeout(function () { self.printTicket(sid); }, 350);
      }
    },

    /* -------------------------------------------------------------------
       Annulation ticket & Dépenses de session
       ------------------------------------------------------------------- */
    voidSale: function (saleId) {
      const sale = this.findSale(saleId);
      if (!sale || sale.status === 'voided') return;
      const self = this;
      this.openConfirm('Annuler ce ticket ?', 'Le ticket ' + sale.number + ' sera marqué Annulé et les quantités seront réintégrées au stock.', function () {
        const now = self._now();
        sale.status = 'voided';
        sale.voidedAt = now;
        sale.voidedBy = self.actor().name;
        sale.updatedAt = now;
        const deltas = [];
        (sale.items || []).forEach(function (it) {
          const rem = round2(num(it.qty, 0) - num(it.returnedQty, 0));
          if (it.productId && rem > 0) {
            const p = self.findProduct(it.productId);
            if (p && p.stockManaged) {
              deltas.push({ productId: p.id, delta: rem });
              self.applyStockDelta(p, rem, { type: 'return', qty: rem, reason: 'Annulation ' + sale.number, refId: sale.id, date: now, userName: self.actor().name });
            }
          }
        });
        self.persist(['sales', 'products', 'movements'], { stockDeltas: deltas });
        self.render();
        self.toast('Ticket ' + sale.number + ' annulé.', 'info');
      });
    },
    sessionExpenses: function (sessionId) {
      return (this.data.expenses || []).filter(function (e) { return e.sessionId === sessionId; });
    },
    openExpenseModal: function () {
      const s = this.activeSession();
      if (!s) { this.toast('Ouvrez d’abord une session de caisse.', 'warning'); return; }
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal" style="width:min(440px,100%);">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">Dépense / Sortie de caisse</h3></div><button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()">✕</button></div>' +
            '<div class="kc-modal-body">' +
              '<div class="kc-field"><label>Montant (' + esc(this.currency()) + ')</label><input type="number" id="kc-exp-amt" class="kc-input" min="1" step="1" placeholder="0"></div>' +
              '<div class="kc-field"><label>Motif</label><input type="text" id="kc-exp-reason" class="kc-input" placeholder="Ex. monnaie, fournitures, transport…"></div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.saveExpense()">Enregistrer la sortie</button>' +
            '</div>' +
          '</div></div>'
      );
    },
    saveExpense: function () {
      const s = this.activeSession();
      if (!s) return;
      const amt = Math.max(0, num((document.getElementById('kc-exp-amt') || {}).value, 0));
      const reason = String((document.getElementById('kc-exp-reason') || {}).value || '').trim();
      if (amt <= 0) { this.toast('Indiquez un montant supérieur à 0.', 'warning'); return; }
      const now = this._now();
      this.data.expenses = this.data.expenses || [];
      this.data.expenses.unshift({
        id: uid(),
        companyId: s.companyId,
        sessionId: s.id,
        amount: round2(amt),
        reason: reason || 'Sortie de caisse',
        date: now,
        userName: this.actor().name,
        updatedAt: now
      });
      this.persist(['expenses']);
      this.closeModal();
      this.render();
      this.toast('Sortie de caisse enregistrée : −' + this.money(amt), 'info');
    },
    sessionStats: function (session) {
      // Exclut les tickets annulés & déduit les dépenses en espèces
      const salesAll = (this.data.sales || []).filter(function (s) { return s.sessionId === session.id && s.status !== 'voided'; });
      const returns = (this.data.returns || []).filter(function (r) { return r.sessionId === session.id; });
      const expenses = (this.data.expenses || []).filter(function (e) { return e.sessionId === session.id; });
      let gross = 0;
      const byMethod = {};
      this.METHODS.forEach(function (m) { if (m.id !== 'mixed') byMethod[m.id] = { sales: 0, returns: 0, net: 0 }; });
      salesAll.forEach(function (s) {
        gross = round2(gross + num(s.total, 0));
        (s.payments || []).forEach(function (p) {
          if (!byMethod[p.method]) byMethod[p.method] = { sales: 0, returns: 0, net: 0 };
          byMethod[p.method].sales = round2(byMethod[p.method].sales + num(p.amount, 0));
        });
      });
      let returnsTotal = 0;
      returns.forEach(function (r) {
        returnsTotal = round2(returnsTotal + num(r.total, 0));
        const m = r.refundMethod || 'cash';
        if (!byMethod[m]) byMethod[m] = { sales: 0, returns: 0, net: 0 };
        byMethod[m].returns = round2(byMethod[m].returns + num(r.total, 0));
      });
      let expensesTotal = 0;
      expenses.forEach(function (e) { expensesTotal = round2(expensesTotal + num(e.amount, 0)); });
      Object.keys(byMethod).forEach(function (k) { byMethod[k].net = round2(byMethod[k].sales - byMethod[k].returns); });
      const cashSales = byMethod.cash ? byMethod.cash.sales : 0;
      const cashReturns = byMethod.cash ? byMethod.cash.returns : 0;
      const expectedCash = round2(num(session.openingFloat, 0) + cashSales - cashReturns - expensesTotal);
      return {
        sales: salesAll, returns: returns, expenses: expenses,
        count: salesAll.length, gross: gross, returnsTotal: returnsTotal, expensesTotal: expensesTotal,
        net: round2(gross - returnsTotal), byMethod: byMethod,
        cashSales: cashSales, cashReturns: cashReturns, expectedCash: expectedCash
      };
    },
    sessionsHtml: function () {
      let html = origSessionsHtml.apply(this, arguments);
      const s = this.activeSession();
      if (s) {
        const expTotal = this.sessionExpenses(s).reduce(function (m, e) { return m + num(e.amount, 0); }, 0);
        html = html.replace(
          '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.openZReport(\'' + esc(s.id) + '\')">Rapport Z</button>',
          '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.openExpenseModal()">+ Dépense (' + esc(this.money(expTotal)) + ')</button>' +
          '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.openZReport(\'' + esc(s.id) + '\')">Rapport Z</button>'
        );
      }
      return html;
    },
    filteredSales: function (opts) {
      const list = origFilteredSales.apply(this, arguments);
      const stFilter = this.ui.ticketStatus || 'all';
      if (stFilter === 'voided') return list.filter(function (s) { return s.status === 'voided'; });
      return list;
    },
    reportData: function () {
      const saved = (this.data.sales || []);
      // Exclure tickets annulés des rapports de CA
      this.data.sales = saved.filter(function (s) { return s.status !== 'voided'; });
      try { return origReportData.apply(this, arguments); } finally { this.data.sales = saved; }
    },
    ticketsHtml: function () {
      let html = origTicketsHtml.apply(this, arguments);
      html = html.replace(
        '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.exportSalesCsv()">Exporter CSV</button>',
        '<div class="kc-row" style="gap:0.4rem;">' +
          '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.exportSalesPdf()">Exporter PDF</button>' +
          '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.exportSalesCsv()">Exporter CSV</button>' +
        '</div>'
      );
      return html;
    },
    reportsHtml: function () {
      let html = origReportsHtml.apply(this, arguments);
      html = html.replace(
        '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.exportReportCsv()">Exporter CSV</button>',
        '<div class="kc-row" style="gap:0.4rem;">' +
          '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.exportReportPdf()">Exporter PDF</button>' +
          '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.exportReportCsv()">Exporter CSV</button>' +
        '</div>'
      );
      return html;
    },

    /* -------------------------------------------------------------------
       Ticket Thermique Brut Supermarché (58 / 80 mm) + ESC/POS + Partage + PDF
       ------------------------------------------------------------------- */
    _tplCfg: function () {
      const s = (this.data && this.data.settings) || {};
      const ext = (extCfg().receiptTemplate) || {};
      const lbl = Object.assign({
        ticket: 'TICKET',
        date: 'DATE',
        cashier: 'VENDEUR',
        subtotal: 'SOUS-TOTAL',
        discount: 'REMISE',
        tax: 'TVA',
        total: 'TOTAL À PAYER',
        cash: 'ESPÈCES',
        received: 'REÇU',
        change: 'MONNAIE RENDUE',
        mobile: 'MOBILE MONEY',
        card: 'CARTE',
        transfer: 'VIREMENT',
        credit: 'CRÉDIT'
      }, ext.labels || {});
      return {
        title: s.receiptTitle || ext.title || 'TICKET DE CAISSE',
        dotChar: s.useDotLeader === false ? ' ' : (ext.dotLeader || '.'),
        sepChar: ext.separatorChar || '-',
        showLogo: !!s.showLogoOnReceipt,
        footer: s.receiptFooter || ext.footerText || 'MERCI DE VOTRE VISITE !',
        labels: lbl
      };
    },
    _dotLine: function (left, right, width, fillChar) {
      left = String(left || '');
      right = String(right || '');
      const ch = fillChar || '.';
      const space = width - left.length - right.length;
      if (space <= 2) return (left + ' ' + right).slice(0, width);
      return left + ' ' + new Array(space - 1).join(ch) + ' ' + right;
    },
    receiptText: function (sale) {
      if (!sale) return '';
      const co = this.data.companies.find(function (c) { return c.id === sale.companyId; }) || this.company();
      const est = this.data.establishments.find(function (e) { return e.id === sale.establishmentId; });
      const reg = this.data.registers.find(function (r) { return r.id === sale.registerId; });
      const s = this.data.settings || {};
      const tpl = this._tplCfg();
      const w = this._btChars(s.printerWidth);
      const sep = new Array(w + 1).join(tpl.sepChar);
      const fiscal = this.countryProfile(co && co.country);
      const header = (s.receiptHeader || (co && co.name) || 'KIVO').trim();
      const L = [];
      const center = function (t) {
        const str = String(t || '').trim();
        const padL = Math.max(0, Math.floor((w - str.length) / 2));
        L.push(new Array(padL + 1).join(' ') + str);
      };
      center(header.toUpperCase());
      if (co && co.address) center(co.address);
      if (co && co.phone) center('Tel: ' + co.phone);
      if (co && co.taxId) center(fiscal.taxLabel + ': ' + co.taxId);
      if (co && co.tradeRegister) center(fiscal.regLabel + ': ' + co.tradeRegister);
      L.push(sep);
      center(tpl.title);
      L.push(this._dotLine('TICKET', sale.number, w, ' '));
      L.push(this._dotLine('DATE', this._fmtDate(sale.date) + ' ' + this._fmtTime(sale.date), w, ' '));
      const posLine = [(est && est.name) || '', (reg && reg.name) || sale.registerName || ''].filter(Boolean).join(' / ');
      if (posLine) L.push(this._dotLine('POSTE', posLine, w, ' '));
      L.push(this._dotLine('VENDEUR', sale.userName || '-', w, ' '));
      if (sale.customer && (sale.customer.name || sale.customer.phone)) {
        L.push(this._dotLine('CLIENT', [sale.customer.name, sale.customer.phone].filter(Boolean).join(' '), w, ' '));
      }
      if (sale.status === 'voided') center('*** TICKET ANNULE ***');
      L.push(sep);
      (sale.items || []).forEach((it) => {
        const left = it.qty + 'x ' + String(it.name || '') + (it.returnedQty ? ' (ret ' + it.returnedQty + ')' : '');
        const right = this._plainAmount(it.lineTotal);
        if (left.length + right.length + 2 <= w) {
          L.push(this._dotLine(left, right, w, tpl.dotChar));
        } else {
          L.push(left.slice(0, w));
          L.push(this._dotLine('  @ ' + this._plainAmount(it.price), right, w, tpl.dotChar));
        }
      });
      L.push(sep);
      const lb = tpl.labels || {};
      if (num(sale.discount, 0) > 0) {
        L.push(this._dotLine(lb.subtotal || 'SOUS-TOTAL', this._plainAmount(sale.subtotal), w, ' '));
        L.push(this._dotLine((lb.discount || 'REMISE') + (sale.discountPct ? ' (' + sale.discountPct + '%)' : ''), '-' + this._plainAmount(sale.discount), w, ' '));
      }
      if (num(sale.tax, 0) > 0) {
        L.push(this._dotLine(lb.tax || 'TVA', this._plainAmount(sale.tax), w, ' '));
      }
      L.push(this._dotLine(lb.total || 'TOTAL À PAYER', this._plainAmount(sale.total), w, ' '));
      (sale.payments || []).forEach((p) => {
        const lbl = p.method === 'cash' ? (lb.cash || 'ESPÈCES')
          : (p.method === 'mobile' ? (lb.mobile || 'MOBILE MONEY')
          : (p.method === 'card' ? (lb.card || 'CARTE')
          : (p.method === 'transfer' ? (lb.transfer || 'VIREMENT')
          : (p.method === 'credit' ? (lb.credit || 'CRÉDIT') : this.methodLabel(p.method).toUpperCase()))));
        L.push(this._dotLine(lbl, this._plainAmount(p.received != null ? p.received : p.amount), w, ' '));
      });
      if (num(sale.change, 0) > 0 || ((sale.payments && sale.payments[0] && sale.payments[0].method === 'cash'))) {
        L.push(this._dotLine(lb.change || 'MONNAIE RENDUE', this._plainAmount(sale.change || 0), w, ' '));
      }
      if (num(sale.returnedTotal, 0) > 0) L.push(this._dotLine('RETOURS', '-' + this._plainAmount(sale.returnedTotal), w, ' '));
      L.push(sep);
      if (sale.note) L.push('Note: ' + sale.note);
      if (co && co.legalMentions) center(co.legalMentions);
      center(tpl.footer);
      center(sale.number);
      return L.join('\n');
    },
    receiptHtml: function (sale, opts) {
      const s = this.data.settings || {};
      const co = this.data.companies.find(function (c) { return c.id === sale.companyId; }) || this.company();
      const tpl = this._tplCfg();
      const is58 = String(s.printerWidth || '80') === '58';
      const logoHtml = (tpl.showLogo && co && co.logoUrl)
        ? '<div class="kc-receipt-center" style="margin-bottom:4px;"><img src="' + esc(co.logoUrl) + '" alt="Logo" style="max-height:42px;max-width:120px;filter:grayscale(100%);"></div>'
        : '';
      return '<div class="kc-receipt kc-receipt-raw' + (is58 ? ' w58' : '') + (opts && opts.a4 ? ' a4' : '') + '">' +
        logoHtml +
        '<pre class="kc-receipt-pre">' + esc(this.receiptText(sale)) + '</pre>' +
        barcode39Svg(sale.number) +
      '</div>';
    },
    receiptEscPos: function (sale) {
      const s = this.data.settings || {};
      const width = this._btChars(s.printerWidth);
      const rawText = this.receiptText(sale);
      const bytes = [];
      const cmd = function () { for (let i = 0; i < arguments.length; i++) bytes.push(arguments[i] & 255); };
      const writeAscii = function (str) {
        const clean = String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x00-\xFF]/g, '?');
        for (let i = 0; i < clean.length; i++) bytes.push(clean.charCodeAt(i) & 255);
      };
      cmd(0x1B, 0x40); // ESC @ init
      cmd(0x1B, 0x61, 0x00); // gauche (texte déjà centré en colonnes fixes)
      rawText.split('\n').forEach(function (ln) {
        const trimmed = ln.trim();
        const isTotal = ln.indexOf('TOTAL') === 0 || trimmed === 'TICKET DE CAISSE' || trimmed === 'RECEIPT';
        if (isTotal) cmd(0x1B, 0x45, 0x01);
        writeAscii(ln.slice(0, width));
        bytes.push(10);
        if (isTotal) cmd(0x1B, 0x45, 0x00);
      });
      // Code-barres natif ESC/POS Code-39 (GS k 4 <data> NUL)
      const bc = String(sale.number || '00001').toUpperCase().replace(/[^0-9A-Z\-. $/+%]/g, '-');
      cmd(0x1B, 0x61, 0x01); // centré
      cmd(0x1D, 0x68, 48);   // hauteur 48
      cmd(0x1D, 0x77, 2);    // largeur barre 2
      cmd(0x1D, 0x48, 2);    // HRI sous code-barres
      cmd(0x1D, 0x6B, 0x04); // CODE39 nul-terminated
      writeAscii(bc);
      bytes.push(0x00);
      cmd(0x1B, 0x61, 0x00);
      cmd(0x1B, 0x64, 0x04); // avance 4 lignes
      cmd(0x1D, 0x56, 0x42, 0x00); // coupe partielle
      return new Uint8Array(bytes);
    },

    /* -------------------------------------------------------------------
       Impression multi-canaux (Android natif, PC TCP/USB, Web Bluetooth, PDF)
       ------------------------------------------------------------------- */
    printTicket: function (saleId) {
      const sale = this.findSale(saleId);
      if (!sale) { this.toast('Ticket introuvable.', 'warning'); return; }
      const self = this;
      const escBytes = this.receiptEscPos(sale);

      // 1) Plugin natif Android (Bluetooth SPP Classic / BLE) dans APK Capacitor
      if (window.KivoNativePrinter && typeof window.KivoNativePrinter.printBytes === 'function') {
        window.KivoNativePrinter.printBytes(Array.from(escBytes), function () {
          self.toast('Ticket ' + sale.number + ' imprimé (Bluetooth natif).', 'success');
        }, function (err) {
          self.toast('Imprimante native indisponible : ' + (err || 'non appairée') + ' — aperçu navigateur ouvert.', 'warning');
          self.printHtml(self.receiptHtml(sale));
        });
        return;
      }

      // 2) PC Desktop Electron : TCP/IP port 9100 si configuré
      const s = this.data.settings || {};
      if (window.KivoDesktop && typeof window.KivoDesktop.printEscPosTcp === 'function' && s.printerMode === 'desktop_tcp' && s.printerHost) {
        window.KivoDesktop.printEscPosTcp(s.printerHost, Number(s.printerPort) || 9100, Array.from(escBytes)).then(function (ok) {
          if (ok) self.toast('Ticket ' + sale.number + ' envoyé à l’imprimante réseau/USB.', 'success');
          else self.printHtml(self.receiptHtml(sale));
        }).catch(function () { self.printHtml(self.receiptHtml(sale)); });
        return;
      }

      // 3) Web Bluetooth (Chrome Android / PC)
      if (s.printerMode === 'bluetooth' && this._bt && this._bt.characteristic) {
        this._btPrintReceipt(sale).catch(function () { self.printHtml(self.receiptHtml(sale)); });
        return;
      }

      // 4) Secours : PDF / Impression navigateur / Windows spooler
      this.printHtml(this.receiptHtml(sale));
    },
    downloadTicketPdf: function (saleId) {
      const sale = this.findSale(saleId);
      if (!sale) return;
      const JsPDF = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : window.jsPDF;
      if (!JsPDF) {
        this.printHtml(this.receiptHtml(sale));
        return;
      }
      const txt = this.receiptText(sale);
      const lines = txt.split('\n');
      const is58 = String((this.data.settings && this.data.settings.printerWidth) || '80') === '58';
      const wMm = is58 ? 58 : 80;
      const marginX = is58 ? 2 : 2.5;
      const usableW = wMm - marginX * 2;
      const basePt = is58 ? 7.2 : 8.5;
      const hMm = Math.max(95, lines.length * 4.2 + 22);
      const pdf = new JsPDF({ orientation: 'portrait', unit: 'mm', format: [wMm, hMm] });
      pdf.setFont('courier', 'normal');
      pdf.setFontSize(basePt);

      const fitLine = function (rawLine) {
        let s = String(rawLine == null ? '' : rawLine);
        if (!s || pdf.getTextWidth(s) <= usableW) return s;
        // 1) Séparateur tirets : raccourcir à usableW sans dépasser
        if (/^[-=.]+$/.test(s)) {
          while (s.length > 10 && pdf.getTextWidth(s) > usableW) s = s.slice(0, -1);
          return s;
        }
        // 2) Ligne avec 2 colonnes séparées par points ou espaces multiples : réduire le remplissage central
        const m = s.match(/^(.*\S)(\s\.+\s|\s{2,})(\S.*)$/);
        if (m) {
          let left = m[1];
          const sep = m[2].indexOf('.') >= 0 ? '.' : ' ';
          const right = m[3];
          let padCount = m[2].length;
          while (padCount > 1 && pdf.getTextWidth(left + (sep === '.' ? ' ' + '.'.repeat(Math.max(1, padCount - 2)) + ' ' : ' '.repeat(padCount)) + right) > usableW) {
            padCount--;
          }
          const mid = sep === '.' ? (padCount >= 3 ? ' ' + '.'.repeat(padCount - 2) + ' ' : ' ') : ' '.repeat(padCount);
          const candidate = left + mid + right;
          if (pdf.getTextWidth(candidate) <= usableW) return candidate;
          while (left.length > 6 && pdf.getTextWidth(left + ' ' + right) > usableW) {
            left = left.slice(0, -1);
          }
          return left + ' ' + right;
        }
        // 3) Ligne centrée (espaces au début)
        if (/^\s+\S/.test(s)) {
          const trimmed = s.trim();
          const tw = pdf.getTextWidth(trimmed);
          if (tw <= usableW) {
            const spW = pdf.getTextWidth(' ') || 1.5;
            const pads = Math.max(0, Math.floor((usableW - tw) / (2 * spW)));
            return ' '.repeat(pads) + trimmed;
          }
          return trimmed;
        }
        return s;
      };

      let y = 8;
      lines.forEach(function (raw) {
        const l = fitLine(raw);
        let pt = basePt;
        pdf.setFontSize(pt);
        while (pt > 6.2 && pdf.getTextWidth(l) > usableW) {
          pt -= 0.3;
          pdf.setFontSize(pt);
        }
        pdf.text(l, marginX, y);
        y += 4.1;
      });
      pdf.setFontSize(basePt);
      pdf.save('KIVO_Ticket_' + String(sale.number || '001').replace(/[^a-zA-Z0-9_-]/g, '_') + '.pdf');
      this.toast('Ticket PDF téléchargé.', 'success');
    },
    shareWhatsApp: function (saleId) {
      const sale = this.findSale(saleId);
      if (!sale) return;
      const txt = this.receiptText(sale);
      const phone = (sale.customer && sale.customer.phone) ? String(sale.customer.phone).replace(/[^0-9]/g, '') : '';
      const url = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(txt);
      window.open(url, '_blank');
    },
    shareSms: function (saleId) {
      const sale = this.findSale(saleId);
      if (!sale) return;
      const txt = this.receiptText(sale);
      const phone = (sale.customer && sale.customer.phone) ? String(sale.customer.phone).replace(/[^0-9+]/g, '') : '';
      window.location.href = 'sms:' + phone + '?body=' + encodeURIComponent(txt);
    },
    openTicketModal: function (id, opts) {
      opts = opts || {};
      const sale = this.findSale(id);
      if (!sale) return;
      const self = this;
      const st = this.saleStatus(sale);
      const canReturn = st !== 'refunded' && st !== 'voided';
      const pay = (sale.payments && sale.payments[0]) || {};
      let banner = '';
      if (opts.justPaid) {
        banner = '<div class="kc-notice kc-notice-green" style="flex-direction:column;align-items:stretch;gap:0.35rem;">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">' +
            '<strong>Paiement validé — Ticket ' + esc(sale.number) + '</strong>' +
            (pay.method === 'cash' ? '<span>Monnaie à rendre : <strong>' + self.money(opts.change || sale.change || 0) + '</strong></span>' : '<span>' + esc(self.salePaymentLabel(sale)) + ' encaissé</span>') +
          '</div>' +
          '<span style="font-size:0.78rem;">Ticket de caisse enregistré. Aucune facture créée dans la Facturation.</span>' +
        '</div>';
      }
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal wide">' +
            '<div class="kc-modal-head">' +
              '<div><h3 class="kc-modal-title">Ticket ' + esc(sale.number) + '</h3>' +
              '<p class="kc-modal-sub">' + esc(this._fmtDateTime(sale.date)) + ' · ' + esc(sale.userName || '') + ' · ' + esc(this.salePaymentLabel(sale)) + '</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button>' +
            '</div>' +
            '<div class="kc-modal-body">' +
              banner +
              '<div class="kc-receipt-wrap">' + this.receiptHtml(sale) + '</div>' +
            '</div>' +
            '<div class="kc-modal-foot" style="flex-wrap:wrap;gap:0.4rem;">' +
              (canReturn ? '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openReturnModal(\'' + esc(sale.id) + '\')">Retour</button>' : '') +
              (st !== 'voided' ? '<button type="button" class="kc-btn kc-btn-danger kc-btn-sm" onclick="KivoCaisse.voidSale(\'' + esc(sale.id) + '\')">Annuler</button>' : '') +
              '<span class="kc-spacer"></span>' +
              '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.shareWhatsApp(\'' + esc(sale.id) + '\')">WhatsApp</button>' +
              '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.shareSms(\'' + esc(sale.id) + '\')">SMS</button>' +
              '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.downloadTicketPdf(\'' + esc(sale.id) + '\')">PDF</button>' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.printTicket(\'' + esc(sale.id) + '\')">Imprimer le ticket</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    },
    exportSalesPdf: function () {
      const list = this.filteredSales();
      if (!list.length) { this.toast('Aucun ticket à exporter.', 'info'); return; }
      const JsPDF = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : window.jsPDF;
      if (!JsPDF) { this.printHtml('<div style="padding:20px;"><h2>Tickets KIVO Caisse</h2>' + this.ticketsTableHtml() + '</div>'); return; }
      const pdf = new JsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(14);
      pdf.text((this.company().name || 'KIVO Caisse') + ' — Historique Tickets', 14, 16);
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9.5);
      let y = 24;
      list.slice(0, 120).forEach((s) => {
        if (y > 280) { pdf.addPage(); y = 16; }
        pdf.text(String(s.number) + ' | ' + this._fmtDateTime(s.date) + ' | ' + (s.userName || '-') + ' | ' + this._plainAmount(s.total) + ' | ' + this.salePaymentLabel(s), 14, y);
        y += 6;
      });
      pdf.save('kivo-caisse-tickets-' + this._today() + '.pdf');
      this.toast('Export PDF des tickets téléchargé.', 'success');
    },
    exportReportPdf: function () {
      const r = this.reportData();
      const JsPDF = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : window.jsPDF;
      if (!JsPDF) { window.print(); return; }
      const pdf = new JsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(15);
      pdf.text((this.company().name || 'KIVO Caisse') + ' — Rapport de Caisse', 14, 18);
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10);
      pdf.text('Période : ' + r.from + ' au ' + r.to, 14, 25);
      pdf.text('CA brut : ' + this._plainAmount(r.gross) + '   |   CA net : ' + this._plainAmount(r.net) + '   |   Panier moyen : ' + this._plainAmount(r.avg), 14, 33);
      let y = 44;
      pdf.setFont('helvetica', 'bold'); pdf.text('Par moyen de paiement :', 14, y); y += 7;
      pdf.setFont('helvetica', 'normal');
      r.methods.forEach((m) => { pdf.text('- ' + m.label + ' : ' + this._plainAmount(m.net), 18, y); y += 6; });
      y += 4;
      pdf.setFont('helvetica', 'bold'); pdf.text('Meilleurs produits :', 14, y); y += 7;
      pdf.setFont('helvetica', 'normal');
      r.topProducts.forEach((p) => { if (y > 280) { pdf.addPage(); y = 16; } pdf.text('- ' + p.name + ' (' + p.qty + ') : ' + this._plainAmount(p.revenue), 18, y); y += 6; });
      pdf.save('kivo-caisse-rapport-' + r.from + '_' + r.to + '.pdf');
      this.toast('Rapport PDF téléchargé.', 'success');
    },

    /* -------------------------------------------------------------------
       Réglages enrichis (LAN Supermarché, Facturation sync, Modèle ticket)
       ------------------------------------------------------------------- */
    settingsHtml: function () {
      let html = origSettingsHtml.apply(this, arguments);
      if (this.isMember()) return html;
      const s = this.data.settings || {};
      const mode = this.getRuntimeMode();
      const lanUrl = (this._lanInfo && this._lanInfo.primaryUrl) || (this._lanUrl ? this._lanUrl + '/caisse.html' : '');
      const lanCard =
        '<div class="kc-card kc-card-pad">' +
          '<div class="kc-card-head"><div><h3 class="kc-card-title">Réseau local / Supermarché & Synchronisation Facturation</h3>' +
          '<div class="kc-muted">Partagez produits, stocks et numérotation sans doublon entre plusieurs caisses sur le même Wi-Fi.</div></div></div>' +
          '<div class="kc-row" style="gap:0.5rem;flex-wrap:wrap;margin-bottom:0.75rem;">' +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.syncFacturationCompany(false)">Connecter l’entreprise active (Facturation)</button>' +
            (this.isStandaloneShell() ? '<button type="button" class="kc-btn kc-btn-blue kc-btn-sm" onclick="KivoCaisse.openModeModal()">Changer de mode (' + esc(mode) + ')</button>' : '') +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.setRuntimeMode(\'lan_server\')">Activer Serveur Local</button>' +
          '</div>' +
          '<div class="kc-form-grid" style="margin-bottom:0.75rem;">' +
            '<div class="kc-field"><label>URL du serveur local (pour postes clients)</label>' +
              '<input type="text" id="kc-set-lan-url" class="kc-input" placeholder="http://192.168.1.20:4820" value="' + esc(this._lanUrl || '') + '"></div>' +
            '<div class="kc-field" style="justify-content:flex-end;"><button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.setRuntimeMode(\'lan_client\', document.getElementById(\'kc-set-lan-url\').value)">Connecter au serveur local</button></div>' +
          '</div>' +
          (lanUrl ? '<div class="kc-notice kc-notice-blue" style="align-items:center;gap:1rem;flex-wrap:wrap;">' +
            '<div>' + buildQrSvg(lanUrl, 128) + '</div>' +
            '<div style="flex:1;min-width:200px;"><strong>Adresse Wi-Fi pour les autres caisses / téléphones :</strong><div style="font-family:monospace;font-size:0.9rem;margin-top:4px;word-break:break-all;">' + esc(lanUrl) + '</div>' +
            '<div class="kc-muted" style="margin-top:4px;">Scannez ce QR code depuis un téléphone Android ou ouvrez l’adresse sur un autre PC du même Wi-Fi.</div></div>' +
          '</div>' : '') +
        '</div>' +
        '<div class="kc-card kc-card-pad">' +
          '<div class="kc-card-head"><div><h3 class="kc-card-title">Format ticket thermique brut (58 / 80 mm)</h3><div class="kc-muted">Paramétrage colonnes fixes type supermarché.</div></div></div>' +
          '<div class="kc-form-grid">' +
            '<div class="kc-field"><label>Titre du ticket</label><input type="text" class="kc-input" value="' + esc(s.receiptTitle || 'TICKET DE CAISSE') + '" onchange="KivoCaisse.setSetting(\'receiptTitle\', this.value)" placeholder="TICKET DE CAISSE"></div>' +
            '<div class="kc-field"><label>Imprimante réseau / USB PC (IP ou nom)</label><input type="text" class="kc-input" value="' + esc(s.printerHost || '') + '" onchange="KivoCaisse.setSetting(\'printerHost\', this.value)" placeholder="Ex. 192.168.1.90 (port 9100)"></div>' +
          '</div>' +
          '<div class="kc-row" style="gap:1.25rem;margin-top:0.65rem;flex-wrap:wrap;">' +
            '<label class="kc-checkbox"><input type="checkbox"' + (s.showLogoOnReceipt ? ' checked' : '') + ' onchange="KivoCaisse.setSetting(\'showLogoOnReceipt\', this.checked)"> Afficher le logo de l’entreprise sur le ticket</label>' +
            '<label class="kc-checkbox"><input type="checkbox"' + (s.useDotLeader !== false ? ' checked' : '') + ' onchange="KivoCaisse.setSetting(\'useDotLeader\', this.checked)"> Points d’alignement (1x Produit ....... prix)</label>' +
          '</div>' +
        '</div>';
      return html.replace('<div class="kc-stack">', '<div class="kc-stack">' + lanCard);
    }
  });
})();
