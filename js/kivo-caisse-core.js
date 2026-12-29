/* ==========================================================================
   KIVO CAISSE — Noyau (état, stockage, sync, ventes, tickets, impression)
   --------------------------------------------------------------------------
   - Interface séparée de la facturation : aucun ticket ne crée de facture.
   - Local-first (localStorage par espace) + synchronisation Supabase
     optionnelle dès que les tables caisse_* existent (KIVO_CAISSE_SCHEMA.sql).
   - Aucune donnée existante (factures, clients, paramètres) n'est modifiée.
   ========================================================================== */
(function () {
  'use strict';
  if (window.KivoCaisse) return;

  /* ---------------------------------------------------------------------
     Helpers
     --------------------------------------------------------------------- */
  function esc(v) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(String(v == null ? '' : v));
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function uid() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    } catch (_) {}
    return 'kc-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }
  function num(v, def) {
    const n = parseFloat(v);
    if (!isFinite(n)) return def === undefined ? 0 : def;
    return Object.is(n, -0) || n === 0 ? 0 : n;
  }
  function round2(v) {
    const r = Math.round((Number(v) || 0) * 100) / 100;
    return Object.is(r, -0) || Math.abs(r) < 0.005 ? 0 : r;
  }
  function cleanInt(v) {
    const r = Math.round(num(v, 0));
    return Object.is(r, -0) || r === 0 ? 0 : r;
  }
  function nowIso() { return new Date().toISOString(); }
  function pad(n, len) { return String(n).padStart(len || 5, '0'); }
  function two(n) { return String(n).padStart(2, '0'); }
  function localDateKey(d) {
    const x = d instanceof Date ? d : new Date(d);
    return x.getFullYear() + '-' + two(x.getMonth() + 1) + '-' + two(x.getDate());
  }
  function todayStr() { return localDateKey(new Date()); }
  function fmtDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return two(d.getDate()) + '/' + two(d.getMonth() + 1) + '/' + d.getFullYear();
  }
  function fmtTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return two(d.getHours()) + ':' + two(d.getMinutes());
  }
  function fmtDateTime(iso) { return fmtDate(iso) + ' ' + fmtTime(iso); }
  function downloadFile(filename, content, mime) {
    try {
      const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1200);
    } catch (e) { console.warn('[KivoCaisse] download error', e); }
  }
  function csvCell(v) {
    const s = String(v == null ? '' : v);
    return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  const METHODS = [
    { id: 'cash', label: 'Espèces' },
    { id: 'mobile', label: 'Mobile Money' },
    { id: 'card', label: 'Carte' },
    { id: 'mixed', label: 'Paiement mixte' },
    { id: 'transfer', label: 'Virement' },
    { id: 'credit', label: 'Crédit / Autre' }
  ];
  function methodLabel(id) {
    const m = METHODS.find(function (x) { return x.id === id; });
    return m ? m.label : (id || '—');
  }

  // Profils de mentions fiscales par pays : libellés affichés sur le ticket,
  // entièrement modifiables dans la fiche entreprise (nom du numéro fiscal, RCCM, mentions).
  const COUNTRIES = [
    { code: 'CG', name: 'Congo (Brazzaville)', taxLabel: 'N° contribuable (NIF)', regLabel: 'RCCM' },
    { code: 'CD', name: 'RDC', taxLabel: 'ID national / Impôt', regLabel: 'RCCM' },
    { code: 'CM', name: 'Cameroun', taxLabel: 'NIU', regLabel: 'RCCM' },
    { code: 'GA', name: 'Gabon', taxLabel: 'NIF', regLabel: 'RCCM' },
    { code: 'CF', name: 'Centrafrique', taxLabel: 'NIF', regLabel: 'RCCM' },
    { code: 'TD', name: 'Tchad', taxLabel: 'NIF', regLabel: 'RCCM' },
    { code: 'CI', name: 'Côte d’Ivoire', taxLabel: 'N° de compte contribuable', regLabel: 'RCCM' },
    { code: 'SN', name: 'Sénégal', taxLabel: 'NINEA', regLabel: 'RCCM' },
    { code: 'BJ', name: 'Bénin', taxLabel: 'IFU', regLabel: 'RCCM' },
    { code: 'TG', name: 'Togo', taxLabel: 'NIF', regLabel: 'RCCM' },
    { code: 'ML', name: 'Mali', taxLabel: 'NIF', regLabel: 'RCCM' },
    { code: 'BF', name: 'Burkina Faso', taxLabel: 'IFU', regLabel: 'RCCM' },
    { code: 'NE', name: 'Niger', taxLabel: 'NIF', regLabel: 'RCCM' },
    { code: 'FR', name: 'France', taxLabel: 'SIRET', regLabel: 'RCS' },
    { code: 'BE', name: 'Belgique', taxLabel: 'N° TVA', regLabel: 'BCE' },
    { code: 'CA', name: 'Canada', taxLabel: 'NE', regLabel: 'NEQ' },
    { code: 'OTHER', name: 'Autre pays', taxLabel: 'N° fiscal', regLabel: 'Registre du commerce' }
  ];
  function countryProfile(code) {
    const cc = String(code || 'CG').toUpperCase();
    return COUNTRIES.find(function (c) { return c.code === cc; }) || COUNTRIES[COUNTRIES.length - 1];
  }

  const DEFAULT_SETTINGS = {
    receiptTitle: 'TICKET DE CAISSE',
    receiptHeader: '',
    receiptFooter: 'MERCI DE VOTRE VISITE !',
    ticketPrefix: 'T-',
    currency: '',
    defaultTaxRate: 0,
    taxIncluded: true,
    lowStockThreshold: 5,
    autoPrint: false,
    showLogoOnReceipt: false,
    useDotLeader: true,
    printerMode: 'browser', // 'browser' | 'bluetooth' | 'usb_bridge' | 'desktop_tcp'
    printerWidth: '80',     // '58' | '80' mm
    printerName: '',
    printerHost: '',
    printerPort: 9100,
    bridgeUrl: 'http://127.0.0.1:4825',
    labelPrinterWidth: '50x30', // '40x30' | '50x30' | '58'
    labelPrinterMode: 'browser',
    updatedAt: ''
  };

  const TABLES = {
    companies: 'caisse_companies',
    establishments: 'caisse_establishments',
    registers: 'caisse_registers',
    products: 'caisse_products',
    sessions: 'caisse_sessions',
    sales: 'caisse_sales',
    returns: 'caisse_returns',
    movements: 'caisse_movements'
  };

  window.KivoCaisse = {
    /* Exposé pour les autres modules (vues / admin) */
    _esc: esc,
    _uid: uid,
    _num: num,
    _round2: round2,
    _now: nowIso,
    _today: todayStr,
    _localDateKey: localDateKey,
    _fmtDate: fmtDate,
    _fmtTime: fmtTime,
    _fmtDateTime: fmtDateTime,
    _download: downloadFile,
    _csvCell: csvCell,
    COUNTRIES: COUNTRIES,
    countryProfile: countryProfile,
    METHODS: METHODS,
    methodLabel: methodLabel,

    data: null,
    _scope: null,
    _dirty: {},
    _syncTimer: null,
    _syncTimerAt: null,
    _confirmCb: null,
    _prevOverflow: null,
    _cloud: { available: null, reason: '', lastSync: null, syncing: false },
    _bt: { device: null, characteristic: null, name: '', busy: false },
    _scannerBound: false,
    _scanBuf: '',
    _scanLast: 0,
    ui: {
      tab: 'pos', search: '', category: 'all',
      cart: [], cartDiscountPct: 0,
      payment: null, returnDraft: null,
      ticketSearch: '', ticketFrom: '', ticketTo: '', ticketStatus: 'all',
      prodSearch: '', prodCategory: 'all',
      stockFilter: '',
      report: { preset: '30d', from: '', to: '' },
      importPreview: null, importUpdate: true
    },

    /* -------------------------------------------------------------------
       Stockage local & état
       ------------------------------------------------------------------- */
    _storageKey: function () {
      return 'kivo_caisse_v1_' + (this._scope || 'guest');
    },
    _resolveScope: function () {
      try {
        if (window.KivoDb && typeof window.KivoDb.dataScopeId === 'function') {
          const s = window.KivoDb.dataScopeId();
          if (s) return String(s);
        }
      } catch (_) {}
      try {
        if (window.KivoAuth && window.KivoAuth.user && window.KivoAuth.user.id) return String(window.KivoAuth.user.id);
      } catch (_) {}
      return 'guest';
    },
    open: function () {
      const root = document.getElementById('kivo-caisse-root');
      if (!root) return;
      this._bindScanner();
      const scope = this._resolveScope();
      if (this.data && this._scope === scope) {
        this.ensureContext();
        this.render();
        this._playEnter(root);
        return;
      }
      this._scope = scope;
      this._load();
      this.ensureContext();
      this.render();
      this._playEnter(root);
      this._afterOpen();
    },
    _playEnter: function (root) {
      root = root || document.getElementById('kivo-caisse-root');
      if (!root) return;
      root.classList.remove('kc-enter');
      void root.offsetWidth;
      root.classList.add('kc-enter');
    },
    _bindScanner: function () {
      if (this._scannerBound) return;
      const self = this;
      document.addEventListener('keydown', function (e) {
        if (self.ui.tab !== 'pos') return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target || {};
        const tag = String(t.tagName || '').toLowerCase();
        if (t.id === 'kc-pos-search') {
          if (e.key === 'Enter') { e.preventDefault(); self.scanLookup(t.value); }
          return;
        }
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable) return;
        if (e.key === 'Enter') {
          if (self._scanBuf && self._scanBuf.length >= 3) {
            e.preventDefault();
            const code = self._scanBuf;
            self._scanBuf = '';
            self.scanLookup(code);
          }
          self._scanBuf = '';
          return;
        }
        if (e.key && e.key.length === 1) {
          const now = Date.now();
          if (now - self._scanLast > 220) self._scanBuf = '';
          self._scanBuf += e.key;
          self._scanLast = now;
        }
      });
      this._scannerBound = true;
    },
    _afterOpen: function () {
      const self = this;
      this._bindScanner();
      if (!window.KivoDb || !window.KivoDb.supabase) {
        this._cloud.available = false;
        this._cloud.reason = 'Supabase non chargé';
        return;
      }
      this._cloud.available = null;
      this._cloudProbe().then(function (ok) {
        if (!ok) { self._updateCloudStatusUi(); return; }
        return self._cloudPull().then(function () {
          return self._cloudPushAll();
        }).then(function () {
          if (window.KivoApp && window.KivoApp.activeView === 'caisse') {
            if (!document.querySelector('.kc-modal-overlay')) self.render();
          }
        });
      }).catch(function (e) {
        self._cloud.available = false;
        self._cloud.reason = (e && e.message) || 'Synchronisation indisponible';
        self._updateCloudStatusUi();
      });
    },
    _load: function () {
      let d = null;
      try {
        const raw = localStorage.getItem(this._storageKey());
        if (raw) d = JSON.parse(raw);
      } catch (e) { d = null; }
      this._freshSeed = false;
      if (!d || typeof d !== 'object' || !d.version) {
        d = this._seed();
        this._freshSeed = true;
      }
      this.data = this._migrate(d);
      if (!this.ui.report.from || !this.ui.report.to) {
        const to = new Date();
        const from = new Date(); from.setDate(from.getDate() - 29);
        this.ui.report.to = localDateKey(to);
        this.ui.report.from = localDateKey(from);
        this.ui.report.preset = '30d';
      }
      this._saveLocal();
    },
    _freshSeed: false,
    _seed: function () {
      const appState = (window.KivoApp && window.KivoApp.state) || {};
      const biz = appState.business || {};
      const now = nowIso();
      const companyId = uid();
      const estId = uid();
      const regId = uid();
      const bizName = biz.company_name || biz.name || biz.owner || 'Mon Entreprise';
      const currency = biz.currency || 'FCFA';
      return {
        version: 1,
        meta: { createdAt: now, updatedAt: now },
        settings: Object.assign({}, DEFAULT_SETTINGS, {
          currency: currency,
          defaultTaxRate: num(biz.defaultVatRate, 0),
          receiptHeader: bizName
        }),
        companies: [{
          id: companyId, name: bizName, phone: biz.phone || '', email: biz.email || '',
          address: biz.address || '', taxId: biz.taxId || '', currency: currency,
          country: 'CG', tradeRegister: '', legalMentions: '',
          createdAt: now, updatedAt: now
        }],
        establishments: [{
          id: estId, companyId: companyId, name: 'Établissement principal',
          address: biz.address || '', phone: biz.phone || '', createdAt: now, updatedAt: now
        }],
        registers: [{
          id: regId, establishmentId: estId, name: 'Caisse 1', code: 'C1', createdAt: now, updatedAt: now
        }],
        products: [], sessions: [], sales: [], heldSales: [], expenses: [], returns: [], movements: [],
        activeCompanyId: companyId, activeEstablishmentId: estId, activeRegisterId: regId,
        counters: { ticket: 1, return: 1 }
      };
    },
    _migrate: function (d) {
      const now = nowIso();
      d.version = d.version || 1;
      d.meta = d.meta || { createdAt: now, updatedAt: now };
      d.settings = Object.assign({}, DEFAULT_SETTINGS, d.settings || {});
      d.counters = d.counters || { ticket: 1, return: 1 };
      if (typeof d.counters.ticket !== 'number') d.counters.ticket = 1;
      if (typeof d.counters.return !== 'number') d.counters.return = 1;
      ['companies', 'establishments', 'registers', 'products', 'sessions', 'sales', 'heldSales', 'expenses', 'returns', 'movements'].forEach(function (k) {
        if (!Array.isArray(d[k])) d[k] = [];
      });
      d.companies.forEach(function (c) {
        if (!c.country) c.country = 'CG';
        if (c.tradeRegister == null) c.tradeRegister = '';
        if (c.legalMentions == null) c.legalMentions = '';
      });
      return d;
    },
    _saveLocal: function () {
      try {
        if (this.data) {
          this.data.meta = this.data.meta || {};
          this.data.meta.updatedAt = nowIso();
          localStorage.setItem(this._storageKey(), JSON.stringify(this.data));
        }
      } catch (e) { console.warn('[KivoCaisse] saveLocal error', e); }
    },
    persist: function (types) {
      this._saveLocal();
      const list = !types ? [] : (Array.isArray(types) ? types : [types]);
      if (list.length) this._scheduleSync(list);
    },

    /* -------------------------------------------------------------------
       Contexte multi-entreprises / établissements / caisses
       ------------------------------------------------------------------- */
    companies: function () { return (this.data.companies || []).filter(function (c) { return !c.deleted; }); },
    company: function () {
      const list = this.companies();
      const found = list.find(function (c) { return c.id === this.data.activeCompanyId; }.bind(this));
      return found || list[0] || null;
    },
    establishmentsOf: function (companyId) {
      return (this.data.establishments || []).filter(function (e) { return !e.deleted && e.companyId === companyId; });
    },
    establishments: function () {
      const co = this.company();
      return co ? this.establishmentsOf(co.id) : [];
    },
    establishment: function () {
      const list = this.establishments();
      const found = list.find(function (e) { return e.id === this.data.activeEstablishmentId; }.bind(this));
      return found || list[0] || null;
    },
    registersOf: function (establishmentId) {
      return (this.data.registers || []).filter(function (r) { return !r.deleted && r.establishmentId === establishmentId; });
    },
    registers: function () {
      const est = this.establishment();
      return est ? this.registersOf(est.id) : [];
    },
    register: function () {
      const list = this.registers();
      const found = list.find(function (r) { return r.id === this.data.activeRegisterId; }.bind(this));
      return found || list[0] || null;
    },
    ensureContext: function () {
      if (!this.data) return;
      if (!this.companies().length) {
        // Filet de sécurité : jamais de caisse sans entreprise.
        const base = this._seed();
        this.data.companies = base.companies;
        this.data.establishments = base.establishments;
        this.data.registers = base.registers;
        this.data.activeCompanyId = base.activeCompanyId;
        this.data.activeEstablishmentId = base.activeEstablishmentId;
        this.data.activeRegisterId = base.activeRegisterId;
      }
      let co = this.company();
      this.data.activeCompanyId = co.id;
      let ests = this.establishmentsOf(co.id);
      if (!ests.length) {
        const now = nowIso();
        const est = { id: uid(), companyId: co.id, name: 'Établissement principal', address: co.address || '', phone: co.phone || '', createdAt: now, updatedAt: now };
        this.data.establishments.push(est);
        ests = [est];
      }
      let est = ests.find(function (e) { return e.id === this.data.activeEstablishmentId; }.bind(this)) || ests[0];
      this.data.activeEstablishmentId = est.id;
      let regs = this.registersOf(est.id);
      if (!regs.length) {
        const now = nowIso();
        const reg = { id: uid(), establishmentId: est.id, name: 'Caisse 1', code: 'C1', createdAt: now, updatedAt: now };
        this.data.registers.push(reg);
        regs = [reg];
      }
      let reg = regs.find(function (r) { return r.id === this.data.activeRegisterId; }.bind(this)) || regs[0];
      this.data.activeRegisterId = reg.id;
    },
    activeSession: function () {
      const reg = this.register();
      if (!reg) return null;
      return (this.data.sessions || []).find(function (s) { return s.registerId === reg.id && s.status === 'open'; }) || null;
    },
    currency: function () {
      const s = this.data && this.data.settings;
      if (s && s.currency) return s.currency;
      const biz = window.KivoApp && window.KivoApp.state && window.KivoApp.state.business;
      return (biz && biz.currency) || 'FCFA';
    },
    money: function (v) {
      const val = num(v, 0);
      const safe = Object.is(val, -0) || Math.abs(val) < 0.005 ? 0 : val;
      try {
        if (window.KivoApp && typeof window.KivoApp.formatCurrency === 'function') {
          return window.KivoApp.formatCurrency(safe, this.currency());
        }
      } catch (_) {}
      return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(cleanInt(safe)) + ' ' + this.currency();
    },
    isMember: function () {
      try { return !!(window.KivoApp && typeof window.KivoApp.isTeamMember === 'function' && window.KivoApp.isTeamMember()); } catch (_) { return false; }
    },
    actor: function () {
      try {
        if (window.KivoApp && typeof window.KivoApp.getCurrentActorInfo === 'function') return window.KivoApp.getCurrentActorInfo();
      } catch (_) {}
      return { userId: '', name: 'Caissier', email: '', role: 'owner' };
    },
    toast: function (msg, type) {
      if (window.KivoApp && typeof window.KivoApp.showToast === 'function') {
        window.KivoApp.showToast(msg, type || 'info');
      } else {
        console.log('[KivoCaisse]', msg);
      }
    },

    /* -------------------------------------------------------------------
       Synchronisation Supabase optionnelle (tables caisse_*)
       ------------------------------------------------------------------- */
    _rowId: function (id) { return this._scope + ':' + id; },
    _settingsRowId: function () { return this._scope + ':settings'; },
    _cloudProbe: function () {
      const self = this;
      if (!window.KivoDb || !window.KivoDb.supabase) {
        this._cloud.available = false;
        this._cloud.reason = 'Supabase non chargé';
        return Promise.resolve(false);
      }
      return window.KivoDb.supabase.from('caisse_settings').select('id').limit(1).then(function (res) {
        if (res && res.error) {
          self._cloud.available = false;
          self._cloud.reason = res.error.message || 'Tables caisse absentes';
          self._updateCloudStatusUi();
          return false;
        }
        self._cloud.available = true;
        self._cloud.reason = '';
        return true;
      });
    },
    _cloudPull: function () {
      const self = this;
      if (this._cloud.available !== true) return Promise.resolve(false);
      const keys = Object.keys(TABLES);
      const scopeId = this._scope;
      const remote = {};
      return keys.reduce(function (chain, key) {
        return chain.then(function () {
          return window.KivoDb.select(TABLES[key], { user_id: scopeId }).then(function (rows) {
            if (!Array.isArray(rows)) {
              self._cloud.available = false;
              self._cloud.reason = 'Lecture cloud impossible';
              remote[key] = null;
              return;
            }
            const items = [];
            rows.forEach(function (row) {
              const item = row && row.data;
              if (item && item.id) items.push(item);
            });
            remote[key] = items;
          });
        });
      }, Promise.resolve()).then(function () {
        return window.KivoDb.select('caisse_settings', { user_id: scopeId });
      }).then(function (rows) {
        const settingsRow = Array.isArray(rows)
          ? rows.find(function (r) { return r && r.id === self._settingsRowId(); })
          : null;
        const remoteSettings = settingsRow && settingsRow.data
          ? (settingsRow.data.settings || settingsRow.data)
          : null;
        const remoteHasData = Array.isArray(remote.companies) && remote.companies.length > 0;
        if (self._freshSeed && remoteHasData) {
          // Première ouverture sur un nouvel appareil : le cloud fait foi,
          // on remplace l'entreprise provisoire créée localement.
          keys.forEach(function (key) {
            const map = new Map();
            (remote[key] || []).forEach(function (item) { map.set(item.id, item); });
            self.data[key] = Array.from(map.values());
          });
          self.data.activeCompanyId = '';
          self.data.activeEstablishmentId = '';
          self.data.activeRegisterId = '';
          if (remoteSettings) self.data.settings = Object.assign({}, DEFAULT_SETTINGS, remoteSettings);
        } else {
          keys.forEach(function (key) {
            const items = remote[key];
            if (!items) return;
            const localMap = new Map();
            (self.data[key] || []).forEach(function (item) { if (item && item.id) localMap.set(item.id, item); });
            items.forEach(function (item) {
              const cur = localMap.get(item.id);
              const tNew = Date.parse(item.updatedAt || item.createdAt || 0) || 0;
              const tCur = cur ? (Date.parse(cur.updatedAt || cur.createdAt || 0) || 0) : -1;
              if (!cur || tNew > tCur) localMap.set(item.id, item);
            });
            self.data[key] = Array.from(localMap.values());
          });
          if (remoteSettings) {
            const localT = Date.parse((self.data.settings && self.data.settings.updatedAt) || 0) || 0;
            const remoteT = Date.parse(remoteSettings.updatedAt || (settingsRow && settingsRow.updated_at) || 0) || 0;
            if (remoteT > localT) {
              self.data.settings = Object.assign({}, DEFAULT_SETTINGS, self.data.settings, remoteSettings);
            }
          }
        }
        self._freshSeed = false;
        self.ensureContext();
        self._saveLocal();
        self._cloud.lastSync = nowIso();
        return true;
      });
    },
    _cloudPush: function (types) {
      const self = this;
      if (this._cloud.available !== true) return Promise.resolve(false);
      const list = types.filter(function (t) { return t === 'settings' || TABLES[t]; });
      if (!list.length) return Promise.resolve(true);
      return list.reduce(function (chain, key) {
        return chain.then(function () {
          if (key === 'settings') {
            const payload = {
              id: self._settingsRowId(),
              data: { settings: Object.assign({}, self.data.settings, { updatedAt: self.data.settings.updatedAt || nowIso() }) },
              updated_at: self.data.settings.updatedAt || nowIso()
            };
            return window.KivoDb.upsert('caisse_settings', payload).then(function (res) {
              if (!res) { self._cloud.available = false; self._cloud.reason = 'Écriture cloud impossible'; return false; }
              return true;
            });
          }
          const items = self.data[key] || [];
          const rows = items.map(function (item) {
            return {
              id: self._rowId(item.id),
              data: item,
              updated_at: item.updatedAt || item.createdAt || self.data.meta.updatedAt || nowIso()
            };
          });
          const chunks = [];
          for (let i = 0; i < rows.length; i += 200) chunks.push(rows.slice(i, i + 200));
          return chunks.reduce(function (c2, chunk) {
            return c2.then(function (ok) {
              if (ok === false) return false;
              if (!chunk.length) return true;
              return window.KivoDb.upsert(TABLES[key], chunk).then(function (res) {
                if (!res) { self._cloud.available = false; self._cloud.reason = 'Écriture cloud impossible'; return false; }
                return true;
              });
            });
          }, Promise.resolve(true));
        }).then(function (ok) {
          if (ok === false) return false;
          return true;
        });
      }, Promise.resolve(true)).then(function (ok) {
        if (ok !== false) {
          self._cloud.lastSync = nowIso();
        }
        return ok !== false;
      });
    },
    _cloudPushAll: function () {
      return this._cloudPush(Object.keys(TABLES).concat('settings'));
    },
    _scheduleSync: function (types) {
      const self = this;
      (types || []).forEach(function (t) { self._dirty[t] = true; });
      if (this._cloud.available !== true) return;
      if (this._syncTimer) clearTimeout(this._syncTimer);
      this._syncTimer = setTimeout(function () {
        const keys = Object.keys(self._dirty);
        self._dirty = {};
        if (!keys.length) return;
        self._cloud.syncing = true;
        self._cloudPush(keys).then(function (ok) {
          self._cloud.syncing = false;
          self._cloud.syncing = false;
          if (!ok) {
            keys.forEach(function (k) { self._dirty[k] = true; });
          }
          self._updateCloudStatusUi();
        }).catch(function () {
          self._cloud.syncing = false;
          self._cloud.available = false;
          self._cloud.reason = 'Réseau indisponible';
          self._updateCloudStatusUi();
        });
      }, 1200);
    },
    syncNow: async function () {
      if (!window.KivoDb || !window.KivoDb.supabase) {
        this.toast('Supabase non chargé sur cette page : mode local uniquement.', 'warning');
        return;
      }
      const was = this._cloud.available;
      const ok = await this._cloudProbe();
      if (!ok) {
        this._updateCloudStatusUi();
        this.toast('Synchronisation cloud indisponible : exécutez KIVO_CAISSE_SCHEMA.sql dans Supabase (mode local actif).', 'warning', 6000);
        return;
      }
      this._cloud.syncing = true;
      this._updateCloudStatusUi();
      try {
        await this._cloudPull();
        const pushed = await this._cloudPushAll();
        this._saveLocal();
        this.toast(pushed ? 'Caisse synchronisée avec le cloud.' : 'Synchronisation partielle (mode local conservé).', pushed ? 'success' : 'warning');
        if (window.KivoApp && window.KivoApp.activeView === 'caisse' && !document.querySelector('.kc-modal-overlay')) this.render();
      } catch (e) {
        this.toast('Erreur de synchronisation : mode local conservé.', 'warning');
        this._cloud.available = false;
        this._cloud.reason = (e && e.message) || 'Erreur';
      }
      this._cloud.syncing = false;
      this._updateCloudStatusUi();
      if (was === null) this._afterOpen();
    },
    _updateCloudStatusUi: function () {
      const el = document.getElementById('kc-cloud-status');
      if (!el) return;
      el.innerHTML = this.cloudStatusHtml();
    },
    cloudStatusHtml: function () {
      const c = this._cloud;
      if (c.syncing) return '<span class="kc-badge kc-badge-blue">Synchronisation en cours…</span>';
      if (c.available === true) {
        return '<span class="kc-badge kc-badge-green">Cloud connecté</span> ' +
          '<span class="kc-muted">Dernière synchro : ' + (c.lastSync ? fmtDateTime(c.lastSync) : '—') + '</span>';
      }
      if (c.available === false) {
        return '<span class="kc-badge kc-badge-amber">Mode local</span> ' +
          '<span class="kc-muted">' + esc(c.reason || 'Tables cloud non installées') + ' — les données restent enregistrées sur cet appareil.</span>';
      }
      return '<span class="kc-badge kc-badge-slate">Vérification du cloud…</span>';
    },
    cloudBadgeHtml: function () {
      const c = this._cloud;
      if (c.available === true) return '<span class="kc-tag blue" title="Synchronisation Supabase active">Cloud</span>';
      if (c.available === false) return '<span class="kc-tag amber" title="Données enregistrées sur cet appareil">Mode local</span>';
      return '';
    },

    /* -------------------------------------------------------------------
       Modales génériques
       ------------------------------------------------------------------- */
    _modalRoot: function () {
      let root = document.getElementById('kc-modal-root');
      if (!root) {
        root = document.createElement('div');
        root.id = 'kc-modal-root';
        document.body.appendChild(root);
      }
      return root;
    },
    _modal: function (html) {
      const root = this._modalRoot();
      if (this._prevOverflow === null) this._prevOverflow = document.body.style.overflow || '';
      document.body.style.overflow = 'hidden';
      root.innerHTML = html;
    },
    closeModal: function () {
      const root = document.getElementById('kc-modal-root');
      if (root) root.innerHTML = '';
      document.body.style.overflow = this._prevOverflow === null ? '' : this._prevOverflow;
      this._prevOverflow = null;
      this.ui.payment = null;
      this.ui.returnDraft = null;
    },
    openConfirm: function (title, message, cb) {
      this._confirmCb = cb;
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal" style="width:min(440px,100%);">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">' + esc(title) + '</h3></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button></div>' +
            '<div class="kc-modal-body"><div class="kc-muted" style="font-size:0.86rem;line-height:1.5;">' + esc(message) + '</div></div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" class="kc-btn kc-btn-danger" onclick="KivoCaisse.runConfirm()">Confirmer</button>' +
            '</div>' +
          '</div></div>'
      );
    },
    runConfirm: function () {
      const cb = this._confirmCb;
      this._confirmCb = null;
      this.closeModal();
      if (typeof cb === 'function') cb();
    },

    /* -------------------------------------------------------------------
       Produits & stock
       ------------------------------------------------------------------- */
    products: function () {
      const co = this.company();
      if (!co) return [];
      return (this.data.products || []).filter(function (p) { return !p.deleted && p.companyId === co.id; });
    },
    activeProducts: function () {
      return this.products().filter(function (p) { return p.active !== false; });
    },
    categories: function () {
      const set = [];
      this.products().forEach(function (p) {
        const c = (p.category || '').trim();
        if (c && set.indexOf(c) < 0) set.push(c);
      });
      return set.sort(function (a, b) { return a.localeCompare(b); });
    },
    applyStockDelta: function (product, delta, movement) {
      if (!product || !product.stockManaged) return;
      const before = num(product.stock, 0);
      const after = round2(before + num(delta, 0));
      product.stock = after;
      product.updatedAt = nowIso();
      if (movement) {
        this.data.movements.unshift(Object.assign({
          id: uid(),
          productId: product.id,
          productName: product.name,
          companyId: product.companyId,
          type: 'adjust',
          qty: round2(delta),
          stockBefore: before,
          stockAfter: after,
          reason: '',
          refId: '',
          date: nowIso(),
          userId: this.actor().userId,
          userName: this.actor().name,
          updatedAt: nowIso()
        }, movement));
      }
    },
    findProduct: function (id) {
      return (this.data.products || []).find(function (p) { return p.id === id; }) || null;
    },

    /* -------------------------------------------------------------------
       Panier
       ------------------------------------------------------------------- */
    addToCart: function (productId) {
      if (!this.activeSession()) {
        this.toast('Ouvrez d’abord la caisse (session) pour vendre.', 'warning');
        return;
      }
      const p = this.findProduct(productId);
      if (!p || p.deleted || p.active === false) return;
      if (p.stockManaged && num(p.stock, 0) <= 0) {
        this.toast('Stock épuisé pour « ' + p.name + ' ».', 'warning');
        return;
      }
      const cart = this.ui.cart;
      const line = cart.find(function (l) { return l.productId === productId; });
      const nextQty = line ? line.qty + 1 : 1;
      if (p.stockManaged && nextQty > num(p.stock, 0)) {
        this.toast('Stock insuffisant : ' + num(p.stock, 0) + ' restant(s) pour « ' + p.name + ' ».', 'warning');
        return;
      }
      if (line) {
        line.qty = nextQty;
      } else {
        cart.push({
          key: uid(),
          productId: p.id,
          name: p.name,
          price: num(p.price, 0),
          qty: 1,
          taxRate: num(p.taxRate, 0),
          stockManaged: !!p.stockManaged,
          unit: p.unit || ''
        });
      }
      this.updatePos();
    },
    changeQty: function (key, qty) {
      const cart = this.ui.cart;
      const idx = cart.findIndex(function (l) { return l.key === key; });
      if (idx < 0) return;
      const line = cart[idx];
      let q = num(qty, 1);
      if (q <= 0) { cart.splice(idx, 1); this.updatePos(); return; }
      if (line.productId) {
        const p = this.findProduct(line.productId);
        if (p && p.stockManaged && q > num(p.stock, 0)) {
          q = num(p.stock, 0);
          this.toast('Quantité limitée au stock disponible (' + q + ').', 'info');
        }
      }
      if (q <= 0) { cart.splice(idx, 1); this.updatePos(); return; }
      line.qty = round2(q);
      this.updatePos();
    },
    cartInc: function (key) {
      const line = this.ui.cart.find(function (l) { return l.key === key; });
      if (line) this.changeQty(key, line.qty + 1);
    },
    cartDec: function (key) {
      const line = this.ui.cart.find(function (l) { return l.key === key; });
      if (line) this.changeQty(key, line.qty - 1);
    },
    removeLine: function (key) {
      this.ui.cart = this.ui.cart.filter(function (l) { return l.key !== key; });
      this.updatePos();
    },
    setCartDiscount: function (v) {
      let pct = num(v, 0);
      if (pct < 0) pct = 0;
      if (pct > 100) pct = 100;
      this.ui.cartDiscountPct = pct;
      this.updatePos();
    },
    clearCart: function () {
      this.ui.cart = [];
      this.ui.cartDiscountPct = 0;
      this.updatePos();
    },
    cartCalc: function () {
      const s = this.data.settings;
      const out = { lines: [], subtotal: 0, discount: 0, tax: 0, total: 0, count: 0, discountPct: num(this.ui.cartDiscountPct, 0) };
      const raw = this.ui.cart.map(function (l) {
        return { key: l.key, productId: l.productId, name: l.name, price: num(l.price, 0), qty: num(l.qty, 0), taxRate: num(l.taxRate, 0), unit: l.unit || '', lineTotal: round2(num(l.price, 0) * num(l.qty, 0)) };
      });
      raw.forEach(function (l) { out.subtotal = round2(out.subtotal + l.lineTotal); out.count = round2(out.count + l.qty); });
      out.discountPct = Math.min(100, Math.max(0, out.discountPct));
      out.discount = round2(out.subtotal * (out.discountPct / 100));
      const ratio = out.subtotal > 0 ? (out.subtotal - out.discount) / out.subtotal : 0;
      let tax = 0;
      out.lines = raw.map(function (l) {
        const after = round2(l.lineTotal * ratio);
        const rate = num(l.taxRate, 0);
        if (s.taxIncluded) tax += rate > 0 ? after - after / (1 + rate / 100) : 0;
        else tax += after * (rate / 100);
        return Object.assign({}, l, { lineTotal: after });
      });
      out.tax = round2(tax);
      out.total = s.taxIncluded ? round2(out.subtotal - out.discount) : round2(out.subtotal - out.discount + out.tax);
      return out;
    },

    /* -------------------------------------------------------------------
       Encaissement / tickets
       ------------------------------------------------------------------- */
    nextTicketNumber: function () {
      const prefix = this.data.settings.ticketPrefix == null ? 'T-' : String(this.data.settings.ticketPrefix);
      const reg = this.register();
      const regCode = (reg && reg.code) ? String(reg.code).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') : '';
      let counter = num(this.data.counters.ticket, 1);
      const maxExisting = (this.data.sales || []).reduce(function (m, s) {
        const parts = String(s.number || '').match(/(\d+)$/);
        return Math.max(m, parts ? num(parts[1], 0) : 0);
      }, 0);
      counter = Math.max(counter, maxExisting + 1);
      this.data.counters.ticket = counter + 1;
      const basePrefix = prefix + (regCode && (this._mode === 'lan_server' || this._mode === 'lan_client') ? regCode + '-' : '');
      return basePrefix + pad(counter, 5);
    },
    nextReturnNumber: function () {
      const n = num(this.data.counters.return, 1);
      this.data.counters.return = n + 1;
      return 'R-' + pad(n, 5);
    },
    openPayment: function () {
      if (!this.activeSession()) { this.toast('Ouvrez d’abord la caisse (session).', 'warning'); return; }
      const totals = this.cartCalc();
      if (!totals.lines.length) { this.toast('Le panier est vide.', 'info'); return; }
      this.ui.payment = {
        method: 'cash',
        received: totals.total,
        reference: '',
        customerName: '',
        customerPhone: '',
        note: ''
      };
      this.renderPaymentModal();
    },
    setPaymentMethod: function (method) {
      if (!this.ui.payment) return;
      this.ui.payment.method = method;
      if (method === 'cash') this.ui.payment.received = this.cartCalc().total;
      else this.ui.payment.received = this.cartCalc().total;
      this.renderPaymentModal();
    },
    setPaymentField: function (field, value) {
      if (!this.ui.payment) return;
      this.ui.payment[field] = value;
      if (field === 'received') this.updatePaymentChange();
    },
    updatePaymentChange: function () {
      const box = document.getElementById('kc-pay-change-box');
      const btn = document.getElementById('kc-pay-confirm-btn');
      if (!box) return;
      const totals = this.cartCalc();
      const pay = this.ui.payment || {};
      const received = pay.method === 'cash' ? num(pay.received, 0) : totals.total;
      const diff = round2(received - totals.total);
      if (diff < 0) {
        box.classList.add('short');
        box.innerHTML = '<span>Reste à payer</span><span class="val">' + this.money(-diff) + '</span>';
        if (btn) btn.disabled = true;
      } else {
        box.classList.remove('short');
        box.innerHTML = '<span>' + (pay.method === 'cash' ? 'Monnaie à rendre' : 'Montant encaissé') + '</span><span class="val">' + this.money(pay.method === 'cash' ? diff : totals.total) + '</span>';
        if (btn) btn.disabled = false;
      }
    },
    confirmPayment: function () {
      const pay = this.ui.payment;
      if (!pay) return;
      const totals = this.cartCalc();
      if (!totals.lines.length) { this.toast('Le panier est vide.', 'info'); return; }
      const isCash = pay.method === 'cash';
      const received = isCash ? num(pay.received, 0) : totals.total;
      if (isCash && round2(received - totals.total) < 0) {
        this.toast('Montant reçu insuffisant.', 'warning');
        return;
      }
      const session = this.activeSession();
      if (!session) { this.toast('Aucune session de caisse ouverte.', 'warning'); return; }
      const co = this.company();
      const est = this.establishment();
      const reg = this.register();
      const actor = this.actor();
      const change = isCash ? round2(received - totals.total) : 0;
      const number = this.nextTicketNumber();
      const now = nowIso();
      const sale = {
        id: uid(),
        number: number,
        companyId: co.id,
        establishmentId: est.id,
        registerId: reg.id,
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
        payments: [{ method: pay.method, amount: totals.total, received: received, change: change, reference: String(pay.reference || '').trim() }],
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

      // Stock : sortie + mouvement (les tickets restent séparés des factures)
      const self = this;
      sale.items.forEach(function (it) {
        if (!it.productId) return;
        const p = self.findProduct(it.productId);
        if (!p || !p.stockManaged) return;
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
      this.persist(['sales', 'products', 'movements']);
      this.closeModal();
      this.render();
      this.openTicketModal(sale.id, { justPaid: true, change: change });
      if (this.data.settings.autoPrint) {
        const sid = sale.id;
        setTimeout(function () { self.printTicket(sid); }, 350);
      }
    },

    /* -------------------------------------------------------------------
       Tickets (consultation / impression / retours)
       ------------------------------------------------------------------- */
    findSale: function (id) {
      return (this.data.sales || []).find(function (s) { return s.id === id; }) || null;
    },
    saleStatus: function (sale) {
      if (sale && sale.status === 'voided') return 'voided';
      const returned = num(sale.returnedTotal, 0);
      if (returned > 0 && returned >= num(sale.total, 0) - 0.01) return 'refunded';
      if (returned > 0) return 'partial';
      return 'paid';
    },
    saleStatusBadge: function (sale) {
      const st = this.saleStatus(sale);
      if (st === 'voided') return '<span class="kc-badge kc-badge-slate">Annulé</span>';
      if (st === 'refunded') return '<span class="kc-badge kc-badge-red">Remboursé</span>';
      if (st === 'partial') return '<span class="kc-badge kc-badge-amber">Retour partiel</span>';
      return '<span class="kc-badge kc-badge-green">Payé</span>';
    },
    salePaymentLabel: function (sale) {
      if (!sale || !Array.isArray(sale.payments) || !sale.payments.length) return '—';
      if (sale.payments.length > 1) {
        return 'Mixte (' + sale.payments.map(function (p) { return methodLabel(p.method); }).join(' + ') + ')';
      }
      return methodLabel(sale.payments[0].method);
    },
    receiptHtml: function (sale, opts) {
      opts = opts || {};
      const co = this.data.companies.find(function (c) { return c.id === sale.companyId; }) || this.company();
      const est = this.data.establishments.find(function (e) { return e.id === sale.establishmentId; });
      const reg = this.data.registers.find(function (r) { return r.id === sale.registerId; });
      const s = this.data.settings;
      const fiscal = countryProfile(co && co.country);
      const header = (s.receiptHeader || (co && co.name) || 'KIVO').trim();
      const pay = (sale.payments && sale.payments[0]) || { method: 'cash', amount: sale.total, received: sale.total, change: 0 };
      const lines = (sale.items || []).map(function (it) {
        return '<tr>' +
          '<td>' + esc(it.name) + (it.returnedQty ? ' <span style="font-size:0.85em;">(retour ' + it.returnedQty + ')</span>' : '') + '</td>' +
          '<td class="c">' + esc(it.qty) + '</td>' +
          '<td class="r">' + esc(num(it.price, 0).toLocaleString ? num(it.price, 0).toLocaleString('fr-FR') : it.price) + '</td>' +
          '<td class="r">' + esc(Math.round(num(it.lineTotal, 0)).toLocaleString('fr-FR')) + '</td>' +
        '</tr>';
      }).join('');
      let totals = '<table class="kc-receipt-totals">';
      if (num(sale.discount, 0) > 0) {
        totals += '<tr><td>Sous-total</td><td class="r">' + esc(this._amountPlain(sale.subtotal)) + '</td></tr>';
        totals += '<tr><td>Remise' + (sale.discountPct ? ' (' + esc(sale.discountPct) + '%)' : '') + '</td><td class="r">-' + esc(this._amountPlain(sale.discount)) + '</td></tr>';
      }
      if (num(sale.tax, 0) > 0) {
        totals += '<tr><td>dont TVA</td><td class="r">' + esc(this._amountPlain(sale.tax)) + '</td></tr>';
      }
      totals += '<tr class="grand"><td>TOTAL</td><td class="r">' + esc(this._amountPlain(sale.total)) + '</td></tr>';
      totals += '<tr><td>' + esc(methodLabel(pay.method)) + '</td><td class="r">' + esc(this._amountPlain(pay.amount != null ? pay.amount : sale.total)) + '</td></tr>';
      if (pay.method === 'cash') {
        totals += '<tr><td>Reçu</td><td class="r">' + esc(this._amountPlain(pay.received)) + '</td></tr>';
        totals += '<tr><td>Monnaie</td><td class="r">' + esc(this._amountPlain(pay.change != null ? pay.change : sale.change)) + '</td></tr>';
      } else if (pay.reference) {
        totals += '<tr><td>Réf.</td><td class="r">' + esc(pay.reference) + '</td></tr>';
      }
      if (num(sale.returnedTotal, 0) > 0) {
        totals += '<tr><td>Retours</td><td class="r">-' + esc(this._amountPlain(sale.returnedTotal)) + '</td></tr>';
      }
      totals += '</table>';
      const cust = sale.customer && (sale.customer.name || sale.customer.phone)
        ? '<div class="kc-receipt-sm">Client : ' + esc(sale.customer.name || '—') + (sale.customer.phone ? ' · ' + esc(sale.customer.phone) : '') + '</div>'
        : '';
      return '<div class="kc-receipt' + (opts.a4 ? ' a4' : '') + '">' +
        '<div class="kc-receipt-center kc-receipt-bold kc-receipt-lg">' + esc(header) + '</div>' +
        (co && co.address ? '<div class="kc-receipt-center kc-receipt-sm">' + esc(co.address) + '</div>' : '') +
        (co && co.phone ? '<div class="kc-receipt-center kc-receipt-sm">Tél : ' + esc(co.phone) + '</div>' : '') +
        (co && co.taxId ? '<div class="kc-receipt-center kc-receipt-sm">' + esc(fiscal.taxLabel) + ' : ' + esc(co.taxId) + '</div>' : '') +
        (co && co.tradeRegister ? '<div class="kc-receipt-center kc-receipt-sm">' + esc(fiscal.regLabel) + ' : ' + esc(co.tradeRegister) + '</div>' : '') +
        '<hr class="kc-receipt-sep">' +
        '<div><strong>Ticket ' + esc(sale.number) + '</strong></div>' +
        '<div class="kc-receipt-sm">' + esc(fmtDate(sale.date)) + ' à ' + esc(fmtTime(sale.date)) + '</div>' +
        '<div class="kc-receipt-sm">' + esc((est && est.name) || '') + (reg ? ' · ' + esc(reg.name) : '') + '</div>' +
        '<div class="kc-receipt-sm">Caissier : ' + esc(sale.userName || '—') + '</div>' +
        cust +
        '<hr class="kc-receipt-sep">' +
        '<table class="kc-receipt-table"><thead><tr><th>Article</th><th class="c">Qté</th><th class="r">P.U.</th><th class="r">Total</th></tr></thead><tbody>' + lines + '</tbody></table>' +
        '<hr class="kc-receipt-sep">' + totals +
        (sale.note ? '<div class="kc-receipt-sm" style="margin-top:6px;">Note : ' + esc(sale.note) + '</div>' : '') +
        (co && co.legalMentions ? '<div class="kc-receipt-center kc-receipt-sm" style="margin-top:6px;">' + esc(co.legalMentions) + '</div>' : '') +
        '<div class="kc-receipt-footer">' + esc(s.receiptFooter || 'Merci de votre visite !') + '</div>' +
        '<div class="kc-receipt-center kc-receipt-sm" style="margin-top:6px;">Ticket de caisse — KIVO Caisse</div>' +
      '</div>';
    },
    _amountPlain: function (v) {
      return cleanInt(v).toLocaleString('fr-FR').replace(/[\u202F\u00A0]/g, ' ') + ' ' + this.currency();
    },
    printHtml: function (html) {
      let area = document.getElementById('kc-print-area');
      if (!area) {
        area = document.createElement('div');
        area.id = 'kc-print-area';
        document.body.appendChild(area);
      }
      area.innerHTML = html;
      document.body.classList.add('kc-printing');
      const cleanup = function () {
        document.body.classList.remove('kc-printing');
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
      setTimeout(function () {
        try { window.print(); } catch (e) { console.warn('[KivoCaisse] print error', e); }
        setTimeout(cleanup, 1500);
      }, 60);
    },
    printTicket: function (saleId) {
      const sale = this.findSale(saleId);
      if (!sale) { this.toast('Ticket introuvable.', 'warning'); return; }
      if (this.data.settings.printerMode === 'bluetooth' && this._bt.characteristic) {
        const self = this;
        this._btPrintReceipt(sale).catch(function (e) {
          self.toast('Impression Bluetooth impossible : ' + ((e && e.message) || 'erreur') + '. Impression navigateur lancée.', 'warning');
          self.printHtml(self.receiptHtml(sale));
        });
        return;
      }
      if (this.data.settings.printerMode === 'bluetooth') {
        this.toast('Imprimante Bluetooth non connectée — impression navigateur.', 'info');
      }
      this.printHtml(this.receiptHtml(sale));
    },

    /* -------------------------------------------------------------------
       Ticket texte + impression Bluetooth ESC/POS + partage mobile
       ------------------------------------------------------------------- */
    _plainAmount: function (v) {
      return cleanInt(v).toLocaleString('fr-FR').replace(/[\u202F\u00A0]/g, ' ') + ' ' + this.currency();
    },
    receiptText: function (sale) {
      const co = this.data.companies.find(function (c) { return c.id === sale.companyId; }) || this.company();
      const est = this.data.establishments.find(function (e) { return e.id === sale.establishmentId; });
      const reg = this.data.registers.find(function (r) { return r.id === sale.registerId; });
      const s = this.data.settings;
      const fiscal = countryProfile(co && co.country);
      const header = (s.receiptHeader || (co && co.name) || 'KIVO').trim();
      const pay = (sale.payments && sale.payments[0]) || { method: 'cash', amount: sale.total, received: sale.total, change: 0 };
      const L = [];
      L.push(header);
      if (co && co.address) L.push(co.address);
      if (co && co.phone) L.push('Tél : ' + co.phone);
      if (co && co.taxId) L.push(fiscal.taxLabel + ' : ' + co.taxId);
      if (co && co.tradeRegister) L.push(fiscal.regLabel + ' : ' + co.tradeRegister);
      L.push('--------------------------------');
      L.push('Ticket ' + sale.number);
      L.push(fmtDate(sale.date) + ' à ' + fmtTime(sale.date));
      const estLine = [(est && est.name) || '', reg ? reg.name : ''].filter(Boolean).join(' · ');
      if (estLine) L.push(estLine);
      L.push('Caissier : ' + (sale.userName || '—'));
      if (sale.customer && (sale.customer.name || sale.customer.phone)) {
        L.push('Client : ' + [sale.customer.name, sale.customer.phone].filter(Boolean).join(' · '));
      }
      L.push('--------------------------------');
      (sale.items || []).forEach(function (it) {
        L.push(String(it.name || '') + (it.returnedQty ? ' (retour ' + it.returnedQty + ')' : ''));
        L.push('  ' + it.qty + ' x ' + this._plainAmount(it.price) + ' = ' + this._plainAmount(it.lineTotal));
      }, this);
      L.push('--------------------------------');
      if (num(sale.discount, 0) > 0) {
        L.push('Sous-total : ' + this._plainAmount(sale.subtotal));
        L.push('Remise' + (sale.discountPct ? ' (' + sale.discountPct + '%)' : '') + ' : -' + this._plainAmount(sale.discount));
      }
      if (num(sale.tax, 0) > 0) L.push('dont TVA : ' + this._plainAmount(sale.tax));
      L.push('TOTAL : ' + this._plainAmount(sale.total));
      L.push(methodLabel(pay.method) + ' : ' + this._plainAmount(pay.amount != null ? pay.amount : sale.total));
      if (pay.method === 'cash') {
        L.push('Reçu : ' + this._plainAmount(pay.received));
        L.push('Monnaie : ' + this._plainAmount(pay.change != null ? pay.change : sale.change));
      } else if (pay.reference) L.push('Réf. : ' + pay.reference);
      if (num(sale.returnedTotal, 0) > 0) L.push('Retours : -' + this._plainAmount(sale.returnedTotal));
      L.push('--------------------------------');
      if (sale.note) L.push('Note : ' + sale.note);
      if (co && co.legalMentions) L.push(co.legalMentions);
      L.push(s.receiptFooter || 'Merci de votre visite !');
      L.push('Ticket de caisse — KIVO Caisse');
      return L.join('\n');
    },
    _stripAccents: function (s) {
      return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x00-\xFF]/g, '?');
    },
    _btChars: function (width) { return String(width) === '58' ? 32 : 48; },
    _escPair: function (left, right, width) {
      left = String(left == null ? '' : left);
      right = String(right == null ? '' : right);
      const sp = Math.max(1, width - left.length - right.length);
      return (left + new Array(sp + 1).join(' ') + right).slice(0, width);
    },
    _escWrap: function (str, width) {
      const words = this._stripAccents(str).split(/\s+/).filter(Boolean);
      const out = [];
      let cur = '';
      words.forEach(function (w) {
        if (!cur) cur = w;
        else if ((cur + ' ' + w).length <= width) cur += ' ' + w;
        else { out.push(cur); cur = w; }
      });
      if (cur) out.push(cur);
      return out.length ? out : [''];
    },
    receiptEscPos: function (sale) {
      const self = this;
      const co = this.data.companies.find(function (c) { return c.id === sale.companyId; }) || this.company();
      const est = this.data.establishments.find(function (e) { return e.id === sale.establishmentId; });
      const reg = this.data.registers.find(function (r) { return r.id === sale.registerId; });
      const s = this.data.settings;
      const fiscal = countryProfile(co && co.country);
      const header = (s.receiptHeader || (co && co.name) || 'KIVO').trim();
      const pay = (sale.payments && sale.payments[0]) || { method: 'cash', amount: sale.total, received: sale.total, change: 0 };
      const width = this._btChars(s.printerWidth);
      const bytes = [];
      const cmd = function () { for (let i = 0; i < arguments.length; i++) bytes.push(arguments[i] & 255); };
      const line = function (str) {
        const clean = self._stripAccents(str);
        for (let i = 0; i < clean.length; i++) bytes.push(clean.charCodeAt(i) & 255);
        bytes.push(10);
      };
      const pair = function (l, r) { line(self._escPair(l, r, width)); };
      const sep = function () { line(new Array(width + 1).join('-')); };

      cmd(0x1B, 0x40); // init
      cmd(0x1B, 0x61, 0x01); // centré
      cmd(0x1D, 0x21, 0x11); // double largeur + hauteur
      cmd(0x1B, 0x45, 0x01);
      this._escWrap(header, Math.max(10, Math.floor(width / 2))).forEach(line);
      cmd(0x1D, 0x21, 0x00);
      cmd(0x1B, 0x45, 0x00);
      [
        co && co.address,
        co && co.phone ? 'Tel : ' + co.phone : '',
        co && co.taxId ? fiscal.taxLabel + ' : ' + co.taxId : '',
        co && co.tradeRegister ? fiscal.regLabel + ' : ' + co.tradeRegister : ''
      ].filter(Boolean).forEach(function (x) { self._escWrap(x, width).forEach(line); });
      cmd(0x1B, 0x61, 0x00); // aligné à gauche
      sep();
      line('Ticket ' + sale.number);
      line(fmtDate(sale.date) + ' a ' + fmtTime(sale.date));
      const estLine = [(est && est.name) || '', reg ? reg.name : ''].filter(Boolean).join(' - ');
      if (estLine) line(estLine);
      line('Caissier : ' + (sale.userName || '-'));
      if (sale.customer && (sale.customer.name || sale.customer.phone)) {
        line('Client : ' + [sale.customer.name, sale.customer.phone].filter(Boolean).join(' - '));
      }
      sep();
      (sale.items || []).forEach(function (it) {
        self._escWrap(String(it.name || '') + (it.returnedQty ? ' (retour ' + it.returnedQty + ')' : ''), width).forEach(line);
        pair('  ' + it.qty + ' x ' + self._plainAmount(it.price), self._plainAmount(it.lineTotal));
      });
      sep();
      if (num(sale.discount, 0) > 0) {
        pair('Sous-total', self._plainAmount(sale.subtotal));
        pair('Remise' + (sale.discountPct ? ' (' + sale.discountPct + '%)' : ''), '-' + self._plainAmount(sale.discount));
      }
      if (num(sale.tax, 0) > 0) pair('dont TVA', self._plainAmount(sale.tax));
      cmd(0x1B, 0x45, 0x01);
      cmd(0x1D, 0x21, 0x01);
      pair('TOTAL', self._plainAmount(sale.total));
      cmd(0x1D, 0x21, 0x00);
      cmd(0x1B, 0x45, 0x00);
      pair(methodLabel(pay.method), self._plainAmount(pay.amount != null ? pay.amount : sale.total));
      if (pay.method === 'cash') {
        pair('Recu', self._plainAmount(pay.received));
        pair('Monnaie', self._plainAmount(pay.change != null ? pay.change : sale.change));
      } else if (pay.reference) pair('Ref.', pay.reference);
      if (num(sale.returnedTotal, 0) > 0) pair('Retours', '-' + self._plainAmount(sale.returnedTotal));
      sep();
      if (sale.note) this._escWrap('Note : ' + sale.note, width).forEach(line);
      if (co && co.legalMentions) this._escWrap(co.legalMentions, width).forEach(line);
      cmd(0x1B, 0x61, 0x01);
      this._escWrap(s.receiptFooter || 'Merci de votre visite !', width).forEach(line);
      line('Ticket de caisse - KIVO Caisse');
      cmd(0x1B, 0x61, 0x00);
      cmd(0x1B, 0x64, 0x03); // avance papier
      cmd(0x1D, 0x56, 0x42, 0x00); // coupe
      return new Uint8Array(bytes);
    },
    btSupported: function () {
      return !!(navigator.bluetooth && typeof navigator.bluetooth.requestDevice === 'function');
    },
    _btUuid: function (s) {
      const h = String(s || '').toLowerCase().replace(/[^0-9a-f]/g, '');
      if (h.length === 4) return '0000' + h + '-0000-1000-8000-00805f9b34fb';
      return s;
    },
    btConnect: function () {
      const self = this;
      if (!this.btSupported()) {
        this.toast('Bluetooth Web indisponible ici. Utilisez Chrome/Edge sur Android ou ordinateur ; sur iPhone, utilisez « Partager » ou l’impression navigateur.', 'warning');
        return Promise.resolve(false);
      }
      const optionalServices = ['000018f0-0000-1000-8000-00805f9b34fb', '0000ff00-0000-1000-8000-00805f9b34fb', '0000ffe0-0000-1000-8000-00805f9b34fb', '0000ae30-0000-1000-8000-00805f9b34fb', '49535343-fe7d-4ae5-8fa9-9fafd205e455', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2'];
      return navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: optionalServices }).then(function (device) {
        self._bt.device = device;
        self._bt.name = device.name || 'Imprimante Bluetooth';
        if (device.addEventListener) {
          device.addEventListener('gattserverdisconnected', function () {
            self._bt.characteristic = null;
            self._updatePrinterUi();
          });
        }
        return device.gatt.connect();
      }).then(function (server) {
        return server.getPrimaryServices();
      }).then(function (servicesFound) {
        const scan = function (idx) {
          if (idx >= servicesFound.length) return Promise.resolve(null);
          return servicesFound[idx].getCharacteristics().then(function (chars) {
            const c = chars.find(function (x) { return x.properties && (x.properties.writeWithoutResponse || x.properties.write); });
            return c || scan(idx + 1);
          }).catch(function () { return scan(idx + 1); });
        };
        return scan(0);
      }).then(function (ch) {
        if (!ch) throw new Error('Aucune caractéristique d’écriture trouvée');
        self._bt.characteristic = ch;
        self.data.settings.printerMode = 'bluetooth';
        self.data.settings.printerName = self._bt.name;
        self.data.settings.updatedAt = nowIso();
        self.persist(['settings']);
        self._updatePrinterUi();
        if (typeof self.render === 'function' && document.getElementById('kivo-caisse-root')) self.render();
        self.toast('Imprimante connectée : ' + self._bt.name + '. Lancez un ticket test si besoin.', 'success');
        return true;
      }).catch(function (e) {
        self._bt.characteristic = null;
        if (e && (e.name === 'NotFoundError' || e.name === 'AbortError')) {
          self.toast('Aucune imprimante sélectionnée.', 'info');
        } else {
          self.toast('Connexion imprimante impossible : ' + ((e && e.message) || 'erreur'), 'error');
        }
        self._updatePrinterUi();
        return false;
      });
    },
    btDisconnect: function () {
      try {
        if (this._bt.device && this._bt.device.gatt && this._bt.device.gatt.connected) this._bt.device.gatt.disconnect();
      } catch (_) {}
      this._bt.device = null;
      this._bt.characteristic = null;
      this._updatePrinterUi();
      this.toast('Imprimante Bluetooth déconnectée.', 'info');
    },
    _btWrite: function (bytes) {
      const ch = this._bt.characteristic;
      if (!ch) return Promise.reject(new Error('Imprimante non connectée'));
      const chunk = 160;
      let i = 0;
      const next = function () {
        if (i >= bytes.length) return Promise.resolve();
        const part = bytes.slice(i, i + chunk);
        i += chunk;
        const useNoResp = ch.properties && ch.properties.writeWithoutResponse && typeof ch.writeValueWithoutResponse === 'function';
        const p = useNoResp ? ch.writeValueWithoutResponse(part) : ch.writeValue(part);
        return Promise.resolve(p).then(function () {
          return new Promise(function (r) { setTimeout(r, 25); });
        }).then(next);
      };
      return next();
    },
    _btPrintReceipt: function (sale) {
      const self = this;
      const data = this.receiptEscPos(sale);
      return this._btWrite(data).then(function () {
        self.toast('Ticket ' + sale.number + ' envoyé à l’imprimante.', 'success');
        return true;
      });
    },
    btTestPrint: function () {
      if (!this._bt.characteristic) { this.toast('Connectez d’abord une imprimante Bluetooth.', 'warning'); return; }
      const width = this._btChars(this.data.settings.printerWidth);
      const bytes = [];
      const cmd = function () { for (let i = 0; i < arguments.length; i++) bytes.push(arguments[i] & 255); };
      const line = function (str) {
        const clean = this._stripAccents(str);
        for (let i = 0; i < clean.length; i++) bytes.push(clean.charCodeAt(i) & 255);
        bytes.push(10);
      }.bind(this);
      cmd(0x1B, 0x40); cmd(0x1B, 0x61, 0x01); cmd(0x1D, 0x21, 0x11); cmd(0x1B, 0x45, 0x01);
      line('KIVO Caisse'); cmd(0x1D, 0x21, 0x00); cmd(0x1B, 0x45, 0x00);
      line('Test imprimante OK');
      line('Largeur : ' + (width === 32 ? '58 mm' : '80 mm') + ' (' + width + ' col.)');
      line(fmtDateTime(nowIso()));
      cmd(0x1B, 0x61, 0x00);
      line(new Array(width + 1).join('-'));
      cmd(0x1B, 0x64, 0x03); cmd(0x1D, 0x56, 0x42, 0x00);
      const self = this;
      this._btWrite(new Uint8Array(bytes)).then(function () {
        self.toast('Ticket test envoyé.', 'success');
      }).catch(function (e) {
        self.toast('Impression impossible : ' + ((e && e.message) || 'erreur'), 'error');
      });
    },
    _updatePrinterUi: function () {
      const el = document.getElementById('kc-printer-status');
      if (!el || !this.data) return;
      const s = this.data.settings || {};
      if (this._bt.characteristic) {
        el.innerHTML = '<span class="kc-badge kc-badge-green">Connectée</span> ' + esc(this._bt.name || s.printerName || 'Imprimante Bluetooth') + ' · ' + esc((s.printerWidth || '80') + ' mm') + ' · ESC/POS';
      } else {
        el.innerHTML = '<span class="kc-badge kc-badge-amber">Non connectée</span> Mode actuel : ' + (s.printerMode === 'bluetooth' ? 'Bluetooth ESC/POS' : 'Navigateur / PDF') + ' · ' + (this.btSupported() ? 'Web Bluetooth disponible' : 'Web Bluetooth indisponible sur cet appareil (utiliser Partager / impression navigateur)');
      }
    },
    shareTicket: function (saleId) {
      const sale = this.findSale(saleId);
      if (!sale) { this.toast('Ticket introuvable.', 'warning'); return; }
      const txt = this.receiptText(sale);
      const self = this;
      if (navigator.share) {
        navigator.share({ title: 'Ticket ' + sale.number, text: txt }).catch(function () {});
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          self.toast('Ticket copié — collez-le dans WhatsApp ou SMS.', 'success');
        }, function () {
          self.toast('Partage indisponible sur cet appareil.', 'warning');
        });
        return;
      }
      this.toast('Partage indisponible sur cet appareil.', 'info');
    },
    openTicketModal: function (id, opts) {
      opts = opts || {};
      const sale = this.findSale(id);
      if (!sale) return;
      const self = this;
      const st = this.saleStatus(sale);
      const canReturn = st !== 'refunded';
      const pay = (sale.payments && sale.payments[0]) || {};
      let banner = '';
      if (opts.justPaid) {
        banner = '<div class="kc-notice kc-notice-green" style="flex-direction:column;align-items:stretch;gap:0.35rem;">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">' +
            '<strong>Paiement validé — Ticket ' + esc(sale.number) + '</strong>' +
            (pay.method === 'cash' ? '<span>Monnaie à rendre : <strong>' + self.money(opts.change || 0) + '</strong></span>' : '<span>' + esc(methodLabel(pay.method)) + ' encaissé</span>') +
          '</div>' +
          '<span style="font-size:0.78rem;">Ticket de caisse enregistré. Aucune facture n’a été créée dans la Facturation.</span>' +
        '</div>';
      }
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal wide">' +
            '<div class="kc-modal-head">' +
              '<div><h3 class="kc-modal-title">Ticket ' + esc(sale.number) + '</h3>' +
              '<p class="kc-modal-sub">' + esc(fmtDateTime(sale.date)) + ' · ' + esc(sale.userName || '') + ' · ' + esc(this.salePaymentLabel(sale)) + '</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button>' +
            '</div>' +
            '<div class="kc-modal-body">' +
              banner +
              (num(sale.returnedTotal, 0) > 0 ? '<div class="kc-notice kc-notice-amber"><span><strong>Retours enregistrés :</strong> ' + self.money(sale.returnedTotal) + '. Le ticket est ' + (st === 'refunded' ? 'entièrement remboursé.' : 'partiellement remboursé.') + '</span></div>' : '') +
              '<div class="kc-receipt-wrap">' + this.receiptHtml(sale) + '</div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              (canReturn ? '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.openReturnModal(\'' + esc(sale.id) + '\')">Retourner un article</button>' : '') +
              '<span class="kc-spacer"></span>' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Fermer</button>' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.shareTicket(\'' + esc(sale.id) + '\')">Partager</button>' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.printTicket(\'' + esc(sale.id) + '\')">Imprimer le ticket</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    },

    /* -------------------------------------------------------------------
       Retours
       ------------------------------------------------------------------- */
    openReturnModal: function (saleId) {
      const sale = this.findSale(saleId);
      if (!sale) return;
      if (this.saleStatus(sale) === 'refunded') { this.toast('Ce ticket est déjà entièrement remboursé.', 'info'); return; }
      const draft = {
        saleId: sale.id,
        qty: {},
        reason: '',
        refundMethod: ((sale.payments && sale.payments[0] && sale.payments[0].method) || 'cash')
      };
      (sale.items || []).forEach(function (it, idx) {
        const remaining = round2(num(it.qty, 0) - num(it.returnedQty, 0));
        draft.qty[idx] = remaining > 0 ? remaining : 0;
      });
      this.ui.returnDraft = draft;
      this.renderReturnModal();
    },
    setReturnQty: function (idx, value) {
      if (!this.ui.returnDraft) return;
      const sale = this.findSale(this.ui.returnDraft.saleId);
      if (!sale) return;
      const it = sale.items[idx];
      const max = round2(num(it.qty, 0) - num(it.returnedQty, 0));
      let q = num(value, 0);
      if (q < 0) q = 0;
      if (q > max) q = max;
      this.ui.returnDraft.qty[idx] = q;
      this.updateReturnTotal();
    },
    setReturnField: function (field, value) {
      if (!this.ui.returnDraft) return;
      this.ui.returnDraft[field] = value;
    },
    _returnCalc: function () {
      const draft = this.ui.returnDraft;
      const sale = draft ? this.findSale(draft.saleId) : null;
      if (!sale) return { lines: [], total: 0 };
      let total = 0;
      const lines = [];
      (sale.items || []).forEach(function (it, idx) {
        const q = num(draft.qty[idx], 0);
        if (q <= 0) return;
        const refund = round2(num(it.lineTotal, 0) * (q / Math.max(1, num(it.qty, 0))));
        total = round2(total + refund);
        lines.push({ idx: idx, productId: it.productId || null, name: it.name, qty: q, unitPrice: num(it.price, 0), refund: refund });
      });
      return { lines: lines, total: total };
    },
    updateReturnTotal: function () {
      const el = document.getElementById('kc-return-total');
      if (el) el.textContent = this.money(this._returnCalc().total);
      const btn = document.getElementById('kc-return-confirm-btn');
      if (btn) btn.disabled = this._returnCalc().total <= 0;
    },
    renderReturnModal: function () {
      const draft = this.ui.returnDraft;
      if (!draft) return;
      const sale = this.findSale(draft.saleId);
      if (!sale) return;
      const self = this;
      const rows = (sale.items || []).map(function (it, idx) {
        const remaining = round2(num(it.qty, 0) - num(it.returnedQty, 0));
        if (remaining <= 0) return '';
        const max = round2(num(it.lineTotal, 0) * (remaining / Math.max(1, num(it.qty, 0))));
        return '<tr>' +
          '<td>' + esc(it.name) + '<div class="kc-muted">Vendu ' + esc(it.qty) + (it.returnedQty ? ' · déjà retourné ' + esc(it.returnedQty) : '') + '</div></td>' +
          '<td class="num">' + esc(remaining) + '</td>' +
          '<td class="num" style="width:92px;"><input type="number" class="kc-input" min="0" max="' + esc(remaining) + '" step="1" value="' + esc(draft.qty[idx] != null ? draft.qty[idx] : remaining) + '" data-idx="' + idx + '" onchange="KivoCaisse.setReturnQty(parseInt(this.dataset.idx,10), this.value)" style="text-align:right;padding:0.38rem 0.5rem;"></td>' +
          '<td class="num">' + self.money(max) + '</td>' +
        '</tr>';
      }).join('');
      const methodOpts = METHODS.map(function (m) {
        return '<option value="' + m.id + '"' + (draft.refundMethod === m.id ? ' selected' : '') + '>' + esc(m.label) + '</option>';
      }).join('');
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal wide">' +
            '<div class="kc-modal-head">' +
              '<div><h3 class="kc-modal-title">Retour sur le ticket ' + esc(sale.number) + '</h3>' +
              '<p class="kc-modal-sub">Choisissez les quantités retournées. Le stock est recrédité automatiquement.</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button>' +
            '</div>' +
            '<div class="kc-modal-body">' +
              '<div class="kc-table-wrap"><table class="kc-table"><thead><tr><th>Article</th><th class="num">Restant</th><th class="num">Qté retournée</th><th class="num">Remboursement max</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
              '<div class="kc-form-grid">' +
                '<div class="kc-field"><label>Moyen de remboursement</label><select class="kc-select" onchange="KivoCaisse.setReturnField(\'refundMethod\', this.value)">' + methodOpts + '</select></div>' +
                '<div class="kc-field"><label>Motif (optionnel)</label><input type="text" class="kc-input" value="' + esc(draft.reason) + '" oninput="KivoCaisse.setReturnField(\'reason\', this.value)" placeholder="Produit défectueux, erreur de saisie…"></div>' +
              '</div>' +
              '<div class="kc-change-box"><span>Total à rembourser</span><span class="val" id="kc-return-total">' + this.money(this._returnCalc().total) + '</span></div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.openTicketModal(\'' + esc(sale.id) + '\')">Retour au ticket</button>' +
              '<span class="kc-spacer"></span>' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" id="kc-return-confirm-btn" class="kc-btn kc-btn-primary" onclick="KivoCaisse.confirmReturn()"' + (this._returnCalc().total <= 0 ? ' disabled' : '') + '>Valider le retour</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    },
    confirmReturn: function () {
      const draft = this.ui.returnDraft;
      if (!draft) return;
      const sale = this.findSale(draft.saleId);
      if (!sale) return;
      const calc = this._returnCalc();
      if (!calc.lines.length) { this.toast('Aucun article sélectionné pour le retour.', 'info'); return; }
      const now = nowIso();
      const actor = this.actor();
      const self = this;
      calc.lines.forEach(function (l) {
        const it = sale.items[l.idx];
        if (!it) return;
        it.returnedQty = round2(num(it.returnedQty, 0) + l.qty);
        if (it.productId) {
          const p = self.findProduct(it.productId);
          if (p && p.stockManaged) {
            self.applyStockDelta(p, l.qty, {
              type: 'return',
              qty: l.qty,
              reason: 'Retour ' + sale.number,
              refId: sale.id,
              date: now,
              userName: actor.name
            });
          }
        }
      });
      sale.returnedTotal = round2(num(sale.returnedTotal, 0) + calc.total);
      sale.updatedAt = now;
      const ret = {
        id: uid(),
        number: this.nextReturnNumber(),
        saleId: sale.id,
        saleNumber: sale.number,
        companyId: sale.companyId,
        sessionId: sale.sessionId,
        date: now,
        items: calc.lines.map(function (l) { return { productId: l.productId, name: l.name, qty: l.qty, unitPrice: l.unitPrice, refund: l.refund }; }),
        total: calc.total,
        reason: String(draft.reason || '').trim(),
        refundMethod: draft.refundMethod || 'cash',
        userId: actor.userId || '',
        userName: actor.name || '',
        updatedAt: now
      };
      this.data.returns.unshift(ret);
      this.ui.returnDraft = null;
      this.persist(['sales', 'returns', 'products', 'movements']);
      this.closeModal();
      this.render();
      this.toast('Retour ' + ret.number + ' enregistré (' + this.money(ret.total) + ').', 'success');
      this.openTicketModal(sale.id);
    },

    /* -------------------------------------------------------------------
       Sessions de caisse
       ------------------------------------------------------------------- */
    sessionStats: function (session) {
      const sales = (this.data.sales || []).filter(function (s) { return s.sessionId === session.id; });
      const returns = (this.data.returns || []).filter(function (r) { return r.sessionId === session.id; });
      let gross = 0;
      const byMethod = {};
      METHODS.forEach(function (m) { byMethod[m.id] = { sales: 0, returns: 0, net: 0 }; });
      sales.forEach(function (s) {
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
      Object.keys(byMethod).forEach(function (k) {
        byMethod[k].net = round2(byMethod[k].sales - byMethod[k].returns);
      });
      const cashSales = byMethod.cash ? byMethod.cash.sales : 0;
      const cashReturns = byMethod.cash ? byMethod.cash.returns : 0;
      const expectedCash = round2(num(session.openingFloat, 0) + cashSales - cashReturns);
      return {
        sales: sales,
        returns: returns,
        count: sales.length,
        gross: gross,
        returnsTotal: returnsTotal,
        net: round2(gross - returnsTotal),
        byMethod: byMethod,
        cashSales: cashSales,
        cashReturns: cashReturns,
        expectedCash: expectedCash
      };
    },
    openSessionModal: function () {
      const reg = this.register();
      const est = this.establishment();
      const co = this.company();
      if (!reg) { this.toast('Aucune caisse configurée.', 'warning'); return; }
      const actor = this.actor();
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal" style="width:min(480px,100%);">' +
            '<div class="kc-modal-head">' +
              '<div><h3 class="kc-modal-title">Ouvrir la caisse</h3>' +
              '<p class="kc-modal-sub">' + esc(co.name) + ' · ' + esc(est.name) + ' · ' + esc(reg.name) + '</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button>' +
            '</div>' +
            '<div class="kc-modal-body">' +
              '<div class="kc-notice kc-notice-slate"><span>Caissier : <strong>' + esc(actor.name || 'Caissier') + '</strong>. Indiquez le fond de caisse en espèces présent au démarrage.</span></div>' +
              '<div class="kc-field"><label>Fond de caisse initial (' + esc(this.currency()) + ')</label>' +
                '<input type="number" id="kc-open-float" class="kc-input" min="0" step="1" value="0" style="font-size:1.15rem;font-weight:700;"></div>' +
              '<div class="kc-field"><label>Note d’ouverture (optionnel)</label>' +
                '<input type="text" id="kc-open-note" class="kc-input" placeholder="Ex. remise de caisse, contrôle…"></div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.openSession()">Ouvrir la caisse</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
      setTimeout(function () {
        const el = document.getElementById('kc-open-float');
        if (el) el.focus();
      }, 60);
    },
    openSession: function () {
      if (this.activeSession()) { this.toast('Une session est déjà ouverte sur cette caisse.', 'info'); return; }
      const reg = this.register();
      const est = this.establishment();
      const co = this.company();
      const actor = this.actor();
      const floatEl = document.getElementById('kc-open-float');
      const noteEl = document.getElementById('kc-open-note');
      const openingFloat = Math.max(0, num(floatEl ? floatEl.value : 0, 0));
      const now = nowIso();
      const session = {
        id: uid(),
        companyId: co.id,
        establishmentId: est.id,
        registerId: reg.id,
        userId: actor.userId || '',
        userName: actor.name || 'Caissier',
        openedAt: now,
        closedAt: null,
        openingFloat: openingFloat,
        openingNote: String((noteEl && noteEl.value) || '').trim(),
        closingCash: null,
        expectedCash: null,
        difference: null,
        grossSales: null,
        returnsTotal: null,
        salesCount: null,
        status: 'open',
        note: '',
        updatedAt: now
      };
      this.data.sessions.unshift(session);
      this.persist(['sessions']);
      this.closeModal();
      this.ui.tab = 'pos';
      this.render();
      this.toast('Caisse ouverte — fond de caisse ' + this.money(openingFloat) + '.', 'success');
    },
    closeSessionModal: function () {
      const session = this.activeSession();
      if (!session) { this.openSessionModal(); return; }
      const stats = this.sessionStats(session);
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal" style="width:min(500px,100%);">' +
            '<div class="kc-modal-head">' +
              '<div><h3 class="kc-modal-title">Clôturer la caisse</h3>' +
              '<p class="kc-modal-sub">' + esc(session.userName) + ' · ouverte le ' + esc(fmtDateTime(session.openedAt)) + '</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button>' +
            '</div>' +
            '<div class="kc-modal-body">' +
              '<div class="kc-kpi-grid">' +
                '<div class="kc-kpi"><div class="kc-kpi-label">Ventes</div><div class="kc-kpi-value">' + esc(this.money(stats.gross)) + '</div><div class="kc-kpi-sub">' + stats.count + ' ticket(s)</div></div>' +
                '<div class="kc-kpi"><div class="kc-kpi-label">Espèces attendues</div><div class="kc-kpi-value green">' + esc(this.money(stats.expectedCash)) + '</div><div class="kc-kpi-sub">Fond ' + esc(this.money(session.openingFloat)) + ' + ventes espèces − retours</div></div>' +
              '</div>' +
              '<div class="kc-field"><label>Espèces comptées en caisse (' + esc(this.currency()) + ')</label>' +
                '<input type="number" id="kc-close-counted" class="kc-input" min="0" step="1" value="' + esc(stats.expectedCash) + '" oninput="KivoCaisse.updateCloseDiff()" style="font-size:1.15rem;font-weight:700;"></div>' +
              '<div class="kc-change-box" id="kc-close-diff"><span>Écart de caisse</span><span class="val">' + esc(this.money(0)) + '</span></div>' +
              '<div class="kc-field"><label>Note de clôture (optionnel)</label>' +
                '<input type="text" id="kc-close-note" class="kc-input" placeholder="Ex. écart expliqué, incident…"></div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.closeSession()">Clôturer et voir le rapport Z</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
      this._closeExpected = stats.expectedCash;
      this.updateCloseDiff();
      setTimeout(function () {
        const el = document.getElementById('kc-close-counted');
        if (el) { el.focus(); el.select(); }
      }, 60);
    },
    updateCloseDiff: function () {
      const el = document.getElementById('kc-close-diff');
      const input = document.getElementById('kc-close-counted');
      if (!el || !input) return;
      const diff = round2(num(input.value, 0) - num(this._closeExpected, 0));
      el.classList.toggle('short', diff < 0);
      el.innerHTML = '<span>Écart de caisse</span><span class="val">' + (diff > 0 ? '+' : '') + this.money(diff) + '</span>';
      const valEl = el.querySelector('.val');
      if (valEl) valEl.style.color = diff < 0 ? '#DC2626' : (diff > 0 ? '#B45309' : '#059669');
    },
    closeSession: function () {
      const session = this.activeSession();
      if (!session) return;
      const stats = this.sessionStats(session);
      const countedEl = document.getElementById('kc-close-counted');
      const noteEl = document.getElementById('kc-close-note');
      const counted = Math.max(0, num(countedEl ? countedEl.value : stats.expectedCash, stats.expectedCash));
      const now = nowIso();
      session.status = 'closed';
      session.closedAt = now;
      session.closingCash = round2(counted);
      session.expectedCash = stats.expectedCash;
      session.difference = round2(counted - stats.expectedCash);
      session.grossSales = stats.gross;
      session.returnsTotal = stats.returnsTotal;
      session.salesCount = stats.count;
      session.note = String((noteEl && noteEl.value) || '').trim();
      session.updatedAt = now;
      this.persist(['sessions']);
      this.closeModal();
      this.ui.tab = 'sessions';
      this.render();
      this.toast('Caisse clôturée. Écart : ' + (session.difference > 0 ? '+' : '') + this.money(session.difference) + '.', Math.abs(session.difference) > 0.5 ? 'warning' : 'success');
      this.openZReport(session.id);
    },
    zReportHtml: function (session) {
      const co = this.data.companies.find(function (c) { return c.id === session.companyId; }) || this.company();
      const est = this.data.establishments.find(function (e) { return e.id === session.establishmentId; });
      const reg = this.data.registers.find(function (r) { return r.id === session.registerId; });
      const stats = this.sessionStats(session);
      const closed = session.status === 'closed';
      const expected = closed ? num(session.expectedCash, 0) : stats.expectedCash;
      const counted = closed ? num(session.closingCash, 0) : null;
      const diff = closed ? num(session.difference, 0) : null;
      const gross = closed ? num(session.grossSales, 0) : stats.gross;
      const returnsTotal = closed ? num(session.returnsTotal, 0) : stats.returnsTotal;
      const count = closed ? num(session.salesCount, 0) : stats.count;
      let methodRows = '';
      Object.keys(stats.byMethod).forEach(function (k) {
        const m = stats.byMethod[k];
        if (!m.sales && !m.returns) return;
        methodRows += '<tr><td>' + esc(methodLabel(k)) + '</td><td class="r">' + esc(Math.round(m.sales).toLocaleString('fr-FR')) + '</td><td class="r">' + esc(Math.round(m.returns).toLocaleString('fr-FR')) + '</td><td class="r">' + esc(Math.round(m.net).toLocaleString('fr-FR')) + '</td></tr>';
      });
      return '<div class="kc-receipt">' +
        '<div class="kc-receipt-center kc-receipt-bold kc-receipt-lg">' + esc((this.data.settings.receiptHeader || (co && co.name) || 'KIVO')) + '</div>' +
        '<div class="kc-receipt-center kc-receipt-bold">RAPPORT Z — CLÔTURE DE CAISSE</div>' +
        '<hr class="kc-receipt-sep">' +
        '<div class="kc-receipt-sm">' + esc((est && est.name) || '') + ' · ' + esc((reg && reg.name) || '') + '</div>' +
        '<div class="kc-receipt-sm">Caissier : ' + esc(session.userName || '—') + '</div>' +
        '<div class="kc-receipt-sm">Ouverture : ' + esc(fmtDateTime(session.openedAt)) + '</div>' +
        '<div class="kc-receipt-sm">Clôture : ' + esc(closed ? fmtDateTime(session.closedAt) : '—') + '</div>' +
        '<hr class="kc-receipt-sep">' +
        '<div>Nombre de tickets : <strong>' + esc(count) + '</strong></div>' +
        '<div>Ventes brutes : <strong>' + esc(this._amountPlain(gross)) + '</strong></div>' +
        '<div>Retours : <strong>' + (returnsTotal > 0 ? '-' : '') + esc(this._amountPlain(returnsTotal)) + '</strong></div>' +
        '<div>Ventes nettes : <strong>' + esc(this._amountPlain(round2(gross - returnsTotal))) + '</strong></div>' +
        '<hr class="kc-receipt-sep">' +
        '<table class="kc-receipt-table"><thead><tr><th>Paiement</th><th class="r">Ventes</th><th class="r">Retours</th><th class="r">Net</th></tr></thead><tbody>' + methodRows + '</tbody></table>' +
        '<hr class="kc-receipt-sep">' +
        '<table class="kc-receipt-totals">' +
          '<tr><td>Fond de caisse</td><td class="r">' + esc(cleanInt(session.openingFloat).toLocaleString('fr-FR')) + '</td></tr>' +
          '<tr><td>Espèces encaissées</td><td class="r">' + esc(cleanInt(stats.cashSales).toLocaleString('fr-FR')) + '</td></tr>' +
          '<tr><td>Espèces remboursées</td><td class="r">' + (stats.cashReturns > 0 ? '-' : '') + esc(cleanInt(stats.cashReturns).toLocaleString('fr-FR')) + '</td></tr>' +
          (stats.expensesTotal > 0 ? '<tr><td>Dépenses de caisse</td><td class="r">-' + esc(cleanInt(stats.expensesTotal).toLocaleString('fr-FR')) + '</td></tr>' : '') +
          '<tr class="grand"><td>Espèces attendues</td><td class="r">' + esc(cleanInt(expected).toLocaleString('fr-FR')) + '</td></tr>' +
          (closed ? '<tr><td>Espèces comptées</td><td class="r">' + esc(cleanInt(counted).toLocaleString('fr-FR')) + '</td></tr>' : '') +
          (closed ? '<tr><td>Écart</td><td class="r">' + (cleanInt(diff) > 0 ? '+' : '') + esc(cleanInt(diff).toLocaleString('fr-FR')) + '</td></tr>' : '') +
        '</table>' +
        (session.note ? '<div class="kc-receipt-sm">Note : ' + esc(session.note) + '</div>' : '') +
        '<div class="kc-receipt-footer">' + esc(this.data.settings.receiptFooter || '') + '</div>' +
      '</div>';
    },
    openZReport: function (sessionId) {
      const session = (this.data.sessions || []).find(function (s) { return s.id === sessionId; });
      if (!session) return;
      const closed = session.status === 'closed';
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal wide">' +
            '<div class="kc-modal-head">' +
              '<div><h3 class="kc-modal-title">Rapport Z</h3>' +
              '<p class="kc-modal-sub">' + esc(session.userName || '') + ' · ' + (closed ? 'clôturée le ' + esc(fmtDateTime(session.closedAt)) : 'session en cours') + '</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button>' +
            '</div>' +
            '<div class="kc-modal-body"><div class="kc-receipt-wrap">' + this.zReportHtml(session) + '</div></div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Fermer</button>' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.printZReport(\'' + esc(session.id) + '\')">Imprimer le rapport Z</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    },
    printZReport: function (sessionId) {
      const session = (this.data.sessions || []).find(function (s) { return s.id === sessionId; });
      if (!session) return;
      this.printHtml(this.zReportHtml(session));
    }
  };
})();
