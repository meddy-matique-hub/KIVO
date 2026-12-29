/* ==========================================================================
   KIVO CAISSE — Vues admin : sessions, rapports, réglages, import CSV/Excel
   ========================================================================== */
(function () {
  'use strict';
  const KC = window.KivoCaisse;
  if (!KC) return;
  const esc = KC._esc, uid = KC._uid, num = KC._num, round2 = KC._round2;

  function barsHtml(rows, currencyFn) {
    if (!rows.length) return '<div class="kc-empty" style="padding:1.2rem;"><span>Aucune donnée sur la période.</span></div>';
    const max = rows.reduce(function (m, r) { return Math.max(m, num(r.value, 0)); }, 0) || 1;
    return '<div class="kc-bars">' + rows.map(function (r) {
      const pct = Math.max(2, Math.round((num(r.value, 0) / max) * 100));
      return '<div class="kc-bar-row">' +
        '<div class="kc-bar-label" title="' + esc(r.label) + '">' + esc(r.label) + '</div>' +
        '<div class="kc-bar-track"><div class="kc-bar-fill" style="width:' + pct + '%;"></div></div>' +
        '<div class="kc-bar-val">' + esc(r.display != null ? r.display : currencyFn(r.value)) + '</div>' +
      '</div>';
    }).join('') + '</div>';
  }

  Object.assign(KC, {
    /* -------------------------------------------------------------------
       SESSIONS
       ------------------------------------------------------------------- */
    sessionsHtml: function () {
      const self = this;
      const co = this.company();
      const session = this.activeSession();
      const list = (this.data.sessions || []).filter(function (s) { return s.companyId === co.id; })
        .sort(function (a, b) { return Date.parse(b.openedAt) - Date.parse(a.openedAt); });
      let current = '';
      if (session) {
        const stats = this.sessionStats(session);
        current = '<div class="kc-card kc-card-pad" style="border-color:#A7F3D0;background:linear-gradient(180deg,#F0FDFA 0%,#FFFFFF 55%);">' +
          '<div class="kc-card-head">' +
            '<div><h3 class="kc-card-title">Session en cours · ' + esc(session.userName || 'Caissier') + '</h3>' +
            '<div class="kc-muted">Ouverte le ' + esc(this._fmtDateTime(session.openedAt)) + ' sur ' + esc((this.register() || {}).name || '') + '</div></div>' +
            '<div class="kc-row">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.openZReport(\'' + esc(session.id) + '\')">Rapport Z</button>' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.closeSessionModal()">Clôturer la caisse</button>' +
            '</div>' +
          '</div>' +
          '<div class="kc-kpi-grid">' +
            '<div class="kc-kpi"><div class="kc-kpi-label">Ventes</div><div class="kc-kpi-value green">' + esc(this.money(stats.gross)) + '</div><div class="kc-kpi-sub">' + stats.count + ' ticket(s)</div></div>' +
            '<div class="kc-kpi"><div class="kc-kpi-label">Retours</div><div class="kc-kpi-value ' + (stats.returnsTotal > 0 ? 'red' : '') + '">' + esc(this.money(stats.returnsTotal)) + '</div><div class="kc-kpi-sub">' + stats.returns.length + ' retour(s)</div></div>' +
            '<div class="kc-kpi"><div class="kc-kpi-label">Fond de caisse</div><div class="kc-kpi-value">' + esc(this.money(session.openingFloat)) + '</div><div class="kc-kpi-sub">À l’ouverture</div></div>' +
            '<div class="kc-kpi"><div class="kc-kpi-label">Espèces attendues</div><div class="kc-kpi-value blue">' + esc(this.money(stats.expectedCash)) + '</div><div class="kc-kpi-sub">Fond + espèces − retours</div></div>' +
          '</div>' +
        '</div>';
      } else {
        current = '<div class="kc-card kc-card-pad"><div class="kc-empty" style="padding:1.6rem 1rem;">' +
          '<strong>Aucune session ouverte</strong><span>Ouvrez la caisse pour enregistrer des ventes et suivre la caisse.</span>' +
          '<button type="button" class="kc-btn kc-btn-primary" style="margin-top:0.5rem;" onclick="KivoCaisse.openSessionModal()">Ouvrir la caisse</button>' +
        '</div></div>';
      }
      const rows = list.map(function (s) {
        const closed = s.status === 'closed';
        const stats = closed ? null : KC.sessionStats(s);
        const gross = closed ? num(s.grossSales, 0) : stats.gross;
        const expected = closed ? num(s.expectedCash, 0) : stats.expectedCash;
        const counted = closed ? num(s.closingCash, 0) : null;
        const diff = closed ? num(s.difference, 0) : null;
        const reg = (KC.data.registers || []).find(function (r) { return r.id === s.registerId; });
        const diffHtml = closed
          ? '<span class="kc-badge ' + (Math.abs(diff) < 0.5 ? 'kc-badge-green' : (diff < 0 ? 'kc-badge-red' : 'kc-badge-amber')) + '">' + (diff > 0 ? '+' : '') + esc(KC.money(diff)) + '</span>'
          : '<span class="kc-muted">—</span>';
        return '<tr>' +
          '<td><strong>' + esc(KC._fmtDate(s.openedAt)) + '</strong><div class="kc-muted">' + esc(KC._fmtTime(s.openedAt)) + (closed ? ' → ' + esc(KC._fmtTime(s.closedAt)) : ' → en cours') + '</div></td>' +
          '<td>' + esc(reg ? reg.name : '—') + '</td>' +
          '<td>' + esc(s.userName || '—') + '</td>' +
          '<td class="num"><strong>' + esc(KC.money(gross)) + '</strong><div class="kc-muted">' + (closed ? num(s.salesCount, 0) : stats.count) + ' ticket(s)</div></td>' +
          '<td class="num">' + esc(KC.money(expected)) + '</td>' +
          '<td class="num kc-hide-sm">' + (closed ? esc(KC.money(counted)) : '—') + '</td>' +
          '<td class="num">' + diffHtml + '</td>' +
          '<td>' + (closed ? '<span class="kc-badge kc-badge-slate">Clôturée</span>' : '<span class="kc-badge kc-badge-green">Ouverte</span>') + '</td>' +
          '<td><div class="actions"><button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openZReport(\'' + esc(s.id) + '\')">Rapport Z</button></div></td>' +
        '</tr>';
      }).join('');
      return '<div class="kc-stack">' +
        current +
        '<div class="kc-card kc-card-pad">' +
          '<div class="kc-card-head"><div><h3 class="kc-card-title">Historique des sessions</h3><div class="kc-muted">' + list.length + ' session(s) pour « ' + esc(co.name) + ' »</div></div></div>' +
          (list.length
            ? '<div class="kc-table-wrap"><table class="kc-table"><thead><tr>' +
                '<th>Session</th><th>Caisse</th><th>Caissier</th><th class="num">Ventes</th><th class="num">Attendu</th><th class="num kc-hide-sm">Compté</th><th class="num">Écart</th><th>Statut</th><th></th>' +
              '</tr></thead><tbody>' + rows + '</tbody></table></div>'
            : '<div class="kc-empty"><strong>Aucune session enregistrée</strong><span>L’historique des ouvertures et clôtures apparaîtra ici.</span></div>') +
        '</div>' +
      '</div>';
    },

    /* -------------------------------------------------------------------
       RAPPORTS
       ------------------------------------------------------------------- */
    reportPresets: function () {
      return [
        { id: 'today', label: 'Aujourd’hui' },
        { id: '7d', label: '7 jours' },
        { id: '30d', label: '30 jours' },
        { id: 'month', label: 'Ce mois' }
      ];
    },
    setReportPreset: function (preset) {
      const now = new Date();
      const to = new Date();
      let from = new Date();
      if (preset === 'today') { from = now; }
      else if (preset === '7d') { from = new Date(now); from.setDate(from.getDate() - 6); }
      else if (preset === 'month') { from = new Date(now.getFullYear(), now.getMonth(), 1); }
      else { from = new Date(now); from.setDate(from.getDate() - 29); }
      this.ui.report = { preset: preset, from: this._localDateKey(from), to: this._localDateKey(to) };
      this.render();
    },
    setReportDate: function (which, value) {
      if (!value) return;
      this.ui.report[which] = value;
      this.ui.report.preset = 'custom';
      this.render();
    },
    reportData: function () {
      const co = this.company();
      const coId = co && co.id;
      const from = this.ui.report.from || this._localDateKey(new Date());
      const to = this.ui.report.to || from;
      const fromT = new Date(from + 'T00:00:00').getTime();
      const toT = new Date(to + 'T23:59:59.999').getTime();
      const inRange = function (iso) { const t = Date.parse(iso); return isFinite(t) && t >= fromT && t <= toT; };
      const sales = (this.data.sales || []).filter(function (s) { return s.companyId === coId && inRange(s.date); });
      const returns = (this.data.returns || []).filter(function (r) { return r.companyId === coId && inRange(r.date); });
      let gross = 0, itemsCount = 0;
      const methods = {};
      const days = {};
      const products = {};
      const cashiers = {};
      const categories = {};
      this.METHODS.forEach(function (m) { methods[m.id] = { sales: 0, returns: 0, net: 0 }; });
      const self = this;
      sales.forEach(function (s) {
        gross = round2(gross + num(s.total, 0));
        (s.payments || []).forEach(function (p) {
          if (!methods[p.method]) methods[p.method] = { sales: 0, returns: 0, net: 0 };
          methods[p.method].sales = round2(methods[p.method].sales + num(p.amount, 0));
        });
        const dk = self._localDateKey(s.date);
        if (!days[dk]) days[dk] = { date: dk, count: 0, gross: 0, returns: 0 };
        days[dk].count++;
        days[dk].gross = round2(days[dk].gross + num(s.total, 0));
        const cashier = s.userName || '—';
        if (!cashiers[cashier]) cashiers[cashier] = { count: 0, total: 0 };
        cashiers[cashier].count++;
        cashiers[cashier].total = round2(cashiers[cashier].total + num(s.total, 0));
        (s.items || []).forEach(function (it) {
          itemsCount = round2(itemsCount + num(it.qty, 0));
          const key = it.name || 'Article';
          if (!products[key]) products[key] = { name: key, qty: 0, revenue: 0 };
          products[key].qty = round2(products[key].qty + num(it.qty, 0));
          products[key].revenue = round2(products[key].revenue + num(it.lineTotal, 0));
          const prod = it.productId ? self.findProduct(it.productId) : null;
          const cat = (prod && prod.category) || 'Sans catégorie';
          if (!categories[cat]) categories[cat] = 0;
          categories[cat] = round2(categories[cat] + num(it.lineTotal, 0));
        });
      });
      let returnsTotal = 0;
      returns.forEach(function (r) {
        returnsTotal = round2(returnsTotal + num(r.total, 0));
        const m = r.refundMethod || 'cash';
        if (!methods[m]) methods[m] = { sales: 0, returns: 0, net: 0 };
        methods[m].returns = round2(methods[m].returns + num(r.total, 0));
        const dk = self._localDateKey(r.date);
        if (!days[dk]) days[dk] = { date: dk, count: 0, gross: 0, returns: 0 };
        days[dk].returns = round2(days[dk].returns + num(r.total, 0));
      });
      Object.keys(methods).forEach(function (k) { methods[k].net = round2(methods[k].sales - methods[k].returns); });
      const dayList = Object.keys(days).sort().map(function (k) { return days[k]; });
      const methodList = Object.keys(methods).map(function (k) { return { id: k, label: self.methodLabel(k), sales: methods[k].sales, returns: methods[k].returns, net: methods[k].net }; })
        .filter(function (m) { return m.sales !== 0 || m.returns !== 0; });
      const topProducts = Object.keys(products).map(function (k) { return products[k]; }).sort(function (a, b) { return b.revenue - a.revenue; }).slice(0, 8);
      const categoryList = Object.keys(categories).map(function (k) { return { label: k, value: categories[k] }; }).sort(function (a, b) { return b.value - a.value; }).slice(0, 8);
      const cashierList = Object.keys(cashiers).map(function (k) { return { label: k, value: cashiers[k].total, count: cashiers[k].count }; }).sort(function (a, b) { return b.value - a.value; });
      return {
        from: from, to: to, sales: sales, returns: returns,
        gross: gross, returnsTotal: returnsTotal, net: round2(gross - returnsTotal),
        count: sales.length, itemsCount: itemsCount, avg: sales.length ? round2(gross / sales.length) : 0,
        methods: methodList, days: dayList, topProducts: topProducts, categories: categoryList, cashiers: cashierList
      };
    },
    reportsHtml: function () {
      const self = this;
      const r = this.reportData();
      const money = function (v) { return self.money(v); };
      const presets = this.reportPresets().map(function (p) {
        return '<button type="button" class="kc-chip' + (self.ui.report.preset === p.id ? ' active' : '') + '" onclick="KivoCaisse.setReportPreset(\'' + p.id + '\')">' + esc(p.label) + '</button>';
      }).join('');
      const dayRows = r.days.slice(-14).map(function (d) {
        return { label: d.date.slice(8, 10) + '/' + d.date.slice(5, 7), value: round2(d.gross - d.returns) };
      });
      const methodRows = r.methods.map(function (m) { return { label: m.label, value: m.net }; });
      const productRows = r.topProducts.map(function (p) { return { label: p.name + ' (' + p.qty + ')', value: p.revenue }; });
      const catRows = r.categories.map(function (c) { return { label: c.label, value: c.value }; });
      const cashierRows = r.cashiers.map(function (c) { return { label: c.label + ' (' + c.count + ' tickets)', value: c.value }; });
      const methodTableRows = r.methods.map(function (m) {
        return '<tr><td>' + esc(m.label) + '</td><td class="num">' + esc(money(m.sales)) + '</td><td class="num">' + esc(money(m.returns)) + '</td><td class="num"><strong>' + esc(money(m.net)) + '</strong></td></tr>';
      }).join('');
      const dayTableRows = r.days.slice().reverse().map(function (d) {
        return '<tr><td>' + esc(self._fmtDate(d.date + 'T12:00:00')) + '</td><td class="num">' + esc(d.count) + '</td><td class="num">' + esc(money(d.gross)) + '</td><td class="num">' + esc(money(d.returns)) + '</td><td class="num"><strong>' + esc(money(round2(d.gross - d.returns))) + '</strong></td></tr>';
      }).join('') || '<tr><td colspan="5"><div class="kc-empty" style="padding:1rem;"><span>Aucune vente sur la période.</span></div></td></tr>';
      return '<div class="kc-stack">' +
        '<div class="kc-card kc-card-pad">' +
          '<div class="kc-card-head">' +
            '<div><h3 class="kc-card-title">Rapports de caisse</h3><div class="kc-muted">Du ' + esc(self._fmtDate(r.from + 'T12:00:00')) + ' au ' + esc(self._fmtDate(r.to + 'T12:00:00')) + ' · ' + esc(self.currency()) + '</div></div>' +
            '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.exportReportCsv()">Exporter CSV</button>' +
          '</div>' +
          '<div class="kc-row" style="gap:0.6rem;align-items:center;">' +
            '<div class="kc-chips">' + presets + '</div>' +
            '<span class="kc-spacer"></span>' +
            '<input type="date" class="kc-input" style="width:auto;" value="' + esc(r.from) + '" onchange="KivoCaisse.setReportDate(\'from\', this.value)" title="Du">' +
            '<input type="date" class="kc-input" style="width:auto;" value="' + esc(r.to) + '" onchange="KivoCaisse.setReportDate(\'to\', this.value)" title="Au">' +
          '</div>' +
        '</div>' +
        '<div class="kc-kpi-grid">' +
          '<div class="kc-kpi"><div class="kc-kpi-label">CA brut</div><div class="kc-kpi-value">' + esc(money(r.gross)) + '</div><div class="kc-kpi-sub">' + r.count + ' ticket(s)</div></div>' +
          '<div class="kc-kpi"><div class="kc-kpi-label">CA net</div><div class="kc-kpi-value green">' + esc(money(r.net)) + '</div><div class="kc-kpi-sub">Après retours</div></div>' +
          '<div class="kc-kpi"><div class="kc-kpi-label">Panier moyen</div><div class="kc-kpi-value blue">' + esc(money(r.avg)) + '</div><div class="kc-kpi-sub">Par ticket</div></div>' +
          '<div class="kc-kpi"><div class="kc-kpi-label">Retours</div><div class="kc-kpi-value ' + (r.returnsTotal > 0 ? 'red' : '') + '">' + esc(money(r.returnsTotal)) + '</div><div class="kc-kpi-sub">' + r.returns.length + ' retour(s)</div></div>' +
          '<div class="kc-kpi"><div class="kc-kpi-label">Articles vendus</div><div class="kc-kpi-value">' + esc(r.itemsCount) + '</div><div class="kc-kpi-sub">Quantités cumulées</div></div>' +
        '</div>' +
        '<div class="kc-grid-2">' +
          '<div class="kc-card kc-card-pad"><div class="kc-card-head"><h3 class="kc-card-title">Ventes par jour</h3></div>' + barsHtml(dayRows, money) + '</div>' +
          '<div class="kc-card kc-card-pad"><div class="kc-card-head"><h3 class="kc-card-title">Moyens de paiement (net)</h3></div>' + barsHtml(methodRows, money) +
            (methodTableRows ? '<div class="kc-table-wrap" style="margin-top:0.75rem;"><table class="kc-table"><thead><tr><th>Moyen</th><th class="num">Ventes</th><th class="num">Retours</th><th class="num">Net</th></tr></thead><tbody>' + methodTableRows + '</tbody></table></div>' : '') +
          '</div>' +
        '</div>' +
        '<div class="kc-grid-2">' +
          '<div class="kc-card kc-card-pad"><div class="kc-card-head"><h3 class="kc-card-title">Top produits (CA)</h3></div>' + barsHtml(productRows, money) + '</div>' +
          '<div class="kc-card kc-card-pad"><div class="kc-card-head"><h3 class="kc-card-title">Ventes par catégorie</h3></div>' + barsHtml(catRows, money) + '</div>' +
        '</div>' +
        '<div class="kc-grid-2">' +
          '<div class="kc-card kc-card-pad"><div class="kc-card-head"><h3 class="kc-card-title">Ventes par caissier</h3></div>' + barsHtml(cashierRows, money) + '</div>' +
          '<div class="kc-card kc-card-pad"><div class="kc-card-head"><h3 class="kc-card-title">Détail par jour</h3></div>' +
            '<div class="kc-table-wrap"><table class="kc-table"><thead><tr><th>Jour</th><th class="num">Tickets</th><th class="num">Ventes</th><th class="num">Retours</th><th class="num">Net</th></tr></thead><tbody>' + dayTableRows + '</tbody></table></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    },
    exportReportCsv: function () {
      const r = this.reportData();
      if (!r.sales.length) { this.toast('Aucune vente sur la période à exporter.', 'info'); return; }
      const x = this._csvCell;
      const header = ['Numero', 'Date', 'Heure', 'Caissier', 'Client', 'Articles', 'Sous-total', 'Remise', 'TVA', 'Total', 'Retours', 'Paiement', 'Statut'];
      const rows = r.sales.map(function (s) {
        const st = KC.saleStatus(s);
        return [s.number, KC._fmtDate(s.date), KC._fmtTime(s.date), s.userName || '', (s.customer && s.customer.name) || '',
          (s.items || []).map(function (it) { return it.qty + 'x ' + it.name; }).join(' | '),
          s.subtotal, s.discount, s.tax, s.total, s.returnedTotal || 0, KC.salePaymentLabel(s),
          st === 'refunded' ? 'Rembourse' : (st === 'partial' ? 'Retour partiel' : 'Paye')].map(x).join(';');
      });
      const csv = '\uFEFF' + header.join(';') + '\n' + rows.join('\n');
      this._download('kivo-caisse-rapport-' + r.from + '_' + r.to + '.csv', csv, 'text/csv;charset=utf-8');
      this.toast(r.sales.length + ' vente(s) exportée(s).', 'success');
    },

    /* -------------------------------------------------------------------
       RÉGLAGES (entreprises / établissements / caisses / ticket / données)
       ------------------------------------------------------------------- */
    settingsHtml: function () {
      if (this.isMember()) {
        return '<div class="kc-card kc-card-pad"><div class="kc-notice kc-notice-blue"><span>Les réglages de la caisse (entreprises, caisses, ticket) sont gérés par le Directeur de l’entreprise.</span></div></div>';
      }
      const self = this;
      const co = this.company();
      const est = this.establishment();
      const reg = this.register();
      const s = this.data.settings;
      const coList = this.companies().map(function (c) {
        const active = c.id === co.id;
        return '<div class="kc-entity' + (active ? ' active' : '') + '">' +
          '<div><div class="kc-entity-name">' + esc(c.name) + (active ? ' <span class="kc-badge kc-badge-green">Active</span>' : '') + '</div>' +
          '<div class="kc-entity-meta">' + esc([c.currency || KC.currency(), c.phone, c.address].filter(Boolean).join(' · ') || '—') + '</div></div>' +
          '<div class="kc-row" style="gap:0.3rem;">' +
            (!active ? '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.setCompany(\'' + esc(c.id) + '\')">Activer</button>' : '') +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openCompanyModal(\'' + esc(c.id) + '\')">Modifier</button>' +
            (self.companies().length > 1 ? '<button type="button" class="kc-btn kc-btn-danger kc-btn-sm" onclick="KivoCaisse.confirmDeleteCompany(\'' + esc(c.id) + '\')">Suppr.</button>' : '') +
          '</div>' +
        '</div>';
      }).join('');
      const estList = this.establishments().map(function (e) {
        const active = e.id === est.id;
        return '<div class="kc-entity' + (active ? ' active' : '') + '">' +
          '<div><div class="kc-entity-name">' + esc(e.name) + (active ? ' <span class="kc-badge kc-badge-green">Actif</span>' : '') + '</div>' +
          '<div class="kc-entity-meta">' + esc([e.address, e.phone].filter(Boolean).join(' · ') || '—') + '</div></div>' +
          '<div class="kc-row" style="gap:0.3rem;">' +
            (!active ? '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.setEstablishment(\'' + esc(e.id) + '\')">Activer</button>' : '') +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openEstablishmentModal(\'' + esc(e.id) + '\')">Modifier</button>' +
            (self.establishments().length > 1 ? '<button type="button" class="kc-btn kc-btn-danger kc-btn-sm" onclick="KivoCaisse.confirmDeleteEstablishment(\'' + esc(e.id) + '\')">Suppr.</button>' : '') +
          '</div>' +
        '</div>';
      }).join('');
      const regList = this.registers().map(function (r) {
        const active = r.id === reg.id;
        const openSession = (self.data.sessions || []).some(function (x) { return x.registerId === r.id && x.status === 'open'; });
        return '<div class="kc-entity' + (active ? ' active' : '') + '">' +
          '<div><div class="kc-entity-name">' + esc(r.name) + (active ? ' <span class="kc-badge kc-badge-green">Active</span>' : '') + (openSession ? ' <span class="kc-badge kc-badge-blue">Session ouverte</span>' : '') + '</div>' +
          '<div class="kc-entity-meta">Code : ' + esc(r.code || '—') + '</div></div>' +
          '<div class="kc-row" style="gap:0.3rem;">' +
            (!active ? '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.setRegister(\'' + esc(r.id) + '\')">Activer</button>' : '') +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openRegisterModal(\'' + esc(r.id) + '\')">Modifier</button>' +
            (self.registers().length > 1 && !openSession ? '<button type="button" class="kc-btn kc-btn-danger kc-btn-sm" onclick="KivoCaisse.confirmDeleteRegister(\'' + esc(r.id) + '\')">Suppr.</button>' : '') +
          '</div>' +
        '</div>';
      }).join('');
      const curOpts = ['FCFA', 'EUR', 'USD', 'CDF', 'GNF', 'MAD', 'XAF', 'XOF'].map(function (c) {
        return '<option value="' + c + '"' + ((s.currency || this.currency()) === c ? ' selected' : '') + '>' + c + '</option>';
      }.bind(this)).join('');
      return '<div class="kc-stack">' +
        '<div class="kc-card kc-card-pad">' +
          '<div class="kc-card-head"><div><h3 class="kc-card-title">Entreprises</h3><div class="kc-muted">Un même compte peut gérer plusieurs entreprises, chacune avec ses produits, tickets et caisses.</div></div>' +
            '<button type="button" class="kc-btn kc-btn-primary kc-btn-sm" onclick="KivoCaisse.openCompanyModal()">+ Ajouter une entreprise</button></div>' +
          '<div class="kc-entity-list">' + coList + '</div>' +
        '</div>' +
        '<div class="kc-card kc-card-pad">' +
          '<div class="kc-card-head"><div><h3 class="kc-card-title">Établissements · ' + esc(co.name) + '</h3><div class="kc-muted">Points de vente / agences de l’entreprise active.</div></div>' +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openEstablishmentModal()">+ Ajouter un établissement</button></div>' +
          '<div class="kc-entity-list">' + estList + '</div>' +
        '</div>' +
        '<div class="kc-card kc-card-pad">' +
          '<div class="kc-card-head"><div><h3 class="kc-card-title">Caisses · ' + esc(est.name) + '</h3><div class="kc-muted">Chaque caisse possède ses propres sessions et son propre fond de caisse.</div></div>' +
            '<button type="button" class="kc-btn kc-btn-light kc-btn-sm" onclick="KivoCaisse.openRegisterModal()">+ Ajouter une caisse</button></div>' +
          '<div class="kc-entity-list">' + regList + '</div>' +
        '</div>' +
        '<div class="kc-card kc-card-pad">' +
          '<div class="kc-card-head"><div><h3 class="kc-card-title">Ticket & paramètres de vente</h3><div class="kc-muted">Modifications enregistrées immédiatement.</div></div></div>' +
          '<div class="kc-form-grid">' +
            '<div class="kc-field span-2"><label>En-tête du ticket</label><input type="text" class="kc-input" value="' + esc(s.receiptHeader || '') + '" onchange="KivoCaisse.setSetting(\'receiptHeader\', this.value)" placeholder="' + esc(co.name) + '"></div>' +
            '<div class="kc-field span-2"><label>Pied du ticket</label><textarea class="kc-textarea" onchange="KivoCaisse.setSetting(\'receiptFooter\', this.value)">' + esc(s.receiptFooter || '') + '</textarea></div>' +
            '<div class="kc-field"><label>Préfixe des tickets</label><input type="text" class="kc-input" value="' + esc(s.ticketPrefix) + '" onchange="KivoCaisse.setSetting(\'ticketPrefix\', this.value)" placeholder="T-"></div>' +
            '<div class="kc-field"><label>Devise</label><select class="kc-select" onchange="KivoCaisse.setSetting(\'currency\', this.value)">' + curOpts + '</select></div>' +
            '<div class="kc-field"><label>TVA par défaut (%)</label><input type="number" class="kc-input" min="0" step="0.5" value="' + esc(s.defaultTaxRate) + '" onchange="KivoCaisse.setSetting(\'defaultTaxRate\', this.value)"></div>' +
            '<div class="kc-field"><label>Seuil stock bas (défaut)</label><input type="number" class="kc-input" min="0" step="1" value="' + esc(s.lowStockThreshold) + '" onchange="KivoCaisse.setSetting(\'lowStockThreshold\', this.value)"></div>' +
          '</div>' +
          '<div class="kc-row" style="gap:1.4rem;margin-top:0.75rem;">' +
            '<label class="kc-checkbox"><input type="checkbox"' + (s.taxIncluded ? ' checked' : '') + ' onchange="KivoCaisse.setSetting(\'taxIncluded\', this.checked)"> Prix affichés TTC (TVA incluse)</label>' +
            '<label class="kc-checkbox"><input type="checkbox"' + (s.autoPrint ? ' checked' : '') + ' onchange="KivoCaisse.setSetting(\'autoPrint\', this.checked)"> Imprimer automatiquement le ticket après paiement</label>' +
          '</div>' +
          '<div class="kc-muted" style="margin-top:0.6rem;">Les mentions fiscales du ticket (n° contribuable, RCCM, mentions légales, pays) se configurent dans <strong>Entreprises → Modifier</strong> pour chaque entreprise.</div>' +
        '</div>' +
        '<div class="kc-card kc-card-pad">' +
          '<div class="kc-card-head"><div><h3 class="kc-card-title">Imprimante & encaissement mobile</h3><div class="kc-muted">Impression navigateur/PDF (58/80 mm, A4) ou imprimante thermique Bluetooth ESC/POS depuis le téléphone.</div></div></div>' +
          '<div id="kc-printer-status" class="kc-notice kc-notice-slate" style="margin-bottom:0.75rem;"></div>' +
          '<div class="kc-form-grid">' +
            '<div class="kc-field"><label>Mode d’impression</label><select class="kc-select" onchange="KivoCaisse.setSetting(\'printerMode\', this.value)">' +
              '<option value="browser"' + ((s.printerMode || 'browser') === 'browser' ? ' selected' : '') + '>Navigateur / PDF</option>' +
              '<option value="bluetooth"' + (s.printerMode === 'bluetooth' ? ' selected' : '') + '>Imprimante Bluetooth (ESC/POS)</option>' +
              '<option value="desktop_tcp"' + (s.printerMode === 'desktop_tcp' ? ' selected' : '') + '>Imprimante USB / Réseau PC (9100)</option>' +
            '</select></div>' +
            '<div class="kc-field"><label>Largeur du papier</label><select class="kc-select" onchange="KivoCaisse.setSetting(\'printerWidth\', this.value)">' +
              '<option value="58"' + (String(s.printerWidth || '80') === '58' ? ' selected' : '') + '>58 mm (32 colonnes)</option>' +
              '<option value="80"' + (String(s.printerWidth || '80') === '80' ? ' selected' : '') + '>80 mm (48 colonnes)</option>' +
            '</select></div>' +
          '</div>' +
          '<div class="kc-row" style="margin-top:0.75rem;flex-wrap:wrap;">' +
            '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.btConnect()">Connecter une imprimante Bluetooth</button>' +
            '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.btTestPrint()">Ticket test</button>' +
            '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.btDisconnect()">Déconnecter</button>' +
          '</div>' +
          '<div class="kc-notice kc-notice-amber" style="margin-top:0.75rem;"><span><strong>Compatibilité :</strong> l’impression Bluetooth directe fonctionne avec Chrome/Edge sur Android ou ordinateur et les imprimantes thermiques ESC/POS 58/80 mm. Sur iPhone (Safari), utilisez le bouton <strong>Partager</strong> du ticket ou l’impression navigateur/PDF.</span></div>' +
        '</div>' +
        '<div class="kc-card kc-card-pad">' +
          '<div class="kc-card-head"><div><h3 class="kc-card-title">Données & synchronisation</h3><div class="kc-muted">Les données sont enregistrées sur cet appareil et synchronisées dans Supabase lorsque les tables caisse_* sont installées.</div></div></div>' +
          '<div id="kc-cloud-status" style="margin-bottom:0.75rem;">' + this.cloudStatusHtml() + '</div>' +
          '<div class="kc-row">' +
            '<button type="button" class="kc-btn kc-btn-blue" onclick="KivoCaisse.syncNow()">Synchroniser maintenant</button>' +
            '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.exportAllJson()">Exporter les données (JSON)</button>' +
            '<label class="kc-btn kc-btn-light" style="cursor:pointer;">Importer un fichier JSON<input type="file" accept=".json,application/json" style="display:none;" onchange="KivoCaisse.importJsonFile(this)"></label>' +
            '<span class="kc-spacer"></span>' +
            '<button type="button" class="kc-btn kc-btn-danger" onclick="KivoCaisse.confirmResetCaisse()">Réinitialiser la caisse</button>' +
          '</div>' +
          '<div class="kc-notice kc-notice-slate" style="margin-top:0.75rem;"><span><strong>Séparation caisse / facturation :</strong> les tickets de caisse sont stockés dans leurs propres tables et n’apparaissent jamais dans les factures. La réinitialisation de la caisse ne touche ni aux factures, ni aux clients, ni aux paramètres de l’entreprise.</span></div>' +
        '</div>' +
      '</div>';
    },

    /* --- Entreprises --- */
    openCompanyModal: function (id) {
      const c = id ? this.companies().find(function (x) { return x.id === id; }) : null;
      const v = c || { name: '', phone: '', email: '', address: '', taxId: '', currency: this.currency() };
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">' + (c ? 'Modifier l’entreprise' : 'Nouvelle entreprise') + '</h3>' +
              '<p class="kc-modal-sub">Les produits et tickets sont propres à chaque entreprise.</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button></div>' +
            '<div class="kc-modal-body">' +
              '<input type="hidden" id="kc-co-id" value="' + esc(c ? c.id : '') + '">' +
              '<div class="kc-form-grid">' +
                '<div class="kc-field span-2"><label>Nom de l’entreprise *</label><input type="text" id="kc-co-name" class="kc-input" value="' + esc(v.name) + '"></div>' +
                '<div class="kc-field"><label>Téléphone</label><input type="text" id="kc-co-phone" class="kc-input" value="' + esc(v.phone || '') + '"></div>' +
                '<div class="kc-field"><label>Email</label><input type="email" id="kc-co-email" class="kc-input" value="' + esc(v.email || '') + '"></div>' +
                '<div class="kc-field span-2"><label>Adresse</label><input type="text" id="kc-co-address" class="kc-input" value="' + esc(v.address || '') + '"></div>' +
                '<div class="kc-field"><label>Identifiant fiscal (NIF, NINEA, IFU…)</label><input type="text" id="kc-co-tax" class="kc-input" value="' + esc(v.taxId || '') + '"></div>' +
                '<div class="kc-field"><label>Pays (mentions du ticket)</label><select id="kc-co-country" class="kc-select">' +
                  KC.COUNTRIES.map(function (ct) { return '<option value="' + ct.code + '"' + ((v.country || 'CG') === ct.code ? ' selected' : '') + '>' + esc(ct.name) + '</option>'; }).join('') +
                '</select></div>' +
                '<div class="kc-field"><label>Registre du commerce (RCCM, RCS…)</label><input type="text" id="kc-co-register" class="kc-input" value="' + esc(v.tradeRegister || '') + '"></div>' +
                '<div class="kc-field"><label>Devise</label><select id="kc-co-currency" class="kc-select">' +
                  ['FCFA', 'EUR', 'USD', 'CDF', 'GNF', 'MAD', 'XAF', 'XOF'].map(function (cur) { return '<option value="' + cur + '"' + (v.currency === cur ? ' selected' : '') + '>' + cur + '</option>'; }).join('') +
                '</select></div>' +
                '<div class="kc-field span-2"><label>Mentions légales / fiscales du ticket</label><textarea id="kc-co-legal" class="kc-textarea" placeholder="Ex. : Prix TTC — TVA incluse. Mentions obligatoires propres à votre pays.">' + esc(v.legalMentions || '') + '</textarea></div>' +
              '</div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.saveCompany()">' + (c ? 'Enregistrer' : 'Créer l’entreprise') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    },
    saveCompany: function () {
      const id = this._val('kc-co-id');
      const name = String(this._val('kc-co-name') || '').trim();
      if (!name) { this.toast('Le nom de l’entreprise est obligatoire.', 'warning'); return; }
      const now = this._now();
      const patch = {
        name: name,
        phone: String(this._val('kc-co-phone') || '').trim(),
        email: String(this._val('kc-co-email') || '').trim(),
        address: String(this._val('kc-co-address') || '').trim(),
        taxId: String(this._val('kc-co-tax') || '').trim(),
        country: this._val('kc-co-country') || 'CG',
        tradeRegister: String(this._val('kc-co-register') || '').trim(),
        legalMentions: String(this._val('kc-co-legal') || '').trim(),
        currency: this._val('kc-co-currency') || 'FCFA',
        updatedAt: now
      };
      const existing = id ? this.companies().find(function (x) { return x.id === id; }) : null;
      if (existing) {
        Object.assign(existing, patch);
      } else {
        const company = Object.assign({ id: uid(), createdAt: now }, patch);
        this.data.companies.push(company);
        const est = { id: uid(), companyId: company.id, name: 'Établissement principal', address: patch.address, phone: patch.phone, createdAt: now, updatedAt: now };
        this.data.establishments.push(est);
        const reg = { id: uid(), establishmentId: est.id, name: 'Caisse 1', code: 'C1', createdAt: now, updatedAt: now };
        this.data.registers.push(reg);
        this.data.activeCompanyId = company.id;
        this.data.activeEstablishmentId = est.id;
        this.data.activeRegisterId = reg.id;
        this.ui.cart = [];
      }
      this.ensureContext();
      this.persist(['companies', 'establishments', 'registers']);
      this.closeModal();
      this.render();
      this.toast('Entreprise « ' + name + ' » enregistrée.', 'success');
    },
    confirmDeleteCompany: function (id) {
      const c = this.companies().find(function (x) { return x.id === id; });
      if (!c) return;
      if (this.companies().length <= 1) { this.toast('Impossible de supprimer la seule entreprise.', 'info'); return; }
      const self = this;
      this.openConfirm('Supprimer l’entreprise ?', '« ' + c.name + ' » sera retirée de la caisse (établissements, caisses et produits masqués). Les tickets déjà émis restent conservés en historique.', function () { self.deleteCompany(id); });
    },
    deleteCompany: function (id) {
      const now = this._now();
      const c = (this.data.companies || []).find(function (x) { return x.id === id; });
      if (!c) return;
      c.deleted = true; c.updatedAt = now;
      (this.data.establishments || []).forEach(function (e) { if (e.companyId === id) { e.deleted = true; e.updatedAt = now; } });
      (this.data.registers || []).forEach(function (r) {
        if (e2c(r)) { r.deleted = true; r.updatedAt = now; }
      });
      function e2c(r) {
        const est = (KC.data.establishments || []).find(function (e) { return e.id === r.establishmentId; });
        return est && est.companyId === id;
      }
      (this.data.products || []).forEach(function (p) { if (p.companyId === id) { p.deleted = true; p.updatedAt = now; } });
      this.data.activeCompanyId = '';
      this.data.activeEstablishmentId = '';
      this.data.activeRegisterId = '';
      this.ensureContext();
      this.ui.cart = [];
      this.persist(['companies', 'establishments', 'registers', 'products']);
      this.render();
      this.toast('Entreprise supprimée de la caisse.', 'info');
    },

    /* --- Établissements --- */
    openEstablishmentModal: function (id) {
      const e = id ? this.establishments().find(function (x) { return x.id === id; }) : null;
      const v = e || { name: '', address: '', phone: '' };
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">' + (e ? 'Modifier l’établissement' : 'Nouvel établissement') + '</h3>' +
              '<p class="kc-modal-sub">' + esc(this.company().name) + '</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button></div>' +
            '<div class="kc-modal-body">' +
              '<input type="hidden" id="kc-est-id" value="' + esc(e ? e.id : '') + '">' +
              '<div class="kc-field"><label>Nom de l’établissement *</label><input type="text" id="kc-est-name" class="kc-input" value="' + esc(v.name) + '" placeholder="Ex. Boutique Centre-ville"></div>' +
              '<div class="kc-field"><label>Adresse</label><input type="text" id="kc-est-address" class="kc-input" value="' + esc(v.address || '') + '"></div>' +
              '<div class="kc-field"><label>Téléphone</label><input type="text" id="kc-est-phone" class="kc-input" value="' + esc(v.phone || '') + '"></div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.saveEstablishment()">' + (e ? 'Enregistrer' : 'Créer l’établissement') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    },
    saveEstablishment: function () {
      const id = this._val('kc-est-id');
      const name = String(this._val('kc-est-name') || '').trim();
      if (!name) { this.toast('Le nom de l’établissement est obligatoire.', 'warning'); return; }
      const co = this.company();
      const now = this._now();
      const patch = { name: name, address: String(this._val('kc-est-address') || '').trim(), phone: String(this._val('kc-est-phone') || '').trim(), updatedAt: now };
      const existing = id ? this.establishments().find(function (x) { return x.id === id; }) : null;
      if (existing) {
        Object.assign(existing, patch);
      } else {
        const est = Object.assign({ id: uid(), companyId: co.id, createdAt: now }, patch);
        this.data.establishments.push(est);
        const reg = { id: uid(), establishmentId: est.id, name: 'Caisse 1', code: 'C1', createdAt: now, updatedAt: now };
        this.data.registers.push(reg);
        this.data.activeEstablishmentId = est.id;
        this.data.activeRegisterId = reg.id;
        this.ui.cart = [];
      }
      this.ensureContext();
      this.persist(['establishments', 'registers']);
      this.closeModal();
      this.render();
      this.toast('Établissement « ' + name + ' » enregistré.', 'success');
    },
    confirmDeleteEstablishment: function (id) {
      const e = this.establishments().find(function (x) { return x.id === id; });
      if (!e) return;
      if (this.establishments().length <= 1) { this.toast('Impossible de supprimer le seul établissement de l’entreprise.', 'info'); return; }
      const self = this;
      this.openConfirm('Supprimer l’établissement ?', '« ' + e.name + ' » et ses caisses seront retirés. L’historique des tickets reste conservé.', function () { self.deleteEstablishment(id); });
    },
    deleteEstablishment: function (id) {
      const now = this._now();
      const e = (this.data.establishments || []).find(function (x) { return x.id === id; });
      if (!e) return;
      e.deleted = true; e.updatedAt = now;
      (this.data.registers || []).forEach(function (r) { if (r.establishmentId === id) { r.deleted = true; r.updatedAt = now; } });
      this.data.activeEstablishmentId = '';
      this.data.activeRegisterId = '';
      this.ensureContext();
      this.ui.cart = [];
      this.persist(['establishments', 'registers']);
      this.render();
      this.toast('Établissement supprimé.', 'info');
    },

    /* --- Caisses --- */
    openRegisterModal: function (id) {
      const r = id ? this.registers().find(function (x) { return x.id === id; }) : null;
      const v = r || { name: '', code: '' };
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">' + (r ? 'Modifier la caisse' : 'Nouvelle caisse') + '</h3>' +
              '<p class="kc-modal-sub">' + esc(this.establishment().name) + '</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button></div>' +
            '<div class="kc-modal-body">' +
              '<input type="hidden" id="kc-reg-id" value="' + esc(r ? r.id : '') + '">' +
              '<div class="kc-field"><label>Nom de la caisse *</label><input type="text" id="kc-reg-name" class="kc-input" value="' + esc(v.name) + '" placeholder="Ex. Caisse comptoir 1"></div>' +
              '<div class="kc-field"><label>Code court</label><input type="text" id="kc-reg-code" class="kc-input" value="' + esc(v.code || '') + '" placeholder="Ex. C1"></div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" class="kc-btn kc-btn-primary" onclick="KivoCaisse.saveRegister()">' + (r ? 'Enregistrer' : 'Créer la caisse') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    },
    saveRegister: function () {
      const id = this._val('kc-reg-id');
      const name = String(this._val('kc-reg-name') || '').trim();
      const code = String(this._val('kc-reg-code') || '').trim();
      if (!name) { this.toast('Le nom de la caisse est obligatoire.', 'warning'); return; }
      const est = this.establishment();
      const now = this._now();
      const existing = id ? this.registers().find(function (x) { return x.id === id; }) : null;
      if (existing) {
        existing.name = name; existing.code = code; existing.updatedAt = now;
      } else {
        const reg = { id: uid(), establishmentId: est.id, name: name, code: code || ('C' + (this.registers().length + 1)), createdAt: now, updatedAt: now };
        this.data.registers.push(reg);
        this.data.activeRegisterId = reg.id;
        this.ui.cart = [];
      }
      this.ensureContext();
      this.persist(['registers']);
      this.closeModal();
      this.render();
      this.toast('Caisse « ' + name + ' » enregistrée.', 'success');
    },
    confirmDeleteRegister: function (id) {
      const r = this.registers().find(function (x) { return x.id === id; });
      if (!r) return;
      if (this.registers().length <= 1) { this.toast('Impossible de supprimer la seule caisse de l’établissement.', 'info'); return; }
      const self = this;
      this.openConfirm('Supprimer la caisse ?', '« ' + r.name + ' » sera retirée. L’historique de ses sessions et tickets reste conservé.', function () { self.deleteRegister(id); });
    },
    deleteRegister: function (id) {
      const now = this._now();
      const r = (this.data.registers || []).find(function (x) { return x.id === id; });
      if (!r) return;
      const open = (this.data.sessions || []).some(function (s) { return s.registerId === id && s.status === 'open'; });
      if (open) { this.toast('Clôturez d’abord la session ouverte sur cette caisse.', 'warning'); return; }
      r.deleted = true; r.updatedAt = now;
      if (this.data.activeRegisterId === id) this.data.activeRegisterId = '';
      this.ensureContext();
      this.ui.cart = [];
      this.persist(['registers']);
      this.render();
      this.toast('Caisse supprimée.', 'info');
    },

    /* --- Paramètres --- */
    setSetting: function (key, value) {
      const s = this.data.settings;
      if (key === 'taxIncluded' || key === 'autoPrint' || key === 'showLogoOnReceipt' || key === 'useDotLeader') s[key] = !!value;
      else if (key === 'defaultTaxRate' || key === 'lowStockThreshold' || key === 'printerPort') s[key] = Math.max(0, num(value, 0));
      else s[key] = value == null ? '' : String(value);
      s.updatedAt = this._now();
      this.persist(['settings']);
      if (key.indexOf('printer') === 0 && typeof this._updatePrinterUi === 'function') this._updatePrinterUi();
      if (typeof this._refreshTopbarStatusDots === 'function') this._refreshTopbarStatusDots();
      this.toast('Paramètre enregistré.', 'success', 1800);
    },

    /* --- Données (JSON / reset) --- */
    exportAllJson: function () {
      const co = this.company();
      const safeName = String((co && co.name) || 'caisse').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      KC._download('kivo-caisse-' + (safeName || 'entreprise') + '-' + this._today() + '.json', JSON.stringify(this.data, null, 2), 'application/json');
      this.toast('Données de la caisse exportées.', 'success');
    },
    importJsonFile: function (input) {
      const self = this;
      const file = input && input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const parsed = JSON.parse(String(reader.result || ''));
          if (!parsed || typeof parsed !== 'object' || !parsed.version || !Array.isArray(parsed.companies)) {
            self.toast('Fichier JSON invalide : ce n’est pas une sauvegarde KIVO Caisse.', 'error');
            return;
          }
          self.data = self._migrate(parsed);
          self.ensureContext();
          self.ui.cart = [];
          self.persist(['companies', 'establishments', 'registers', 'products', 'sessions', 'sales', 'returns', 'movements', 'settings']);
          self.render();
          self.toast('Données de la caisse importées.', 'success');
        } catch (e) {
          self.toast('Impossible de lire le fichier JSON.', 'error');
        }
      };
      reader.readAsText(file);
    },
    confirmResetCaisse: function () {
      const self = this;
      this.openConfirm('Réinitialiser la caisse ?', 'Toutes les données locales de KIVO Caisse (produits, tickets, sessions) seront effacées sur cet appareil. La Facturation (factures, devis, clients, paramètres) n’est pas touchée.', function () {
        try { localStorage.removeItem(self._storageKey()); } catch (_) {}
        self.data = null;
        self._dirty = {};
        self.ui.cart = [];
        self._load();
        self.ensureContext();
        self.render();
        self.toast('KIVO Caisse réinitialisée (facturation intacte).', 'info');
      });
    },

    /* -------------------------------------------------------------------
       IMPORT CSV / EXCEL
       ------------------------------------------------------------------- */
    openImportModal: function () {
      this._importFile = null;
      this._importPreview = null;
      this.ui.importUpdate = true;
      this._modal(
        '<div class="kc-modal-overlay" onclick="if(event.target===this)KivoCaisse.closeModal()">' +
          '<div class="kc-modal wide">' +
            '<div class="kc-modal-head"><div><h3 class="kc-modal-title">Importer des produits (CSV / Excel)</h3>' +
              '<p class="kc-modal-sub">Détection des doublons et des lignes en erreur avant import.</p></div>' +
              '<button type="button" class="kc-modal-close" onclick="KivoCaisse.closeModal()" aria-label="Fermer">✕</button></div>' +
            '<div class="kc-modal-body">' +
              '<div class="kc-notice kc-notice-blue"><span><strong>Colonnes reconnues :</strong> Nom (obligatoire), Prix (obligatoire), SKU/Référence, Code-barres, Catégorie, Stock, Coût, TVA, Unité, Seuil, Actif. Fichiers <strong>.csv</strong> (séparateur ; ou ,) ou <strong>.xlsx / .xls</strong>.</span></div>' +
              '<div class="kc-field"><label>Fichier à importer</label><input type="file" id="kc-import-file" class="kc-input" accept=".csv,.txt,.xlsx,.xls" onchange="KivoCaisse.onImportFileChange(this)"></div>' +
              '<label class="kc-checkbox"><input type="checkbox" id="kc-import-update" checked onchange="KivoCaisse.setImportUpdate(this.checked)"> Mettre à jour les produits en doublon (même réf., code-barres ou nom)</label>' +
              '<div id="kc-import-report"><div class="kc-muted" style="font-size:0.82rem;">Sélectionnez un fichier pour analyser son contenu.</div></div>' +
            '</div>' +
            '<div class="kc-modal-foot">' +
              '<button type="button" class="kc-btn kc-btn-light" onclick="KivoCaisse.closeModal()">Annuler</button>' +
              '<button type="button" id="kc-import-confirm" class="kc-btn kc-btn-primary" disabled onclick="KivoCaisse.confirmImport()">Importer</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    },
    setImportUpdate: function (checked) {
      this.ui.importUpdate = !!checked;
      this.renderImportReport();
    },
    onImportFileChange: function (input) {
      this._importFile = (input && input.files && input.files[0]) || null;
      this._importPreview = null;
      this.renderImportReport();
      if (this._importFile) this.analyzeImportFile();
    },
    renderImportReport: function () {
      const box = document.getElementById('kc-import-report');
      const btn = document.getElementById('kc-import-confirm');
      if (!box) return;
      const p = this._importPreview;
      const self = this;
      if (!p) {
        box.innerHTML = this._importFile
          ? '<div class="kc-notice kc-notice-slate"><span>Analyse du fichier « ' + esc(this._importFile.name) + ' »…</span></div>'
          : '<div class="kc-muted" style="font-size:0.82rem;">Sélectionnez un fichier pour analyser son contenu.</div>';
        if (btn) btn.disabled = true;
        return;
      }
      if (p.fatal) {
        box.innerHTML = '<div class="kc-notice kc-notice-amber"><span>' + esc(p.fatal) + '</span></div>';
        if (btn) btn.disabled = true;
        btn.textContent = 'Importer';
        return;
      }
      const valid = p.rows.filter(function (r) { return r.status !== 'error'; });
      const news = p.rows.filter(function (r) { return r.status === 'new'; });
      const dups = p.rows.filter(function (r) { return r.status === 'dup'; });
      const errs = p.rows.filter(function (r) { return r.status === 'error'; });
      const toImport = news.length + (self.ui.importUpdate ? dups.length : 0);
      const shown = p.rows.slice(0, 120);
      const rowsHtml = shown.map(function (r) {
        let badge = '';
        if (r.status === 'new') badge = '<span class="kc-badge kc-badge-green">Nouveau</span>';
        else if (r.status === 'dup') badge = '<span class="kc-badge kc-badge-amber">Doublon' + (r.dupName ? ' · ' + esc(r.dupName) : '') + '</span>';
        else badge = '<span class="kc-badge kc-badge-red">Erreur</span> <span class="kc-muted">' + esc(r.error || '') + '</span>';
        return '<tr><td class="num">' + esc(r.line) + '</td><td><strong>' + esc(r.name || '—') + '</strong>' +
          (r.sku ? '<div class="kc-muted">Réf. ' + esc(r.sku) + '</div>' : '') + '</td>' +
          '<td class="num">' + (r.price != null && isFinite(r.price) ? esc(self.money(r.price)) : '—') + '</td>' +
          '<td class="num">' + (r.stockManaged ? esc(r.stock) : '<span class="kc-muted">non géré</span>') + '</td>' +
          '<td>' + badge + '</td></tr>';
      }).join('');
      box.innerHTML =
        '<div class="kc-kpi-grid" style="margin-top:0.25rem;">' +
          '<div class="kc-kpi"><div class="kc-kpi-label">Nouveaux</div><div class="kc-kpi-value green">' + news.length + '</div></div>' +
          '<div class="kc-kpi"><div class="kc-kpi-label">Doublons</div><div class="kc-kpi-value blue">' + dups.length + '</div></div>' +
          '<div class="kc-kpi"><div class="kc-kpi-label">Erreurs ignorées</div><div class="kc-kpi-value red">' + errs.length + '</div></div>' +
        '</div>' +
        (p.rows.length
          ? '<div class="kc-table-wrap" style="margin-top:0.7rem;max-height:260px;overflow-y:auto;"><table class="kc-table"><thead><tr><th class="num">Ligne</th><th>Produit</th><th class="num">Prix</th><th class="num">Stock</th><th>Détection</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>'
          : '<div class="kc-notice kc-notice-amber" style="margin-top:0.6rem;"><span>Aucune ligne exploitable trouvée dans ce fichier.</span></div>') +
        (p.rows.length > shown.length ? '<div class="kc-muted" style="margin-top:0.4rem;">Aperçu limité aux ' + shown.length + ' premières lignes sur ' + p.rows.length + '.</div>' : '') +
        (dups.length && !this.ui.importUpdate ? '<div class="kc-muted" style="margin-top:0.4rem;">Les ' + dups.length + ' doublon(s) seront ignorés (mise à jour désactivée).</div>' : '');
      if (btn) {
        btn.disabled = toImport <= 0;
        btn.textContent = 'Importer ' + toImport + ' produit(s)';
      }
    },
    normalizeHeader: function (s) {
      return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    },
    parseNumLoose: function (v) {
      if (typeof v === 'number') return v;
      if (v == null) return NaN;
      let s = String(v).trim();
      if (!s) return NaN;
      s = s.replace(/\u00A0|\u202F|\s/g, '').replace(/[^\d,.\-]/g, '');
      if (!s) return NaN;
      const hasDot = s.indexOf('.') >= 0;
      const hasComma = s.indexOf(',') >= 0;
      if (hasDot && hasComma) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
        else s = s.replace(/,/g, '');
      } else if (hasComma) {
        if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
        else s = s.replace(/,/g, '');
      }
      const n = Number(s);
      return isFinite(n) ? n : NaN;
    },
    parseCSV: function (text) {
      const src = String(text || '').replace(/^\uFEFF/, '');
      const firstLine = src.split(/\r?\n/)[0] || '';
      let delim = ';';
      const count = function (ch) { return firstLine.split(ch).length - 1; };
      if (count(';') < count(',') && count(',') >= count('\t')) delim = ',';
      if (count('\t') > count(';') && count('\t') > count(',')) delim = '\t';
      const rows = [];
      let row = [];
      let cell = '';
      let inQuotes = false;
      for (let i = 0; i < src.length; i++) {
        const c = src[i];
        if (inQuotes) {
          if (c === '"') {
            if (src[i + 1] === '"') { cell += '"'; i++; }
            else inQuotes = false;
          } else cell += c;
        } else if (c === '"') {
          inQuotes = true;
        } else if (c === delim) {
          row.push(cell); cell = '';
        } else if (c === '\n' || c === '\r') {
          if (c === '\r' && src[i + 1] === '\n') i++;
          row.push(cell); cell = '';
          if (row.length > 1 || String(row[0]).trim() !== '') rows.push(row);
          row = [];
        } else {
          cell += c;
        }
      }
      if (cell !== '' || row.length) {
        row.push(cell);
        if (row.length > 1 || String(row[0]).trim() !== '') rows.push(row);
      }
      return rows;
    },
    _loadSheetJS: function () {
      return new Promise(function (resolve, reject) {
        if (window.XLSX) { resolve(window.XLSX); return; }
        const s = document.createElement('script');
        s.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
        s.onload = function () { window.XLSX ? resolve(window.XLSX) : reject(new Error('XLSX indisponible')); };
        s.onerror = function () { reject(new Error('Impossible de charger le lecteur Excel')); };
        document.head.appendChild(s);
      });
    },
    analyzeImportFile: async function () {
      const file = this._importFile;
      if (!file) return;
      let table;
      try {
        const lname = String(file.name || '').toLowerCase();
        if (lname.endsWith('.xlsx') || lname.endsWith('.xls')) {
          const XLSX = await this._loadSheetJS();
          const buf = await file.arrayBuffer();
          const wb = XLSX.read(buf, { type: 'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          table = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        } else {
          const text = await file.text();
          table = this.parseCSV(text);
        }
      } catch (e) {
        this._importPreview = { fatal: 'Lecture impossible : ' + ((e && e.message) || 'fichier illisible') + '. Pour Excel, essayez « Enregistrer sous → CSV ».', rows: [] };
        this.renderImportReport();
        return;
      }
      this._importPreview = this.buildImportPreview(table || []);
      this.renderImportReport();
    },
    buildImportPreview: function (table) {
      const rowsIn = (table || []).filter(function (r) { return Array.isArray(r) && r.some(function (c) { return String(c == null ? '' : c).trim() !== ''; }); });
      if (rowsIn.length < 2) return { fatal: 'Le fichier ne contient pas de lignes de données (en-tête + au moins un produit).', rows: [] };
      const headers = rowsIn[0].map(this.normalizeHeader);
      const findCol = function (cands) {
        for (let i = 0; i < headers.length; i++) {
          if (cands.indexOf(headers[i]) >= 0) return i;
        }
        return -1;
      };
      const cols = {
        name: findCol(['nom', 'name', 'produit', 'designation', 'libelle', 'article', 'item', 'description']),
        price: findCol(['prix', 'price', 'prixvente', 'prixunitaire', 'pu', 'prixttc', 'montant', 'prixdevente']),
        sku: findCol(['sku', 'reference', 'ref', 'code', 'codearticle', 'codeproduit']),
        barcode: findCol(['codebarre', 'barcode', 'ean', 'ean13', 'codebarres', 'codebarreproduit']),
        category: findCol(['categorie', 'category', 'famille', 'rayon', 'type']),
        stock: findCol(['stock', 'quantite', 'qte', 'qty', 'quantiteenstock', 'inventaire']),
        cost: findCol(['cout', 'cost', 'prixachat', 'prixrevient', 'achat']),
        unit: findCol(['unite', 'unit', 'mesure']),
        tax: findCol(['tva', 'tax', 'taxe', 'taux', 'tauxtva']),
        alert: findCol(['seuil', 'alerte', 'stockmin', 'seuilalerte', 'seuilalerte']),
        active: findCol(['actif', 'active', 'visible'])
      };
      if (cols.name < 0) {
        return { fatal: 'Colonne « Nom » introuvable dans la première ligne. En-têtes détectés : ' + headers.filter(Boolean).slice(0, 12).join(', ') + '.', rows: [] };
      }
      if (cols.price < 0) {
        return { fatal: 'Colonne « Prix » introuvable dans la première ligne. Ajoutez une colonne Prix (ou Prix de vente).', rows: [] };
      }
      const stockCol = cols.stock >= 0;
      const existing = this.products();
      const bySku = {}, byBarcode = {}, byName = {};
      existing.forEach(function (p) {
        if (p.sku) bySku[String(p.sku).trim().toLowerCase()] = p;
        if (p.barcode) byBarcode[String(p.barcode).trim().toLowerCase()] = p;
        if (p.name) byName[String(p.name).trim().toLowerCase()] = p;
      });
      const out = [];
      const cell = function (r, idx) { return idx >= 0 && idx < r.length ? r[idx] : ''; };
      for (let i = 1; i < rowsIn.length; i++) {
        const r = rowsIn[i];
        const lineNo = i + 1;
        const name = String(cell(r, cols.name) || '').trim();
        const priceRaw = cell(r, cols.price);
        const price = this.parseNumLoose(priceRaw);
        const sku = String(cell(r, cols.sku) || '').trim();
        const barcode = String(cell(r, cols.barcode) || '').trim();
        const category = String(cell(r, cols.category) || '').trim();
        const unit = String(cell(r, cols.unit) || '').trim();
        const stockRaw = cell(r, cols.stock);
        const stock = this.parseNumLoose(stockRaw);
        const cost = this.parseNumLoose(cell(r, cols.cost));
        const tax = this.parseNumLoose(cell(r, cols.tax));
        const alert = this.parseNumLoose(cell(r, cols.alert));
        const activeRaw = this.normalizeHeader(cell(r, cols.active));
        const row = {
          line: lineNo, name: name, price: price, sku: sku, barcode: barcode, category: category, unit: unit,
          stock: isFinite(stock) ? round2(stock) : 0, stockManaged: stockCol,
          cost: isFinite(cost) ? round2(cost) : null, taxRate: isFinite(tax) ? tax : null,
          stockAlert: isFinite(alert) ? alert : null,
          active: activeRaw ? ['oui', 'yes', 'true', '1', 'actif', 'o'].indexOf(activeRaw) >= 0 : null,
          status: 'new', dupId: '', dupName: '', error: ''
        };
        if (!name) { row.status = 'error'; row.error = 'Nom manquant'; out.push(row); continue; }
        if (!isFinite(price) || price < 0) { row.status = 'error'; row.error = 'Prix manquant ou invalide'; out.push(row); continue; }
        row.price = round2(price);
        let dup = null;
        if (sku && bySku[sku.toLowerCase()]) dup = bySku[sku.toLowerCase()];
        else if (barcode && byBarcode[barcode.toLowerCase()]) dup = byBarcode[barcode.toLowerCase()];
        else if (byName[name.toLowerCase()]) dup = byName[name.toLowerCase()];
        if (dup) {
          row.status = 'dup'; row.dupId = dup.id; row.dupName = dup.name;
        }
        out.push(row);
      }
      return { rows: out };
    },
    confirmImport: function () {
      const p = this._importPreview;
      if (!p || p.fatal || !p.rows || !p.rows.length) return;
      const update = !!this.ui.importUpdate;
      const co = this.company();
      const now = this._now();
      let created = 0, updated = 0, skipped = 0, errors = 0;
      const self = this;
      p.rows.forEach(function (row) {
        if (row.status === 'error') { errors++; return; }
        if (row.status === 'dup') {
          if (!update) { skipped++; return; }
          const ex = self.findProduct(row.dupId);
          if (!ex) { skipped++; return; }
          const beforeStock = num(ex.stock, 0);
          const wasManaged = !!ex.stockManaged;
          ex.name = ex.name || row.name;
          ex.price = row.price;
          if (row.cost != null) ex.cost = row.cost;
          if (row.category) ex.category = row.category;
          if (row.unit) ex.unit = row.unit;
          if (row.sku) ex.sku = row.sku;
          if (row.barcode) ex.barcode = row.barcode;
          if (row.taxRate != null) ex.taxRate = Math.max(0, row.taxRate);
          if (row.stockAlert != null) ex.stockAlert = Math.max(0, row.stockAlert);
          if (row.active != null) ex.active = row.active;
          if (row.stockManaged && row.stock != null) {
            ex.stockManaged = true;
            ex.stock = wasManaged ? beforeStock : 0;
            const delta = round2(row.stock - num(ex.stock, 0));
            if (delta !== 0) {
              self.applyStockDelta(ex, delta, { type: 'adjust', qty: delta, reason: 'Import produits', refId: ex.id, userName: self.actor().name });
            }
          }
          ex.updatedAt = now;
          updated++;
          return;
        }
        // Nouveau produit
        const product = {
          id: uid(), companyId: co.id, sku: row.sku || '', barcode: row.barcode || '', name: row.name,
          category: row.category || '', unit: row.unit || 'unité', price: row.price,
          cost: row.cost != null ? row.cost : 0,
          taxRate: row.taxRate != null ? Math.max(0, row.taxRate) : num(self.data.settings.defaultTaxRate, 0),
          stock: 0, stockManaged: !!row.stockManaged,
          stockAlert: row.stockAlert != null ? Math.max(0, row.stockAlert) : num(self.data.settings.lowStockThreshold, 5),
          active: row.active != null ? row.active : true,
          createdAt: now, updatedAt: now
        };
        self.data.products.unshift(product);
        if (product.stockManaged && num(row.stock, 0) !== 0) {
          self.applyStockDelta(product, num(row.stock, 0), { type: 'initial', qty: num(row.stock, 0), reason: 'Import produits — stock initial', refId: product.id, userName: self.actor().name });
        }
        created++;
      });
      this._importPreview = null;
      this._importFile = null;
      this.persist(['products', 'movements']);
      this.closeModal();
      this.render();
      const parts = [];
      if (created) parts.push(created + ' créé(s)');
      if (updated) parts.push(updated + ' mis à jour');
      if (skipped) parts.push(skipped + ' doublon(s) ignoré(s)');
      if (errors) parts.push(errors + ' ligne(s) en erreur ignorée(s)');
      this.toast('Import terminé : ' + (parts.join(', ') || 'aucun changement') + '.', 'success', 5200);
    }
  });

  // Fermeture d'une modale caisse avec Échap
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    const root = document.getElementById('kc-modal-root');
    if (root && root.innerHTML && root.innerHTML.trim() !== '') {
      KC.closeModal();
    }
  });
})();
