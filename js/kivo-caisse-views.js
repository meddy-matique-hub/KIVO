/* ==========================================================================
   KIVO CAISSE — Vues : coquille, vente (POS), tickets, produits, stock
   ========================================================================== */
(function () {
  'use strict';
  const KC = window.KivoCaisse;
  if (!KC) return;
  const esc = KC._esc, uid = KC._uid, num = KC._num, round2 = KC._round2;

  const ICONS = {
    pos: '<path d="M3 3h18v5H3z"/><path d="M5 8v12h14V8"/><path d="M9 12h6"/>',
    tickets: '<path d="M4 5h16v14H4z"/><path d="M8 9h8"/><path d="M8 13h5"/>',
    products: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
    stock: '<path d="M3 7h18v13H3z"/><path d="M3 7l3-4h12l3 4"/><path d="M9 12h6"/>',
    sessions: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    reports: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01A1.65 1.65 0 0 0 9 3.09V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    barcode: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="7" y1="8" x2="7" y2="16"/><line x1="11" y1="8" x2="11" y2="16"/><line x1="15" y1="8" x2="15" y2="16"/><line x1="17" y1="8" x2="17" y2="16"/>',
    printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    payCard: '<rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>'
  };
  const CAT_PALETTE = ['#F59E0B', '#3B82F6', '#10B981', '#8B5CF6', '#EC4899', '#14B8A6', '#92400E', '#6366F1'];
  function catColor(name) {
    const s = String(name || '').trim().toLowerCase();
    if (!s) return '#94A3B8';
    let h = 0;
    for (let i = 0; i < s.length; i++) h = ((h * 31) + s.charCodeAt(i)) >>> 0;
    return CAT_PALETTE[h % CAT_PALETTE.length];
  }
  function icon(path, size) {
    return '<svg width="' + (size || 16) + '" height="' + (size || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
  }

  Object.assign(KC, {
    /* -------------------------------------------------------------------
       Rendu principal
       ------------------------------------------------------------------- */
    render: function () {
      const root = document.getElementById('kivo-caisse-root');
      if (!root || !this.data) return;
      this.ensureContext();
      if (this.ui.tab === 'settings' && this.isMember()) this.ui.tab = 'pos';
      let content = '';
      try {
        switch (this.ui.tab) {
          case 'pos': content = this.posHtml(); break;
          case 'tickets': content = this.ticketsHtml(); break;
          case 'products': content = this.productsHtml(); break;
          case 'stock': content = this.stockHtml(); break;
          case 'sessions': content = this.sessionsHtml(); break;
          case 'reports': content = this.reportsHtml(); break;
          case 'settings': content = this.settingsHtml(); break;
          default: content = this.posHtml();
        }
      } catch (e) {
        console.error('[KivoCaisse] render error', e);
        content = '<div class="kc-notice kc-notice-amber"><span>Erreur d’affichage de la caisse. Rechargez la page.</span></div>';
      }
      root.innerHTML = this.topbarHtml() + this.tabsHtml() + '<div class="kc-tab-content">' + content + '</div>';
      if (typeof this._updatePrinterUi === 'function') this._updatePrinterUi();
    },
    topbarHtml: function () {
      const co = this.company();
      const est = this.establishment();
      const reg = this.register();
      const session = this.activeSession();
      const s = (this.data && this.data.settings) || {};
      const actorName = (session && session.userName) || (this.actor() && this.actor().name) || 'Caissier';

      // Combinaison Établissement - Caisse pour garder le header compact et fonctionnel
      const allCoEsts = this.establishments();
      const comboOpts = [];
      allCoEsts.forEach(function (e) {
        KC.registersOf(e.id).forEach(function (r) {
          const selected = (e.id === (est && est.id) && r.id === (reg && reg.id)) ? ' selected' : '';
          comboOpts.push('<option value="' + esc(e.id + '::' + r.id) + '"' + selected + '>' + esc(e.name + ' - ' + r.name) + '</option>');
        });
      });

      const scannerConnected = this._scannerListening !== false || !!this._camStream;
      const printerConnected = !!(
        (this._bt && this._bt.characteristic) ||
        (window.KivoNativePrinter && typeof window.KivoNativePrinter.isAvailable === 'function' && window.KivoNativePrinter.isAvailable()) ||
        (s.printerMode === 'desktop_tcp' && s.printerHost) ||
        (s.printerMode === 'usb_bridge' && this._usbBridgeOnline)
      );
      const isOnlineNet = (typeof navigator === 'undefined' || navigator.onLine !== false) ||
        this._mode === 'lan_server' ||
        (this._mode === 'lan_client' && !!this._lanSse);

      const now = new Date();
      const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');

      const showMultiCtx = this.ui.tab !== 'pos' || this.companies().length > 1;
      const coOpts = this.companies().map(function (c) {
        return '<option value="' + esc(c.id) + '"' + (c.id === co.id ? ' selected' : '') + '>' + esc(c.name) + '</option>';
      }).join('');
      const estOpts = allCoEsts.map(function (e) {
        return '<option value="' + esc(e.id) + '"' + (e.id === est.id ? ' selected' : '') + '>' + esc(e.name) + '</option>';
      }).join('');
      const regOpts = this.registers().map(function (r) {
        return '<option value="' + esc(r.id) + '"' + (r.id === reg.id ? ' selected' : '') + '>' + esc(r.name) + '</option>';
      }).join('');

      return '<header class="kc-topbar">' +
        '<div class="kc-topbar-main">' +
          '<div class="kc-brand-compact">' +
            '<div class="kc-brand-logo-sm">' + icon(ICONS.pos, 18) + '</div>' +
            '<div class="kc-brand-wordmark"><span>KIVO</span><small>CAISSE</small></div>' +
          '</div>' +
          '<div class="kc-reg-picker">' +
            '<select class="kc-reg-select" aria-label="Sélectionner la caisse" onchange="KivoCaisse.setCompanyRegisterCombo(this.value)">' + comboOpts.join('') + '</select>' +
          '</div>' +
          '<div class="kc-cashier-chip" title="Caissier actif"><span>Caissier :</span> <strong>' + esc(actorName) + '</strong></div>' +
          '<div class="kc-top-search">' +
            '<svg class="kc-top-search-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
            '<input type="text" id="kc-pos-search" class="kc-top-search-input" placeholder="Scanner ou rechercher un produit (F1)…" value="' + esc(this.ui.search) + '" oninput="KivoCaisse.setSearch(this.value)" onkeydown="if(event.key===\'Enter\'){event.preventDefault();KivoCaisse.scanLookup(this.value);}" autocomplete="off">' +
            '<button type="button" class="kc-top-cam-btn" onclick="KivoCaisse.openCameraScanner()" title="Scanner avec la caméra" aria-label="Scanner avec la caméra">' + icon(ICONS.camera, 16) + '</button>' +
          '</div>' +
          '<div class="kc-top-tools">' +
            '<button type="button" id="kc-btn-scanner-hw" class="kc-hw-btn" onclick="KivoCaisse.openScannerModal()" title="Configurer / tester la douchette ou la caméra">' +
              icon(ICONS.barcode, 15) + '<span>Scanner</span><i class="kc-hw-dot ' + (scannerConnected ? 'on' : 'off') + '"></i>' +
            '</button>' +
            '<button type="button" id="kc-btn-printer-hw" class="kc-hw-btn" onclick="KivoCaisse.openPrinterModal()" title="Configurer l’imprimante de tickets et d’étiquettes">' +
              icon(ICONS.printer, 15) + '<span>Imprimante</span><i class="kc-hw-dot ' + (printerConnected ? 'on' : 'off') + '"></i>' +
            '</button>' +
            '<span id="kc-net-pill" class="kc-net-pill ' + (isOnlineNet ? 'online' : 'offline') + '" title="Statut réseau en direct"><i class="kc-net-dot"></i><span>' + (isOnlineNet ? 'En ligne' : 'Hors ligne') + '</span></span>' +
            '<span id="kc-topbar-clock" class="kc-clock">' + esc(hhmm) + '</span>' +
            '<span class="kc-mode-slot"></span>' +
            (session
              ? '<button type="button" class="kc-btn kc-btn-on-dark kc-btn-sm" onclick="KivoCaisse.closeSessionModal()" title="Clôturer la session">Clôturer</button>'
              : '<button type="button" class="kc-btn kc-btn-primary kc-btn-sm" onclick="KivoCaisse.openSessionModal()">Ouvrir</button>') +
          '</div>' +
        '</div>' +
        (showMultiCtx
          ? '<div class="kc-context-row kc-context-row-compact">' +
              '<div class="kc-context-field"><label>Entreprise</label><div class="kc-context-inline"><select class="kc-context-select" onchange="KivoCaisse.setCompany(this.value)">' + coOpts + '</select>' +
                (this.isMember() ? '' : '<button type="button" class="kc-icon-add" title="Nouvelle entreprise" aria-label="Nouvelle entreprise" onclick="KivoCaisse.openCompanyModal()">+</button>') + '</div></div>' +
              '<div class="kc-context-field"><label>Établissement</label><div class="kc-context-inline"><select class="kc-context-select" onchange="KivoCaisse.setEstablishment(this.value)">' + estOpts + '</select>' +
                (this.isMember() ? '' : '<button type="button" class="kc-icon-add" title="Nouvel établissement" aria-label="Nouvel établissement" onclick="KivoCaisse.openEstablishmentModal()">+</button>') + '</div></div>' +
              '<div class="kc-context-field"><label>Caisse</label><div class="kc-context-inline"><select class="kc-context-select" onchange="KivoCaisse.setRegister(this.value)">' + regOpts + '</select>' +
                (this.isMember() ? '' : '<button type="button" class="kc-icon-add" title="Nouvelle caisse" aria-label="Nouvelle caisse" onclick="KivoCaisse.openRegisterModal()">+</button>') + '</div></div>' +
            '</div>'
          : '') +
      '</header>';
    },
    tabsHtml: function () {
      const co = this.company();
      const salesCount = (this.data.sales || []).filter(function (s) { return s.companyId === (co && co.id); }).length;
      const tabs = [
        { id: 'pos', label: 'Vente', icon: ICONS.pos },
        { id: 'tickets', label: 'Tickets', icon: ICONS.tickets, count: salesCount },
        { id: 'products', label: 'Produits', icon: ICONS.products, count: this.products().length },
        { id: 'stock', label: 'Stock', icon: ICONS.stock },
        { id: 'sessions', label: 'Sessions', icon: ICONS.sessions },
        { id: 'reports', label: 'Rapports', icon: ICONS.reports }
      ];
      if (!this.isMember()) tabs.push({ id: 'settings', label: 'Réglages', icon: ICONS.settings });
      return '<nav class="kc-tabs" aria-label="Navigation caisse">' + tabs.map(function (t) {
        return '<button type="button" class="kc-tab' + (KC.ui.tab === t.id ? ' active' : '') + '" onclick="KivoCaisse.onTab(\'' + t.id + '\')">' +
          icon(t.icon, 15) + '<span>' + t.label + '</span>' +
          (t.count != null ? '<span class="kc-tab-count">' + t.count + '</span>' : '') +
        '</button>';
      }).join('') + '</nav>';
    },
    onTab: function (tab) {
      this.ui.tab = tab;
      this.render();
    },
    setCompany: function (id) {
      if (!id || id === this.data.activeCompanyId) return;
      this.data.activeCompanyId = id;
      this.data.activeEstablishmentId = '';
      this.data.activeRegisterId = '';
      this.ensureContext();
      this.ui.cart = [];
      this.ui.cartDiscountPct = 0;
      this.ui.category = 'all';
      this._saveLocal();
      this.render();
    },
    setEstablishment: function (id) {
      if (!id || id === this.data.activeEstablishmentId) return;
      this.data.activeEstablishmentId = id;
      this.data.activeRegisterId = '';
      this.ensureContext();
      this.ui.cart = [];
      this.ui.cartDiscountPct = 0;
      this._saveLocal();
      this.render();
    },
    setRegister: function (id) {
      if (!id || id === this.data.activeRegisterId) return;
      this.data.activeRegisterId = id;
      this.ensureContext();
      this.ui.cart = [];
      this.ui.cartDiscountPct = 0;
      this._saveLocal();
      this.render();
    },

    setCompanyRegisterCombo: function (val) {
      const parts = String(val || '').split('::');
      if (parts.length !== 2) return;
      this.data.activeEstablishmentId = parts[0];
      this.data.activeRegisterId = parts[1];
      this.ensureContext();
      this.ui.cart = [];
      this.ui.cartDiscountPct = 0;
      this._saveLocal();
      this.render();
    },

    /* -------------------------------------------------------------------
       VUE VENTE (POS)
       ------------------------------------------------------------------- */
    posHtml: function () {
      const session = this.activeSession();
      const reg = this.register();
      if (!session) {
        return '<div class="kc-card kc-card-pad">' +
          '<div class="kc-empty" style="padding:2.6rem 1rem;">' +
            '<div style="width:58px;height:58px;border-radius:16px;background:#ECFDF5;color:#059669;display:flex;align-items:center;justify-content:center;">' + icon(ICONS.pos, 28) + '</div>' +
            '<strong>Caisse fermée</strong>' +
            '<span>Ouvrez une session sur <strong>' + esc(reg ? reg.name : 'la caisse') + '</strong> pour commencer à encaisser.<br>Le fond de caisse est demandé à l’ouverture.</span>' +
            '<button type="button" class="kc-btn kc-btn-primary kc-btn-big" style="margin-top:0.55rem;" onclick="KivoCaisse.openSessionModal()">Ouvrir la caisse</button>' +
          '</div>' +
        '</div>';
      }
      const chips = [{ id: 'all', label: 'Tous les articles' }].concat(this.categories().map(function (c) { return { id: c, label: c }; }));
      const chipsHtml = chips.map(function (c) {
        return '<button type="button" class="kc-chip' + (this.ui.category === c.id ? ' active' : '') + '" data-cat="' + esc(c.id) + '" onclick="KivoCaisse.setCategory(this.getAttribute(\'data-cat\'))">' + esc(c.label) + '</button>';
      }.bind(this)).join('');
      const heldCount = (this.data.heldSales || []).filter(function (h) { return h.companyId === (KC.company() && KC.company().id); }).length;
      const none = !this.activeProducts().length;
      return '<div class="kc-pos">' +
        '<div class="kc-pos-left">' +
          '<div class="kc-pos-catbar">' +
            '<div class="kc-chips">' + chipsHtml + '</div>' +
            '<div class="kc-pos-quick">' +
              (heldCount > 0 ? '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openHeldSalesModal()">En attente (' + heldCount + ')</button>' : '') +
              '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openCustomItemModal()">+ Article libre</button>' +
              '<button type="button" class="kc-btn kc-btn-light kc-btn-sm kc-mobile-cart-btn" onclick="KivoCaisse.scrollToCart()">Panier (' + this.ui.cart.length + ')</button>' +
            '</div>' +
          '</div>' +
          (none
            ? '<div class="kc-card kc-card-pad"><div class="kc-empty"><strong>Aucun produit dans cette entreprise</strong>' +
              '<span>Ajoutez vos produits, importez un fichier CSV/Excel ou récupérez votre catalogue Facturation.</span>' +
              '<div class="kc-row" style="justify-content:center;margin-top:0.5rem;flex-wrap:wrap;">' +
                '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.openProductModal()">+ Nouveau produit</button>' +
                '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.openImportModal()">Importer CSV / Excel</button>' +
                '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.importCatalogProducts()">Importer le catalogue Facturation</button>' +
              '</div></div></div>'
            : '<div class="kc-prod-grid" id="kc-pos-grid">' + this.gridHtml() + '</div>') +
        '</div>' +
        '<aside class="kc-card kc-cart" id="kc-cart-panel">' + this.cartHtml() + '</aside>' +
      '</div>';
    },
    setSearch: function (v) {
      this.ui.search = String(v || '');
      const grid = document.getElementById('kc-pos-grid');
      if (grid) grid.innerHTML = this.gridHtml();
    },
    scanLookup: function (code) {
      code = String(code || '').trim();
      if (!code) return;
      const s = code.toLowerCase();
      const p = this.activeProducts().find(function (x) {
        return String(x.barcode || '').toLowerCase() === s || String(x.sku || '').toLowerCase() === s;
      });
      if (!p) {
        this.toast('Aucun produit avec le code « ' + code + ' ».', 'warning');
        return;
      }
      if (p.stockManaged && num(p.stock, 0) <= 0) {
        this.toast('« ' + p.name + ' » est en rupture de stock.', 'warning');
        return;
      }
      this.ui.search = '';
      const input = document.getElementById('kc-pos-search');
      if (input) input.value = '';
      this.addToCart(p.id);
    },
    setCategory: function (cat) {
      this.ui.category = cat || 'all';
      document.querySelectorAll('.kc-chip').forEach(function (el) {
        el.classList.toggle('active', el.getAttribute('data-cat') === KC.ui.category);
      });
      const grid = document.getElementById('kc-pos-grid');
      if (grid) grid.innerHTML = this.gridHtml();
    },
    scrollToCart: function () {
      const cart = document.getElementById('kc-cart-panel');
      if (cart) cart.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    gridHtml: function () {
      const q = (this.ui.search || '').trim().toLowerCase();
      const cat = this.ui.category || 'all';
      const list = this.activeProducts().filter(function (p) {
        if (cat !== 'all' && (p.category || '') !== cat) return false;
        if (!q) return true;
        return [p.name, p.sku, p.barcode, p.category].some(function (v) {
          return String(v || '').toLowerCase().indexOf(q) >= 0;
        });
      }).sort(function (a, b) {
        const ac = a.category || '', bc = b.category || '';
        if (ac !== bc) return ac.localeCompare(bc);
        return String(a.name || '').localeCompare(String(b.name || ''));
      });
      if (!list.length) {
        return '<div class="kc-empty" style="grid-column:1/-1;padding:2rem 1rem;"><strong>Aucun produit trouvé</strong><span>Modifiez la recherche ou la catégorie.</span></div>';
      }
      return list.map(function (p) {
        const managed = !!p.stockManaged;
        const stock = num(p.stock, 0);
        const out = managed && stock <= 0;
        const alert = num(p.stockAlert, num(KC.data.settings.lowStockThreshold, 5));
        const low = managed && stock > 0 && stock <= alert;
        const accentCol = catColor(p.category || p.name);
        const stockText = managed
          ? (out ? 'Rupture (0)' : 'En stock (' + stock + ')')
          : 'Disponible';
        const stockCls = out ? 'out' : (low ? 'low' : 'ok');
        const thumbHtml = p.imageUrl
          ? '<img src="' + esc(p.imageUrl) + '" alt="" loading="lazy">'
          : icon(ICONS.products, 20);
        return '<button type="button" class="kc-prod-card' + (out ? ' disabled' : '') + '" style="border-left-color:' + esc(accentCol) + ';" onclick="KivoCaisse.addToCart(\'' + esc(p.id) + '\')" title="' + esc(p.name) + '">' +
          '<div class="kc-prod-thumb">' + thumbHtml + '</div>' +
          '<div class="kc-prod-body">' +
            '<span class="kc-prod-cat">' + esc(p.category || 'ARTICLE') + '</span>' +
            '<span class="kc-prod-name">' + esc(p.name) + '</span>' +
            '<span class="kc-prod-price">' + esc(KC.money(p.price)) + '</span>' +
            '<span class="kc-prod-stock-line ' + stockCls + '"><i class="kc-prod-dot"></i><span>' + esc(stockText) + '</span></span>' +
          '</div>' +
        '</button>';
      }).join('');
    },
    cartHtml: function () {
      const totals = this.cartCalc();
      const s = (this.data && this.data.settings) || {};
      const lines = totals.lines.length
        ? totals.lines.map(function (l) {
            return '<div class="kc-cart-line">' +
              '<div class="kc-cart-line-row">' +
                '<div class="kc-cart-line-info">' +
                  '<div class="kc-cart-line-name">' + esc(l.name) + '</div>' +
                  '<div class="kc-cart-line-unit">' + esc(l.qty) + ' × ' + esc(KC.money(l.price)) + '</div>' +
                '</div>' +
                '<div class="kc-cart-line-right">' +
                  '<div class="kc-qty">' +
                    '<button type="button" onclick="KivoCaisse.cartDec(\'' + esc(l.key) + '\')" aria-label="Diminuer">−</button>' +
                    '<input type="number" min="0" step="1" value="' + esc(l.qty) + '" onchange="KivoCaisse.changeQty(\'' + esc(l.key) + '\', this.value)" aria-label="Quantité">' +
                    '<button type="button" onclick="KivoCaisse.cartInc(\'' + esc(l.key) + '\')" aria-label="Augmenter">+</button>' +
                  '</div>' +
                  '<div class="kc-cart-line-total">' + esc(KC.money(l.lineTotal)) + '</div>' +
                '</div>' +
              '</div>' +
            '</div>';
          }).join('')
        : '<div class="kc-cart-empty">' +
            '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>' +
            '<span>Panier vide<br>Cliquez sur un produit ou scannez un code-barres.</span>' +
          '</div>';
      const discountAmt = num(totals.discount, 0);
      const discountDisplay = discountAmt > 0 ? '−' + esc(KC.money(discountAmt)) : esc(KC.money(0));
      const taxRate = num(s.defaultTaxRate, 0);
      const taxLabel = 'Taxes (TVA ' + (taxRate > 0 ? taxRate + '% ' : '') + (s.taxIncluded !== false ? 'incl.' : 'excl.') + ')';
      return '<div class="kc-cart-head">' +
          '<h3 class="kc-cart-head-title">' +
            '<span>Panier</span> <span style="font-weight:600;color:rgba(255,255,255,0.88);">(' + (totals.count || 0) + ' article' + ((totals.count || 0) > 1 ? 's' : '') + ')</span>' +
          '</h3>' +
          '<button type="button" class="kc-cart-clear-btn" onclick="KivoCaisse.clearCart()"' + (totals.lines.length ? '' : ' disabled') + ' title="Vider le panier">' +
            icon(ICONS.trash, 14) + '<span>Vider</span>' +
          '</button>' +
        '</div>' +
        '<div class="kc-cart-body">' + lines + '</div>' +
        '<div class="kc-cart-foot">' +
          '<div class="kc-sum-row"><span>Sous-total</span><span class="kc-sum-val">' + esc(KC.money(totals.subtotal)) + '</span></div>' +
          '<div class="kc-sum-row"><span>Remise' + (totals.discountPct > 0 ? ' (' + esc(totals.discountPct) + '%)' : ' / Réduction') + '</span><span class="kc-sum-val">' + discountDisplay + '</span></div>' +
          '<div class="kc-sum-row"><span>' + esc(taxLabel) + '</span><span class="kc-sum-val">' + esc(KC.money(totals.tax)) + '</span></div>' +
          '<div class="kc-sum-row total"><span>Total à payer</span><span class="kc-sum-val">' + esc(KC.money(totals.total)) + '</span></div>' +
          '<button type="button" class="kc-btn kc-btn-primary kc-btn-big kc-btn-block" onclick="KivoCaisse.openPayment()"' + (totals.lines.length ? '' : ' disabled') + '>' +
            icon(ICONS.payCard, 18) + '<span>Encaisser ' + esc(KC.money(totals.total)) + '</span>' +
          '</button>' +
          '<div class="kc-cart-actions-3">' +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.holdCurrentCart()"' + (totals.lines.length ? '' : ' disabled') + '>Mettre en attente</button>' +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openLastTicketOrModal()">Ticket / Reçu</button>' +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openDiscountModal()">Remise</button>' +
          '</div>' +
        '</div>';
    },
    updatePos: function () {
      if (this.ui.tab !== 'pos') { if (this.ui.tab === 'tickets' || this.ui.tab === 'products' || this.ui.tab === 'stock') this.render(); return; }
      const grid = document.getElementById('kc-pos-grid');
      if (grid) grid.innerHTML = this.gridHtml();
      const cart = document.getElementById('kc-cart-panel');
      if (cart) cart.innerHTML = this.cartHtml();
    },
    openCustomItemModal: function () {
      if (!this.activeSession()) { this.toast('Ouvrez d’abord la caisse (session).', 'warning'); return; }
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal" style="width:min(460px,100%);">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">Article libre</h3><p class="kc-modal-sub">Vente sans fiche produit (prestation, article divers…)</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button></div>' +
            '<div class="kc-modal-body">' +
              '<div class="kc-field"><label>Désignation</label><input type="text" id="kc-custom-name" class="kc-input" placeholder="Ex. Sac plastique, prestation…"></div>' +
              '<div class="kc-form-grid">' +
                '<div class="kc-field"><label>Prix unitaire (' + esc(this.currency()) + ')</label><input type="number" id="kc-custom-price" class="kc-input" min="0" step="1" value="0"></div>' +
                '<div class="kc-field"><label>Quantité</label><input type="number" id="kc-custom-qty" class="kc-input" min="0.01" step="1" value="1"></div>' +
              '</div>' +
              '<div class="kc-field"><label>TVA (%)</label><input type="number" id="kc-custom-tax" class="kc-input" min="0" step="0.5" value="' + esc(num(this.data.settings.defaultTaxRate, 0)) + '"></div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.saveCustomItem()">Ajouter au panier</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
      setTimeout(function () { const el = document.getElementById('kc-custom-name'); if (el) el.focus(); }, 60);
    },
    saveCustomItem: function () {
      const nameEl = document.getElementById('kc-custom-name');
      const priceEl = document.getElementById('kc-custom-price');
      const qtyEl = document.getElementById('kc-custom-qty');
      const taxEl = document.getElementById('kc-custom-tax');
      const name = String((nameEl && nameEl.value) || '').trim();
      const price = Math.max(0, num(priceEl ? priceEl.value : 0, 0));
      const qty = Math.max(0.01, num(qtyEl ? qtyEl.value : 1, 1));
      const taxRate = Math.max(0, num(taxEl ? taxEl.value : 0, 0));
      if (!name) { this.toast('Indiquez une désignation.', 'warning'); return; }
      this.ui.cart.push({ key: uid(), productId: null, name: name, price: round2(price), qty: qty, taxRate: taxRate, stockManaged: false, unit: 'unité' });
      this.closeModal();
      this.updatePos();
    },

    /* -------------------------------------------------------------------
       Modale de paiement
       ------------------------------------------------------------------- */
    renderPaymentModal: function () {
      const totals = this.cartCalc();
      const pay = this.ui.payment;
      if (!pay) return;
      const methodsHtml = this.METHODS.map(function (m) {
        return '<button type="button" class="kc-method' + (pay.method === m.id ? ' active' : '') + '" onclick="KivoCaisse.setPaymentMethod(\'' + m.id + '\')">' +
          '<span style="font-size:0.95rem;">' + esc(m.label) + '</span></button>';
      }).join('');
      const isCash = pay.method === 'cash';
      const quick = isCash
        ? '<div class="kc-field"><label>Montant reçu</label>' +
            '<input type="number" id="kc-pay-received" class="kc-input" min="0" step="1" value="' + esc(pay.received) + '" oninput="KivoCaisse.setPaymentField(\'received\', this.value)" style="font-size:1.25rem;font-weight:800;text-align:right;">' +
            '<div class="kc-quick-amounts" style="margin-top:0.35rem;">' +
              '<button type="button" data-amt="exact" onclick="KivoCaisse.setReceivedQuick(this.dataset.amt)">Exact</button>' +
              '<button type="button" data-amt="500" onclick="KivoCaisse.setReceivedQuick(this.dataset.amt)">+500</button>' +
              '<button type="button" data-amt="1000" onclick="KivoCaisse.setReceivedQuick(this.dataset.amt)">+1 000</button>' +
              '<button type="button" data-amt="2000" onclick="KivoCaisse.setReceivedQuick(this.dataset.amt)">+2 000</button>' +
              '<button type="button" data-amt="5000" onclick="KivoCaisse.setReceivedQuick(this.dataset.amt)">+5 000</button>' +
              '<button type="button" data-amt="10000" onclick="KivoCaisse.setReceivedQuick(this.dataset.amt)">+10 000</button>' +
            '</div>' +
          '</div>' +
          '<div class="kc-change-box" id="kc-pay-change-box"></div>'
        : '<div class="kc-field"><label>Référence transaction (optionnel)</label><input type="text" class="kc-input" value="' + esc(pay.reference) + '" oninput="KivoCaisse.setPaymentField(\'reference\', this.value)" placeholder="N° transaction, TPE…"></div>' +
          '<div class="kc-change-box"><span>Montant encaissé</span><span class="val">' + esc(this.money(totals.total)) + '</span></div>';
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal" style="width:min(540px,100%);">' +
            '<div class="kc-modal-head">' +
              '<div><h3 class="kc-modal-title">Encaisser</h3><p class="kc-modal-sub">' + totals.lines.length + ' ligne(s) · ' + (totals.count || 0) + ' article(s)</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button>' +
            '</div>' +
            '<div class="kc-modal-body">' +
              '<div class="kc-pay-total"><div class="kc-pay-total-label">Total à encaisser</div><div class="kc-pay-total-val">' + esc(this.money(totals.total)) + '</div></div>' +
              '<div class="kc-field"><label>Moyen de paiement</label><div class="kc-methods">' + methodsHtml + '</div></div>' +
              quick +
              '<div class="kc-form-grid">' +
                '<div class="kc-field"><label>Nom du client (optionnel)</label><input type="text" class="kc-input" value="' + esc(pay.customerName) + '" oninput="KivoCaisse.setPaymentField(\'customerName\', this.value)" placeholder="Client de passage"></div>' +
                '<div class="kc-field"><label>Téléphone (optionnel)</label><input type="text" class="kc-input" value="' + esc(pay.customerPhone) + '" oninput="KivoCaisse.setPaymentField(\'customerPhone\', this.value)"></div>' +
              '</div>' +
              '<div class="kc-field"><label>Note (optionnel)</label><input type="text" class="kc-input" value="' + esc(pay.note) + '" oninput="KivoCaisse.setPaymentField(\'note\', this.value)"></div>' +
              '<div class="kc-notice kc-notice-slate" style="font-size:0.78rem;"><span>Ce paiement crée un <strong>ticket de caisse</strong>. Aucune facture n’est créée dans la Facturation.</span></div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" id="kc-pay-confirm-btn" class="kc-btn kc-btn-primary kc-btn-big" onclick="KivoCaisse.confirmPayment()">Valider le paiement</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
      this.updatePaymentChange();
      if (isCash) {
        setTimeout(function () {
          const el = document.getElementById('kc-pay-received');
          if (el) { el.focus(); el.select(); }
        }, 60);
      }
    },
    setReceivedQuick: function (amt) {
      const totals = this.cartCalc();
      const v = amt === 'exact' ? totals.total : round2(totals.total + num(amt, 0));
      if (this.ui.payment) this.ui.payment.received = v;
      const input = document.getElementById('kc-pay-received');
      if (input) input.value = v;
      this.updatePaymentChange();
    },

    /* -------------------------------------------------------------------
       VUE TICKETS
       ------------------------------------------------------------------- */
    ticketsHtml: function () {
      const self = this;
      const co = this.company();
      const count = (this.data.sales || []).filter(function (s) { return s.companyId === (co && co.id); }).length;
      const statusOpts = [['all', 'Tous les statuts'], ['paid', 'Payés'], ['returned', 'Avec retour'], ['refunded', 'Remboursés']].map(function (o) {
        return '<option value="' + o[0] + '"' + (self.ui.ticketStatus === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('');
      return '<div class="kc-card kc-card-pad">' +
        '<div class="kc-card-head">' +
          '<div><h3 class="kc-card-title">Tickets de caisse</h3><div class="kc-muted">' + count + ' ticket(s) enregistré(s) pour cette entreprise — séparés des factures.</div></div>' +
          '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.exportSalesCsv()">Exporter CSV</button>' +
        '</div>' +
        '<div class="kc-pos-toolbar" style="margin-bottom:0.75rem;">' +
          '<div class="kc-pos-search" style="flex:2 1 220px;">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
            '<input type="text" class="kc-input" placeholder="Rechercher n° ticket, client, caissier…" value="' + esc(this.ui.ticketSearch) + '" oninput="KivoCaisse.setTicketFilter(\'search\', this.value)">' +
          '</div>' +
          '<input type="date" class="kc-input" style="width:auto;" value="' + esc(this.ui.ticketFrom) + '" onchange="KivoCaisse.setTicketFilter(\'from\', this.value)" title="Du">' +
          '<input type="date" class="kc-input" style="width:auto;" value="' + esc(this.ui.ticketTo) + '" onchange="KivoCaisse.setTicketFilter(\'to\', this.value)" title="Au">' +
          '<select class="kc-select" style="width:auto;" onchange="KivoCaisse.setTicketFilter(\'status\', this.value)">' + statusOpts + '</select>' +
        '</div>' +
        '<div id="kc-tickets-table">' + this.ticketsTableHtml() + '</div>' +
      '</div>';
    },
    setTicketFilter: function (field, value) {
      if (field === 'search') this.ui.ticketSearch = String(value || '');
      else if (field === 'from') this.ui.ticketFrom = value || '';
      else if (field === 'to') this.ui.ticketTo = value || '';
      else if (field === 'status') this.ui.ticketStatus = value || 'all';
      const el = document.getElementById('kc-tickets-table');
      if (el) el.innerHTML = this.ticketsTableHtml();
    },
    filteredSales: function (opts) {
      opts = opts || {};
      const co = this.company();
      const coId = co && co.id;
      const q = (this.ui.ticketSearch || '').trim().toLowerCase();
      const from = this.ui.ticketFrom || '';
      const to = this.ui.ticketTo || '';
      const status = this.ui.ticketStatus || 'all';
      return (this.data.sales || []).filter(function (s) {
        if (s.companyId !== coId) return false;
        if (opts.ignoreFilters) return true;
        if (q) {
          const hay = [s.number, s.userName, s.customer && s.customer.name, s.customer && s.customer.phone].join(' ').toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
        const dk = KC._localDateKey(s.date);
        if (from && dk < from) return false;
        if (to && dk > to) return false;
        const st = KC.saleStatus(s);
        if (status === 'paid' && st === 'refunded') return false;
        if (status === 'refunded' && st !== 'refunded') return false;
        if (status === 'returned' && !(num(s.returnedTotal, 0) > 0)) return false;
        return true;
      }).sort(function (a, b) { return Date.parse(b.date) - Date.parse(a.date); });
    },
    ticketsTableHtml: function () {
      const list = this.filteredSales();
      if (!list.length) {
        return '<div class="kc-empty"><strong>Aucun ticket</strong><span>Les ventes encaissées apparaîtront ici, séparées de la facturation.</span></div>';
      }
      const shown = list.slice(0, 300);
      const rows = shown.map(function (s) {
        const st = KC.saleStatus(s);
        const itemCount = (s.items || []).reduce(function (m, it) { return m + num(it.qty, 0); }, 0);
        return '<tr>' +
          '<td><strong>' + esc(s.number) + '</strong></td>' +
          '<td>' + esc(KC._fmtDate(s.date)) + '<div class="kc-muted">' + esc(KC._fmtTime(s.date)) + '</div></td>' +
          '<td>' + esc(s.userName || '—') + '</td>' +
          '<td class="num">' + esc(itemCount) + '</td>' +
          '<td class="num"><strong>' + esc(KC.money(s.total)) + '</strong>' + (num(s.returnedTotal, 0) > 0 ? '<div class="kc-muted">−' + esc(KC.money(s.returnedTotal)) + '</div>' : '') + '</td>' +
          '<td>' + esc(KC.salePaymentLabel(s)) + '</td>' +
          '<td>' + KC.saleStatusBadge(s) + '</td>' +
          '<td><div class="actions">' +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openTicketModal(\'' + esc(s.id) + '\')">Voir</button>' +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.printTicket(\'' + esc(s.id) + '\')">Imprimer</button>' +
            (st !== 'refunded' ? '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openReturnModal(\'' + esc(s.id) + '\')">Retour</button>' : '') +
          '</div></td>' +
        '</tr>';
      }).join('');
      return '<div class="kc-table-wrap"><table class="kc-table"><thead><tr>' +
        '<th>N° ticket</th><th>Date</th><th>Caissier</th><th class="num">Articles</th><th class="num">Total</th><th>Paiement</th><th>Statut</th><th></th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
        (list.length > shown.length ? '<div class="kc-muted" style="margin-top:0.5rem;">Affichage des ' + shown.length + ' tickets les plus récents sur ' + list.length + ' — affinez les filtres ou exportez en CSV.</div>' : '');
    },
    exportSalesCsv: function () {
      const list = this.filteredSales();
      if (!list.length) { this.toast('Aucun ticket à exporter.', 'info'); return; }
      const header = ['Numero', 'Date', 'Heure', 'Caissier', 'Caisse', 'Client', 'Articles', 'Sous-total', 'Remise', 'TVA', 'Total', 'Retours', 'Paiement', 'Statut'];
      const x = KC._csvCell;
      const rows = list.map(function (s) {
        const reg = (KC.data.registers || []).find(function (r) { return r.id === s.registerId; });
        const items = (s.items || []).map(function (it) { return it.qty + 'x ' + it.name; }).join(' | ');
        const st = KC.saleStatus(s);
        return [s.number, KC._fmtDate(s.date), KC._fmtTime(s.date), s.userName || '', reg ? reg.name : '', (s.customer && s.customer.name) || '', items,
          s.subtotal, s.discount, s.tax, s.total, s.returnedTotal || 0, KC.salePaymentLabel(s),
          st === 'refunded' ? 'Rembourse' : (st === 'partial' ? 'Retour partiel' : 'Paye')].map(x).join(';');
      });
      const csv = '\uFEFF' + header.join(';') + '\n' + rows.join('\n');
      KC._download('kivo-caisse-tickets-' + KC._today() + '.csv', csv, 'text/csv;charset=utf-8');
      this.toast(list.length + ' ticket(s) exporté(s).', 'success');
    },

    /* -------------------------------------------------------------------
       VUE PRODUITS
       ------------------------------------------------------------------- */
    productsHtml: function () {
      const self = this;
      const cats = this.categories();
      const catOpts = '<option value="all">Toutes les catégories</option>' + cats.map(function (c) {
        return '<option value="' + esc(c) + '"' + (self.ui.prodCategory === c ? ' selected' : '') + '>' + esc(c) + '</option>';
      }).join('');
      return '<div class="kc-card kc-card-pad">' +
        '<div class="kc-card-head">' +
          '<div><h3 class="kc-card-title">Produits & articles</h3><div class="kc-muted">' + this.products().length + ' produit(s) dans « ' + esc(this.company().name) + ' »</div></div>' +
          '<div class="kc-row">' +
            '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.exportProductsCsv()">Exporter CSV</button>' +
            '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.openImportModal()">Importer CSV / Excel</button>' +
            '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.importCatalogProducts()">Catalogue Facturation</button>' +
            '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.openProductModal()">+ Nouveau produit</button>' +
          '</div>' +
        '</div>' +
        '<div class="kc-pos-toolbar" style="margin-bottom:0.75rem;">' +
          '<div class="kc-pos-search" style="flex:2 1 220px;">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
            '<input type="text" class="kc-input" placeholder="Rechercher un produit…" value="' + esc(this.ui.prodSearch) + '" oninput="KivoCaisse.setProdSearch(this.value)">' +
          '</div>' +
          '<select class="kc-select" style="width:auto;" onchange="KivoCaisse.setProdCategory(this.value)">' + catOpts + '</select>' +
        '</div>' +
        '<div id="kc-prod-table">' + this.productsTableHtml() + '</div>' +
      '</div>';
    },
    setProdSearch: function (v) {
      this.ui.prodSearch = String(v || '');
      const el = document.getElementById('kc-prod-table');
      if (el) el.innerHTML = this.productsTableHtml();
    },
    setProdCategory: function (v) {
      this.ui.prodCategory = v || 'all';
      const el = document.getElementById('kc-prod-table');
      if (el) el.innerHTML = this.productsTableHtml();
    },
    productsTableHtml: function () {
      const q = (this.ui.prodSearch || '').trim().toLowerCase();
      const cat = this.ui.prodCategory || 'all';
      const list = this.products().filter(function (p) {
        if (cat !== 'all' && (p.category || '') !== cat) return false;
        if (!q) return true;
        return [p.name, p.sku, p.barcode, p.category].join(' ').toLowerCase().indexOf(q) >= 0;
      }).sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || '')); });
      if (!list.length) {
        return '<div class="kc-empty"><strong>Aucun produit</strong><span>Ajoutez un produit, importez un fichier CSV/Excel ou récupérez le catalogue de la Facturation.</span></div>';
      }
      const rows = list.map(function (p) {
        const managed = !!p.stockManaged;
        const stock = num(p.stock, 0);
        const alert = num(p.stockAlert, num(KC.data.settings.lowStockThreshold, 5));
        let stockHtml = '<span class="kc-badge kc-badge-slate">Non géré</span>';
        if (managed) {
          const cls = stock <= 0 ? 'kc-badge-red' : (stock <= alert ? 'kc-badge-amber' : 'kc-badge-green');
          stockHtml = '<span class="kc-badge ' + cls + '">' + esc(stock) + '</span>';
        }
        return '<tr>' +
          '<td><strong>' + esc(p.name) + '</strong>' +
            ((p.sku || p.barcode) ? '<div class="kc-muted">' + esc([p.sku ? 'Réf. ' + p.sku : '', p.barcode ? 'Code ' + p.barcode : ''].filter(Boolean).join(' · ')) + '</div>' : '') +
          '</td>' +
          '<td>' + esc(p.category || '—') + '</td>' +
          '<td class="num"><strong>' + esc(KC.money(p.price)) + '</strong></td>' +
          '<td class="num kc-hide-sm">' + esc(KC.money(p.cost || 0)) + '</td>' +
          '<td class="num">' + stockHtml + '</td>' +
          '<td class="kc-hide-sm">' + esc(p.unit || 'unité') + '</td>' +
          '<td>' + (p.active === false ? '<span class="kc-badge kc-badge-slate">Inactif</span>' : '<span class="kc-badge kc-badge-green">Actif</span>') + '</td>' +
          '<td><div class="actions">' +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openProductModal(\'' + esc(p.id) + '\')">Modifier</button>' +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.toggleProductActive(\'' + esc(p.id) + '\')">' + (p.active === false ? 'Activer' : 'Désactiver') + '</button>' +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.adjustStockModal(\'' + esc(p.id) + '\')">Stock</button>' +
            '<button type="button" class="kc-btn kc-btn-danger kc-btn-sm" onclick="KivoCaisse.confirmDeleteProduct(\'' + esc(p.id) + '\')">Suppr.</button>' +
          '</div></td>' +
        '</tr>';
      }).join('');
      return '<div class="kc-table-wrap"><table class="kc-table"><thead><tr>' +
        '<th>Produit</th><th>Catégorie</th><th class="num">Prix</th><th class="num kc-hide-sm">Coût</th><th class="num">Stock</th><th class="kc-hide-sm">Unité</th><th>Statut</th><th></th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>';
    },
    openProductModal: function (id) {
      const existing = id ? this.findProduct(id) : null;
      const p = existing || { name: '', sku: '', barcode: '', category: '', unit: 'unité', price: 0, cost: 0, taxRate: num(this.data.settings.defaultTaxRate, 0), stock: 0, stockManaged: true, stockAlert: num(this.data.settings.lowStockThreshold, 5), active: true };
      const cats = this.categories().map(function (c) { return '<option value="' + esc(c) + '"></option>'; }).join('');
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal wide">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">' + (existing ? 'Modifier le produit' : 'Nouveau produit') + '</h3>' +
              '<p class="kc-modal-sub">Fiche produit de la caisse (indépendante de la facturation)</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button></div>' +
            '<div class="kc-modal-body">' +
              '<input type="hidden" id="kc-prod-id" value="' + esc(existing ? existing.id : '') + '">' +
              '<div class="kc-form-grid">' +
                '<div class="kc-field span-2"><label>Nom du produit *</label><input type="text" id="kc-prod-name" class="kc-input" value="' + esc(p.name) + '" placeholder="Ex. Riz parfumé 5 kg"></div>' +
                '<div class="kc-field"><label>Référence / SKU</label><input type="text" id="kc-prod-sku" class="kc-input" value="' + esc(p.sku || '') + '"></div>' +
                '<div class="kc-field"><label>Code-barres</label><input type="text" id="kc-prod-barcode" class="kc-input" value="' + esc(p.barcode || '') + '"></div>' +
                '<div class="kc-field"><label>Catégorie</label><input type="text" id="kc-prod-category" class="kc-input" list="kc-prod-cats" value="' + esc(p.category || '') + '" placeholder="Ex. Épicerie"><datalist id="kc-prod-cats">' + cats + '</datalist></div>' +
                '<div class="kc-field"><label>Unité</label><input type="text" id="kc-prod-unit" class="kc-input" value="' + esc(p.unit || 'unité') + '"></div>' +
                '<div class="kc-field"><label>Prix de vente (' + esc(this.currency()) + ') *</label><input type="number" id="kc-prod-price" class="kc-input" min="0" step="1" value="' + esc(p.price || 0) + '"></div>' +
                '<div class="kc-field"><label>Prix d’achat / coût</label><input type="number" id="kc-prod-cost" class="kc-input" min="0" step="1" value="' + esc(p.cost || 0) + '"></div>' +
                '<div class="kc-field"><label>TVA (%)</label><input type="number" id="kc-prod-tax" class="kc-input" min="0" step="0.5" value="' + esc(p.taxRate || 0) + '"></div>' +
                '<div class="kc-field"><label>Stock actuel</label><input type="number" id="kc-prod-stock" class="kc-input" step="1" value="' + esc(p.stock || 0) + '"></div>' +
                '<div class="kc-field"><label>Seuil d’alerte stock</label><input type="number" id="kc-prod-alert" class="kc-input" min="0" step="1" value="' + esc(p.stockAlert != null ? p.stockAlert : 5) + '"></div>' +
              '</div>' +
              '<div class="kc-row" style="gap:1.2rem;">' +
                '<label class="kc-checkbox"><input type="checkbox" id="kc-prod-stockmanaged"' + (p.stockManaged ? ' checked' : '') + '> Gérer le stock de ce produit</label>' +
                '<label class="kc-checkbox"><input type="checkbox" id="kc-prod-active"' + (p.active !== false ? ' checked' : '') + '> Produit actif (visible en vente)</label>' +
              '</div>' +
              '<div class="kc-notice kc-notice-slate" style="font-size:0.78rem;"><span>Si le stock est géré, chaque vente le décrémente et chaque retour l’augmente.</span></div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.saveProduct()">' + (existing ? 'Enregistrer' : 'Créer le produit') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
      setTimeout(function () { const el = document.getElementById('kc-prod-name'); if (el) el.focus(); }, 60);
    },
    _val: function (id) {
      const el = document.getElementById(id);
      return el ? el.value : '';
    },
    _checked: function (id) {
      const el = document.getElementById(id);
      return !!(el && el.checked);
    },
    saveProduct: function () {
      const idEl = document.getElementById('kc-prod-id');
      const id = idEl ? idEl.value : '';
      const name = String(this._val('kc-prod-name') || '').trim();
      const price = num(this._val('kc-prod-price'), NaN);
      if (!name) { this.toast('Le nom du produit est obligatoire.', 'warning'); return; }
      if (!isFinite(price) || price < 0) { this.toast('Indiquez un prix de vente valide.', 'warning'); return; }
      const co = this.company();
      const now = this._now();
      const data = {
        name: name,
        sku: String(this._val('kc-prod-sku') || '').trim(),
        barcode: String(this._val('kc-prod-barcode') || '').trim(),
        category: String(this._val('kc-prod-category') || '').trim(),
        unit: String(this._val('kc-prod-unit') || 'unité').trim() || 'unité',
        price: round2(price),
        cost: Math.max(0, num(this._val('kc-prod-cost'), 0)),
        taxRate: Math.max(0, num(this._val('kc-prod-tax'), 0)),
        stockManaged: this._checked('kc-prod-stockmanaged'),
        stockAlert: Math.max(0, num(this._val('kc-prod-alert'), num(this.data.settings.lowStockThreshold, 5))),
        active: this._checked('kc-prod-active')
      };
      const stockInput = num(this._val('kc-prod-stock'), 0);
      let existing = id ? this.findProduct(id) : null;
      if (existing) {
        const beforeStock = num(existing.stock, 0);
        Object.assign(existing, data, { updatedAt: now });
        if (data.stockManaged) {
          const delta = round2(stockInput - beforeStock);
          existing.stock = beforeStock;
          if (delta !== 0) {
            this.applyStockDelta(existing, delta, { type: 'adjust', qty: delta, reason: 'Modification fiche produit', refId: existing.id, userName: this.actor().name });
          }
        }
        existing.updatedAt = now;
      } else {
        const product = Object.assign({
          id: uid(), companyId: co.id, stock: 0, createdAt: now, updatedAt: now
        }, data);
        this.data.products.unshift(product);
        if (product.stockManaged && stockInput !== 0) {
          product.stock = 0;
          this.applyStockDelta(product, stockInput, { type: 'initial', qty: stockInput, reason: 'Stock initial', refId: product.id, userName: this.actor().name });
        }
      }
      this.persist(['products', 'movements']);
      this.closeModal();
      this.render();
      this.toast('Produit « ' + name + ' » enregistré.', 'success');
    },
    toggleProductActive: function (id) {
      const p = this.findProduct(id);
      if (!p) return;
      p.active = p.active === false;
      p.updatedAt = this._now();
      this.persist(['products']);
      this.render();
    },
    confirmDeleteProduct: function (id) {
      const p = this.findProduct(id);
      if (!p) return;
      const self = this;
      this.openConfirm('Supprimer ce produit ?', '« ' + p.name + ' » sera retiré de la vente. Les tickets déjà encaissés sont conservés.', function () { self.deleteProduct(id); });
    },
    deleteProduct: function (id) {
      const p = this.findProduct(id);
      if (!p) return;
      p.deleted = true;
      p.updatedAt = this._now();
      this.persist(['products']);
      this.render();
      this.toast('Produit supprimé.', 'info');
    },
    adjustStockModal: function (productId) {
      const list = this.products();
      if (!list.length) { this.toast('Aucun produit à ajuster.', 'info'); return; }
      const opts = list.sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }).map(function (p) {
        return '<option value="' + esc(p.id) + '"' + (p.id === productId ? ' selected' : '') + '>' + esc(p.name) + ' (stock : ' + esc(p.stockManaged ? p.stock : 'non géré') + ')</option>';
      }).join('');
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal" style="width:min(480px,100%);">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">Ajuster le stock</h3><p class="kc-modal-sub">Entrée, sortie ou inventaire</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button></div>' +
            '<div class="kc-modal-body">' +
              '<div class="kc-field"><label>Produit</label><select id="kc-adj-product" class="kc-select">' + opts + '</select></div>' +
              '<div class="kc-form-grid">' +
                '<div class="kc-field"><label>Type d’opération</label><select id="kc-adj-type" class="kc-select">' +
                  '<option value="in">Entrée de stock (+)</option><option value="out">Sortie de stock (−)</option><option value="set">Inventaire (définir le stock)</option>' +
                '</select></div>' +
                '<div class="kc-field"><label>Quantité</label><input type="number" id="kc-adj-qty" class="kc-input" min="0" step="1" value="1"></div>' +
              '</div>' +
              '<div class="kc-field"><label>Motif (optionnel)</label><input type="text" id="kc-adj-reason" class="kc-input" placeholder="Ex. livraison fournisseur, casse, inventaire…"></div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.applyStockAdjust()">Valider</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    },
    applyStockAdjust: function () {
      const pid = this._val('kc-adj-product');
      const type = this._val('kc-adj-type') || 'in';
      const qty = num(this._val('kc-adj-qty'), 0);
      const reason = String(this._val('kc-adj-reason') || '').trim();
      const p = this.findProduct(pid);
      if (!p) return;
      if (!p.stockManaged) { this.toast('Ce produit ne gère pas de stock. Activez « Gérer le stock » dans sa fiche.', 'warning'); return; }
      if (qty < 0) { this.toast('Quantité invalide.', 'warning'); return; }
      let delta = 0;
      if (type === 'in') delta = qty;
      else if (type === 'out') delta = -qty;
      else delta = round2(qty - num(p.stock, 0));
      if (delta === 0) { this.toast('Aucun changement de stock.', 'info'); return; }
      this.applyStockDelta(p, delta, {
        type: type === 'set' ? 'adjust' : type,
        qty: delta,
        reason: reason || (type === 'in' ? 'Entrée de stock' : (type === 'out' ? 'Sortie de stock' : 'Inventaire')),
        refId: p.id,
        userName: this.actor().name
      });
      this.persist(['products', 'movements']);
      this.closeModal();
      this.render();
      this.toast('Stock de « ' + p.name + ' » mis à jour : ' + num(p.stock, 0) + '.', 'success');
    },
    importCatalogProducts: function () {
      const catalog = (window.KivoApp && window.KivoApp.state && window.KivoApp.state.catalog) || [];
      if (!catalog.length) { this.toast('Aucun article dans le catalogue de la Facturation.', 'info'); return; }
      const co = this.company();
      const existingNames = {};
      this.products().forEach(function (p) { existingNames[String(p.name || '').trim().toLowerCase()] = true; });
      const now = this._now();
      let added = 0, skipped = 0;
      catalog.forEach(function (it) {
        const name = String((it && it.name) || '').trim();
        if (!name) return;
        const key = name.toLowerCase();
        if (existingNames[key]) { skipped++; return; }
        existingNames[key] = true;
        KC.data.products.unshift({
          id: uid(), companyId: co.id, sku: '', barcode: '', name: name, category: '',
          unit: (it.unit || 'unité'), price: round2(num(it.price, 0)), cost: 0,
          taxRate: Math.max(0, num(it.taxRate, num(KC.data.settings.defaultTaxRate, 0))),
          stock: 0, stockManaged: false, stockAlert: num(KC.data.settings.lowStockThreshold, 5), active: true,
          createdAt: now, updatedAt: now
        });
        added++;
      });
      if (!added) { this.toast('Tous les articles du catalogue sont déjà présents (' + skipped + ').', 'info'); return; }
      this.persist(['products']);
      this.render();
      this.toast(added + ' article(s) importé(s) depuis le catalogue Facturation' + (skipped ? ' — ' + skipped + ' doublon(s) ignoré(s)' : '') + '. Le stock n’est pas géré par défaut.', 'success', 5200);
    },
    exportProductsCsv: function () {
      const list = this.products();
      if (!list.length) { this.toast('Aucun produit à exporter.', 'info'); return; }
      const x = this._csvCell;
      const header = ['Nom', 'SKU', 'Code-barres', 'Categorie', 'Unite', 'Prix', 'Cout', 'TVA', 'Stock', 'Stock gere', 'Seuil', 'Actif'];
      const rows = list.map(function (p) {
        return [p.name, p.sku || '', p.barcode || '', p.category || '', p.unit || '', p.price, p.cost || 0, p.taxRate || 0, p.stock || 0, p.stockManaged ? 'oui' : 'non', p.stockAlert || 0, p.active === false ? 'non' : 'oui'].map(x).join(';');
      });
      const csv = '\uFEFF' + header.join(';') + '\n' + rows.join('\n');
      this._download('kivo-caisse-produits-' + this._today() + '.csv', csv, 'text/csv;charset=utf-8');
      this.toast(list.length + ' produit(s) exporté(s).', 'success');
    },

    /* -------------------------------------------------------------------
       VUE STOCK
       ------------------------------------------------------------------- */
    stockHtml: function () {
      const self = this;
      const co = this.company();
      const list = this.products();
      const tracked = list.filter(function (p) { return p.stockManaged; });
      const alerts = tracked.filter(function (p) { return num(p.stock, 0) <= num(p.stockAlert, num(KC.data.settings.lowStockThreshold, 5)); });
      let stockValue = 0;
      let stockUnits = 0;
      tracked.forEach(function (p) { stockValue += num(p.stock, 0) * num(p.cost, 0); stockUnits += num(p.stock, 0); });
      const movs = (this.data.movements || []).filter(function (m) { return m.companyId === co.id; });
      return '<div class="kc-stack">' +
        '<div class="kc-kpi-grid">' +
          '<div class="kc-kpi"><div class="kc-kpi-label">Produits suivis</div><div class="kc-kpi-value">' + tracked.length + '</div><div class="kc-kpi-sub">' + list.length + ' produit(s) au total</div></div>' +
          '<div class="kc-kpi"><div class="kc-kpi-label">Unités en stock</div><div class="kc-kpi-value blue">' + esc(round2(stockUnits)) + '</div><div class="kc-kpi-sub">Tous produits suivis</div></div>' +
          '<div class="kc-kpi"><div class="kc-kpi-label">Valeur du stock (coût)</div><div class="kc-kpi-value">' + esc(this.money(stockValue)) + '</div><div class="kc-kpi-sub">Stock × prix d’achat</div></div>' +
          '<div class="kc-kpi"><div class="kc-kpi-label">Alertes stock</div><div class="kc-kpi-value ' + (alerts.length ? 'red' : 'green') + '">' + alerts.length + '</div><div class="kc-kpi-sub">' + (alerts.length ? 'Réapprovisionnement conseillé' : 'Aucun seuil atteint') + '</div></div>' +
        '</div>' +
        (alerts.length
          ? '<div class="kc-card kc-card-pad"><div class="kc-card-head"><h3 class="kc-card-title">Produits à réapprovisionner</h3>' +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.adjustStockModal()">Ajuster le stock</button></div>' +
            '<div class="kc-table-wrap"><table class="kc-table"><thead><tr><th>Produit</th><th class="num">Stock</th><th class="num">Seuil</th><th></th></tr></thead><tbody>' +
            alerts.slice(0, 12).map(function (p) {
              return '<tr><td><strong>' + esc(p.name) + '</strong></td><td class="num"><span class="kc-badge ' + (num(p.stock, 0) <= 0 ? 'kc-badge-red' : 'kc-badge-amber') + '">' + esc(p.stock) + '</span></td><td class="num">' + esc(p.stockAlert) + '</td>' +
                '<td><div class="actions"><button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.adjustStockModal(\'' + esc(p.id) + '\')">Entrée / ajuster</button></div></td></tr>';
            }).join('') + '</tbody></table></div></div>'
          : '') +
        '<div class="kc-card kc-card-pad">' +
          '<div class="kc-card-head">' +
            '<div><h3 class="kc-card-title">Mouvements de stock</h3><div class="kc-muted">' + movs.length + ' mouvement(s) — ventes, retours, entrées, sorties et inventaires</div></div>' +
            '<div class="kc-row">' +
              '<input type="text" class="kc-input" style="width:210px;" placeholder="Filtrer produit / motif…" value="' + esc(this.ui.stockFilter) + '" oninput="KivoCaisse.setStockFilter(this.value)">' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.adjustStockModal()">Ajuster le stock</button>' +
            '</div>' +
          '</div>' +
          '<div id="kc-stock-table">' + this.stockTableHtml() + '</div>' +
        '</div>' +
      '</div>';
    },
    setStockFilter: function (v) {
      this.ui.stockFilter = String(v || '');
      const el = document.getElementById('kc-stock-table');
      if (el) el.innerHTML = this.stockTableHtml();
    },
    stockTypeLabel: function (t) {
      if (t === 'sale') return 'Vente';
      if (t === 'return') return 'Retour';
      if (t === 'in') return 'Entrée';
      if (t === 'out') return 'Sortie';
      if (t === 'initial') return 'Stock initial';
      return 'Ajustement';
    },
    stockTypeBadge: function (t) {
      if (t === 'sale') return '<span class="kc-badge kc-badge-blue">Vente</span>';
      if (t === 'return') return '<span class="kc-badge kc-badge-amber">Retour</span>';
      if (t === 'in' || t === 'initial') return '<span class="kc-badge kc-badge-green">' + this.stockTypeLabel(t) + '</span>';
      if (t === 'out') return '<span class="kc-badge kc-badge-red">Sortie</span>';
      return '<span class="kc-badge kc-badge-slate">Ajustement</span>';
    },
    stockTableHtml: function () {
      const co = this.company();
      const q = (this.ui.stockFilter || '').trim().toLowerCase();
      const movs = (this.data.movements || []).filter(function (m) {
        if (m.companyId !== co.id) return false;
        if (!q) return true;
        return [m.productName, m.reason, m.refId, m.userName].join(' ').toLowerCase().indexOf(q) >= 0;
      }).sort(function (a, b) { return Date.parse(b.date) - Date.parse(a.date); });
      if (!movs.length) return '<div class="kc-empty"><strong>Aucun mouvement</strong><span>Les ventes, retours et ajustements de stock apparaîtront ici.</span></div>';
      const shown = movs.slice(0, 200);
      const rows = shown.map(function (m) {
        const qty = num(m.qty, 0);
        return '<tr>' +
          '<td>' + esc(KC._fmtDate(m.date)) + '<div class="kc-muted">' + esc(KC._fmtTime(m.date)) + '</div></td>' +
          '<td><strong>' + esc(m.productName || (KC.findProduct(m.productId) || {}).name || '—') + '</strong></td>' +
          '<td>' + KC.stockTypeBadge(m.type) + '</td>' +
          '<td class="num" style="font-weight:700;color:' + (qty < 0 ? '#DC2626' : '#059669') + ';">' + (qty > 0 ? '+' : '') + esc(qty) + '</td>' +
          '<td class="num">' + esc(m.stockAfter != null ? m.stockAfter : '—') + '</td>' +
          '<td>' + esc(m.reason || '—') + '</td>' +
          '<td class="kc-hide-sm">' + esc(m.userName || '—') + '</td>' +
        '</tr>';
      }).join('');
      return '<div class="kc-table-wrap"><table class="kc-table"><thead><tr>' +
        '<th>Date</th><th>Produit</th><th>Type</th><th class="num">Qté</th><th class="num">Stock après</th><th>Motif</th><th class="kc-hide-sm">Utilisateur</th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
        (movs.length > shown.length ? '<div class="kc-muted" style="margin-top:0.5rem;">' + shown.length + ' mouvements affichés sur ' + movs.length + '.</div>' : '');
    }
  });
})();
