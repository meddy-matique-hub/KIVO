/**
 * KIVO MATIQUE — Document Templates Engine
 * 7 professional templates based on reference designs + gallery system
 * Fully reactive to all builder inputs, line items, and logo customizations (size, position, color extraction).
 */

window.KivoTemplates = {

  // ── Template Registry (17 models — 7 core + 10 Pro studio designs) ────
  builtIn: [
    { id: 'minimalist', name: 'Minimalist',      desc: 'Clair et concis, design épuré officiel KIVO.' },
    { id: 'corporate',  name: 'Corporate',       desc: 'Formel, bandeau bleu marine et structure nette.' },
    { id: 'elegant',    name: 'Elegant',         desc: 'Raffiné, dorure subtile et typographie noble.' },
    { id: 'modern',     name: 'Modern',          desc: 'Vibrant, dégradé coloré et badges arrondis.' },
    { id: 'clean',      name: 'Modern Clean',    desc: 'Clair, précis, liseré cyan et lisibilité optimale.' },
    { id: 'editorial',  name: 'Editorial',       desc: 'Typographie forte, contraste noir et rouge.' },
    { id: 'premium',    name: 'Premium',         desc: 'Édition exclusive sombre avec bande cuivre brossé.' },
    { id: 'strategy',   name: 'Studio Slate',    desc: 'Bandeau ardoise avec titre projet et colonne totaux.' },
    { id: 'ribbon',     name: 'Crimson Navy',    desc: 'Double ruban rose et marine avec badges structurés.' },
    { id: 'ledger',     name: 'Prestige Ledger', desc: 'Style mémorandum encadré marine, or et cachet.' },
    { id: 'prism',      name: 'Midnight Prism',  desc: 'En-tête géométrique prisme marine et accents or.' },
    { id: 'horizon',    name: 'Teal Horizon',    desc: 'Lignes épurées bleu pétrole et bloc total pastel.' },
    { id: 'violet',     name: 'Violet Studio',   desc: 'Design agence violet moderne avec pied structuré.' },
    { id: 'cobalt',     name: 'Cobalt Pill',     desc: 'Lignes en pilules arrondies bleu roi et fond doux.' },
    { id: 'sage',       name: 'Botanical Sage',  desc: 'Éditorial vert sauge raffiné sur papier crème.' },
    { id: 'mint',       name: 'Mint Curve',      desc: 'Moderne vert menthe avec pilules et arches épurées.' },
    { id: 'amber',      name: 'Amber Pixel',     desc: 'En-tête bicolore rouge et ambre à grille géométrique.' }
  ],

  defaultPalettes: {
    minimalist: { primary: '#0F172A', secondary: '#475569', bg: '#FFFFFF' },
    corporate:  { primary: '#1E3A5F', secondary: '#2563EB', bg: '#FFFFFF' },
    elegant:    { primary: '#C9A84C', secondary: '#6B5C2A', bg: '#FFFDF7' },
    modern:     { primary: '#7C3AED', secondary: '#EC4899', bg: '#FFFFFF' },
    clean:      { primary: '#0E7490', secondary: '#06B6D4', bg: '#FFFFFF' },
    editorial:  { primary: '#EF4444', secondary: '#111827', bg: '#FFFFFF' },
    premium:    { primary: '#D49B7A', secondary: '#B87352', bg: '#181A20' },
    strategy:   { primary: '#2D3134', secondary: '#64748B', bg: '#FFFFFF' },
    ribbon:     { primary: '#E11D48', secondary: '#0F2942', bg: '#FFFFFF' },
    ledger:     { primary: '#0F2942', secondary: '#B4882E', bg: '#FFFFFF' },
    prism:      { primary: '#0B1340', secondary: '#EAB308', bg: '#FFFFFF' },
    horizon:    { primary: '#0B4F78', secondary: '#22A6B3', bg: '#FFFFFF' },
    violet:     { primary: '#5B4FA3', secondary: '#8B5CF6', bg: '#FFFFFF' },
    cobalt:     { primary: '#36499B', secondary: '#4F67D8', bg: '#F6F7FB' },
    sage:       { primary: '#255442', secondary: '#6B8F7B', bg: '#F7F6F2' },
    mint:       { primary: '#4CB963', secondary: '#16A34A', bg: '#FFFFFF' },
    amber:      { primary: '#B91C1C', secondary: '#F59E0B', bg: '#FFFFFF' }
  },

  isFullHtml: function () {
    return true;
  },

  // ── Universal Text & Formatting Helpers (A1, A4, A5) ──────────────────
  cleanText: function (str) {
    if (str === null || str === undefined) return null;
    const s = String(str).trim();
    if (!s || s === '--' || s === '-' || s === 'undefined' || s === 'null') return null;
    return s;
  },

  formatPhoneNumber: function (phone) {
    if (phone === null || phone === undefined) return null;
    const s = String(phone).trim();
    if (!s || s === '--' || s === '-' || s === 'undefined' || s === 'null') return null;
    const rawDigits = s.replace(/[^\d+]/g, '');
    if (rawDigits.startsWith('+242')) {
      const rest = rawDigits.slice(4).replace(/^0+/, '');
      if (rest.length === 9) {
        return `+242 ${rest.slice(0, 2)} ${rest.slice(2, 5)} ${rest.slice(5, 7)} ${rest.slice(7, 9)}`;
      } else if (rest.length === 8) {
        return `+242 0${rest.slice(0, 1)} ${rest.slice(1, 4)} ${rest.slice(4, 6)} ${rest.slice(6, 8)}`;
      }
      return `+242 ${rest}`;
    } else if (rawDigits.startsWith('242') && rawDigits.length >= 11) {
      const rest = rawDigits.slice(3);
      return `+242 ${rest.slice(0, 2)} ${rest.slice(2, 5)} ${rest.slice(5, 7)} ${rest.slice(7, 9)}`;
    } else if (/^0[4-6]\d{7}$/.test(rawDigits)) {
      return `+242 ${rawDigits.slice(0, 2)} ${rawDigits.slice(2, 5)} ${rawDigits.slice(5, 7)} ${rawDigits.slice(7, 9)}`;
    }
    return s;
  },

  formatDocDate: function (isoStr) {
    if (!isoStr) return '';
    const parts = String(isoStr).split('-');
    if (parts.length === 3) {
      const d = new Date(+parts[0], +parts[1] - 1, +parts[2], 12, 0, 0);
      return d.toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Africa/Brazzaville'
      });
    }
    const d = new Date(isoStr);
    return isNaN(d.getTime()) ? String(isoStr) : d.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Africa/Brazzaville'
    });
  },

  /**
   * Fonction universelle A1 : "Donnée vide = rien d'affiché"
   * Produit les données affichables pour Aperçu, PDF, Excel, CSV et WhatsApp.
   */
  buildDocumentView: function (docOrData, state) {
    const self = this;
    const raw = docOrData || {};
    const st = state || (window.KivoApp && window.KivoApp.state) || {};
    const biz = (st && st.business) || raw.biz || {};

    const clean = (s) => self.cleanText(s);
    const fmtPhone = (p) => self.formatPhoneNumber(p);
    const fmtDate = (d) => self.formatDocDate(d);

    // 1. Émetteur
    const rawBiz = raw.biz || biz || {};
    const bizName = (rawBiz.name || rawBiz.company_name || rawBiz.owner || 'Mon Entreprise').trim();
    const bizOwner = (rawBiz.owner || '').trim();
    const bizAddress = clean(rawBiz.address);
    const bizPhone = fmtPhone(rawBiz.phone);
    const bizEmail = clean(rawBiz.email);
    const bizWebsite = clean(rawBiz.website);
    const bizRccm = clean(rawBiz.rccm || (st.business && st.business.rccm));
    const bizNiu = clean(rawBiz.niu || (st.business && st.business.niu));
    const bizTaxId = clean(rawBiz.taxId || rawBiz.fiscal_id || (st.business && st.business.taxId));
    const bizLegal = clean(rawBiz.legal || (st.business && st.business.legal));

    // 2. Client
    let rawClient = raw.client || {};
    if (!rawClient.name && raw.clientName) {
      rawClient = {
        name: raw.clientName,
        company: raw.clientCompany || '',
        phone: raw.clientPhone || '',
        email: raw.clientEmail || '',
        address: raw.clientAddress || '',
        taxId: raw.clientTaxId || ''
      };
    }
    const clientName = clean(rawClient.name || raw.clientName) || 'Client Destinataire';
    const clientCompany = clean(rawClient.company);
    const clientAddress = clean(rawClient.address);
    const clientPhone = fmtPhone(rawClient.phone);
    const clientEmail = clean(rawClient.email);
    const clientTaxId = clean(rawClient.taxId || raw.clientTaxId);
    const clientHasContact = !!(clientEmail || clientPhone);

    // 3. Dates & Statut
    const issueDateIso = clean(raw.issueDate || raw.date || raw.date_issued) || new Date().toISOString().slice(0, 10);
    const dueDateIso = clean(raw.dueDate || raw.due_date);
    const issueDateFormatted = fmtDate(issueDateIso);
    const dueDateFormatted = dueDateIso ? fmtDate(dueDateIso) : null;

    const STATUS_MAP = {
      draft: 'Brouillon', brouillon: 'Brouillon',
      sent: 'Envoyée', 'envoyée': 'Envoyée',
      paid: 'Payée', 'payée': 'Payée',
      overdue: 'En retard', 'en retard': 'En retard',
      cancelled: 'Annulée', 'annulée': 'Annulée',
      refunded: 'Remboursée', 'remboursée': 'Remboursée'
    };
    const statusKey = String(raw.status || 'draft').toLowerCase().trim();
    const statusLabel = STATUS_MAP[statusKey] || 'Brouillon';

    // 4. Numéro & Type
    const isQuote = raw.docType === 'quote' || raw.type === 'quote' || raw.type === 'devis';
    const docType = isQuote ? 'quote' : 'invoice';
    const docTypeLabel = isQuote ? 'Devis' : 'Facture';
    const docNum = clean(raw.docNum || raw.number) || (isQuote ? 'DEV-2026-0001' : 'FAC-2026-0001');
    const currency = clean(raw.currency) || rawBiz.currency || 'FCFA';

    // 5. Items
    let rawItems = [];
    if (Array.isArray(raw.items)) rawItems = raw.items;
    else if (typeof raw.items === 'string') {
      try { rawItems = JSON.parse(raw.items); } catch (_) { rawItems = []; }
    }
    const items = rawItems.map((it, idx) => {
      const qty = Number(it.quantity || it.qty) || 1;
      const price = Number(it.price || it.unit_price) || 0;
      const taxRate = Number(it.taxRate || it.tax_rate) || 0;
      const discount = Number(it.discount) || 0;
      let lineHT = Number(it.totalHT);
      if (isNaN(lineHT)) {
        lineHT = qty * price;
        if (discount > 0) lineHT = Math.max(0, lineHT - (lineHT * (discount / 100)));
      }
      const lineTax = lineHT * (taxRate / 100);
      const descText = clean(it.name || it.description) || '';
      return {
        num: idx + 1,
        name: descText,
        description: descText || 'Article',
        quantity: qty,
        unit: clean(it.unit) || '',
        price: price,
        taxRate: taxRate,
        discount: discount,
        totalHT: lineHT,
        totalTTC: lineHT + lineTax
      };
    });

    // 6. Totaux
    const subtotal = Number(raw.subtotal !== undefined ? raw.subtotal : (raw.totalHT || items.reduce((s, i) => s + i.totalHT, 0))) || 0;
    const rawDisc = Number(raw.discount !== undefined ? raw.discount : (raw.globalDiscount || 0)) || 0;
    const discountVal = rawDisc > 0 ? rawDisc : null;
    const rawTax = Number(raw.taxAmount !== undefined ? raw.taxAmount : (raw.totalTax || 0)) || 0;
    const taxAmountVal = rawTax > 0 ? rawTax : null;
    const grandTotal = Number(raw.grandTotal !== undefined ? raw.grandTotal : (raw.total || 0)) || (subtotal - (discountVal || 0) + (taxAmountVal || 0));
    const rawDep = Number(raw.deposit !== undefined ? raw.deposit : (raw.depositAmount || 0)) || 0;
    const depositVal = rawDep > 0 ? rawDep : null;
    const balanceDue = Number(raw.balanceDue !== undefined ? raw.balanceDue : (grandTotal - (depositVal || 0))) || 0;

    // 7. Conditions de règlement (A3)
    let terms = clean(raw.terms);
    if (terms === 'Net 7 jours' || terms === 'À réception') {
      if (issueDateIso && dueDateIso && issueDateIso !== dueDateIso) {
        if (terms === 'Net 7 jours') terms = null;
      }
    }

    // 8. Moyens de paiement (A2)
    let paymentMethods = [];
    const showPayment = raw.showPaymentMethods !== false;
    let selectedKeys = [];
    if (Array.isArray(raw.selectedPaymentMethods)) {
      selectedKeys = raw.selectedPaymentMethods;
    } else if (Array.isArray(raw.selectedPaymentMethodIds)) {
      selectedKeys = raw.selectedPaymentMethodIds;
    }

    const pConfig = raw.paymentConfig || (window.KivoApp && typeof window.KivoApp.getPaymentConfig === 'function' ? window.KivoApp.getPaymentConfig() : null) || (rawBiz && rawBiz.paymentConfig) || {};

    if (showPayment && selectedKeys.length > 0) {
      selectedKeys.forEach(k => {
        if (k === 'bank' && pConfig.bank) {
          const b = pConfig.bank;
          let bankName = clean(b.bankName);
          let accountHolder = clean(b.accountHolder);
          const accountNumber = clean(b.accountNumber);
          const iban = clean(b.iban);
          const swift = clean(b.swift || b.bic);

          // Correction bug : si bankName est identique au propriétaire ou au titulaire,
          // ne jamais l'afficher sous "Banque" !
          if (bankName && (bankName === bizOwner || bankName === bizName || bankName === accountHolder)) {
            if (!accountHolder) accountHolder = bankName;
            bankName = null;
          }

          // Migration A2 : si moyen virement mais aucune coordonnée, ignorer
          const hasCoords = !!(bankName || accountNumber || iban || swift);
          if (hasCoords) {
            const fields = [];
            if (bankName) fields.push({ label: 'Banque', value: bankName });
            if (accountHolder) fields.push({ label: 'Titulaire du compte', value: accountHolder });
            if (accountNumber && accountNumber !== iban) fields.push({ label: 'Numéro de compte', value: accountNumber });
            if (iban) fields.push({ label: 'IBAN / N° de compte', value: iban });
            if (swift) fields.push({ label: 'BIC', value: swift });
            paymentMethods.push({
              type: 'bank',
              title: 'Virement bancaire',
              icon: 'bank',
              fields: fields
            });
          }
        } else if (k === 'momo' || k.startsWith('momo')) {
          const accounts = (pConfig.momo && Array.isArray(pConfig.momo.accounts)) ? pConfig.momo.accounts : [];
          accounts.forEach(m => {
            const phone = fmtPhone(m.phone);
            const op = clean(m.operator) || 'Wave';
            const holder = clean(m.holder);
            if (phone || holder) {
              const fields = [];
              fields.push({ label: 'Opérateur', value: op });
              if (holder) fields.push({ label: 'Titulaire', value: holder });
              if (phone) fields.push({ label: 'Numéro', value: phone });
              paymentMethods.push({
                type: 'momo',
                title: `Mobile Money (${op})`,
                icon: 'momo',
                fields: fields
              });
            }
          });
        } else if (k === 'cash' && pConfig.cash) {
          paymentMethods.push({
            type: 'cash',
            title: 'Espèces',
            icon: 'cash',
            fields: [{ label: 'Mention', value: 'Paiement en espèces' }]
          });
        } else if (k === 'check' && pConfig.check) {
          const chk = pConfig.check;
          const payable = clean(chk.payableTo);
          const addr = clean(chk.address);
          if (payable || addr) {
            const fields = [];
            if (payable) fields.push({ label: 'À l\'ordre de', value: payable });
            if (addr) fields.push({ label: 'Adresse d\'envoi', value: addr });
            paymentMethods.push({
              type: 'check',
              title: 'Chèque',
              icon: 'check',
              fields: fields
            });
          }
        } else if (k === 'card' && pConfig.card) {
          const crd = pConfig.card;
          const prov = clean(crd.provider) || 'Paiement en ligne';
          const url = clean(crd.paymentUrl);
          const fields = [{ label: 'Fournisseur', value: prov }];
          if (url) fields.push({ label: 'Lien', value: url });
          paymentMethods.push({
            type: 'card',
            title: 'Carte bancaire / Paiement en ligne',
            icon: 'card',
            fields: fields
          });
        }
      });
    }

    return {
      issuer: {
        name: bizName,
        owner: bizOwner,
        address: bizAddress,
        phone: bizPhone,
        email: bizEmail,
        website: bizWebsite,
        rccm: bizRccm,
        niu: bizNiu,
        taxId: bizTaxId,
        legal: bizLegal,
        logoUrl: rawBiz.logoUrl || null,
        logoSize: rawBiz.logoSize || 70,
        logoPosition: rawBiz.logoPosition || 'right'
      },
      client: {
        name: clientName,
        company: clientCompany,
        address: clientAddress,
        phone: clientPhone,
        email: clientEmail,
        taxId: clientTaxId,
        hasContact: clientHasContact
      },
      doc: {
        type: docType,
        typeLabel: docTypeLabel,
        num: docNum,
        issueDate: issueDateIso,
        issueDateFormatted: issueDateFormatted,
        dueDate: dueDateIso,
        dueDateFormatted: dueDateFormatted,
        status: statusKey,
        statusLabel: statusLabel,
        terms: terms,
        subject: clean(raw.subject),
        notes: clean(raw.notes),
        thankYouText: clean(raw.thankYouText),
        legalNotices: clean(raw.legalNotices),
        primaryColor: raw.primaryColor || '#4F46E5',
        secondaryColor: raw.secondaryColor || '#64748B',
        bgColor: raw.bgColor || '#FFFFFF'
      },
      items: items,
      totals: {
        currency: currency,
        subtotal: subtotal,
        discount: discountVal,
        taxAmount: taxAmountVal,
        grandTotal: grandTotal,
        deposit: depositVal,
        balanceDue: balanceDue
      },
      payment: {
        methods: paymentMethods,
        hasPayment: paymentMethods.length > 0
      },
      // Rétrocompatibilité avec les renderers existants
      biz: Object.assign({}, rawBiz, {
        name: bizName,
        owner: bizOwner,
        address: bizAddress,
        phone: bizPhone,
        email: bizEmail,
        rccm: bizRccm,
        niu: bizNiu,
        taxId: bizTaxId
      }),
      currency: currency,
      subtotal: subtotal,
      discount: discountVal || 0,
      showDiscount: discountVal !== null && discountVal > 0,
      taxAmount: taxAmountVal || 0,
      showVat: taxAmountVal !== null && taxAmountVal > 0,
      grandTotal: grandTotal,
      deposit: depositVal || 0,
      showDeposit: depositVal !== null && depositVal > 0,
      balanceDue: balanceDue,
      issueDate: issueDateIso,
      dueDate: dueDateIso,
      issueDateFormatted: issueDateFormatted,
      dueDateFormatted: dueDateFormatted,
      docTitleText: clean(raw.docTitleText) || '',
      colDesc: clean(raw.colDesc) || 'Description',
      colQty: clean(raw.colQty) || 'Quantité',
      colUnit: clean(raw.colUnit) || 'Unité',
      colPrice: clean(raw.colPrice) || 'Prix Unitaire',
      colTax: clean(raw.colTax) || 'TVA',
      colDiscount: clean(raw.colDiscount) || 'Remise',
      colTotal: clean(raw.colTotal) || 'Total',
      lblSubtotal: clean(raw.lblSubtotal) || 'Sous-total HT',
      lblTax: clean(raw.lblTax) || 'TVA',
      lblTotal: clean(raw.lblTotal) || 'Total TTC',
      lblDeposit: clean(raw.lblDeposit) || 'Acompte déjà versé',
      lblBalance: clean(raw.lblBalance) || 'Solde net à payer',
      docNum: docNum,
      docType: docType,
      status: statusKey,
      statusLabel: statusLabel,
      terms: terms,
      subject: clean(raw.subject),
      showSubject: raw.showSubject !== false,
      showLogo: raw.showLogo !== false,
      notes: clean(raw.notes),
      showNotes: raw.showNotes !== false,
      thankYouText: clean(raw.thankYouText),
      showThankYou: raw.showThankYou !== false,
      legalNotices: clean(raw.legalNotices),
      showLegalNotices: raw.showLegalNotices !== false,
      showVat: raw.showVat !== false,
      primaryColor: raw.primaryColor || '#4F46E5',
      secondaryColor: raw.secondaryColor || '#64748B',
      bgColor: raw.bgColor || '#FFFFFF',
      paymentMethods: paymentMethods,
      selectedPaymentMethods: selectedKeys,
      paymentConfig: pConfig,
      showPaymentMethods: showPayment && paymentMethods.length > 0,
      lang: raw.lang || (window.KivoApp && KivoApp.state && KivoApp.state.language) || 'fr'
    };
  },

  // ── Helpers ──────────────────────────────────────────────────────────

  fmt: function (n, currency) {
    return (n || 0).toLocaleString('fr-FR') + ' ' + (currency || 'FCFA');
  },

  logoHtml: function (biz, defaultSize, shape, fallbackDark = false) {
    if (!biz || !biz.logoUrl) return '';
    const szVal = (biz && biz.logoSize) ? biz.logoSize : (defaultSize || 70);
    const sz = typeof szVal === 'number' ? `${szVal}px` : szVal;
    const br = shape === 'circle' ? '50%' : (shape === 'none' ? '0' : '6px');
    // Point 3 fix: NO background box behind the logo — zero carré, zero fond coloré.
    // The logo renders transparently on whatever template background it sits on.
    // A subtle drop-shadow ensures visibility on both dark and light templates.
    const shadow = fallbackDark
      ? 'drop-shadow(0 1px 3px rgba(0,0,0,0.55))'   // dark header → stronger shadow
      : 'drop-shadow(0 1px 4px rgba(0,0,0,0.25))';   // light header → soft shadow
    return `<span style="display:inline-flex;align-items:center;justify-content:center;border-radius:${br};">
      <img src="${biz.logoUrl}" style="max-height:${sz};max-width:220px;height:auto;object-fit:contain;border-radius:${br};display:block;filter:${shadow};" alt="Logo">
    </span>`;
  },


  // ── Colgroup HTML (colonnes fixes pour table-layout:fixed) ────────────
  tableColgroup: function () {
    // Ordre colonnes : Description (flex), Quantité 88px, Prix 128px, TVA 68px, Total 132px
    return `<colgroup>
      <col style="width:auto;min-width:120px;">
      <col style="width:88px;">
      <col style="width:128px;">
      <col style="width:68px;">
      <col style="width:132px;">
    </colgroup>`;
  },

  isHexDark: function (hex) {
    const cleanHex = String(hex || '').replace('#', '').trim();
    if (!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(cleanHex)) return false;
    const full = cleanHex.length === 3
      ? cleanHex.split('').map(c => c + c).join('')
      : cleanHex;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum < 0.55;
  },

  hexToRgba: function (hex, alpha) {
    const cleanHex = String(hex || '').replace('#', '').trim();
    if (!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(cleanHex)) return `rgba(79,70,229,${alpha})`;
    const full = cleanHex.length === 3 ? cleanHex.split('').map(c => c + c).join('') : cleanHex;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  },

  docStatusBadge: function (d) {
    const _t = (key) => (window.KivoI18n ? KivoI18n.t(key, d.lang || 'fr') : key);
    if (d.status === 'paid' && d.docType !== 'quote') {
      return `<div style="display:inline-flex;align-items:center;gap:5px;padding:3px 11px;background:#ECFDF5;border:1.5px solid #10B981;border-radius:20px;font-size:10.5px;font-weight:800;color:#047857;letter-spacing:0.04em;text-transform:uppercase;margin-top:5px;">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
        ${_t('doc_paid_badge')}
      </div>`;
    }
    if (d.status === 'refunded') {
      return `<div style="display:inline-flex;align-items:center;gap:5px;padding:3px 11px;background:#FEF2F2;border:1.5px solid #EF4444;border-radius:20px;font-size:10.5px;font-weight:800;color:#B91C1C;letter-spacing:0.04em;text-transform:uppercase;margin-top:5px;">
        ${_t('doc_refunded_badge')}
      </div>`;
    }
    return '';
  },

  docTitleLabel: function (d) {
    const _t = (key) => (window.KivoI18n ? KivoI18n.t(key, d.lang || 'fr') : key);
    const def = d.docType === 'quote' ? _t('doc_quote') : _t('doc_invoice');
    return (d.docTitleText && d.docTitleText.trim()) ? d.docTitleText.trim() : def;
  },

  formatLegalLine: function (d) {
    if (!d || d.showLegalNotices === false) return '';
    const legals = [];
    if (d.biz && d.biz.rccm) legals.push(`RCCM : <strong>${d.biz.rccm}</strong>`);
    if (d.biz && d.biz.niu) legals.push(`NIU : <strong>${d.biz.niu}</strong>`);
    if (legals.length === 0 && d.biz && d.biz.taxId) legals.push(`${this.getLegalLabel(d.biz)} : <strong>${d.biz.taxId}</strong>`);
    const parts = [];
    if (d.legalNotices) parts.push(`<div>${d.legalNotices}</div>`);
    if (legals.length > 0) parts.push(`<div>${legals.join(' · ')}</div>`);
    if (d.client && d.client.taxId) {
      parts.push(`<div>Client : ${d.client.name || ''} · ${d.client.legalFieldName || 'N° Fiscal'} : <strong>${d.client.taxId}</strong></div>`);
    }
    return parts.join('');
  },

  renderRowsCustom: function (d, opts) {
    const o = opts || {};
    const isDark = !!o.isDark;
    const list = (d.items || []).filter(it => {
      const lbl = it.name || it.description || '';
      return String(lbl).trim().length > 0 || Number(it.totalHT || it.total || it.price || 0) > 0;
    });
    const colspan = o.showIndex ? 6 : 5;
    if (list.length === 0) {
      return `<tr><td colspan="${colspan}" style="text-align:center;color:${isDark ? '#64748B' : '#94A3B8'};padding:18px;font-size:13.5px;">Aucun article saisi</td></tr>`;
    }
    const showVat = d.showVat !== false;
    const evenBg = o.rowEvenBg !== undefined ? o.rowEvenBg : (isDark ? '#1E222B' : '#FFFFFF');
    const oddBg = o.rowOddBg !== undefined ? o.rowOddBg : (isDark ? '#181A20' : '#F8FAFC');
    const textCol = o.textColor || (isDark ? '#E2E8F0' : '#1E293B');
    const mutedCol = o.mutedColor || (isDark ? '#94A3B8' : '#64748B');
    const totalCol = o.totalColor || (isDark ? '#F8FAFC' : '#0F172A');
    const borderCss = o.borderCss || `1px solid ${isDark ? '#2D323F' : '#E2E8F0'}`;
    const cellBorder = o.gridBorder ? `border:${borderCss};` : `border-bottom:${borderCss};`;
    const pad = o.pad || '10px 10px';
    const isPill = !!o.pill;

    return list.map((it, i) => {
      const unitStr = it.unit ? `\u00a0<span style="font-size:11.5px;color:${mutedCol};">${it.unit}</span>` : '';
      const discStr = (it.discount && Number(it.discount) > 0) ? `<div style="font-size:11.5px;color:#EF4444;font-weight:600;white-space:nowrap;">-${it.discount}%</div>` : '';
      const taxStr = showVat ? ((it.taxRate !== undefined && it.taxRate !== '') ? it.taxRate + '\u00a0%' : '-') : '-';
      const descHtml = this.cleanDesc(it.name || it.description || 'Article');
      const bg = i % 2 === 0 ? evenBg : oddBg;
      const totBg = o.totalColBg ? `background:${o.totalColBg};` : '';
      const numStr = String(i + 1).padStart(2, '0');
      const rStart = isPill ? 'border-radius:999px 0 0 999px;' : '';
      const rEnd = isPill ? 'border-radius:0 999px 999px 0;' : '';
      const idxCell = o.showIndex
        ? `<td style="padding:${pad};font-size:13px;vertical-align:top;${cellBorder}${rStart}background:${bg};color:${mutedCol};text-align:center;font-weight:600;white-space:nowrap;">${numStr}</td>`
        : '';
      const descRad = (!o.showIndex && isPill) ? rStart : '';
      return `
        <tr style="${isPill ? '' : `background:${bg};`}page-break-inside:avoid;break-inside:avoid;">
          ${idxCell}
          <td style="padding:${pad};font-size:13.5px;vertical-align:top;${cellBorder}${descRad}background:${bg};color:${textCol};white-space:normal;overflow-wrap:anywhere;word-break:break-word;">
            <strong style="font-weight:600;">${descHtml}</strong>
          </td>
          <td style="padding:${pad};font-size:13.5px;text-align:center;vertical-align:top;${cellBorder}background:${bg};color:${mutedCol};white-space:nowrap;">${it.quantity}${unitStr}</td>
          <td style="padding:${pad};font-size:13.5px;text-align:right;vertical-align:top;${cellBorder}background:${bg};color:${textCol};white-space:nowrap;">${this.fmt(it.price, d.currency)}${discStr}</td>
          <td style="padding:${pad};font-size:13px;text-align:center;vertical-align:top;${cellBorder}background:${bg};color:${mutedCol};white-space:nowrap;">${taxStr}</td>
          <td style="padding:${pad};font-size:13.5px;text-align:right;vertical-align:top;font-weight:700;${cellBorder}${rEnd}background:${o.totalColBg || bg};${totBg}color:${totalCol};white-space:nowrap;">${this.fmt(it.totalHT || it.total, d.currency)}</td>
        </tr>`;
    }).join('');
  },

  renderTotalsCustom: function (d, opts) {
    const o = opts || {};
    const ac = o.ac || d.primaryColor || '#4F46E5';
    const sec = o.sec || d.secondaryColor || '#64748B';
    const isDark = !!o.isDark;
    const _t = (key) => (window.KivoI18n ? KivoI18n.t(key, d.lang || 'fr') : key);
    const lblSubtotal = d.lblSubtotal || _t('doc_subtotal_ht');
    const lblTax = d.lblTax || _t('doc_vat_calc');
    const lblTotal = d.lblTotal || _t('doc_total_ttc');
    const showVat = d.showVat !== false;
    const showDiscount = d.showDiscount !== false && (d.discount > 0);
    const showDeposit = d.showDeposit !== false && (d.deposit > 0);
    const depositAmount = showDeposit ? (d.deposit || 0) : 0;
    const balanceDue = Math.max(0, (d.grandTotal || 0) - depositAmount);

    const mutedCol = o.labelColor || (isDark ? '#94A3B8' : '#64748B');
    const valCol = o.valueColor || (isDark ? '#F1F5F9' : '#0F172A');
    const acDark = this.isHexDark(ac);
    const secDark = this.isHexDark(sec);
    const acTxt = acDark ? '#FFFFFF' : '#0F172A';
    const secTxt = secDark ? '#FFFFFF' : '#0F172A';
    const w = o.width || '295px';

    if (o.variant === 'pill') {
      const rowPillBg = isDark ? '#222631' : '#EAECEF';
      return `<div style="width:${w};display:flex;flex-direction:column;gap:6px;">
        <div style="display:flex;justify-content:space-between;background:${rowPillBg};padding:7px 16px;border-radius:999px;font-size:13px;color:${valCol};">
          <span>${lblSubtotal}</span><strong>${this.fmt(d.subtotal, d.currency)}</strong>
        </div>
        ${showDiscount ? `<div style="display:flex;justify-content:space-between;background:${rowPillBg};padding:7px 16px;border-radius:999px;font-size:13px;color:#EF4444;">
          <span>Remise</span><strong>-${this.fmt(d.discount, d.currency)}</strong>
        </div>` : ''}
        ${showVat ? `<div style="display:flex;justify-content:space-between;background:${rowPillBg};padding:7px 16px;border-radius:999px;font-size:13px;color:${valCol};">
          <span>${lblTax}</span><strong>${this.fmt(d.taxAmount, d.currency)}</strong>
        </div>` : ''}
        <div style="display:flex;justify-content:space-between;align-items:center;background:${ac};color:${acTxt};padding:9px 16px;border-radius:999px;font-size:15.5px;font-weight:800;">
          <span>${lblTotal}</span><span>${this.fmt(d.grandTotal, d.currency)}</span>
        </div>
        ${showDeposit ? `<div style="display:flex;justify-content:space-between;padding:4px 12px;color:#059669;font-size:12.5px;"><span>${d.lblDeposit || 'Acompte'}</span><strong>-${this.fmt(depositAmount, d.currency)}</strong></div>
          <div style="display:flex;justify-content:space-between;padding:4px 12px;color:#D97706;font-size:14px;font-weight:800;"><span>${d.lblBalance || 'Solde net'}</span><span>${this.fmt(balanceDue, d.currency)}</span></div>` : ''}
      </div>`;
    }

    if (o.variant === 'mintStack') {
      const rowBg = o.rowBg || (isDark ? '#222631' : this.hexToRgba(sec, 0.14));
      return `<div style="width:${w};display:flex;flex-direction:column;gap:3px;">
        <div style="display:flex;justify-content:space-between;background:${rowBg};padding:8px 14px;font-size:13.5px;color:${valCol};">
          <span>${lblSubtotal}</span><strong>${this.fmt(d.subtotal, d.currency)}</strong>
        </div>
        ${showDiscount ? `<div style="display:flex;justify-content:space-between;background:${rowBg};padding:8px 14px;font-size:13.5px;color:#EF4444;">
          <span>Remise</span><strong>-${this.fmt(d.discount, d.currency)}</strong>
        </div>` : ''}
        ${showVat ? `<div style="display:flex;justify-content:space-between;background:${rowBg};padding:8px 14px;font-size:13.5px;color:${valCol};">
          <span>${lblTax}</span><strong>${this.fmt(d.taxAmount, d.currency)}</strong>
        </div>` : ''}
        <div style="display:flex;justify-content:space-between;align-items:center;background:${rowBg};padding:10px 14px;font-size:16px;font-weight:800;color:${isDark ? '#F8FAFC' : '#0F172A'};">
          <span>${lblTotal}</span><span>${this.fmt(d.grandTotal, d.currency)}</span>
        </div>
        ${showDeposit ? `<div style="display:flex;justify-content:space-between;padding:5px 10px 0;color:#059669;font-size:12.5px;"><span>${d.lblDeposit || 'Acompte'}</span><strong>-${this.fmt(depositAmount, d.currency)}</strong></div>
          <div style="display:flex;justify-content:space-between;padding:3px 10px 0;color:#D97706;font-size:14px;font-weight:800;"><span>${d.lblBalance || 'Solde net'}</span><span>${this.fmt(balanceDue, d.currency)}</span></div>` : ''}
      </div>`;
    }

    if (o.variant === 'splitBar') {
      const bdr = `1px solid ${isDark ? '#2D323F' : '#CBD5E1'}`;
      return `<div style="width:${w};font-size:13.5px;">
        <div style="display:flex;justify-content:space-between;padding:7px 8px;border-bottom:${bdr};color:${mutedCol};">
          <span>${lblSubtotal}</span><strong style="color:${valCol};">${this.fmt(d.subtotal, d.currency)}</strong>
        </div>
        ${showDiscount ? `<div style="display:flex;justify-content:space-between;padding:7px 8px;border-bottom:${bdr};color:#EF4444;">
          <span>Remise</span><strong>-${this.fmt(d.discount, d.currency)}</strong>
        </div>` : ''}
        ${showVat ? `<div style="display:flex;justify-content:space-between;padding:7px 8px;border-bottom:${bdr};color:${mutedCol};">
          <span>${lblTax}</span><strong style="color:${valCol};">${this.fmt(d.taxAmount, d.currency)}</strong>
        </div>` : ''}
        <div style="display:grid;grid-template-columns:1fr 1.25fr;gap:6px;margin-top:8px;">
          <div style="background:${sec};color:${secTxt};padding:9px 12px;font-weight:800;font-size:14px;display:flex;align-items:center;">${lblTotal}</div>
          <div style="background:${ac};color:${acTxt};padding:9px 12px;font-weight:800;font-size:15.5px;text-align:right;display:flex;align-items:center;justify-content:flex-end;">${this.fmt(d.grandTotal, d.currency)}</div>
        </div>
        ${showDeposit ? `<div style="display:flex;justify-content:space-between;padding:6px 4px 0;color:#059669;font-size:12.5px;"><span>${d.lblDeposit || 'Acompte'}</span><strong>-${this.fmt(depositAmount, d.currency)}</strong></div>
          <div style="display:flex;justify-content:space-between;padding:3px 4px 0;color:#D97706;font-size:14px;font-weight:800;"><span>${d.lblBalance || 'Solde net'}</span><span>${this.fmt(balanceDue, d.currency)}</span></div>` : ''}
      </div>`;
    }

    if (o.variant === 'filledBox') {
      const boxBg = o.rowBg || (isDark ? '#222631' : '#F8FAFC');
      const totalBarBg = o.totalBg || ac;
      const totalBarTxt = o.totalTxt || (this.isHexDark(totalBarBg) ? '#FFFFFF' : '#0F172A');
      const rowTxt = o.rowLabelColor || mutedCol;
      return `<div style="width:${w};font-size:13.5px;">
        <div style="background:${boxBg};padding:8px 14px;">
          <div style="display:flex;justify-content:space-between;padding:4px 0;color:${rowTxt};">
            <span>${lblSubtotal}</span><strong style="color:${valCol};">${this.fmt(d.subtotal, d.currency)}</strong>
          </div>
          ${showDiscount ? `<div style="display:flex;justify-content:space-between;padding:4px 0;color:#EF4444;">
            <span>Remise</span><strong>-${this.fmt(d.discount, d.currency)}</strong>
          </div>` : ''}
          ${showVat ? `<div style="display:flex;justify-content:space-between;padding:4px 0;color:${rowTxt};">
            <span>${lblTax}</span><strong style="color:${valCol};">${this.fmt(d.taxAmount, d.currency)}</strong>
          </div>` : ''}
        </div>
        <div style="background:${totalBarBg};color:${totalBarTxt};padding:10px 14px;display:flex;justify-content:space-between;align-items:center;font-size:16px;font-weight:800;">
          <span>${lblTotal}</span><span>${this.fmt(d.grandTotal, d.currency)}</span>
        </div>
        ${showDeposit ? `<div style="display:flex;justify-content:space-between;padding:5px 10px 0;color:#059669;font-size:12.5px;"><span>${d.lblDeposit || 'Acompte'}</span><strong>-${this.fmt(depositAmount, d.currency)}</strong></div>
          <div style="display:flex;justify-content:space-between;padding:3px 10px 0;color:#D97706;font-size:14px;font-weight:800;"><span>${d.lblBalance || 'Solde net'}</span><span>${this.fmt(balanceDue, d.currency)}</span></div>` : ''}
      </div>`;
    }

    // Default clean rule / doubleRule variant
    const lineCol = o.lineColor || ac;
    return `<div style="width:${w};font-size:13.5px;">
      <div style="display:flex;justify-content:space-between;padding:5px 0;color:${mutedCol};">
        <span>${lblSubtotal}</span><strong style="color:${valCol};font-weight:600;">${this.fmt(d.subtotal, d.currency)}</strong>
      </div>
      ${showDiscount ? `<div style="display:flex;justify-content:space-between;padding:5px 0;color:#EF4444;">
        <span>Remise</span><strong>-${this.fmt(d.discount, d.currency)}</strong>
      </div>` : ''}
      ${showVat ? `<div style="display:flex;justify-content:space-between;padding:5px 0;color:${mutedCol};">
        <span>${lblTax}</span><strong style="color:${valCol};font-weight:600;">${this.fmt(d.taxAmount, d.currency)}</strong>
      </div>` : ''}
      <div style="display:flex;justify-content:space-between;align-items:baseline;padding:9px 0;margin-top:6px;border-top:2px solid ${lineCol};${o.doubleRule ? `border-bottom:2px solid ${lineCol};` : ''}font-size:17.5px;font-weight:800;color:${o.totalColor || (isDark ? '#F8FAFC' : ac)};">
        <span>${lblTotal}</span><span>${this.fmt(d.grandTotal, d.currency)}</span>
      </div>
      ${showDeposit ? `<div style="display:flex;justify-content:space-between;padding:5px 0 0;color:#059669;font-size:12.5px;"><span>${d.lblDeposit || 'Acompte'}</span><strong>-${this.fmt(depositAmount, d.currency)}</strong></div>
        <div style="display:flex;justify-content:space-between;padding:3px 0 0;color:#D97706;font-size:14px;font-weight:800;"><span>${d.lblBalance || 'Solde net'}</span><span>${this.fmt(balanceDue, d.currency)}</span></div>` : ''}
    </div>`;
  },

  renderTermsNotesBlock: function (d, titleCol, textCol, isDark) {
    const _t = (key) => (window.KivoI18n ? KivoI18n.t(key, d.lang || 'fr') : key);
    const payHtml = this.renderPaymentSection(d, titleCol, isDark);
    const showSoloTerms = (!payHtml && d.terms && d.terms.trim());
    const hasNotes = (d.showNotes !== false && d.notes && d.notes.trim());
    return { payHtml, showSoloTerms, hasNotes, termsLabel: _t('doc_terms'), notesLabel: _t('doc_notes') };
  },

  // ── Nettoyage description multilignes ─────────────────────────────────
  cleanDesc: function (str) {
    if (!str) return '';
    return str
      .trim()
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/\n{3,}/g, '\n\n')     // au plus 2 sauts consécutifs
      .replace(/\n\n/g, '\n')          // puis normalise en 1 saut
      .replace(/\n/g, '<br>');
  },

  rows: function (items, currency, accBg, isDark = false, d = {}) {
    let list = items;
    if (list && typeof list === 'object' && !Array.isArray(list) && Array.isArray(list.lines)) {
      list = list.lines;
    } else if (typeof list === 'string') {
      try {
        const parsed = JSON.parse(list);
        list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.lines) ? parsed.lines : []);
      } catch (e) {
        list = [];
      }
    }
    if (!list || !Array.isArray(list) || list.length === 0) {
      return `<tr><td colspan="5" style="text-align:center;color:${isDark ? '#64748B' : '#94a3b8'};padding:14px;font-size:12px;">Aucun article saisi</td></tr>`;
    }
    const showVat = d.showVat !== false;
    // Filtrer les lignes sans désignation ET sans montant
    const filtered = list.filter(it => {
      const label = it.name || it.description || '';
      const hasName = String(label).trim().length > 0;
      const hasAmount = Number(it.totalHT || it.total || it.price || 0) > 0;
      return hasName || hasAmount;
    });
    if (filtered.length === 0) {
      return `<tr><td colspan="5" style="text-align:center;color:${isDark ? '#64748B' : '#94a3b8'};padding:16px;font-size:13.5px;">Aucun article saisi</td></tr>`;
    }
    return filtered.map((it, i) => {
      const unitStr = it.unit ? `\u00a0<span style="font-size:12px;color:${isDark ? '#94A3B8' : '#64748B'};">${it.unit}</span>` : '';
      const discStr = (it.discount && Number(it.discount) > 0) ? `<div style="font-size:12px;color:#EF4444;font-weight:600;white-space:nowrap;">-${it.discount}%</div>` : '';
      const taxStr = showVat ? ((it.taxRate !== undefined && it.taxRate !== '') ? it.taxRate + '\u00a0%' : '-') : '-';
      const rawDesc = it.name || it.description || 'Article sans désignation';
      const descHtml = this.cleanDesc(rawDesc);
      const rowBg = isDark ? (i % 2 === 0 ? '#1E222B' : '#181A20') : (i % 2 === 0 ? '#fff' : '#f8fafc');
      const border = `1px solid ${isDark ? '#2D323F' : '#f1f5f9'}`;
      return `
      <tr style="background:${rowBg};page-break-inside:avoid;break-inside:avoid;">
        <td style="padding:10px 12px;font-size:14px;vertical-align:top;border-bottom:${border};color:${isDark ? '#E2E8F0' : '#1E293B'};white-space:normal;overflow-wrap:anywhere;word-break:break-word;">
          <strong>${descHtml}</strong>
        </td>
        <td style="padding:10px 12px;font-size:14px;text-align:center;vertical-align:top;border-bottom:${border};color:${isDark ? '#94A3B8' : '#64748B'};white-space:nowrap;">${it.quantity}${unitStr}</td>
        <td style="padding:10px 12px;font-size:14px;text-align:right;vertical-align:top;border-bottom:${border};color:${isDark ? '#E2E8F0' : '#1E293B'};white-space:nowrap;">${this.fmt(it.price, currency)}${discStr}</td>
        <td style="padding:10px 12px;font-size:14px;text-align:center;vertical-align:top;border-bottom:${border};color:${isDark ? '#94A3B8' : '#64748B'};white-space:nowrap;">${taxStr}</td>
        <td style="padding:10px 12px;font-size:14px;text-align:right;vertical-align:top;font-weight:700;border-bottom:${border};${accBg ? 'background:' + accBg + ';' : ''}color:${isDark ? '#F5D0B5' : '#0F172A'};white-space:nowrap;">${this.fmt(it.totalHT || it.total, currency)}</td>
      </tr>`;
    }).join('');
  },

  collectData: function (state) {
    const biz = (state && state.business) || {};
    const get = id => { const el = document.getElementById(id); return el ? el.value : ''; };
    const getChecked = id => { const el = document.getElementById(id); return el ? el.checked : true; };

    // Capture live logo from preview element or state — with explicit deletion check
    const isLogoRemoved = window.KivoApp && window.KivoApp._invoiceLogoRemoved;
    const showLogo = getChecked('builder-toggle-logo');
    const logoImg = document.getElementById('builder-logo-preview-img');
    const previewBox = document.getElementById('builder-logo-preview-box');
    let liveLogoUrl = '';
    if (!isLogoRemoved && showLogo) {
      if (logoImg && logoImg.src && previewBox && previewBox.style.display !== 'none' && !logoImg.src.endsWith('/')) {
        liveLogoUrl = logoImg.src;
      } else if (window.KivoApp && window.KivoApp.builderCustomLogoUrl) {
        liveLogoUrl = window.KivoApp.builderCustomLogoUrl;
      } else if (biz.logoUrl) {
        liveLogoUrl = biz.logoUrl;
      }
    }
    
    // Logo size & position
    const sizeInput = document.getElementById('builder-logo-size');
    const posSelect = document.getElementById('builder-logo-position');
    const liveLogoSize = sizeInput ? parseInt(sizeInput.value) : (biz.logoSize || 70);
    const liveLogoPos  = posSelect ? posSelect.value : (biz.logoPosition || 'right');

    const activeBiz = Object.assign({}, biz, {
      name:         get('builder-biz-name')    || biz.name    || biz.owner || 'Mon Entreprise',
      address:      get('builder-biz-address') || biz.address || '',
      phone:        get('builder-biz-phone')   || biz.phone   || '',
      email:        get('builder-biz-email')   || biz.email   || '',
      legal:        get('builder-biz-legal')   || '',
      logoUrl:      liveLogoUrl,
      logoSize:     liveLogoSize,
      logoPosition: liveLogoPos
    });

    const clientId = get('builder-doc-client-select');
    const clientFound = (state && state.clients) ? (state.clients.find(c => String(c.id) === String(clientId)) || {}) : {};

    const items = [];
    let subtotal = 0;
    let totalTaxAmount = 0;
    const showVat = getChecked('builder-toggle-vat');

    // Read ALL rows/cards in the items container
    const itemRows = document.querySelectorAll('#builder-items-tbody .builder-item-card, #builder-items-tbody tr');
    itemRows.forEach(tr => {
      const nameInput = tr.querySelector('.item-name');
      const qtyInput  = tr.querySelector('.item-qty');
      const unitInput = tr.querySelector('.item-unit');
      const priceInput= tr.querySelector('.item-price');
      const taxInput  = tr.querySelector('.item-tax');
      const discInput = tr.querySelector('.item-discount');

      const name  = nameInput ? nameInput.value.trim() : '';
      const qty   = qtyInput ? (parseFloat(qtyInput.value) || 1) : 1;
      const unit  = unitInput ? unitInput.value.trim() : '';
      const price = priceInput ? (parseFloat(priceInput.value) || 0) : 0;
      const taxRate = (showVat && taxInput) ? (parseFloat(taxInput.value) || 0) : 0;
      const rowDiscount = discInput ? (parseFloat(discInput.value) || 0) : 0;

      if (name || price > 0) {
        let itemTotal = qty * price;
        if (rowDiscount > 0) {
          itemTotal = Math.max(0, itemTotal - (itemTotal * (rowDiscount / 100)));
        }
        const itemTax = showVat ? itemTotal * (taxRate / 100) : 0;

        subtotal += itemTotal;
        totalTaxAmount += itemTax;

        items.push({
          name: name || 'Article',
          quantity: qty,
          unit: unit,
          price: price,
          taxRate: taxRate,
          discount: rowDiscount,
          totalHT: itemTotal,
          total: itemTotal + itemTax
        });
      }
    });

    // Discount calculations
    const showDiscount = getChecked('builder-toggle-discount');
    const discountVal  = parseFloat(get('builder-discount-value')) || 0;
    const discountType = get('builder-discount-type') || 'amount';
    let discount = 0;
    if (showDiscount && discountVal > 0) {
      if (discountType === 'percent') {
        discount = subtotal * (discountVal / 100);
      } else {
        discount = discountVal;
      }
    }
    discount = Math.min(discount, subtotal);

    // Deposit calculations
    const showDeposit = getChecked('builder-toggle-deposit');
    const deposit = showDeposit ? (parseFloat(get('builder-deposit-amount')) || 0) : 0;

    const taxable    = Math.max(0, subtotal - discount);
    const grandTotal = Math.max(0, taxable + (showVat ? totalTaxAmount : 0));
    const balanceDue = Math.max(0, grandTotal - deposit);
    const currency   = get('builder-doc-currency') || biz.currency || 'FCFA';

    return {
      biz: activeBiz,
      docTitleText:   get('builder-doc-title-text')  || '',
      docType:        get('builder-doc-type')        || 'invoice',
      docNum:         get('builder-doc-number')      || '',
      issueDate:      get('builder-issue-date')      || new Date().toISOString().split('T')[0],
      dueDate:        get('builder-due-date')        || '',
      status:         get('builder-doc-status')      || 'draft',
      subject:        get('builder-doc-subject')     || '',
      showSubject:    getChecked('builder-toggle-subject'),
      showLogo:       showLogo,
      client: {
        name:    get('builder-client-name')    || clientFound.name    || clientFound.company || '',
        company: clientFound.company           || '',
        phone:   get('builder-client-phone')   || clientFound.phone   || '',
        email:   get('builder-client-email')   || clientFound.email   || '',
        address: get('builder-client-address') || clientFound.address || '',
        taxId:   get('builder-client-taxid')   || clientFound.taxId   || '',
        legalFieldName: clientFound.legalFieldName || ''
      },
      colDesc:     get('builder-col-desc')     || 'Description',
      colQty:      get('builder-col-qty')      || 'Quantité',
      colUnit:     get('builder-col-unit')     || 'Unité',
      colPrice:    get('builder-col-price')    || 'Prix Unitaire',
      colTax:      get('builder-col-tax')      || 'TVA',
      colDiscount: get('builder-col-discount') || 'Remise',
      colTotal:    get('builder-col-total')    || 'Total HT',
      lblSubtotal: get('builder-lbl-subtotal') || 'Sous-total HT',
      lblTax:      get('builder-lbl-tax')      || 'TVA',
      lblTotal:    get('builder-lbl-total')    || 'Total TTC',
      lblDeposit:  get('builder-lbl-deposit')  || 'Acompte déjà versé',
      lblBalance:  get('builder-lbl-balance')  || 'Solde net à payer',
      items, subtotal, discount, showDiscount, showVat,
      taxAmount: showVat ? totalTaxAmount : 0,
      grandTotal, deposit, showDeposit, balanceDue, currency,
      terms:               get('builder-terms')                  || '',
      paymentMethod:       get('builder-payment-method')         || '',
      paymentDetails:      get('builder-payment-details')        || '',
      showPaymentMethods:  getChecked('builder-toggle-payment-methods'),
      selectedPaymentMethods: (window.KivoApp && typeof window.KivoApp.getSelectedPaymentMethodsFromBuilder === 'function')
        ? window.KivoApp.getSelectedPaymentMethodsFromBuilder()
        : [],
      paymentConfig: (window.KivoApp && typeof window.KivoApp.getPaymentConfig === 'function')
        ? window.KivoApp.getPaymentConfig()
        : (biz.paymentConfig || null),
      notes:               get('builder-notes')                  || '',
      showNotes:           getChecked('builder-toggle-notes'),
      thankYouText:        get('builder-thankyou')               || '',
      showThankYou:        getChecked('builder-toggle-thankyou'),
      legalNotices:        get('builder-legal-notices')          || '',
      showLegalNotices:    getChecked('builder-toggle-legal'),
      primaryColor: (() => {
        const c = (document.getElementById('builder-color-primary') || {}).value || biz.primaryColor;
        return (!c || c === '#000000' || c === '#000') ? '#4F46E5' : c;
      })(),
      secondaryColor: (() => {
        const c = (document.getElementById('builder-color-secondary') || {}).value || biz.secondaryColor;
        return (!c || c === '#000000' || c === '#000') ? '#64748B' : c;
      })(),
      bgColor: (() => {
        const c = (document.getElementById('builder-color-bg') || {}).value || biz.docBgColor || '#FFFFFF';
        return (!c || c === '#000000' || c === '#000') ? '#FFFFFF' : c;
      })(),
      lang: (window.KivoApp && KivoApp.state && KivoApp.state.language) || 'fr',
    };
  },

  // ── Header Renderer Helper (Supports Logo Left, Center, Right) ─────────
  renderHeader: function (d, titleColor, subtitleColor, isDark = false) {
    const _t = (key) => (window.KivoI18n ? KivoI18n.t(key, d.lang || 'fr') : key);
    const defaultLbl = d.docType === 'quote' ? _t('doc_quote') : _t('doc_invoice');
    const lbl = (d.docTitleText && d.docTitleText.trim()) ? d.docTitleText.trim() : defaultLbl;
    const pos = (d.biz && d.biz.logoPosition) || 'right';
    const showLogo = d.showLogo !== false;
    const logo = showLogo ? this.logoHtml(d.biz, 70, 'square', isDark) : '';
    const bizDisplayName = (d.biz && d.biz.name) ? d.biz.name : ((d.biz && d.biz.owner) || 'Mon Entreprise');
    const textMuted = subtitleColor || (isDark ? '#94A3B8' : '#6B7280');
    const docAccent = isDark ? (d.primaryColor || '#F5D0B5') : (subtitleColor && String(subtitleColor).includes('255') ? '#FFFFFF' : (d.primaryColor || '#4F46E5'));
    const bizLegal = (d.biz && d.biz.legal) ? `<div style="font-size:11px;color:${textMuted};margin-top:2px;">${d.biz.legal}</div>` : '';
    const subjectHtml = (d.showSubject !== false && d.subject && d.subject.trim())
      ? `<div style="margin-top:10px;font-size:13px;font-weight:700;color:${titleColor};background:${isDark ? '#232733' : '#F1F5F9'};padding:4px 10px;border-radius:4px;display:inline-block;"><span style="color:${textMuted};font-weight:500;">Objet :</span> ${d.subject.trim()}</div>`
      : '';

    const paidBadge = (d.status === 'paid' && d.docType !== 'quote') ? `
      <div style="display:inline-flex;align-items:center;gap:6px;padding:4px 14px;background:#ECFDF5;border:1.5px solid #10B981;border-radius:20px;font-size:11px;font-weight:800;color:#047857;letter-spacing:0.04em;text-transform:uppercase;margin-top:6px;">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" style="display:inline-block;"><polyline points="20 6 9 17 4 12"/></svg>
        ${_t('doc_paid_badge')}
      </div>` : (d.status === 'refunded' ? `
      <div style="display:inline-flex;align-items:center;gap:6px;padding:4px 14px;background:#FEF2F2;border:1.5px solid #EF4444;border-radius:20px;font-size:11px;font-weight:800;color:#B91C1C;letter-spacing:0.04em;text-transform:uppercase;margin-top:6px;">
        ${_t('doc_refunded_badge')}
      </div>` : '');

    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');
    const bizPhoneFmt = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';

    if (pos === 'left') {
      return `
        <div style="margin-bottom:24px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;">
            <div style="display:flex;align-items:flex-start;gap:16px;">
              ${logo}
              <div>
                <div style="font-size:17px;font-weight:700;color:${titleColor};">${bizDisplayName}</div>
                <div style="font-size:13.5px;font-weight:400;color:${textMuted};line-height:1.5;margin-top:4px;">
                  ${d.biz && d.biz.address ? d.biz.address + '<br>' : ''}
                  ${bizPhoneFmt ? 'Tél. : ' + bizPhoneFmt + '<br>' : ''}
                  ${(d.biz && d.biz.email) ? d.biz.email + '<br>' : ''}
                  ${bizLegal}
                </div>
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:30px;font-weight:700;color:${titleColor};letter-spacing:0.5px;">${lbl}</div>
              <div style="font-size:18px;font-weight:700;color:${docAccent};margin-top:3px;">${d.docNum}</div>
              ${paidBadge ? `<div style="margin-top:3px;">${paidBadge}</div>` : ''}
              <div style="font-size:13px;font-weight:400;color:${textMuted};margin-top:5px;">${_t('doc_issue_date_label')} <strong style="color:${titleColor};font-weight:700;">${issueDateStr}</strong></div>
              ${dueDateStr ? `<div style="font-size:13px;font-weight:400;color:${textMuted};">${_t('doc_due_date_label')} <strong style="color:${titleColor};font-weight:700;">${dueDateStr}</strong></div>` : ''}
            </div>
          </div>
          ${subjectHtml}
        </div>
      `;
    }

    if (pos === 'center') {
      return `
        <div style="text-align:center;margin-bottom:24px;border-bottom:1px solid ${isDark ? '#2D323F' : '#E2E8F0'};padding-bottom:18px;">
          ${logo ? `<div style="margin-bottom:10px;">${logo}</div>` : ''}
          <div style="font-size:30px;font-weight:700;color:${titleColor};letter-spacing:0.5px;">${lbl}</div>
          <div style="font-size:18px;font-weight:700;color:${docAccent};margin-top:2px;">${d.docNum}</div>
          ${paidBadge ? `<div style="margin:4px 0;">${paidBadge}</div>` : ''}
          <div style="font-size:17px;font-weight:700;color:${titleColor};margin-top:4px;">${bizDisplayName}</div>
          <div style="font-size:13.5px;font-weight:400;color:${textMuted};margin-top:3px;">
            ${[d.biz && d.biz.address, bizPhoneFmt, d.biz && d.biz.email].filter(Boolean).join(' · ')}
            ${bizLegal}
          </div>
          <div style="font-size:13px;font-weight:400;color:${textMuted};margin-top:5px;">
            ${_t('doc_issue_date_label')} <strong style="color:${titleColor};font-weight:700;">${issueDateStr}</strong> ${dueDateStr ? `· ${_t('doc_due_date_label')} <strong style="color:${titleColor};font-weight:700;">${dueDateStr}</strong>` : ''}
          </div>
          ${subjectHtml}
        </div>
      `;
    }

    // Default: 'right' (Matches reference image)
    return `
      <div style="margin-bottom:24px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;">
          <div>
            <div style="font-size:30px;font-weight:700;color:${titleColor};letter-spacing:0.5px;margin-bottom:4px;">${lbl}</div>
            <div style="font-size:17px;font-weight:700;color:${titleColor};">${bizDisplayName}</div>
            <div style="font-size:13.5px;font-weight:400;color:${textMuted};line-height:1.5;margin-top:4px;">
              ${d.biz && d.biz.address ? d.biz.address + '<br>' : ''}
              ${bizPhoneFmt ? 'Tél. : ' + bizPhoneFmt + '<br>' : ''}
              ${(d.biz && d.biz.email) ? d.biz.email + '<br>' : ''}
              ${bizLegal}
            </div>
          </div>
          <div style="text-align:right;">
            ${logo ? `<div style="display:flex;justify-content:flex-end;margin-bottom:10px;">${logo}</div>` : ''}
            <div style="font-size:18px;font-weight:700;color:${docAccent};">${d.docNum}</div>
            ${paidBadge ? `<div style="margin-top:3px;">${paidBadge}</div>` : ''}
            <div style="font-size:13px;font-weight:400;color:${textMuted};margin-top:5px;">${_t('doc_issue_date_label')} <strong style="color:${titleColor};font-weight:700;">${issueDateStr}</strong></div>
            ${dueDateStr ? `<div style="font-size:13px;font-weight:400;color:${textMuted};">${_t('doc_due_date_label')} <strong style="color:${titleColor};font-weight:700;">${dueDateStr}</strong></div>` : ''}
          </div>
        </div>
        ${subjectHtml}
      </div>
    `;
  },

  // ── Client Box Renderer Helper ────────────────────────────────────────
  renderClient: function (d, titleColor, subtitleColor, isDark = false) {
    const _t = (key) => (window.KivoI18n ? KivoI18n.t(key, d.lang || 'fr') : key);
    const hasClient = d.client && d.client.name;
    const secColor = d.secondaryColor || (isDark ? '#94A3B8' : '#64748B');
    const borderStyle = isDark ? '#2D323F' : (d.secondaryColor || '#E2E8F0');
    const textMuted = isDark ? '#94A3B8' : '#6B7280';
    const taxIdVal = (d.client && (d.client.taxId || d.clientTaxId));
    const phoneVal = (d.client && d.client.phone) ? (this.formatPhoneNumber(d.client.phone) || d.client.phone) : '';
    const emailVal = (d.client && d.client.email && d.client.email !== '--' && d.client.email !== '-') ? d.client.email : '';
    const hasContact = !!(phoneVal || emailVal);

    if (!hasContact) {
      // Pleine largeur si aucun contact (pas de colonne CONTACT vide et aucun "--")
      return `
        <div style="margin-bottom:22px;background:${isDark ? '#222631' : '#F8FAFC'};padding:15px 18px;border-radius:8px;border:1px solid ${borderStyle};border-left:3px solid ${secColor};">
          <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:${textMuted};">${_t('doc_billed_to')}</div>
          <div style="font-size:15.5px;font-weight:700;color:${titleColor};margin-top:4px;">${hasClient ? d.client.name : '<span style="font-size:13.5px;font-weight:400;color:' + textMuted + ';font-style:italic;">' + _t('doc_select_client') + '</span>'}</div>
          ${(d.client && (d.client.address || taxIdVal)) ? `
          <div style="font-size:13.5px;font-weight:400;color:${textMuted};line-height:1.45;margin-top:4px;">
            ${d.client.address ? d.client.address + '<br>' : ''}
            ${taxIdVal ? '<span style="font-weight:600;">N° Fiscal / Registre :</span> ' + taxIdVal : ''}
          </div>` : ''}
        </div>
      `;
    }

    return `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:22px;background:${isDark ? '#222631' : '#F8FAFC'};padding:15px 18px;border-radius:8px;border:1px solid ${borderStyle};border-left:3px solid ${secColor};">
        <div>
          <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:${textMuted};">${_t('doc_billed_to')}</div>
          <div style="font-size:15.5px;font-weight:700;color:${titleColor};margin-top:4px;">${hasClient ? d.client.name : '<span style="font-size:13.5px;font-weight:400;color:' + textMuted + ';font-style:italic;">' + _t('doc_select_client') + '</span>'}</div>
          ${(d.client && (d.client.address || taxIdVal)) ? `
          <div style="font-size:13.5px;font-weight:400;color:${textMuted};line-height:1.45;margin-top:4px;">
            ${d.client.address ? d.client.address + '<br>' : ''}
            ${taxIdVal ? '<span style="font-weight:600;">N° Fiscal / Registre :</span> ' + taxIdVal : ''}
          </div>` : ''}
        </div>
        <div style="text-align:right;">
          <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:${textMuted};">${_t('doc_contact')}</div>
          <div style="font-size:13.5px;font-weight:400;color:${textMuted};margin-top:4px;line-height:1.45;">
            ${emailVal ? `<div>${emailVal}</div>` : ''}
            ${phoneVal ? `<div>${phoneVal}</div>` : ''}
          </div>
        </div>
      </div>
    `;
  },

  getLegalLabel: function (biz) {
    if (!biz) return 'N° d\'enregistrement / Identifiant fiscal';
    const c = (biz.country || '').toUpperCase();
    if (c === 'CG') return 'RCCM / NIU';
    if (c === 'CD') return 'RCCM / Id. Nat. / NIF';
    if (c === 'SN') return 'NINEA';
    if (c === 'FR') return 'SIRET';
    if (c === 'CI') return 'RCCM';
    return (biz.legalFieldName && biz.legalFieldName !== 'N° Fiscal') ? biz.legalFieldName : 'N° d\'enregistrement / Identifiant fiscal';
  },

  /**
   * Icône désactivée : rendu textuel sobre sans sticker/icône dans les documents.
   */
  paymentIcon: function () {
    return '';
  },

  // ── Conditional Payment Section Renderer (A1 & A2) ─────────────────────
  renderPaymentSection: function (d, ac, isDark = false) {
    if (d.showPaymentMethods === false) return '';

    const _t = (key) => (window.KivoI18n ? KivoI18n.t(key, d.lang || 'fr') : key);
    const titleColor = isDark ? '#E2E8F0' : '#0F172A';
    const valColor = isDark ? '#E2E8F0' : '#1E293B';
    const borderColor = isDark ? '#2D323F' : '#E2E8F0';

    // 1. Si une liste normalisée de moyens existe (buildDocumentView)
    if (d.payment && Array.isArray(d.payment.methods)) {
      if (d.payment.methods.length === 0) return '';
      const blocks = d.payment.methods.map(m => `
        <div style="margin-top:8px;padding-top:8px;border-top:1px dashed ${borderColor};">
          <div style="font-weight:700;font-size:12.5px;color:${titleColor};margin-bottom:3px;">
            <span>${m.title}</span>
          </div>
          <div style="font-size:12.5px;line-height:1.55;color:${valColor};">
            ${m.fields.map(f => `<div><strong>${f.label} :</strong> ${f.value}</div>`).join('')}
          </div>
        </div>
      `);

      const termsHtml = (d.terms && d.terms.trim()) ? `
        <div style="font-size:12.5px;color:${valColor};margin-bottom:6px;">
          <strong>${_t('doc_terms')} :</strong> ${d.terms}
        </div>` : '';

      return `
        <div>
          <strong style="color:${titleColor};display:block;margin-bottom:4px;font-size:13px;font-weight:700;">${_t('doc_payment_title')}</strong>
          ${termsHtml}
          ${blocks.join('')}
        </div>
      `;
    }

    // 2. Sinon, extraction directe depuis les données du document
    const cfg = d.paymentConfig || (d.biz && d.biz.paymentConfig) || (window.KivoApp && typeof window.KivoApp.getPaymentConfig === 'function' ? window.KivoApp.getPaymentConfig() : null);

    let selectedKeys = [];
    if (Array.isArray(d.selectedPaymentMethods) && d.selectedPaymentMethods.length > 0) {
      selectedKeys = d.selectedPaymentMethods.map(m => typeof m === 'string' ? m : (m.id || m.type || ''));
    } else if (d.selectedPaymentMethodIds && Array.isArray(d.selectedPaymentMethodIds)) {
      selectedKeys = d.selectedPaymentMethodIds;
    }
    selectedKeys = selectedKeys.filter(Boolean);

    const blocksHtml = [];

    if (selectedKeys.length > 0 && cfg) {
      const bizOwner = (d.biz && d.biz.owner) || '';
      const bizName = (d.biz && d.biz.name) || '';

      selectedKeys.forEach(key => {
        if (key === 'bank' && cfg.bank) {
          const b = cfg.bank;
          let bName = (b.bankName || '').trim();
          let bHolder = (b.accountHolder || '').trim();
          const bNum = (b.accountNumber || '').trim();
          const bIban = (b.iban || '').trim();
          const bSwift = (b.swift || b.bic || '').trim();

          // Éliminer nom de personne sous Banque
          if (bName && (bName === bizOwner || bName === bizName || bName === bHolder)) {
            if (!bHolder) bHolder = bName;
            bName = '';
          }

          if (bName || bNum || bIban || bSwift) {
            blocksHtml.push(`
              <div style="margin-top:8px;padding-top:8px;border-top:1px dashed ${borderColor};">
                <div style="font-weight:700;font-size:12.5px;color:${titleColor};margin-bottom:3px;">
                  <span>Virement bancaire</span>
                </div>
                <div style="font-size:12.5px;line-height:1.55;color:${valColor};">
                  ${bName ? `<div><strong>Banque :</strong> ${bName}</div>` : ''}
                  ${bHolder ? `<div><strong>Titulaire du compte :</strong> ${bHolder}</div>` : ''}
                  ${(bNum && bNum !== bIban) ? `<div><strong>Numéro de compte :</strong> ${bNum}</div>` : ''}
                  ${bIban ? `<div><strong>RIB / IBAN :</strong> ${bIban}</div>` : ''}
                  ${bSwift ? `<div><strong>Code SWIFT / BIC :</strong> ${bSwift}</div>` : ''}
                </div>
              </div>
            `);
          }
        } else if (key.startsWith('momo') && cfg.momo && Array.isArray(cfg.momo.accounts)) {
          let momoList = key === 'momo' ? cfg.momo.accounts : [cfg.momo.accounts[parseInt(key.replace('momo_', ''), 10)]].filter(Boolean);
          momoList.forEach(m => {
            const phone = m && m.phone ? (this.formatPhoneNumber(m.phone) || m.phone) : '';
            if (phone || (m && m.holder)) {
              blocksHtml.push(`
                <div style="margin-top:8px;padding-top:8px;border-top:1px dashed ${borderColor};">
                  <div style="font-weight:700;font-size:12.5px;color:${titleColor};margin-bottom:3px;">
                    <span>Mobile Money${m.operator ? ` (${m.operator})` : ''}</span>
                  </div>
                  <div style="font-size:12.5px;line-height:1.55;color:${valColor};">
                    ${m.operator ? `<div><strong>Opérateur :</strong> ${m.operator}</div>` : ''}
                    ${m.holder ? `<div><strong>Titulaire :</strong> ${m.holder}</div>` : ''}
                    ${phone ? `<div><strong>Numéro :</strong> ${phone}</div>` : ''}
                  </div>
                </div>
              `);
            }
          });
        } else if (key === 'cash' && cfg.cash) {
          blocksHtml.push(`
            <div style="margin-top:8px;padding-top:8px;border-top:1px dashed ${borderColor};">
              <div style="font-weight:700;font-size:12.5px;color:${titleColor};margin-bottom:3px;">
                <span>Espèces</span>
              </div>
              <div style="font-size:12.5px;line-height:1.55;color:${valColor};font-style:italic;">
                Paiement en espèces à la livraison ou au comptoir
              </div>
            </div>
          `);
        } else if (key === 'check' && cfg.check) {
          const chk = cfg.check;
          if (chk.payableTo || chk.address) {
            blocksHtml.push(`
              <div style="margin-top:8px;padding-top:8px;border-top:1px dashed ${borderColor};">
                <div style="font-weight:700;font-size:12.5px;color:${titleColor};margin-bottom:3px;">
                  <span>Chèque</span>
                </div>
                <div style="font-size:12.5px;line-height:1.55;color:${valColor};">
                  ${chk.payableTo ? `<div><strong>À l'ordre de :</strong> ${chk.payableTo}</div>` : ''}
                  ${chk.address ? `<div><strong>Adresse d'envoi :</strong> ${chk.address}</div>` : ''}
                </div>
              </div>
            `);
          }
        } else if (key === 'card' && cfg.card) {
          const crd = cfg.card;
          blocksHtml.push(`
            <div style="margin-top:8px;padding-top:8px;border-top:1px dashed ${borderColor};">
              <div style="font-weight:700;font-size:12.5px;color:${titleColor};margin-bottom:3px;">
                <span>Carte bancaire / Paiement en ligne</span>
              </div>
              <div style="font-size:12.5px;line-height:1.55;color:${valColor};">
                ${crd.paymentUrl ? `<div><strong>Lien :</strong> <a href="${crd.paymentUrl}" target="_blank" rel="noopener noreferrer" style="color:${ac};text-decoration:underline;">Payer en ligne</a></div>` : ''}
                ${crd.provider ? `<div><strong>Fournisseur :</strong> ${crd.provider}</div>` : ''}
              </div>
            </div>
          `);
        }
      });
    }

    // Si aucun moyen n'est sélectionné ou renseigné : ne rien afficher du tout !
    if (blocksHtml.length === 0) {
      return '';
    }

    const termsHtml = (d.terms && d.terms.trim()) ? `
      <div style="font-size:12.5px;color:${valColor};margin-bottom:6px;">
        <strong>${_t('doc_terms')} :</strong> ${d.terms}
      </div>` : '';

    return `
      <div>
        <strong style="color:${titleColor};display:block;margin-bottom:4px;font-size:13px;font-weight:700;">${_t('doc_payment_title')}</strong>
        ${termsHtml}
        ${blocksHtml.join('')}
      </div>
    `;
  },

  // ── Totals, Payments & Footer Helper ──────────────────────────────────
  renderBottom: function (d, ac, isDark = false) {
    const _t = (key) => (window.KivoI18n ? KivoI18n.t(key, d.lang || 'fr') : key);
    const lblSubtotal = d.lblSubtotal || _t('doc_subtotal_ht');
    const lblTax = d.lblTax || _t('doc_vat_calc');
    const lblTotal = d.lblTotal || _t('doc_total_ttc');
    const showVat = d.showVat !== false;
    const showDiscount = d.showDiscount !== false && (d.discount > 0);
    const showDeposit = d.showDeposit !== false && (d.deposit > 0);
    const depositAmount = showDeposit ? (d.deposit || 0) : 0;
    const balanceDue = Math.max(0, (d.grandTotal || 0) - depositAmount);

    const paymentHtml = this.renderPaymentSection(d, ac, isDark);
    const hasNotes = (d.showNotes !== false && d.notes && d.notes.trim());

    let paymentNotesGrid = '';
    if (paymentHtml && hasNotes) {
      paymentNotesGrid = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;background:${isDark ? '#222631' : '#F8FAFC'};padding:12px 16px;border-radius:8px;font-size:12.5px;color:${isDark ? '#94A3B8' : '#475569'};margin-bottom:14px;border:1px solid ${isDark ? '#2D323F' : '#E2E8F0'};">
          <div>${paymentHtml}</div>
          <div>
            <strong style="color:${isDark ? '#E2E8F0' : '#0F172A'};display:block;margin-bottom:4px;font-size:13px;font-weight:700;">${_t('doc_notes')}</strong>
            <div style="white-space:pre-wrap;font-size:12.5px;line-height:1.5;">${d.notes}</div>
          </div>
        </div>
      `;
    } else if (paymentHtml) {
      paymentNotesGrid = `
        <div style="background:${isDark ? '#222631' : '#F8FAFC'};padding:12px 16px;border-radius:8px;font-size:12.5px;color:${isDark ? '#94A3B8' : '#475569'};margin-bottom:14px;border:1px solid ${isDark ? '#2D323F' : '#E2E8F0'};">
          ${paymentHtml}
        </div>
      `;
    } else if (hasNotes) {
      paymentNotesGrid = `
        <div style="background:${isDark ? '#222631' : '#F8FAFC'};padding:12px 16px;border-radius:8px;font-size:12.5px;color:${isDark ? '#94A3B8' : '#475569'};margin-bottom:14px;border:1px solid ${isDark ? '#2D323F' : '#E2E8F0'};">
          <strong style="color:${isDark ? '#E2E8F0' : '#0F172A'};display:block;margin-bottom:4px;font-size:13px;font-weight:700;">${_t('doc_notes')}</strong>
          <div style="white-space:pre-wrap;font-size:12.5px;line-height:1.5;">${d.notes}</div>
        </div>
      `;
    }

    return `
      <div style="margin-top:auto;padding-top:16px;border-top:1.5px solid ${isDark ? '#2D323F' : '#E2E8F0'};">
        <!-- Totals Block -->
        <div style="display:flex;justify-content:flex-end;margin-bottom:18px;">
          <div style="width:300px;">
            <div style="display:flex;justify-content:space-between;padding:4px 0;font-size:14px;font-weight:400;color:${isDark ? '#94A3B8' : '#64748B'};">
              <span>${lblSubtotal}</span><strong style="color:${isDark ? '#E2E8F0' : '#0F172A'};font-weight:600;">${this.fmt(d.subtotal, d.currency)}</strong>
            </div>
            ${showDiscount ? `
              <div style="display:flex;justify-content:space-between;padding:4px 0;font-size:14px;color:#EF4444;">
                <span>Remise</span><strong>-${this.fmt(d.discount, d.currency)}</strong>
              </div>` : ''}
            ${showVat ? `
              <div style="display:flex;justify-content:space-between;padding:4px 0;font-size:14px;font-weight:400;color:${isDark ? '#94A3B8' : '#64748B'};">
                <span>${lblTax}</span><strong style="color:${isDark ? '#E2E8F0' : '#0F172A'};font-weight:600;">${this.fmt(d.taxAmount, d.currency)}</strong>
              </div>` : ''}
            <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:20px;font-weight:700;color:${isDark ? '#F5D0B5' : ac};border-top:2.5px solid ${ac};padding-top:10px;margin-top:8px;">
              <span>${lblTotal}</span><span>${this.fmt(d.grandTotal, d.currency)}</span>
            </div>
            ${showDeposit ? `
              <div style="display:flex;justify-content:space-between;padding:5px 0;color:#059669;font-size:13px;margin-top:4px;">
                <span>${d.lblDeposit || 'Acompte déjà versé'}</span><strong>-${this.fmt(depositAmount, d.currency)}</strong>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:15px;font-weight:800;color:#D97706;border-top:1px dashed ${isDark ? '#475569' : '#CBD5E1'};padding-top:6px;margin-top:4px;">
                <span>${d.lblBalance || 'Solde net à payer'}</span><span>${this.fmt(balanceDue, d.currency)}</span>
              </div>` : ''}
          </div>
        </div>

        <!-- Payment Info & Notes -->
        ${paymentNotesGrid}

        <!-- Thank-you note -->
        ${(d.showThankYou !== false && d.thankYouText) ? `
          <div style="text-align:center;font-size:13.5px;font-weight:700;color:${ac};margin:8px 0 10px 0;letter-spacing:0.02em;">
            ${d.thankYouText}
          </div>` : ''}

        <!-- Footer / Mentions légales -->
        ${d.showLegalNotices !== false ? `
        <div style="text-align:center;font-size:12px;font-weight:400;color:${isDark ? '#94A3B8' : '#6B7280'};padding-top:10px;border-top:1px solid ${isDark ? '#2D323F' : '#E2E8F0'};line-height:1.6;">
          <div>${[(d.biz && d.biz.name) || (d.biz && d.biz.owner) || 'Mon Entreprise', d.biz && d.biz.address, d.biz && d.biz.phone, d.biz && d.biz.email].filter(Boolean).join(' · ')}</div>
          ${d.legalNotices ? `<div style="margin-top:4px;font-size:12px;color:${isDark ? '#94A3B8' : '#6B7280'};">${d.legalNotices}</div>` : ''}
          ${(() => {
            const legals = [];
            if (d.biz && d.biz.rccm) legals.push(`RCCM : <strong>${d.biz.rccm}</strong>`);
            if (d.biz && d.biz.niu) legals.push(`NIU : <strong>${d.biz.niu}</strong>`);
            if (legals.length === 0 && d.biz && d.biz.taxId) legals.push(`${this.getLegalLabel(d.biz)} : <strong>${d.biz.taxId}</strong>`);
            return legals.length > 0 ? `<div style="font-size:12px;color:${isDark ? '#94A3B8' : '#6B7280'};margin-top:2px;">${legals.join(' · ')}</div>` : '';
          })()}
          ${(d.client && d.client.taxId) ? `<div style="font-size:12px;color:${isDark ? '#94A3B8' : '#6B7280'};margin-top:2px;">Client : ${d.client.name || ''} · ${d.client.legalFieldName || 'N° Fiscal'} : <strong>${d.client.taxId}</strong></div>` : ''}
        </div>` : ''}
      </div>
    `;
  },

  // ── Gallery Mini-Previews (Miniatures avec "KIVO" et contenu complet) ──
  miniPreview: function (id) {
    const wrap = (inner, bg) =>
      `<div class="tmpl-mini-wrap" style="background:${bg || '#fff'};width:155px;height:195px;position:relative;display:flex;flex-direction:column;box-shadow:0 12px 26px -4px rgba(0,0,0,0.22);overflow:hidden;box-sizing:border-box;">
        ${inner}
      </div>`;

    const templates = {
      minimalist: () => wrap(`
        <div style="padding:9px;background:#fff;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px;border-bottom:1px solid #E2E8F0;padding-bottom:5px;">
            <div>
              <div style="font-size:7px;font-weight:900;color:#0F172A;letter-spacing:0.5px;">KIVO MATIQUE</div>
              <div style="font-size:5px;color:#94A3B8;">Dakar, Sénégal</div>
            </div>
            <div style="text-align:right;">
              <div style="font-family:serif;font-size:11px;font-weight:900;color:#0F172A;line-height:1;">KIVO</div>
              <div style="font-size:5px;color:#64748B;margin-top:1px;">K-2026-0001</div>
            </div>
          </div>
          <div style="margin-bottom:5px;font-size:5.5px;color:#475569;line-height:1.3;">
            <span style="font-weight:700;color:#0F172A;">Client :</span> Studio Pulse (A. Diop)<br>
            <span style="font-size:5px;color:#94A3B8;">Émission : 22/06/2026</span>
          </div>
          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:2px;overflow:hidden;margin-bottom:4px;">
            <div style="display:flex;background:#F1F5F9;padding:2px 3px;font-size:5px;font-weight:700;color:#334155;">
              <div style="flex:2;">Prestation</div><div style="width:14px;text-align:center;">Qté</div><div style="width:14px;text-align:center;">TVA</div><div style="width:26px;text-align:right;">Total</div>
            </div>
            <div style="padding:2px 3px;font-size:4.8px;color:#475569;border-bottom:1px solid #F1F5F9;display:flex;">
              <div style="flex:2;">Dev Web UI</div><div style="width:14px;text-align:center;">1</div><div style="width:14px;text-align:center;">18%</div><div style="width:26px;text-align:right;">250k</div>
            </div>
            <div style="padding:2px 3px;font-size:4.8px;color:#475569;display:flex;">
              <div style="flex:2;">Cloud SaaS</div><div style="width:14px;text-align:center;">1</div><div style="width:14px;text-align:center;">18%</div><div style="width:26px;text-align:right;">80k</div>
            </div>
          </div>
          <div style="margin-top:auto;border-top:1px solid #E2E8F0;padding-top:3px;display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:5px;color:#10B981;font-weight:800;">TOTAL TTC</span>
            <div style="text-align:right;font-size:6.5px;font-weight:900;color:#0F172A;">389 400 FCFA</div>
          </div>
        </div>`, '#fff'),

      corporate: () => wrap(`
        <div style="background:#fff;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;">
          <div style="background:#1E3A5F;padding:6px 8px;display:flex;justify-content:space-between;align-items:center;">
            <div style="color:#fff;font-size:7px;font-weight:800;">KIVO MATIQUE</div>
            <div style="color:#fff;font-size:10px;font-weight:900;">KIVO</div>
          </div>
          <div style="padding:6px 8px;flex:1;display:flex;flex-direction:column;">
            <div style="background:#EFF6FF;border-radius:2px;padding:3px;margin-bottom:4px;font-size:5px;color:#1E3A5F;">
              <strong>Client :</strong> Studio Pulse SARL
            </div>
            <div style="border:1px solid #DBEAFE;border-radius:2px;overflow:hidden;margin-bottom:4px;">
              <div style="display:flex;background:#1E3A5F;color:#fff;padding:2px 3px;font-size:4.8px;font-weight:700;">
                <div style="flex:2;">Article</div><div style="width:14px;text-align:center;">Qté</div><div style="width:14px;text-align:center;">TVA</div><div style="width:26px;text-align:right;">Total</div>
              </div>
              <div style="padding:2px 3px;font-size:4.8px;color:#334155;border-bottom:1px solid #EFF6FF;display:flex;">
                <div style="flex:2;">Prestation UI</div><div style="width:14px;text-align:center;">1</div><div style="width:14px;text-align:center;">18%</div><div style="width:26px;text-align:right;">250k</div>
              </div>
            </div>
            <div style="margin-top:auto;background:#1E3A5F;color:#fff;padding:3px 6px;border-radius:2px;display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:4.8px;opacity:0.8;">Total TTC</span>
              <span style="font-size:6.5px;font-weight:900;">389 400 FCFA</span>
            </div>
          </div>
        </div>`, '#fff'),

      elegant: () => wrap(`
        <div style="background:#FFFDF7;height:100%;display:flex;flex-direction:column;border:2px solid #E8D5A0;box-sizing:border-box;padding:7px;font-family:Georgia,serif;">
          <div style="text-align:center;border-bottom:1px solid #C9A84C;padding-bottom:4px;margin-bottom:5px;">
            <div style="font-size:11px;color:#C9A84C;font-weight:700;font-style:italic;">KIVO</div>
            <div style="font-size:4.8px;color:#A68B3A;">Édition Haute Facturation · K-2026-0001</div>
          </div>
          <div style="font-size:5px;color:#6B5C2A;margin-bottom:4px;">
            <strong>Destinataire :</strong> Studio Pulse SARL
          </div>
          <div style="border:1px solid #E8D5A0;border-radius:2px;overflow:hidden;margin-bottom:4px;">
            <div style="display:flex;background:#FDF9EF;color:#C9A84C;padding:2px 3px;font-size:4.8px;font-weight:700;">
              <div style="flex:2;">Prestation</div><div style="width:14px;text-align:center;">Qté</div><div style="width:14px;text-align:center;">TVA</div><div style="width:26px;text-align:right;">Total</div>
            </div>
            <div style="padding:2px 3px;font-size:4.8px;color:#4A3B22;display:flex;">
              <div style="flex:2;">Création Visuelle</div><div style="width:14px;text-align:center;">1</div><div style="width:14px;text-align:center;">18%</div><div style="width:26px;text-align:right;">250k</div>
            </div>
          </div>
          <div style="margin-top:auto;border-top:1px solid #C9A84C;padding-top:3px;display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:5px;color:#A68B3A;font-style:italic;">Total TTC</span>
            <div style="font-size:6.5px;font-weight:900;color:#C9A84C;">389 400 FCFA</div>
          </div>
        </div>`, '#FFFDF7'),

      modern: () => wrap(`
        <div style="background:#fff;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;padding:7px;">
          <div style="height:3px;background:linear-gradient(90deg,#7C3AED,#EC4899);border-radius:2px;margin-bottom:4px;"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <span style="font-size:7px;font-weight:900;color:#7C3AED;">KIVO</span>
            <span style="font-size:5px;color:#7C3AED;font-weight:700;background:#F5F3FF;padding:1px 4px;border-radius:6px;">PAYÉE</span>
          </div>
          <div style="background:#F5F3FF;border-radius:2px;padding:3px;margin-bottom:4px;font-size:5px;color:#4338CA;">
            <strong>Client :</strong> Studio Pulse SARL
          </div>
          <div style="margin-top:auto;background:linear-gradient(135deg,#7C3AED,#8B5CF6);color:#fff;padding:3px 6px;border-radius:3px;display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:4.8px;opacity:0.9;">Total TTC</span>
            <span style="font-size:6.5px;font-weight:900;">389 400 FCFA</span>
          </div>
        </div>`, '#fff'),

      clean: () => wrap(`
        <div style="background:#fff;height:100%;display:flex;flex-direction:column;border-top:3px solid #0E7490;box-sizing:border-box;padding:7px;font-family:Inter,sans-serif;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
            <span style="font-size:8px;font-weight:900;color:#0E7490;">KIVO</span>
            <span style="font-size:5px;color:#64748B;">K-2026-0001</span>
          </div>
          <div style="border-left:2px solid #0E7490;padding-left:4px;margin-bottom:5px;font-size:5px;color:#334155;">
            <strong>Client :</strong> Studio Pulse SARL
          </div>
          <div style="margin-top:auto;background:#0E7490;color:#fff;padding:3px 6px;border-radius:2px;display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:4.8px;">Total TTC</span>
            <span style="font-size:6.5px;font-weight:900;">389 400 FCFA</span>
          </div>
        </div>`, '#fff'),

      editorial: () => wrap(`
        <div style="background:#fff;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;">
          <div style="background:#111;padding:5px 7px;display:flex;justify-content:space-between;align-items:center;">
            <span style="color:#fff;font-size:7px;font-weight:900;">KIVO</span>
            <span style="color:#EF4444;font-size:7px;font-weight:900;">FACTURE</span>
          </div>
          <div style="padding:6px;flex:1;display:flex;flex-direction:column;">
            <div style="font-size:5px;color:#111;margin-bottom:4px;border-bottom:1px solid #111;padding-bottom:2px;">
              <strong>CLIENT :</strong> Studio Pulse SARL
            </div>
            <div style="margin-top:auto;border:1.5px solid #111;padding:2px 5px;display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:4.8px;font-weight:800;color:#111;">TOTAL TTC</span>
              <span style="font-size:6.5px;font-weight:900;color:#EF4444;">389 400 FCFA</span>
            </div>
          </div>
        </div>`, '#fff'),

      premium: () => wrap(`
        <div style="background:#181A20;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;color:#F1F5F9;padding:6px 8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;">
            <span style="font-size:7px;font-weight:900;color:#F8FAFC;">KIVO</span>
            <span style="font-size:4.8px;color:#D49B7A;">K-2026-0001</span>
          </div>
          <div style="height:4px;background:linear-gradient(90deg,#D49B7A,#F5D0B5,#B87352);border-radius:1px;margin-bottom:4px;"></div>
          <div style="background:#222631;border:1px solid #2D323F;border-radius:2px;padding:2px 4px;margin-bottom:4px;font-size:5px;color:#F5D0B5;">
            <strong>Client :</strong> Studio Pulse SARL
          </div>
          <div style="margin-top:auto;background:#222631;border:1px solid #D49B7A;color:#fff;padding:2px 5px;border-radius:2px;display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:4.8px;color:#94A3B8;">Total TTC</span>
            <span style="font-size:6.5px;font-weight:900;color:#F5D0B5;">389 400 FCFA</span>
          </div>
        </div>`, '#181A20'),

      strategy: () => wrap(`
        <div style="background:#fff;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;">
          <div style="background:#2D3134;color:#fff;padding:7px 8px;">
            <div style="display:flex;justify-content:space-between;font-size:5px;opacity:0.85;margin-bottom:3px;">
              <span>KIVO MATIQUE</span><span>FACTURE</span>
            </div>
            <div style="font-size:8px;font-weight:900;line-height:1.1;">STRATÉGIE DIGITALE</div>
          </div>
          <div style="padding:6px 8px;flex:1;display:flex;gap:5px;">
            <div style="width:42px;font-size:4.5px;color:#475569;">
              <strong style="color:#0F172A;">CLIENT</strong><br>Studio Pulse<br><br><strong style="color:#0F172A;">DATE</strong><br>22/06/2026
            </div>
            <div style="flex:1;background:#F1F5F9;padding:3px;display:flex;flex-direction:column;">
              <div style="display:flex;font-size:4.5px;font-weight:800;border-bottom:1px solid #CBD5E1;padding-bottom:2px;margin-bottom:2px;">
                <span style="flex:1;">Description</span><span>Total</span>
              </div>
              <div style="font-size:4.3px;color:#475569;display:flex;justify-content:space-between;"><span>UI Design</span><span>250k</span></div>
              <div style="margin-top:auto;background:#E2E8F0;padding:2px 3px;display:flex;justify-content:space-between;font-size:5px;font-weight:900;">
                <span>TOTAL</span><span>389 400</span>
              </div>
            </div>
          </div>
        </div>`, '#fff'),

      ribbon: () => wrap(`
        <div style="background:#fff;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;">
          <div style="height:4px;background:#E11D48;"></div>
          <div style="height:2.5px;background:#0F2942;margin-bottom:5px;"></div>
          <div style="padding:0 8px;flex:1;display:flex;flex-direction:column;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
              <span style="font-size:6.5px;font-weight:900;color:#0F2942;">KIVO</span>
              <span style="font-size:8px;font-weight:900;color:#E11D48;">FACTURE</span>
            </div>
            <div style="background:#E11D48;color:#fff;font-size:4.5px;font-weight:700;padding:2px 4px;display:flex;justify-content:space-between;">
              <span>N° Description</span><span>Total</span>
            </div>
            <div style="background:#FFF1F2;font-size:4.5px;padding:2px 4px;display:flex;justify-content:space-between;color:#1E293B;">
              <span>01 Design UI</span><span>250 000</span>
            </div>
            <div style="margin-top:auto;margin-left:auto;background:#E11D48;color:#fff;padding:2px 6px;font-size:5px;font-weight:800;margin-bottom:5px;">389 400 FCFA</div>
          </div>
          <div style="height:2.5px;background:#E11D48;"></div>
          <div style="height:5px;background:#0F2942;"></div>
        </div>`, '#fff'),

      ledger: () => wrap(`
        <div style="background:#fff;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;">
          <div style="padding:6px 8px 4px;display:flex;justify-content:space-between;font-size:6px;font-weight:900;color:#0F2942;">
            <span>KIVO</span><span style="font-size:4.5px;color:#64748B;">N° 001</span>
          </div>
          <div style="text-align:center;font-size:6.5px;font-weight:900;color:#0F2942;border-top:1px solid #B4882E;border-bottom:1px solid #B4882E;padding:2px 0;margin:0 8px 5px;">FACTURE</div>
          <div style="padding:0 8px;flex:1;display:flex;flex-direction:column;">
            <div style="background:#0F2942;color:#fff;font-size:4.5px;font-weight:700;padding:2px 4px;display:flex;justify-content:space-between;">
              <span>N° Description</span><span>Total</span>
            </div>
            <div style="border:1px solid #CBD5E1;font-size:4.3px;padding:3px 4px;display:flex;justify-content:space-between;"><span>1 Service Web</span><span>250k</span></div>
            <div style="margin-top:auto;margin-bottom:4px;background:#0F2942;color:#F5D06B;padding:2px 5px;display:flex;justify-content:space-between;font-size:5px;font-weight:800;">
              <span>TOTAL</span><span>389 400</span>
            </div>
          </div>
          <div style="background:#0F2942;color:#F5D06B;font-size:4.5px;text-align:center;padding:3px;">Merci pour votre confiance</div>
        </div>`, '#fff'),

      prism: () => wrap(`
        <div style="background:#fff;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;">
          <div style="background:#0B1340;color:#fff;padding:8px 8px 10px;clip-path:polygon(0 0,100% 0,100% 82%,0 100%);display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:6px;font-weight:800;">KIVO</span>
            <span style="font-size:8px;font-weight:900;">FACTURE</span>
          </div>
          <div style="padding:5px 8px;flex:1;display:flex;flex-direction:column;">
            <div style="font-size:4.8px;font-weight:800;color:#EAB308;margin-bottom:3px;">FACTURÉ À : Studio Pulse</div>
            <div style="background:#0B1340;color:#EAB308;font-size:4.5px;font-weight:800;padding:2px 4px;display:flex;justify-content:space-between;">
              <span>DESCRIPTION</span><span>TOTAL</span>
            </div>
            <div style="margin-top:auto;margin-left:auto;background:#0B1340;color:#EAB308;padding:2px 6px;font-size:5px;font-weight:900;">389 400 FCFA</div>
          </div>
          <div style="background:#0B1340;height:14px;clip-path:polygon(0 0,100% 28%,100% 100%,0 100%);"></div>
        </div>`, '#fff'),

      horizon: () => wrap(`
        <div style="background:#fff;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;padding:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
            <span style="font-size:6.5px;font-weight:900;color:#0B4F78;">KIVO</span>
            <span style="font-size:8.5px;font-weight:900;color:#0B4F78;">FACTURE</span>
          </div>
          <div style="font-size:4.8px;color:#334155;margin-bottom:5px;"><strong>Client :</strong> Studio Pulse</div>
          <div style="background:#0B4F78;color:#fff;font-size:4.5px;font-weight:700;padding:2.5px 4px;display:flex;justify-content:space-between;">
            <span>Description</span><span>Total</span>
          </div>
          <div style="border-bottom:1px solid #CBD5E1;font-size:4.5px;padding:2.5px 4px;display:flex;justify-content:space-between;">
            <span>UI Design</span><span>250k</span>
          </div>
          <div style="margin-top:auto;margin-left:auto;width:72px;background:#E0F2F5;padding:3px 5px;display:flex;justify-content:space-between;font-size:5px;font-weight:800;color:#0F172A;">
            <span>Total</span><span>389 400</span>
          </div>
        </div>`, '#fff'),

      violet: () => wrap(`
        <div style="background:#fff;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;padding:8px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:5px;">
            <span style="font-size:6.5px;font-weight:900;color:#1E293B;">KIVO<br><span style="color:#5B4FA3;">Matique.</span></span>
            <span style="font-size:7.5px;font-weight:900;color:#5B4FA3;">FACTURE</span>
          </div>
          <div style="background:#5B4FA3;color:#fff;font-size:4.5px;font-weight:700;padding:2.5px 4px;display:flex;justify-content:space-between;">
            <span>Description</span><span>Total</span>
          </div>
          <div style="border-bottom:1px solid #5B4FA3;font-size:4.5px;padding:3px 4px;display:flex;justify-content:space-between;">
            <span>Studio UI</span><span>250k</span>
          </div>
          <div style="margin-top:auto;margin-left:auto;background:#5B4FA3;color:#fff;padding:3px 6px;font-size:5px;font-weight:800;">TOTAL : 389 400</div>
        </div>`, '#fff'),

      cobalt: () => wrap(`
        <div style="background:#F6F7FB;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;padding:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #36499B;padding-bottom:4px;margin-bottom:5px;">
            <span style="font-size:10px;font-weight:900;color:#36499B;">Facture</span>
            <span style="font-size:4.5px;color:#475569;">N° 001</span>
          </div>
          <div style="background:#36499B;color:#fff;border-radius:999px;font-size:4.5px;font-weight:700;padding:2.5px 6px;display:flex;justify-content:space-between;margin-bottom:3px;">
            <span>No · Description</span><span>Total</span>
          </div>
          <div style="background:#EAECEF;border-radius:999px;font-size:4.3px;padding:2px 6px;display:flex;justify-content:space-between;margin-bottom:3px;">
            <span>01 Design</span><span>250k</span>
          </div>
          <div style="margin-top:auto;margin-left:auto;background:#36499B;color:#fff;border-radius:999px;padding:2.5px 8px;font-size:5px;font-weight:800;">
            Total : 389 400
          </div>
        </div>`, '#F6F7FB'),

      sage: () => wrap(`
        <div style="background:#F7F6F2;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;padding:8px;">
          <div style="font-size:8.5px;font-weight:900;color:#255442;margin-bottom:4px;">FACTURE</div>
          <div style="font-size:4.5px;color:#475569;margin-bottom:5px;"><strong>CLIENT :</strong> Studio Pulse</div>
          <div style="border-top:1px solid #255442;border-bottom:1px solid #255442;padding:2px 0;font-size:4.5px;font-weight:700;color:#255442;display:flex;justify-content:space-between;">
            <span>Articles</span><span>Total</span>
          </div>
          <div style="border-bottom:1px solid #D1D5DB;padding:2.5px 0;font-size:4.3px;display:flex;justify-content:space-between;">
            <span>Prestation</span><span>250k</span>
          </div>
          <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;border-top:1px solid #255442;padding-top:3px;">
            <span style="font-size:5.5px;font-weight:900;color:#255442;">MERCI !</span>
            <span style="font-size:5.5px;font-weight:800;color:#0F172A;">389 400</span>
          </div>
        </div>`, '#F7F6F2'),

      mint: () => wrap(`
        <div style="background:#fff;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;padding:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;">
            <span style="font-size:6px;font-weight:800;color:#4CB963;">KIVO</span>
            <span style="font-size:8px;font-weight:900;color:#4CB963;">FACTURE</span>
          </div>
          <div style="height:4px;width:65%;background:#4CB963;border-radius:999px;margin-bottom:5px;"></div>
          <div style="background:#4CB963;color:#fff;border-radius:999px;font-size:4.5px;font-weight:700;padding:2.5px 6px;display:flex;justify-content:space-between;margin-bottom:4px;">
            <span>Description</span><span>Total</span>
          </div>
          <div style="border-bottom:1px solid #E2E8F0;font-size:4.3px;padding:2px 4px;display:flex;justify-content:space-between;">
            <span>Dev App</span><span>250k</span>
          </div>
          <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;">
            <div style="width:14px;height:14px;background:#4CB963;border-radius:0 6px 6px 0;"></div>
            <span style="font-size:5.5px;font-weight:900;color:#0F172A;">389 400 FCFA</span>
          </div>
        </div>`, '#fff'),

      amber: () => wrap(`
        <div style="background:#fff;height:100%;display:flex;flex-direction:column;box-sizing:border-box;font-family:Inter,sans-serif;">
          <div style="height:6px;background:linear-gradient(90deg,transparent 40%,#F59E0B 40%);"></div>
          <div style="padding:6px 8px;flex:1;display:flex;flex-direction:column;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
              <span style="font-size:6px;font-weight:800;color:#B91C1C;">KIVO</span>
              <span style="font-size:7.5px;font-weight:900;color:#F59E0B;border-bottom:2px solid #B91C1C;">FACTURE</span>
            </div>
            <div style="display:flex;font-size:4.5px;font-weight:700;color:#fff;">
              <div style="flex:1.4;background:#B91C1C;padding:2px 4px;">Description</div>
              <div style="flex:1;background:#F59E0B;padding:2px 4px;text-align:right;">Total</div>
            </div>
            <div style="border:1px solid #E2E8F0;font-size:4.3px;padding:2.5px 4px;display:flex;justify-content:space-between;">
              <span>Service</span><span>250k</span>
            </div>
            <div style="margin-top:auto;margin-left:auto;display:flex;font-size:5px;font-weight:800;color:#fff;">
              <span style="background:#F59E0B;padding:2px 5px;">Total</span>
              <span style="background:#B91C1C;padding:2px 6px;">389 400</span>
            </div>
          </div>
          <div style="height:5px;background:linear-gradient(90deg,#B91C1C 45%,#F59E0B 45%,#F59E0B 92%,#B91C1C 92%);"></div>
        </div>`, '#fff'),
    };

    const fn = templates[id] || templates['minimalist'];
    return fn();
  },

  // ══════════════════════════════════════════════════════════════
  // FULL INVOICE RENDERERS (GARANTIS SUR 1 PAGE A4 AVEC TOTAL)
  // ══════════════════════════════════════════════════════════════

  // 1. MINIMALIST (Exact reproduction of reference image)
  renderMinimalist: function (d) {
    const ac = d.primaryColor || '#0F172A';
    const bg = d.bgColor || '#FFFFFF';
    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:34px 40px;color:#1E293B;position:relative;">
        <div>
          ${this.renderHeader(d, ac, '#475569')}
          ${this.renderClient(d, '#0F172A', '#475569')}

          <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13.5px;table-layout:fixed;">
            ${this.tableColgroup()}
            <thead>
              <tr style="border-bottom:2px solid ${ac};">
                <th style="padding:10px 12px;text-align:left;color:#0F172A;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="padding:10px 12px;text-align:center;color:#0F172A;font-weight:700;">${d.colQty || 'Quantité'}</th>
                <th style="padding:10px 12px;text-align:right;color:#0F172A;font-weight:700;">${d.colPrice || 'Prix Unitaire'}</th>
                <th style="padding:10px 12px;text-align:center;color:#0F172A;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="padding:10px 12px;text-align:right;color:#0F172A;font-weight:700;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.rows(d.items, d.currency, '', false, d)}</tbody>
          </table>
        </div>

        ${this.renderBottom(d, ac)}
      </div>
    `;
  },

  // 2. CORPORATE
  renderCorporate: function (d) {
    const ac = d.primaryColor || '#1E3A5F';
    const bg = d.bgColor || '#FFFFFF';
    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:#1E293B;position:relative;">
        <div>
          <div style="background:${ac};padding:22px 40px;color:#FFFFFF;margin-bottom:22px;">
            ${this.renderHeader(d, '#FFFFFF', 'rgba(255,255,255,0.9)')}
          </div>
          <div style="padding:0 40px;">
            ${this.renderClient(d, '#0F172A', '#64748B')}

            <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13.5px;table-layout:fixed;">
              ${this.tableColgroup()}
              <thead>
                <tr style="background:${ac};color:#FFFFFF;">
                  <th style="padding:10px 12px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                  <th style="padding:10px 12px;text-align:center;font-weight:700;">${d.colQty || 'Quantité'}</th>
                  <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colPrice || 'Prix Unitaire'}</th>
                  <th style="padding:10px 12px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                  <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
                </tr>
              </thead>
              <tbody>${this.rows(d.items, d.currency, '#EFF6FF', false, d)}</tbody>
            </table>
          </div>
        </div>

        <div style="padding:0 40px 28px 40px;">
          ${this.renderBottom(d, ac)}
        </div>
      </div>
    `;
  },

  // 3. ELEGANT
  renderElegant: function (d) {
    const ac = d.primaryColor || '#C9A84C';
    const bg = d.bgColor || '#FFFDF7';
    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Georgia,serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:32px 38px;color:#2D241E;border:6px solid #F6F1E5;position:relative;">
        <div>
          ${this.renderHeader(d, ac, '#6B5C2A')}
          ${this.renderClient(d, '#2D241E', '#6B5C2A')}

          <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13.5px;table-layout:fixed;">
            ${this.tableColgroup()}
            <thead>
              <tr style="border-bottom:2px solid ${ac};color:${ac};">
                <th style="padding:10px 12px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="padding:10px 12px;text-align:center;font-weight:700;">${d.colQty || 'Quantité'}</th>
                <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colPrice || 'Prix Unitaire'}</th>
                <th style="padding:10px 12px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colTotal || 'Montant'}</th>
              </tr>
            </thead>
            <tbody>${this.rows(d.items, d.currency, '#FDF9EF', false, d)}</tbody>
          </table>
        </div>

        ${this.renderBottom(d, ac)}
      </div>
    `;
  },

  // 4. MODERN
  renderModern: function (d) {
    const ac = d.primaryColor || '#7C3AED';
    const sec = d.secondaryColor || '#EC4899';
    const bg = d.bgColor || '#FFFFFF';
    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:32px 40px;position:relative;">
        <div>
          <div style="height:6px;background:linear-gradient(90deg,${ac},${sec});border-radius:3px;margin-bottom:20px;"></div>
          ${this.renderHeader(d, ac, '#64748B')}
          ${this.renderClient(d, ac, '#64748B')}

          <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13.5px;table-layout:fixed;">
            ${this.tableColgroup()}
            <thead>
              <tr style="background:${ac};color:#FFFFFF;">
                <th style="padding:10px 12px;text-align:left;font-weight:700;border-radius:4px 0 0 4px;">${d.colDesc || 'Description'}</th>
                <th style="padding:10px 12px;text-align:center;font-weight:700;">${d.colQty || 'Quantité'}</th>
                <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colPrice || 'Prix Unitaire'}</th>
                <th style="padding:10px 12px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="padding:10px 12px;text-align:right;font-weight:700;border-radius:0 4px 4px 0;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.rows(d.items, d.currency, '#F5F3FF', false, d)}</tbody>
          </table>
        </div>

        ${this.renderBottom(d, ac)}
      </div>
    `;
  },

  // 5. CLEAN (Modern Clean)
  renderClean: function (d) {
    const ac = d.primaryColor || '#0E7490';
    const bg = d.bgColor || '#FFFFFF';
    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:32px 40px;border-top:6px solid ${ac};position:relative;">
        <div>
          ${this.renderHeader(d, ac, '#64748B')}
          ${this.renderClient(d, '#0F172A', '#64748B')}

          <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13.5px;table-layout:fixed;">
            ${this.tableColgroup()}
            <thead>
              <tr style="background:${ac};color:#FFFFFF;">
                <th style="padding:10px 12px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="padding:10px 12px;text-align:center;font-weight:700;">${d.colQty || 'Quantité'}</th>
                <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colPrice || 'Prix Unitaire'}</th>
                <th style="padding:10px 12px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.rows(d.items, d.currency, '#F0FDFA', false, d)}</tbody>
          </table>
        </div>

        ${this.renderBottom(d, ac)}
      </div>
    `;
  },

  // 6. EDITORIAL
  renderEditorial: function (d) {
    const ac = d.primaryColor || '#EF4444';
    const bg = d.bgColor || '#FFFFFF';
    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:#111;position:relative;">
        <div>
          <div style="background:#111;padding:20px 40px;color:#FFFFFF;margin-bottom:22px;">
            ${this.renderHeader(d, '#FFFFFF', '#E2E8F0')}
          </div>
          <div style="padding:0 40px;">
            ${this.renderClient(d, '#111', '#4B5563')}

            <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13px;table-layout:fixed;">
              ${this.tableColgroup()}
              <thead>
                <tr style="background:#111;color:#FFFFFF;">
                  <th style="padding:10px 10px;text-align:left;font-weight:800;font-size:12.5px;">${(d.colDesc || 'Description').toUpperCase()}</th>
                  <th style="padding:10px 8px;text-align:center;font-weight:800;font-size:12.5px;white-space:nowrap;">${(d.colQty || 'Qté').toUpperCase()}</th>
                  <th style="padding:10px 8px;text-align:right;font-weight:800;font-size:12.5px;white-space:nowrap;">${(d.colPrice || 'P.U').toUpperCase()}</th>
                  <th style="padding:10px 8px;text-align:center;font-weight:800;font-size:12.5px;white-space:nowrap;">${(d.colTax || 'TVA').toUpperCase()}</th>
                  <th style="padding:10px 10px;text-align:right;font-weight:800;font-size:12.5px;white-space:nowrap;background:${ac};">${(d.colTotal || 'Total').toUpperCase()}</th>
                </tr>
              </thead>
              <tbody>${this.rows(d.items, d.currency, '#FEE2E2', false, d)}</tbody>
            </table>
          </div>
        </div>

        <div style="padding:0 40px 26px 40px;">
          ${this.renderBottom(d, ac)}
        </div>
      </div>
    `;
  },

  // 7. PREMIUM (Copper Metallic & Configurable Dark/Light)
  renderPremium: function (d) {
    const ac = d.primaryColor || '#D49B7A';
    const sec = d.secondaryColor || '#B87352';
    const bg = d.bgColor || '#181A20';
    const isDarkBg = this.isHexDark(bg);
    const titleCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const subCol = isDarkBg ? '#CBD5E1' : '#64748B';
    const theadBg = isDarkBg ? '#222631' : '#F8FAFC';
    const theadText = isDarkBg ? ac : '#0F172A';
    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:32px 40px;color:${isDarkBg ? '#F1F5F9' : '#1E293B'};position:relative;">
        <div>
          ${this.renderHeader(d, isDarkBg ? ac : titleCol, subCol, isDarkBg)}
          <div style="height:6px;background:linear-gradient(90deg,${ac} 0%,${isDarkBg ? '#FFFFFF' : sec} 50%,${sec} 100%);border-radius:2px;margin-bottom:20px;box-shadow:0 2px 8px rgba(0,0,0,0.12);"></div>
          ${this.renderClient(d, titleCol, subCol, isDarkBg)}

          <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13.5px;table-layout:fixed;">
            ${this.tableColgroup()}
            <thead>
              <tr style="background:${theadBg};color:${theadText};border-bottom:1.5px solid ${ac};">
                <th style="padding:10px 12px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="padding:10px 12px;text-align:center;font-weight:700;">${d.colQty || 'Quantité'}</th>
                <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colPrice || 'Prix Unitaire'}</th>
                <th style="padding:10px 12px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.rows(d.items, d.currency, isDarkBg ? '#2A221E' : '#F8FAFC', isDarkBg, d)}</tbody>
          </table>
        </div>

        ${this.renderBottom(d, ac, isDarkBg)}
      </div>
    `;
  },

  // 8. STUDIO SLATE (Strategy Banner + Total Column Shading)
  renderStrategy: function (d) {
    const ac = d.primaryColor || '#2D3134';
    const sec = d.secondaryColor || '#64748B';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acDark = this.isHexDark(ac);
    const bannerTxt = acDark ? '#FFFFFF' : '#0F172A';
    const bannerMuted = acDark ? 'rgba(255,255,255,0.75)' : '#475569';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const panelBg = isDarkBg ? '#222631' : '#F3F4F6';
    const totColBg = isDarkBg ? '#2A303D' : '#E5E7EB';
    const pos = (d.biz && d.biz.logoPosition) || 'left';
    const logo = d.showLogo !== false ? this.logoHtml(d.biz, 48, 'square', acDark) : '';
    const bizName = (d.biz && (d.biz.name || d.biz.owner)) || 'Mon Entreprise';
    const docLbl = this.docTitleLabel(d).toUpperCase();
    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');
    const heroTitle = (d.showSubject !== false && d.subject && d.subject.trim()) ? d.subject.trim().toUpperCase() : docLbl;
    const block = this.renderTermsNotesBlock(d, headCol, textCol, isDarkBg);
    const legalHtml = this.formatLegalLine(d);
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';
    const cPhone = d.client && d.client.phone ? (this.formatPhoneNumber(d.client.phone) || d.client.phone) : '';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <!-- Dark/Primary Top Banner -->
          <div style="background:${ac};color:${bannerTxt};padding:26px 38px 24px 38px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:18px;">
              <div style="display:flex;align-items:center;gap:12px;${pos === 'center' ? 'margin:0 auto;' : pos === 'right' ? 'order:2;' : ''}">
                ${logo}
                <div>
                  <div style="font-size:15px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;">${bizName}</div>
                  ${d.biz && d.biz.legal ? `<div style="font-size:10.5px;color:${bannerMuted};margin-top:2px;">${d.biz.legal}</div>` : ''}
                </div>
              </div>
              <div style="text-align:${pos === 'right' ? 'left' : 'right'};">
                <div style="font-size:24px;font-weight:900;letter-spacing:0.04em;line-height:1;">${docLbl}</div>
                <div style="font-size:11.5px;color:${bannerMuted};margin-top:4px;">DATE : ${issueDateStr}</div>
                ${this.docStatusBadge(d)}
              </div>
            </div>
            ${d.showSubject !== false ? `<div style="font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:${bannerMuted};margin-bottom:4px;">Objet du document</div>` : ''}
            <div style="font-size:25px;font-weight:900;letter-spacing:0.01em;line-height:1.15;color:${bannerTxt};">${heroTitle}</div>
          </div>

          <!-- Split Body: Client Sidebar Left + Table Right -->
          <div style="padding:24px 36px 14px 36px;display:grid;grid-template-columns:178px 1fr;gap:22px;align-items:start;">
            <div>
              <div style="font-size:11px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:${headCol};margin-bottom:6px;">FACTURÉ À</div>
              <div style="font-size:13px;font-weight:700;color:${headCol};margin-bottom:3px;">${(d.client && d.client.name) || 'Client'}</div>
              <div style="font-size:12px;color:${mutedCol};line-height:1.5;">
                ${d.client && d.client.company ? `<div>${d.client.company}</div>` : ''}
                ${d.client && d.client.address ? `<div>${d.client.address}</div>` : ''}
                ${cPhone ? `<div>${cPhone}</div>` : ''}
                ${d.client && d.client.email ? `<div>${d.client.email}</div>` : ''}
              </div>

              <div style="margin-top:18px;">
                <div style="font-size:11px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:${headCol};margin-bottom:4px;">DATE D'ÉMISSION</div>
                <div style="font-size:12.5px;color:${textCol};">${issueDateStr}</div>
                ${dueDateStr ? `<div style="font-size:11px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;color:${headCol};margin:12px 0 3px;">ÉCHÉANCE</div>
                  <div style="font-size:12.5px;color:${textCol};">${dueDateStr}</div>` : ''}
              </div>
            </div>

            <div>
              <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:11px;font-weight:800;text-transform:uppercase;margin-bottom:6px;">
                <span style="color:${sec};">${d.docNum ? 'RÉFÉRENCE : ' + d.docNum : ''}</span>
                <span style="color:${headCol};">N° ${d.docNum}</span>
              </div>
              <div style="background:${panelBg};border-top:2px solid ${ac};">
                <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
                  <colgroup><col style="width:32px;"><col style="width:auto;"><col style="width:82px;"><col style="width:52px;"><col style="width:46px;"><col style="width:94px;"></colgroup>
                  <thead>
                    <tr style="border-bottom:1px solid ${isDarkBg ? '#334155' : '#CBD5E1'};color:${headCol};">
                      <th style="padding:9px 6px;text-align:center;font-weight:800;font-size:10.5px;">N°</th>
                      <th style="padding:9px 8px;text-align:left;font-weight:800;font-size:10.5px;">${(d.colDesc || 'DESCRIPTION').toUpperCase()}</th>
                      <th style="padding:9px 6px;text-align:right;font-weight:800;font-size:10.5px;">${(d.colPrice || 'P.U').toUpperCase()}</th>
                      <th style="padding:9px 4px;text-align:center;font-weight:800;font-size:10.5px;">${(d.colQty || 'QTÉ').toUpperCase()}</th>
                      <th style="padding:9px 4px;text-align:center;font-weight:800;font-size:10.5px;">${(d.colTax || 'TVA').toUpperCase()}</th>
                      <th style="padding:9px 8px;text-align:right;font-weight:800;font-size:10.5px;background:${totColBg};">${(d.colTotal || 'TOTAL').toUpperCase()}</th>
                    </tr>
                  </thead>
                  <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: panelBg, rowOddBg: panelBg, totalColBg: totColBg, borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#E5E7EB'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol, pad: '8px 6px' })}</tbody>
                </table>
              </div>

              <!-- Highlighted Total Due Left + Breakdown Right -->
              <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;margin-top:16px;">
                <div>
                  <div style="font-size:11px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:${headCol};margin-bottom:4px;">TOTAL DÛ</div>
                  <div style="font-size:22px;font-weight:900;color:${headCol};background:${panelBg};padding:8px 14px;border-left:4px solid ${ac};display:inline-block;">${this.fmt(d.grandTotal, d.currency)}</div>
                </div>
                ${this.renderTotalsCustom(d, { variant: 'flat', ac, sec, isDark: isDarkBg, width: '235px', lineColor: ac })}
              </div>
            </div>
          </div>
        </div>

        <!-- Bottom Info + Signature + Contact Footer -->
        <div style="padding:10px 38px 24px 38px;">
          <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:22px;align-items:end;margin-bottom:14px;">
            <div style="font-size:12px;line-height:1.5;color:${mutedCol};">
              ${block.payHtml ? `<div style="margin-bottom:8px;">${block.payHtml}</div>` : ''}
              ${block.showSoloTerms ? `<div style="margin-bottom:6px;"><strong style="color:${headCol};">${block.termsLabel} :</strong> ${d.terms}</div>` : ''}
              ${block.hasNotes ? `<div><strong style="color:${headCol};">${block.notesLabel} :</strong> ${d.notes}</div>` : ''}
            </div>
            <div style="text-align:right;">
              ${(d.showThankYou !== false && d.thankYouText) ? `<div style="font-size:12.5px;font-weight:700;color:${acDark ? ac : headCol};margin-bottom:10px;">${d.thankYouText}</div>` : ''}
              <div style="font-size:10.5px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:${mutedCol};">SIGNATURE AUTORISÉE</div>
              <div style="width:155px;height:1px;background:${isDarkBg ? '#475569' : '#CBD5E1'};margin:22px 0 5px auto;"></div>
              <div style="font-size:12px;font-weight:800;color:${headCol};">${(d.biz && (d.biz.owner || d.biz.name)) || ''}</div>
            </div>
          </div>
          <div style="border-top:1px solid ${isDarkBg ? '#2D323F' : '#E2E8F0'};padding-top:10px;text-align:center;font-size:11.5px;color:${mutedCol};line-height:1.5;">
            <div>${[bizName, d.biz && d.biz.address, bizPhone, d.biz && d.biz.email].filter(Boolean).join(' · ')}</div>
            ${legalHtml}
          </div>
        </div>
      </div>`;
  },

  // 9. CRIMSON NAVY (Dual Top & Bottom Accent Ribbon)
  renderRibbon: function (d) {
    const ac = d.primaryColor || '#E11D48';
    const sec = d.secondaryColor || '#0F2942';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const textCol = isDarkBg ? '#E2E8F0' : '#1E293B';
    const headCol = isDarkBg ? '#FFFFFF' : sec;
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const rowRose = isDarkBg ? '#261D24' : this.hexToRgba(ac, 0.08);
    const rowNavy = isDarkBg ? '#1D222D' : this.hexToRgba(sec, 0.06);
    const pos = (d.biz && d.biz.logoPosition) || 'left';
    const logo = d.showLogo !== false ? this.logoHtml(d.biz, 54, 'square', isDarkBg) : '';
    const bizName = (d.biz && (d.biz.name || d.biz.owner)) || 'Mon Entreprise';
    const docLbl = this.docTitleLabel(d).toUpperCase();
    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');
    const block = this.renderTermsNotesBlock(d, headCol, textCol, isDarkBg);
    const legalHtml = this.formatLegalLine(d);
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';
    const cPhone = d.client && d.client.phone ? (this.formatPhoneNumber(d.client.phone) || d.client.phone) : '';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <!-- Top Dual Ribbon -->
          <div style="height:12px;background:${ac};"></div>
          <div style="height:7px;background:${sec};margin-bottom:22px;"></div>

          <div style="padding:0 38px;">
            <!-- Header -->
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:20px;">
              <div style="${pos === 'center' ? 'margin:0 auto;text-align:center;' : pos === 'right' ? 'order:2;text-align:right;' : ''}">
                ${logo ? `<div style="margin-bottom:6px;">${logo}</div>` : ''}
                <div style="font-size:18px;font-weight:900;color:${headCol};letter-spacing:0.03em;text-transform:uppercase;">${bizName}</div>
                ${d.biz && d.biz.legal ? `<div style="font-size:10.5px;color:${ac};font-weight:700;margin-top:2px;">${d.biz.legal}</div>` : ''}
              </div>
              <div style="text-align:${pos === 'right' ? 'left' : 'right'};">
                <div style="font-size:32px;font-weight:900;color:${ac};letter-spacing:0.02em;line-height:1;">${docLbl}</div>
                <div style="margin-top:8px;font-size:12.5px;color:${textCol};line-height:1.55;">
                  <div><strong style="color:${mutedCol};">N° :</strong> <strong>${d.docNum}</strong></div>
                  <div><strong style="color:${mutedCol};">Date :</strong> ${issueDateStr}</div>
                  ${dueDateStr ? `<div><strong style="color:${mutedCol};">Échéance :</strong> ${dueDateStr}</div>` : ''}
                </div>
                ${this.docStatusBadge(d)}
              </div>
            </div>

            ${(d.showSubject !== false && d.subject && d.subject.trim()) ? `<div style="margin-bottom:14px;padding:6px 12px;background:${rowNavy};border-left:3.5px solid ${ac};font-size:12.5px;font-weight:700;color:${headCol};"><span style="color:${mutedCol};font-weight:600;">Objet :</span> ${d.subject.trim()}</div>` : ''}

            <!-- Payment/Issuer Info Left + Bill To Right -->
            <div style="display:grid;grid-template-columns:1.1fr 1fr;gap:24px;margin-bottom:20px;">
              <div style="font-size:12.5px;line-height:1.55;">
                ${block.payHtml ? block.payHtml : `
                  <div style="font-weight:800;color:${headCol};font-size:12.5px;text-transform:uppercase;margin-bottom:4px;">ÉMETTEUR</div>
                  ${d.biz && d.biz.address ? `<div>${d.biz.address}</div>` : ''}
                  ${bizPhone ? `<div>Tél. : ${bizPhone}</div>` : ''}
                  ${d.biz && d.biz.email ? `<div>${d.biz.email}</div>` : ''}`}
              </div>
              <div style="text-align:right;font-size:12.5px;line-height:1.55;">
                <div style="font-weight:800;color:${headCol};font-size:11.5px;text-transform:uppercase;margin-bottom:4px;">FACTURÉ À :</div>
                <div style="font-size:14px;font-weight:800;color:${ac};">${(d.client && d.client.name) || 'Client'}</div>
                ${d.client && d.client.company ? `<div style="font-weight:600;">${d.client.company}</div>` : ''}
                ${d.client && d.client.address ? `<div style="color:${mutedCol};">${d.client.address}</div>` : ''}
                ${cPhone ? `<div style="color:${mutedCol};">${cPhone}</div>` : ''}
                ${d.client && d.client.email ? `<div style="color:${mutedCol};">${d.client.email}</div>` : ''}
              </div>
            </div>

            <!-- Crimson Table -->
            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;margin-bottom:12px;">
              <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:70px;"><col style="width:112px;"><col style="width:56px;"><col style="width:118px;"></colgroup>
              <thead>
                <tr style="background:${ac};color:${acTxt};">
                  <th style="padding:10px 8px;text-align:center;font-weight:800;font-size:11.5px;">N°</th>
                  <th style="padding:10px 10px;text-align:left;font-weight:800;font-size:11.5px;">${(d.colDesc || 'DESCRIPTION').toUpperCase()}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:800;font-size:11.5px;">${(d.colQty || 'QTÉ').toUpperCase()}</th>
                  <th style="padding:10px 8px;text-align:right;font-weight:800;font-size:11.5px;">${(d.colPrice || 'PRIX').toUpperCase()}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:800;font-size:11.5px;">${(d.colTax || 'TVA').toUpperCase()}</th>
                  <th style="padding:10px 10px;text-align:right;font-weight:800;font-size:11.5px;">${(d.colTotal || 'TOTAL').toUpperCase()}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: rowRose, rowOddBg: rowNavy, borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#FFFFFF'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>

            <!-- Totals Box Right -->
            <div style="display:flex;justify-content:flex-end;margin-bottom:18px;">
              ${this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '275px', rowBg: rowRose, totalBg: ac, totalTxt: acTxt })}
            </div>
          </div>
        </div>

        <!-- Footer Info + Signature + Dual Bottom Ribbon -->
        <div>
          <div style="padding:0 38px 14px 38px;">
            <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:20px;align-items:end;">
              <div style="font-size:12px;color:${mutedCol};line-height:1.5;">
                ${block.showSoloTerms ? `<div style="margin-bottom:6px;"><strong style="color:${headCol};display:block;">${block.termsLabel.toUpperCase()}</strong>${d.terms}</div>` : ''}
                ${block.hasNotes ? `<div style="margin-bottom:8px;"><strong style="color:${headCol};display:block;">${block.notesLabel.toUpperCase()}</strong>${d.notes}</div>` : ''}
                <div style="display:flex;flex-direction:column;gap:3px;font-size:11.5px;">
                  ${bizPhone ? `<div><span style="display:inline-block;width:15px;height:15px;line-height:15px;text-align:center;border-radius:50%;background:${ac};color:${acTxt};font-size:9px;margin-right:6px;">T</span>${bizPhone}</div>` : ''}
                  ${d.biz && d.biz.email ? `<div><span style="display:inline-block;width:15px;height:15px;line-height:15px;text-align:center;border-radius:50%;background:${sec};color:#fff;font-size:9px;margin-right:6px;">@</span>${d.biz.email}</div>` : ''}
                  ${d.biz && d.biz.address ? `<div><span style="display:inline-block;width:15px;height:15px;line-height:15px;text-align:center;border-radius:50%;background:${sec};color:#fff;font-size:9px;margin-right:6px;">A</span>${d.biz.address}</div>` : ''}
                </div>
                ${legalHtml ? `<div style="margin-top:5px;font-size:11px;">${legalHtml}</div>` : ''}
              </div>
              <div style="text-align:right;">
                <div style="width:150px;height:1px;background:${isDarkBg ? '#475569' : '#CBD5E1'};margin:18px 0 5px auto;"></div>
                <div style="font-size:12px;font-weight:700;color:${headCol};margin-bottom:14px;">Signature · ${(d.biz && (d.biz.owner || d.biz.name)) || ''}</div>
                ${(d.showThankYou !== false && d.thankYouText) ? `<div style="font-size:12px;font-weight:800;color:${headCol};letter-spacing:0.03em;">${d.thankYouText.toUpperCase()}</div>` : ''}
              </div>
            </div>
          </div>
          <div style="height:6px;background:linear-gradient(125deg,${ac} 0%,${ac} 12%,#FFFFFF 12%,#FFFFFF 13.5%,${ac} 13.5%,${ac} 100%);"></div>
          <div style="height:14px;background:linear-gradient(125deg,${sec} 0%,${sec} 11%,${ac} 11%,${ac} 12.5%,#FFFFFF 12.5%,#FFFFFF 14.5%,${sec} 14.5%,${sec} 100%);"></div>
        </div>
      </div>`;
  },

  // 10. PRESTIGE LEDGER (Executive Grid + Gold Flourish + Stamp)
  renderLedger: function (d) {
    const ac = d.primaryColor || '#0F2942';
    const sec = d.secondaryColor || '#B4882E';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#1E293B';
    const headCol = isDarkBg ? '#F8FAFC' : ac;
    const mutedCol = isDarkBg ? '#94A3B8' : '#475569';
    const gridBdr = isDarkBg ? '#334155' : '#94A3B8';
    const pos = (d.biz && d.biz.logoPosition) || 'left';
    const logo = d.showLogo !== false ? this.logoHtml(d.biz, 56, 'square', isDarkBg) : '';
    const bizName = (d.biz && (d.biz.name || d.biz.owner)) || 'Mon Entreprise';
    const docLbl = this.docTitleLabel(d).toUpperCase();
    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');
    const block = this.renderTermsNotesBlock(d, sec, textCol, isDarkBg);
    const legalHtml = this.formatLegalLine(d);
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';
    const cPhone = d.client && d.client.phone ? (this.formatPhoneNumber(d.client.phone) || d.client.phone) : '';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div style="padding:26px 36px 14px 36px;">
          <!-- Header -->
          <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:14px;">
            <div style="display:flex;align-items:center;gap:12px;${pos === 'center' ? 'margin:0 auto;' : pos === 'right' ? 'order:2;' : ''}">
              ${logo}
              <div>
                <div style="font-size:19px;font-weight:900;color:${headCol};letter-spacing:0.02em;text-transform:uppercase;">${bizName}</div>
                ${d.biz && d.biz.legal ? `<div style="font-size:10px;font-weight:700;color:${sec};letter-spacing:0.05em;">${d.biz.legal}</div>` : ''}
              </div>
            </div>
            <div style="font-size:11.5px;color:${mutedCol};line-height:1.55;text-align:${pos === 'right' ? 'left' : 'right'};">
              <div style="font-size:13px;font-weight:800;color:${headCol};margin-bottom:2px;">${bizName}</div>
              ${d.biz && d.biz.owner ? `<div>Responsable : ${d.biz.owner}</div>` : ''}
              ${d.biz && d.biz.email ? `<div>Email : ${d.biz.email}</div>` : ''}
              ${bizPhone ? `<div>Tél. : ${bizPhone}</div>` : ''}
              ${this.docStatusBadge(d)}
            </div>
          </div>

          <!-- Ornamental Centered Title -->
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
            <div style="flex:1;height:1.5px;background:${sec};opacity:0.7;"></div>
            <div style="text-align:center;">
              <div style="font-size:21px;font-weight:900;color:${headCol};letter-spacing:0.06em;">${docLbl}</div>
              <div style="font-size:10px;color:${sec};letter-spacing:0.35em;margin-top:-2px;">&#9670;</div>
            </div>
            <div style="flex:1;height:1.5px;background:${sec};opacity:0.7;"></div>
          </div>

          <!-- Customer Info + Invoice No Box -->
          <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:22px;align-items:start;margin-bottom:16px;">
            <div>
              <div style="background:${ac};color:${acTxt};font-size:11px;font-weight:800;letter-spacing:0.06em;padding:5px 10px;text-transform:uppercase;margin-bottom:8px;">INFORMATIONS CLIENT</div>
              <div style="font-size:12.5px;line-height:1.65;">
                <div style="border-bottom:1px solid ${gridBdr};padding:2px 0;"><strong>Client :</strong> ${(d.client && d.client.name) || '—'}</div>
                ${d.client && d.client.address ? `<div style="border-bottom:1px solid ${gridBdr};padding:2px 0;"><strong>Adresse :</strong> ${d.client.address}</div>` : ''}
                ${(cPhone || (d.client && d.client.email)) ? `<div style="border-bottom:1px solid ${gridBdr};padding:2px 0;"><strong>Contact :</strong> ${[cPhone, d.client && d.client.email].filter(Boolean).join(' · ')}</div>` : ''}
                ${(d.showSubject !== false && d.subject && d.subject.trim()) ? `<div style="border-bottom:1px solid ${gridBdr};padding:2px 0;"><strong>Objet :</strong> ${d.subject.trim()}</div>` : ''}
              </div>
            </div>
            <div style="border:1.5px solid ${gridBdr};padding:10px 14px;font-size:12.5px;line-height:1.7;">
              <div style="display:flex;justify-content:space-between;"><strong>N° :</strong> <strong>${d.docNum}</strong></div>
              <div style="display:flex;justify-content:space-between;"><strong>Date :</strong> <span>${issueDateStr}</span></div>
              ${dueDateStr ? `<div style="display:flex;justify-content:space-between;"><strong>Échéance :</strong> <span>${dueDateStr}</span></div>` : ''}
            </div>
          </div>

          <!-- Full Grid-Bordered Table -->
          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin-bottom:0;">
            <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:68px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
            <thead>
              <tr style="background:${ac};color:${acTxt};">
                <th style="padding:8px 6px;text-align:center;border:1px solid ${ac};font-weight:800;font-size:11px;">N°</th>
                <th style="padding:8px 8px;text-align:left;border:1px solid ${ac};font-weight:800;font-size:11px;">${(d.colDesc || 'DESCRIPTION').toUpperCase()}</th>
                <th style="padding:8px 6px;text-align:center;border:1px solid ${ac};font-weight:800;font-size:11px;">${(d.colQty || 'QTÉ').toUpperCase()}</th>
                <th style="padding:8px 8px;text-align:right;border:1px solid ${ac};font-weight:800;font-size:11px;">${(d.colPrice || 'PRIX UNIT.').toUpperCase()}</th>
                <th style="padding:8px 6px;text-align:center;border:1px solid ${ac};font-weight:800;font-size:11px;">${(d.colTax || 'TVA').toUpperCase()}</th>
                <th style="padding:8px 8px;text-align:right;border:1px solid ${ac};font-weight:800;font-size:11px;">${(d.colTotal || 'MONTANT').toUpperCase()}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { showIndex: true, gridBorder: true, isDark: isDarkBg, rowEvenBg: bg, rowOddBg: isDarkBg ? '#1D222D' : '#F8FAFC', borderCss: `1px solid ${gridBdr}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol, pad: '8px 6px' })}</tbody>
          </table>

          <!-- Totals Box flush below table -->
          <div style="display:flex;justify-content:flex-end;margin-bottom:16px;">
            ${this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '278px', rowBg: isDarkBg ? '#1E222B' : '#F8FAFC', totalBg: ac, totalTxt: this.isHexDark(ac) ? sec : '#0F172A' })}
          </div>

          <!-- Terms & Payment Left + Stamp/Signature Right -->
          <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:20px;align-items:end;">
            <div style="font-size:12px;line-height:1.5;color:${mutedCol};">
              ${block.payHtml ? `<div style="margin-bottom:8px;">${block.payHtml}</div>` : ''}
              ${block.showSoloTerms ? `<div style="margin-bottom:6px;"><strong style="color:${sec};display:block;text-transform:uppercase;">${block.termsLabel}</strong>${d.terms}</div>` : ''}
              ${block.hasNotes ? `<div><strong style="color:${sec};display:block;text-transform:uppercase;">${block.notesLabel}</strong>${d.notes}</div>` : ''}
              ${legalHtml ? `<div style="margin-top:6px;font-size:11px;">${legalHtml}</div>` : ''}
            </div>
            <div style="display:flex;justify-content:flex-end;align-items:center;gap:14px;">
              <div style="text-align:center;">
                <div style="width:125px;height:1px;background:${gridBdr};margin-top:26px;margin-bottom:4px;"></div>
                <div style="font-size:11px;font-weight:700;color:${headCol};">Signature autorisée</div>
              </div>
              <div style="width:62px;height:62px;border:1.5px dashed ${sec};border-radius:50%;display:flex;align-items:center;justify-content:center;text-align:center;font-size:9px;font-weight:700;color:${sec};padding:4px;line-height:1.2;">Cachet<br>${bizName.slice(0, 12)}</div>
            </div>
          </div>
        </div>

        <!-- Dark Navy Gold Footer Band -->
        <div style="background:${ac};color:${acTxt};border-top:2.5px solid ${sec};padding:11px 36px;text-align:center;">
          ${(d.showThankYou !== false && d.thankYouText) ? `<div style="font-style:italic;font-size:13.5px;font-weight:700;color:${sec};margin-bottom:5px;">${d.thankYouText}</div>` : ''}
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;opacity:0.92;flex-wrap:wrap;gap:8px;">
            <span>${(d.biz && d.biz.address) || bizName}</span>
            <span>${(d.biz && d.biz.email) || ''}</span>
            <span>${bizPhone || bizName}</span>
          </div>
        </div>
      </div>`;
  },

  // 11. MIDNIGHT PRISM (Faceted Navy Banner + Yellow Gold Accents)
  renderPrism: function (d) {
    const ac = d.primaryColor || '#0B1340';
    const sec = d.secondaryColor || '#EAB308';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const pos = (d.biz && d.biz.logoPosition) || 'left';
    const logo = d.showLogo !== false ? this.logoHtml(d.biz, 52, 'square', this.isHexDark(ac)) : '';
    const bizName = (d.biz && (d.biz.name || d.biz.owner)) || 'Mon Entreprise';
    const docLbl = this.docTitleLabel(d).toUpperCase();
    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');
    const block = this.renderTermsNotesBlock(d, sec, textCol, isDarkBg);
    const legalHtml = this.formatLegalLine(d);
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';
    const cPhone = d.client && d.client.phone ? (this.formatPhoneNumber(d.client.phone) || d.client.phone) : '';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;overflow:hidden;">
        <div>
          <!-- Top Prism Angled Banner -->
          <div style="position:relative;background:${ac};color:${acTxt};padding:26px 40px 36px 40px;clip-path:polygon(0 0,100% 0,100% 82%,0 100%);overflow:hidden;">
            <svg viewBox="0 0 800 140" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">
              <polygon points="240,0 410,0 350,85" fill="rgba(255,255,255,0.08)"/>
              <polygon points="410,0 560,0 480,105" fill="rgba(0,0,0,0.14)"/>
              <polygon points="560,0 680,0 600,90" fill="rgba(255,255,255,0.06)"/>
              <polygon points="365,78 405,65 390,108" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/>
              <polygon points="620,25 630,31 620,37" fill="#FFFFFF" opacity="0.8"/>
            </svg>
            <div style="position:relative;z-index:1;display:flex;justify-content:space-between;align-items:center;gap:16px;">
              <div style="display:flex;align-items:center;gap:12px;${pos === 'center' ? 'margin:0 auto;' : pos === 'right' ? 'order:2;' : ''}">
                ${logo}
                <div>
                  <div style="font-size:17px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;">${bizName}</div>
                  ${d.biz && d.biz.legal ? `<div style="font-size:10.5px;opacity:0.75;">${d.biz.legal}</div>` : ''}
                </div>
              </div>
              <div style="text-align:${pos === 'right' ? 'left' : 'right'};">
                <div style="font-size:32px;font-weight:900;letter-spacing:0.03em;line-height:1;">${docLbl}</div>
                <div style="font-size:13px;font-weight:700;color:${sec};margin-top:4px;">#${d.docNum}</div>
                ${this.docStatusBadge(d)}
              </div>
            </div>
          </div>

          <div style="padding:14px 40px;">
            <!-- Client & Date -->
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-bottom:20px;">
              <div>
                <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;color:${sec};text-transform:uppercase;margin-bottom:5px;">FACTURÉ À :</div>
                <div style="font-size:14.5px;font-weight:800;color:${headCol};">${(d.client && d.client.name) || 'Client'}</div>
                <div style="font-size:12.5px;color:${mutedCol};line-height:1.5;">
                  ${d.client && d.client.company ? `<div>${d.client.company}</div>` : ''}
                  ${d.client && d.client.address ? `<div>${d.client.address}</div>` : ''}
                  ${[cPhone, d.client && d.client.email].filter(Boolean).join(' · ')}
                </div>
                ${(d.showSubject !== false && d.subject && d.subject.trim()) ? `<div style="margin-top:6px;font-size:12px;font-weight:700;color:${headCol};"><span style="color:${sec};">Objet :</span> ${d.subject.trim()}</div>` : ''}
              </div>
              <div style="text-align:right;">
                <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;color:${sec};text-transform:uppercase;margin-bottom:4px;">DATE D'ÉMISSION :</div>
                <div style="font-size:13px;font-weight:600;color:${headCol};">${issueDateStr}</div>
                ${dueDateStr ? `<div style="font-size:11px;font-weight:800;letter-spacing:0.08em;color:${sec};text-transform:uppercase;margin:8px 0 3px;">ÉCHÉANCE :</div>
                  <div style="font-size:12.5px;color:${textCol};">${dueDateStr}</div>` : ''}
              </div>
            </div>

            <!-- Table -->
            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;margin-bottom:18px;">
              ${this.tableColgroup()}
              <thead>
                <tr style="background:${ac};color:${sec};">
                  <th style="padding:10px 12px;text-align:left;font-weight:800;font-size:11.5px;letter-spacing:0.04em;">${(d.colDesc || 'DESCRIPTION').toUpperCase()}</th>
                  <th style="padding:10px 8px;text-align:center;font-weight:800;font-size:11.5px;">${(d.colQty || 'QTÉ').toUpperCase()}</th>
                  <th style="padding:10px 10px;text-align:right;font-weight:800;font-size:11.5px;">${(d.colPrice || 'PRIX').toUpperCase()}</th>
                  <th style="padding:10px 8px;text-align:center;font-weight:800;font-size:11.5px;">${(d.colTax || 'TVA').toUpperCase()}</th>
                  <th style="padding:10px 12px;text-align:right;font-weight:800;font-size:11.5px;">${(d.colTotal || 'TOTAL').toUpperCase()}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: isDarkBg ? '#1E222B' : '#F3F4F6', borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#E5E7EB'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>

            <!-- Payment/Terms Left + Totals Right -->
            <div style="display:grid;grid-template-columns:1.15fr 1fr;gap:24px;align-items:start;">
              <div style="font-size:12px;line-height:1.5;color:${mutedCol};">
                ${block.payHtml ? `<div style="margin-bottom:10px;">${block.payHtml}</div>` : ''}
                ${block.showSoloTerms ? `<div style="margin-bottom:8px;"><strong style="color:${sec};display:block;font-size:11.5px;letter-spacing:0.05em;">${block.termsLabel.toUpperCase()}</strong>${d.terms}</div>` : ''}
                ${block.hasNotes ? `<div><strong style="color:${sec};display:block;font-size:11.5px;letter-spacing:0.05em;">${block.notesLabel.toUpperCase()}</strong>${d.notes}</div>` : ''}
              </div>
              <div style="display:flex;flex-direction:column;align-items:flex-end;">
                ${this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '270px', rowBg: isDarkBg ? '#222631' : '#F3F4F6', rowLabelColor: sec, totalBg: ac, totalTxt: sec })}
                ${(d.showThankYou !== false && d.thankYouText) ? `<div style="margin-top:10px;font-size:12px;font-weight:700;color:${headCol};">${d.thankYouText}</div>` : ''}
              </div>
            </div>
          </div>
        </div>

        <!-- Bottom Prism Angled Footer -->
        <div style="position:relative;background:${ac};color:${acTxt};padding:26px 40px 18px 40px;clip-path:polygon(0 0,100% 22%,100% 100%,0 100%);overflow:hidden;">
          <svg viewBox="0 0 800 90" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">
            <polygon points="480,90 540,18 610,90" fill="rgba(255,255,255,0.1)"/>
            <polygon points="560,90 670,10 790,90" fill="rgba(255,255,255,0.06)"/>
            <polygon points="440,68 475,20 505,58" fill="none" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/>
          </svg>
          <div style="position:relative;z-index:1;display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:10px;font-size:11.5px;">
            <div style="display:flex;flex-direction:column;gap:3px;">
              ${bizPhone ? `<div>Tél. : ${bizPhone}</div>` : ''}
              ${d.biz && d.biz.address ? `<div>${d.biz.address}</div>` : ''}
              ${d.biz && d.biz.email ? `<div>${d.biz.email}</div>` : ''}
            </div>
            ${legalHtml ? `<div style="text-align:right;font-size:11px;opacity:0.85;">${legalHtml}</div>` : ''}
          </div>
        </div>
      </div>`;
  },

  // 12. TEAL HORIZON (Minimalist Teal & Pastel Totals Stack)
  renderHorizon: function (d) {
    const ac = d.primaryColor || '#0B4F78';
    const sec = d.secondaryColor || '#22A6B3';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const pos = (d.biz && d.biz.logoPosition) || 'left';
    const logo = d.showLogo !== false ? this.logoHtml(d.biz, 56, 'square', isDarkBg) : '';
    const bizName = (d.biz && (d.biz.name || d.biz.owner)) || 'Mon Entreprise';
    const docLbl = this.docTitleLabel(d).toUpperCase();
    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');
    const block = this.renderTermsNotesBlock(d, ac, textCol, isDarkBg);
    const legalHtml = this.formatLegalLine(d);
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';
    const cPhone = d.client && d.client.phone ? (this.formatPhoneNumber(d.client.phone) || d.client.phone) : '';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:34px 42px;color:${textCol};position:relative;">
        <div>
          <!-- Header -->
          <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:26px;">
            <div style="display:flex;align-items:center;gap:12px;${pos === 'center' ? 'margin:0 auto;' : pos === 'right' ? 'order:2;' : ''}">
              ${logo}
              <div>
                <div style="font-size:17px;font-weight:800;color:${headCol};">${bizName}</div>
                ${d.biz && d.biz.legal ? `<div style="font-size:11px;color:${mutedCol};">${d.biz.legal}</div>` : ''}
              </div>
            </div>
            <div style="text-align:${pos === 'right' ? 'left' : 'right'};">
              <div style="font-size:36px;font-weight:900;color:${ac};letter-spacing:0.02em;line-height:1;">${docLbl}</div>
              ${this.docStatusBadge(d)}
            </div>
          </div>

          <!-- Client Left + Date/Num Right -->
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-bottom:24px;">
            <div>
              <div style="font-size:13px;color:${mutedCol};margin-bottom:4px;">Facturé à :</div>
              <div style="font-size:19px;font-weight:800;color:${headCol};margin-bottom:4px;">${(d.client && d.client.name) || 'Client'}</div>
              <div style="font-size:12.5px;color:${mutedCol};line-height:1.55;">
                ${d.client && d.client.company ? `<div>${d.client.company}</div>` : ''}
                ${cPhone ? `<div>${cPhone}</div>` : ''}
                ${d.client && d.client.email ? `<div>${d.client.email}</div>` : ''}
                ${d.client && d.client.address ? `<div>${d.client.address}</div>` : ''}
              </div>
            </div>
            <div style="text-align:right;font-size:13px;color:${textCol};line-height:1.6;">
              <div><span style="color:${mutedCol};font-weight:600;">Date :</span> <strong>${issueDateStr}</strong></div>
              <div><span style="color:${mutedCol};font-weight:600;">N° :</span> <strong>${d.docNum}</strong></div>
              ${dueDateStr ? `<div><span style="color:${mutedCol};font-weight:600;">Échéance :</span> ${dueDateStr}</div>` : ''}
              ${(d.showSubject !== false && d.subject && d.subject.trim()) ? `<div style="margin-top:6px;font-weight:700;color:${ac};">${d.subject.trim()}</div>` : ''}
            </div>
          </div>

          <!-- Teal Header Table with Clean Horizontal Rules -->
          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13.5px;margin-bottom:22px;">
            ${this.tableColgroup()}
            <thead>
              <tr style="background:${ac};color:${acTxt};">
                <th style="padding:11px 14px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="padding:11px 10px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                <th style="padding:11px 12px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                <th style="padding:11px 8px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="padding:11px 14px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: bg, borderCss: `1px solid ${isDarkBg ? '#334155' : '#CBD5E1'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol, pad: '11px 12px' })}</tbody>
          </table>

          <!-- Payment Left + Pastel Teal Stacked Totals Right -->
          <div style="display:grid;grid-template-columns:1.1fr 1fr;gap:24px;align-items:start;">
            <div style="font-size:12.5px;line-height:1.55;color:${mutedCol};">
              ${block.payHtml ? `<div style="margin-bottom:10px;">${block.payHtml}</div>` : ''}
              ${block.showSoloTerms ? `<div style="margin-bottom:8px;"><strong style="color:${headCol};">${block.termsLabel} :</strong> ${d.terms}</div>` : ''}
              ${block.hasNotes ? `<div><strong style="color:${headCol};">${block.notesLabel} :</strong> ${d.notes}</div>` : ''}
            </div>
            <div style="display:flex;justify-content:flex-end;">
              ${this.renderTotalsCustom(d, { variant: 'mintStack', ac, sec, isDark: isDarkBg, width: '265px' })}
            </div>
          </div>
        </div>

        <!-- Thank-You + Contact Footer Left / Signature Right -->
        <div style="margin-top:24px;">
          ${(d.showThankYou !== false && d.thankYouText) ? `<div style="font-size:15px;font-weight:800;color:${ac};margin-bottom:20px;">${d.thankYouText}</div>` : ''}
          <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:20px;">
            <div style="font-size:12px;color:${mutedCol};line-height:1.55;">
              <div style="font-size:13px;font-weight:800;color:${headCol};margin-bottom:3px;">Nous contacter</div>
              <div>${[bizPhone, d.biz && d.biz.address, d.biz && d.biz.email].filter(Boolean).join('<br>')}</div>
              ${legalHtml ? `<div style="margin-top:4px;font-size:11px;">${legalHtml}</div>` : ''}
            </div>
            <div style="text-align:center;">
              <div style="width:170px;height:1px;background:${isDarkBg ? '#475569' : '#94A3B8'};margin-bottom:6px;"></div>
              <div style="font-size:13.5px;font-weight:800;color:${headCol};">${(d.biz && (d.biz.owner || d.biz.name)) || ''}</div>
            </div>
          </div>
        </div>
      </div>`;
  },

  // 13. VIOLET STUDIO (Modern Agency + 3-Col Structured Footer)
  renderViolet: function (d) {
    const ac = d.primaryColor || '#5B4FA3';
    const sec = d.secondaryColor || '#8B5CF6';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const pos = (d.biz && d.biz.logoPosition) || 'left';
    const logo = d.showLogo !== false ? this.logoHtml(d.biz, 52, 'square', isDarkBg) : '';
    const bizName = (d.biz && (d.biz.name || d.biz.owner)) || 'Mon Entreprise';
    const docLbl = this.docTitleLabel(d).toUpperCase();
    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');
    const block = this.renderTermsNotesBlock(d, ac, textCol, isDarkBg);
    const legalHtml = this.formatLegalLine(d);
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';
    const cPhone = d.client && d.client.phone ? (this.formatPhoneNumber(d.client.phone) || d.client.phone) : '';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:34px 40px 28px 40px;color:${textCol};position:relative;">
        <div>
          <!-- Agency Header -->
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:22px;">
            <div style="${pos === 'center' ? 'margin:0 auto;text-align:center;' : pos === 'right' ? 'order:2;text-align:right;' : ''}">
              ${logo ? `<div style="margin-bottom:6px;">${logo}</div>` : ''}
              <div style="font-size:21px;font-weight:900;color:${headCol};line-height:1.1;">${bizName}<span style="color:${ac};">.</span></div>
              ${d.biz && d.biz.legal ? `<div style="font-size:11px;color:${mutedCol};margin-top:3px;">${d.biz.legal}</div>` : ''}
            </div>
            <div style="text-align:${pos === 'right' ? 'left' : 'right'};">
              <div style="font-size:27px;font-weight:900;color:${ac};letter-spacing:0.04em;line-height:1;">${docLbl}</div>
              <div style="font-size:12.5px;font-weight:700;color:${headCol};margin-top:5px;">${issueDateStr} · N° ${d.docNum}</div>
              ${dueDateStr ? `<div style="font-size:11.5px;color:${mutedCol};margin-top:2px;">Échéance : ${dueDateStr}</div>` : ''}
              ${this.docStatusBadge(d)}
            </div>
          </div>

          <!-- Office Address Left + Client Right -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:20px;font-size:12.5px;line-height:1.55;">
            <div>
              <div style="font-weight:800;color:${headCol};margin-bottom:3px;">Adresse entreprise</div>
              <div style="color:${mutedCol};">
                ${d.biz && d.biz.address ? `<div>${d.biz.address}</div>` : ''}
                ${bizPhone ? `<div>${bizPhone}</div>` : ''}
                ${d.biz && d.biz.email ? `<div>${d.biz.email}</div>` : ''}
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-weight:800;color:${headCol};margin-bottom:3px;">À : ${(d.client && d.client.name) || 'Client'}</div>
              <div style="color:${mutedCol};">
                ${d.client && d.client.company ? `<div>${d.client.company}</div>` : ''}
                ${d.client && d.client.address ? `<div>${d.client.address}</div>` : ''}
                ${[cPhone, d.client && d.client.email].filter(Boolean).join(' · ')}
              </div>
            </div>
          </div>

          ${(d.showSubject !== false && d.subject && d.subject.trim()) ? `<div style="margin-bottom:12px;font-size:12.5px;font-weight:700;color:${ac};">Objet : ${d.subject.trim()}</div>` : ''}

          <!-- Table -->
          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;margin-bottom:18px;">
            ${this.tableColgroup()}
            <thead>
              <tr style="background:${ac};color:${acTxt};">
                <th style="padding:10px 14px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="padding:10px 10px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colPrice || 'Prix Unitaire'}</th>
                <th style="padding:10px 8px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="padding:10px 14px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: bg, borderCss: `1px solid ${ac}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol, pad: '11px 12px' })}</tbody>
          </table>

          <!-- Notes Left + Purple Total Badge Right -->
          <div style="display:grid;grid-template-columns:1.1fr 1fr;gap:24px;align-items:center;">
            <div style="font-size:12px;color:${mutedCol};line-height:1.55;">
              ${block.hasNotes ? `<strong style="color:${headCol};display:block;margin-bottom:4px;">${block.notesLabel} :</strong><div>${d.notes}</div>` : ''}
            </div>
            <div style="display:flex;justify-content:flex-end;">
              ${this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '270px', rowBg: bg, totalBg: ac, totalTxt: acTxt })}
            </div>
          </div>
        </div>

        <!-- Thank-You + 3-Col Structured Footer -->
        <div style="margin-top:20px;">
          ${(d.showThankYou !== false && d.thankYouText) ? `<div style="font-size:13.5px;font-weight:800;color:${ac};margin-bottom:14px;">${d.thankYouText}</div>` : ''}
          <div style="border-top:1.5px solid ${ac};padding-top:12px;display:grid;grid-template-columns:1fr 1.2fr 1.1fr;gap:16px;font-size:11.5px;color:${mutedCol};line-height:1.5;">
            <div>
              <div style="font-weight:800;color:${ac};margin-bottom:4px;">Contact</div>
              ${d.biz && d.biz.email ? `<div>Email : ${d.biz.email}</div>` : ''}
              ${bizPhone ? `<div>Tél. : ${bizPhone}</div>` : ''}
            </div>
            <div>
              ${block.payHtml || `<div style="font-weight:800;color:${ac};margin-bottom:4px;">Entreprise</div><div>${bizName}</div>`}
            </div>
            <div>
              <div style="font-weight:800;color:${ac};margin-bottom:4px;">Conditions &amp; Mentions</div>
              ${d.terms ? `<div>${d.terms}</div>` : ''}
              ${legalHtml}
            </div>
          </div>
        </div>
      </div>`;
  },

  // 14. COBALT PILL (Rounded Pill Table & Soft Off-White)
  renderCobalt: function (d) {
    const ac = d.primaryColor || '#36499B';
    const sec = d.secondaryColor || '#4F67D8';
    const bg = d.bgColor || '#F6F7FB';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#1E293B';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const pillBg = isDarkBg ? '#222631' : '#EAECEF';
    const pos = (d.biz && d.biz.logoPosition) || 'left';
    const logo = d.showLogo !== false ? this.logoHtml(d.biz, 46, 'square', isDarkBg) : '';
    const bizName = (d.biz && (d.biz.name || d.biz.owner)) || 'Mon Entreprise';
    const docLbl = this.docTitleLabel(d);
    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');
    const block = this.renderTermsNotesBlock(d, ac, textCol, isDarkBg);
    const legalHtml = this.formatLegalLine(d);
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';
    const cPhone = d.client && d.client.phone ? (this.formatPhoneNumber(d.client.phone) || d.client.phone) : '';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:34px 40px 28px 40px;color:${textCol};position:relative;">
        <div>
          <!-- Friendly Display Title + 4-Point Sparkle -->
          <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;padding-bottom:14px;border-bottom:1px solid ${ac};margin-bottom:16px;">
            <div style="display:flex;align-items:center;gap:12px;">
              ${logo}
              <div style="font-size:38px;font-weight:900;color:${ac};letter-spacing:-0.02em;line-height:1;">${docLbl}</div>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="${ac}" style="flex-shrink:0;"><path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z"/></svg>
            </div>
            <div style="text-align:right;font-size:12.5px;line-height:1.5;color:${headCol};">
              <div><strong>N° :</strong> ${d.docNum}</div>
              <div><strong>Date :</strong> ${issueDateStr}</div>
              ${dueDateStr ? `<div><strong>Échéance :</strong> ${dueDateStr}</div>` : ''}
              ${this.docStatusBadge(d)}
            </div>
          </div>

          <!-- 3-Column Strip -->
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;font-size:12.5px;margin-bottom:18px;line-height:1.5;">
            <div>
              <div style="font-style:italic;font-weight:800;color:${headCol};margin-bottom:2px;">Facturé à</div>
              <div style="font-weight:700;color:${headCol};">${(d.client && d.client.name) || 'Client'}</div>
              ${d.client && d.client.company ? `<div style="color:${mutedCol};">${d.client.company}</div>` : ''}
            </div>
            <div style="color:${mutedCol};">
              ${cPhone ? `<div>${cPhone}</div>` : ''}
              ${d.client && d.client.email ? `<div>${d.client.email}</div>` : ''}
              ${(d.showSubject !== false && d.subject && d.subject.trim()) ? `<div style="color:${ac};font-weight:700;">${d.subject.trim()}</div>` : ''}
            </div>
            <div style="text-align:right;color:${mutedCol};">
              <div style="font-weight:700;color:${headCol};">${bizName}</div>
              ${d.client && d.client.address ? `<div>${d.client.address}</div>` : (d.biz && d.biz.address ? `<div>${d.biz.address}</div>` : '')}
            </div>
          </div>

          <!-- Rounded Pill Table -->
          <table style="width:100%;border-collapse:separate;border-spacing:0 6px;table-layout:fixed;font-size:13px;margin-bottom:10px;">
            <colgroup><col style="width:40px;"><col style="width:auto;"><col style="width:66px;"><col style="width:108px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
            <thead>
              <tr>
                <th style="background:${ac};color:${acTxt};padding:10px 8px;text-align:center;font-weight:700;border-radius:999px 0 0 999px;">N°</th>
                <th style="background:${ac};color:${acTxt};padding:10px 10px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="background:${ac};color:${acTxt};padding:10px 6px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                <th style="background:${ac};color:${acTxt};padding:10px 8px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                <th style="background:${ac};color:${acTxt};padding:10px 6px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="background:${ac};color:${acTxt};padding:10px 12px;text-align:right;font-weight:700;border-radius:0 999px 999px 0;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { showIndex: true, pill: true, isDark: isDarkBg, rowEvenBg: pillBg, rowOddBg: pillBg, borderCss: 'none', textColor: textCol, mutedColor: mutedCol, totalColor: headCol, pad: '9px 8px' })}</tbody>
          </table>

          <!-- Right Pill Totals -->
          <div style="display:flex;justify-content:flex-end;margin-bottom:18px;">
            ${this.renderTotalsCustom(d, { variant: 'pill', ac, sec, isDark: isDarkBg, width: '320px' })}
          </div>
        </div>

        <!-- Decorative Dots + 2-Col Footer -->
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <div style="display:flex;gap:8px;"><span style="width:10px;height:10px;border-radius:50%;background:${ac};display:inline-block;"></span><span style="width:10px;height:10px;border-radius:50%;background:${sec};display:inline-block;"></span></div>
            ${(d.showThankYou !== false && d.thankYouText) ? `<div style="font-size:12.5px;font-weight:700;color:${ac};">${d.thankYouText}</div>` : ''}
            <div style="display:flex;gap:8px;"><span style="width:10px;height:10px;border-radius:50%;background:${sec};display:inline-block;"></span><span style="width:10px;height:10px;border-radius:50%;background:${ac};display:inline-block;"></span></div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;font-size:12px;color:${mutedCol};line-height:1.55;margin-bottom:14px;">
            <div>
              ${block.showSoloTerms ? `<div style="font-style:italic;font-weight:800;color:${headCol};font-size:13px;margin-bottom:4px;">${block.termsLabel}</div><div>${d.terms}</div>` : ''}
              ${block.hasNotes ? `<div style="font-style:italic;font-weight:800;color:${headCol};font-size:13px;margin:${block.showSoloTerms ? '8px' : '0'} 0 4px;">${block.notesLabel}</div><div>${d.notes}</div>` : ''}
            </div>
            <div>${block.payHtml}</div>
          </div>

          <div style="border-top:1px solid ${ac};padding-top:10px;display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:${mutedCol};flex-wrap:wrap;gap:8px;">
            <span>${[bizName, d.biz && d.biz.address].filter(Boolean).join(' · ')}</span>
            <span>${[d.biz && d.biz.email, bizPhone].filter(Boolean).join(' · ')}</span>
          </div>
          ${legalHtml ? `<div style="margin-top:4px;font-size:11px;color:${mutedCol};text-align:center;">${legalHtml}</div>` : ''}
        </div>
      </div>`;
  },

  // 15. BOTANICAL SAGE (Editorial Forest Green on Warm Ivory)
  renderSage: function (d) {
    const ac = d.primaryColor || '#255442';
    const sec = d.secondaryColor || '#6B8F7B';
    const bg = d.bgColor || '#F7F6F2';
    const isDarkBg = this.isHexDark(bg);
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const pos = (d.biz && d.biz.logoPosition) || 'right';
    const logo = d.showLogo !== false ? this.logoHtml(d.biz, 48, 'square', isDarkBg) : '';
    const bizName = (d.biz && (d.biz.name || d.biz.owner)) || 'Mon Entreprise';
    const docLbl = this.docTitleLabel(d).toUpperCase();
    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');
    const block = this.renderTermsNotesBlock(d, ac, textCol, isDarkBg);
    const legalHtml = this.formatLegalLine(d);
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';
    const cPhone = d.client && d.client.phone ? (this.formatPhoneNumber(d.client.phone) || d.client.phone) : '';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:38px 42px 32px 42px;color:${textCol};position:relative;">
        <div>
          <!-- Top Title & Logo -->
          <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:24px;">
            <div>
              <div style="font-size:32px;font-weight:900;color:${ac};letter-spacing:0.04em;line-height:1;">${docLbl}</div>
              ${(d.showSubject !== false && d.subject && d.subject.trim()) ? `<div style="margin-top:6px;font-size:12.5px;font-weight:700;color:${headCol};">${d.subject.trim()}</div>` : ''}
              ${this.docStatusBadge(d)}
            </div>
            ${logo ? `<div style="${pos === 'center' ? 'margin:0 auto;' : ''}">${logo}</div>` : ''}
          </div>

          <!-- 4-Column Top Strip -->
          <div style="display:grid;grid-template-columns:1fr 1.1fr 1.1fr 1fr;gap:14px;margin-bottom:22px;font-size:12px;">
            <div>
              <div style="font-size:10px;font-weight:700;letter-spacing:0.06em;color:${mutedCol};text-transform:uppercase;margin-bottom:3px;">N° DOCUMENT</div>
              <div style="font-weight:800;color:${headCol};">${d.docNum}</div>
            </div>
            <div>
              <div style="font-size:10px;font-weight:700;letter-spacing:0.06em;color:${mutedCol};text-transform:uppercase;margin-bottom:3px;">DATE</div>
              <div style="font-weight:800;color:${headCol};">${issueDateStr.toUpperCase()}</div>
            </div>
            <div>
              <div style="font-size:10px;font-weight:700;letter-spacing:0.06em;color:${mutedCol};text-transform:uppercase;margin-bottom:3px;">${dueDateStr ? 'ÉCHÉANCE' : 'STATUT'}</div>
              <div style="font-weight:800;color:${headCol};">${dueDateStr ? dueDateStr.toUpperCase() : d.statusLabel.toUpperCase()}</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:10px;font-weight:700;letter-spacing:0.06em;color:${mutedCol};text-transform:uppercase;margin-bottom:3px;">MONTANT DÛ</div>
              <div style="font-weight:900;color:${ac};font-size:13.5px;">${this.fmt(d.grandTotal, d.currency)}</div>
            </div>
          </div>

          <!-- 2-Column Billing -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:24px;font-size:12.5px;line-height:1.55;">
            <div>
              <div style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;color:${headCol};margin-bottom:5px;text-transform:uppercase;">FACTURÉ À :</div>
              <div style="font-weight:800;color:${headCol};margin-bottom:2px;">${(d.client && d.client.name) || 'Client'}</div>
              <div style="color:${mutedCol};">
                ${d.client && d.client.company ? `<div>${d.client.company}</div>` : ''}
                ${d.client && d.client.address ? `<div>${d.client.address}</div>` : ''}
                ${[cPhone, d.client && d.client.email].filter(Boolean).join('<br>')}
              </div>
            </div>
            <div>
              <div style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;color:${headCol};margin-bottom:5px;text-transform:uppercase;">DE LA PART DE :</div>
              <div style="font-weight:800;color:${headCol};margin-bottom:2px;">${bizName}</div>
              <div style="color:${mutedCol};">
                ${d.biz && d.biz.address ? `<div>${d.biz.address}</div>` : ''}
                ${[bizPhone, d.biz && d.biz.email].filter(Boolean).join('<br>')}
                ${d.biz && d.biz.legal ? `<div style="margin-top:2px;">${d.biz.legal}</div>` : ''}
              </div>
            </div>
          </div>

          <!-- Editorial Double-Bordered Hairline Table -->
          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;margin-bottom:18px;">
            ${this.tableColgroup()}
            <thead>
              <tr style="border-top:2px solid ${ac};border-bottom:2px solid ${ac};color:${headCol};">
                <th style="padding:10px 4px;text-align:left;font-weight:700;">${d.colDesc || 'Articles'}</th>
                <th style="padding:10px 4px;text-align:center;font-weight:700;">${d.colQty || 'Quantité'}</th>
                <th style="padding:10px 4px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                <th style="padding:10px 4px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="padding:10px 4px;text-align:right;font-weight:700;">${d.colTotal || 'Montant total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: bg, borderCss: `1px solid ${isDarkBg ? '#334155' : '#D1D5DB'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol, pad: '10px 4px' })}</tbody>
          </table>

          <!-- Payment/Notes Left + Double-Rule Totals Right -->
          <div style="display:grid;grid-template-columns:1.1fr 1fr;gap:24px;align-items:start;border-top:1.5px solid ${ac};padding-top:14px;">
            <div style="font-size:12px;color:${mutedCol};line-height:1.55;">
              ${block.payHtml ? `<div style="margin-bottom:8px;">${block.payHtml}</div>` : ''}
              ${block.showSoloTerms ? `<div style="margin-bottom:6px;"><strong style="color:${headCol};">${block.termsLabel} :</strong> ${d.terms}</div>` : ''}
              ${block.hasNotes ? `<div><strong style="color:${headCol};">${block.notesLabel} :</strong> ${d.notes}</div>` : ''}
            </div>
            <div style="display:flex;justify-content:flex-end;">
              ${this.renderTotalsCustom(d, { variant: 'doubleRule', doubleRule: true, ac, sec, isDark: isDarkBg, width: '255px', totalColor: headCol })}
            </div>
          </div>
        </div>

        <!-- Bottom THANK YOU + Legal -->
        <div style="margin-top:24px;">
          ${(d.showThankYou !== false && d.thankYouText) ? `<div style="font-size:20px;font-weight:900;color:${ac};letter-spacing:0.03em;margin-bottom:6px;">${d.thankYouText.toUpperCase()}</div>` : ''}
          ${legalHtml ? `<div style="font-size:11.5px;color:${mutedCol};line-height:1.5;">${legalHtml}</div>` : ''}
        </div>
      </div>`;
  },

  // 16. MINT CURVE (Emerald Pill + Geometric Rounded Arches)
  renderMint: function (d) {
    const ac = d.primaryColor || '#4CB963';
    const sec = d.secondaryColor || '#16A34A';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const pos = (d.biz && d.biz.logoPosition) || 'left';
    const logo = d.showLogo !== false ? this.logoHtml(d.biz, 48, 'square', isDarkBg) : '';
    const bizName = (d.biz && (d.biz.name || d.biz.owner)) || 'Mon Entreprise';
    const docLbl = this.docTitleLabel(d).toUpperCase();
    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');
    const block = this.renderTermsNotesBlock(d, headCol, textCol, isDarkBg);
    const legalHtml = this.formatLegalLine(d);
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';
    const cPhone = d.client && d.client.phone ? (this.formatPhoneNumber(d.client.phone) || d.client.phone) : '';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;overflow:hidden;">
        <div style="padding:32px 40px 14px 40px;">
          <!-- Header -->
          <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:10px;">
            <div style="display:flex;align-items:center;gap:10px;${pos === 'center' ? 'margin:0 auto;' : pos === 'right' ? 'order:2;' : ''}">
              ${logo}
              <div>
                <div style="font-size:15px;font-weight:800;color:${headCol};">${bizName}</div>
                ${d.biz && d.biz.legal ? `<div style="font-size:10.5px;color:${mutedCol};">${d.biz.legal}</div>` : ''}
              </div>
            </div>
            <div style="text-align:${pos === 'right' ? 'left' : 'right'};">
              <div style="font-size:34px;font-weight:900;color:${ac};letter-spacing:0.03em;line-height:1;">${docLbl}</div>
              ${this.docStatusBadge(d)}
            </div>
          </div>

          <!-- Progress Pill Bar + Doc Meta -->
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:20px;">
            <div style="height:10px;flex:1;background:${ac};border-radius:999px;"></div>
            <div style="font-size:12px;color:${headCol};white-space:nowrap;">
              <strong>N° :</strong> ${d.docNum} &nbsp;&nbsp; <strong>Date :</strong> ${issueDateStr}
              ${dueDateStr ? ` &nbsp;&nbsp; <strong>Éch. :</strong> ${dueDateStr}` : ''}
            </div>
          </div>

          <!-- Client + Decorative Vertical Pill Bars -->
          <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:20px;">
            <div>
              <div style="font-size:12px;color:${mutedCol};margin-bottom:3px;">Facturé à :</div>
              <div style="font-size:15.5px;font-weight:800;color:${headCol};margin-bottom:2px;">${(d.client && d.client.name) || 'Client'}</div>
              <div style="font-size:12px;color:${mutedCol};line-height:1.5;">
                ${d.client && d.client.company ? `<div>${d.client.company}</div>` : ''}
                ${d.client && d.client.address ? `<div>${d.client.address}</div>` : ''}
                ${[cPhone, d.client && d.client.email].filter(Boolean).join(' · ')}
              </div>
              ${(d.showSubject !== false && d.subject && d.subject.trim()) ? `<div style="margin-top:6px;font-size:12px;font-weight:700;color:${ac};">Objet : ${d.subject.trim()}</div>` : ''}
            </div>
            <div style="display:flex;gap:8px;align-items:flex-end;opacity:0.45;" aria-hidden="true">
              <span style="width:7px;height:28px;border-radius:999px;background:#94A3B8;display:inline-block;"></span>
              <span style="width:7px;height:28px;border-radius:999px;background:#94A3B8;display:inline-block;"></span>
              <span style="width:7px;height:28px;border-radius:999px;background:#94A3B8;display:inline-block;"></span>
              <span style="width:7px;height:28px;border-radius:999px;background:#94A3B8;display:inline-block;"></span>
              <span style="width:7px;height:28px;border-radius:999px;background:#94A3B8;display:inline-block;"></span>
            </div>
          </div>

          <!-- Rounded Pill Emerald Header Table -->
          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;margin-bottom:18px;">
            ${this.tableColgroup()}
            <thead>
              <tr>
                <th style="background:${ac};color:${acTxt};padding:10px 14px;text-align:left;font-weight:700;border-radius:999px 0 0 999px;">${d.colDesc || 'Description'}</th>
                <th style="background:${ac};color:${acTxt};padding:10px 8px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                <th style="background:${ac};color:${acTxt};padding:10px 10px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                <th style="background:${ac};color:${acTxt};padding:10px 8px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="background:${ac};color:${acTxt};padding:10px 14px;text-align:right;font-weight:700;border-radius:0 999px 999px 0;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: bg, borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#CBD5E1'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol, pad: '10px 10px' })}</tbody>
          </table>

          <div style="border-top:1px solid ${isDarkBg ? '#334155' : '#CBD5E1'};padding-top:16px;display:grid;grid-template-columns:1.15fr 1fr;gap:24px;align-items:start;">
            <div style="font-size:12px;color:${mutedCol};line-height:1.5;">
              ${block.payHtml ? `<div style="margin-bottom:8px;">${block.payHtml}</div>` : ''}
              ${block.showSoloTerms ? `<div style="margin-bottom:6px;"><strong style="color:${headCol};display:block;">${block.termsLabel}</strong>${d.terms}</div>` : ''}
              ${block.hasNotes ? `<div><strong style="color:${headCol};display:block;">${block.notesLabel}</strong>${d.notes}</div>` : ''}
            </div>
            <div style="display:flex;justify-content:flex-end;">
              ${this.renderTotalsCustom(d, { variant: 'flat', ac, sec, isDark: isDarkBg, width: '250px', lineColor: isDarkBg ? '#475569' : '#94A3B8', totalColor: headCol })}
            </div>
          </div>
        </div>

        <!-- Bottom Signature + Arches & Mint Accent Tab -->
        <div style="position:relative;padding:12px 40px 24px 0;display:flex;align-items:flex-end;justify-content:space-between;gap:16px;">
          <div style="display:flex;align-items:center;gap:18px;">
            <div style="width:28px;height:42px;background:${ac};border-radius:0 16px 16px 0;"></div>
            <div style="font-size:12px;color:${mutedCol};line-height:1.55;">
              <div>${[d.biz && d.biz.address, bizPhone, d.biz && d.biz.email].filter(Boolean).join('<br>')}</div>
              ${legalHtml ? `<div style="font-size:11px;margin-top:3px;">${legalHtml}</div>` : ''}
            </div>
          </div>
          <svg width="130" height="58" viewBox="0 0 130 58" fill="none" style="flex-shrink:0;margin-bottom:-24px;" aria-hidden="true">
            <path d="M22 58 V28 A20 20 0 0 1 62 28 V58" stroke="${ac}" stroke-width="1.6"/>
            <path d="M74 58 V38 A14 14 0 0 1 102 38 V58" stroke="${ac}" stroke-width="1.6"/>
          </svg>
          <div style="text-align:right;">
            ${(d.showThankYou !== false && d.thankYouText) ? `<div style="font-size:11.5px;font-weight:700;color:${ac};margin-bottom:6px;">${d.thankYouText}</div>` : ''}
            <div style="font-size:13.5px;font-weight:800;color:${headCol};">${(d.biz && (d.biz.owner || d.biz.name)) || ''}</div>
            <div style="font-size:11px;color:${mutedCol};">${(d.biz && d.biz.legal) ? d.biz.legal : 'Direction'}</div>
          </div>
        </div>
      </div>`;
  },

  // 17. AMBER PIXEL (Split Terracotta Red & Amber Gold Architectural)
  renderAmber: function (d) {
    const ac = d.primaryColor || '#B91C1C';
    const sec = d.secondaryColor || '#F59E0B';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const secTxt = this.isHexDark(sec) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const gridBdr = isDarkBg ? '#334155' : '#CBD5E1';
    const pos = (d.biz && d.biz.logoPosition) || 'left';
    const logo = d.showLogo !== false ? this.logoHtml(d.biz, 46, 'square', isDarkBg) : '';
    const bizName = (d.biz && (d.biz.name || d.biz.owner)) || 'Mon Entreprise';
    const docLbl = this.docTitleLabel(d).toUpperCase();
    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');
    const block = this.renderTermsNotesBlock(d, ac, textCol, isDarkBg);
    const legalHtml = this.formatLegalLine(d);
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';
    const cPhone = d.client && d.client.phone ? (this.formatPhoneNumber(d.client.phone) || d.client.phone) : '';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <!-- Top Edge Split Bar & Pixel Cluster -->
          <div style="display:flex;justify-content:flex-end;">
            <div style="width:54%;height:20px;background:${sec};margin-right:34px;"></div>
          </div>

          <div style="padding:10px 38px 16px 38px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:20px;">
              <div style="display:flex;align-items:center;gap:12px;${pos === 'center' ? 'margin:0 auto;' : pos === 'right' ? 'order:2;' : ''}">
                ${logo}
                <div>
                  <div style="font-size:18px;font-weight:900;color:${sec};line-height:1.1;">${bizName}</div>
                  ${d.biz && d.biz.legal ? `<div style="font-size:10.5px;color:${mutedCol};margin-top:2px;">${d.biz.legal}</div>` : ''}
                </div>
              </div>
              <svg width="78" height="44" viewBox="0 0 78 44" style="flex-shrink:0;" aria-hidden="true">
                <rect x="46" y="4" width="28" height="28" fill="${ac}"/>
                <rect x="14" y="14" width="18" height="18" fill="${sec}"/>
                <rect x="2" y="24" width="9" height="9" fill="${sec}"/>
                <rect x="34" y="34" width="6" height="6" fill="${sec}"/>
              </svg>
            </div>

            <!-- Client Left + Invoice Underlined Red Right -->
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-bottom:20px;">
              <div>
                <div style="font-size:12px;color:${mutedCol};margin-bottom:3px;">Facturé à :</div>
                <div style="font-size:16.5px;font-weight:800;color:${headCol};margin-bottom:3px;">${(d.client && d.client.name) || 'Client'}</div>
                <div style="font-size:12px;color:${mutedCol};line-height:1.5;">
                  ${d.client && d.client.company ? `<div>${d.client.company}</div>` : ''}
                  ${cPhone ? `<div><strong style="color:${sec};">Tél. :</strong> ${cPhone}</div>` : ''}
                  ${d.client && d.client.email ? `<div><strong style="color:${sec};">Email :</strong> ${d.client.email}</div>` : ''}
                  ${d.client && d.client.address ? `<div>${d.client.address}</div>` : ''}
                </div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:28px;font-weight:900;color:${sec};letter-spacing:0.03em;line-height:1;">${docLbl}</div>
                <div style="width:42px;height:4px;background:${ac};margin:5px 0 8px auto;"></div>
                <div style="font-size:12px;color:${mutedCol};line-height:1.55;">
                  <div>N° : <strong style="color:${headCol};">${d.docNum}</strong></div>
                  <div>Date : <strong style="color:${headCol};">${issueDateStr}</strong></div>
                  ${dueDateStr ? `<div>Échéance : ${dueDateStr}</div>` : ''}
                  ${(d.showSubject !== false && d.subject && d.subject.trim()) ? `<div style="color:${ac};font-weight:700;">${d.subject.trim()}</div>` : ''}
                </div>
                ${this.docStatusBadge(d)}
              </div>
            </div>

            <!-- Split-Color Header Grid Table -->
            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin-bottom:18px;">
              <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:66px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
              <thead>
                <tr>
                  <th style="background:${ac};color:${acTxt};padding:10px 6px;text-align:center;font-weight:700;">N°</th>
                  <th style="background:${ac};color:${acTxt};padding:10px 10px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                  <th style="background:${sec};color:${secTxt};padding:10px 6px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                  <th style="background:${sec};color:${secTxt};padding:10px 8px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                  <th style="background:${sec};color:${secTxt};padding:10px 6px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                  <th style="background:${sec};color:${secTxt};padding:10px 10px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { showIndex: true, gridBorder: true, isDark: isDarkBg, rowEvenBg: bg, rowOddBg: bg, borderCss: `1px solid ${gridBdr}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol, pad: '9px 6px' })}</tbody>
            </table>

            <!-- Payment/Terms Left + Split Bar Total Right -->
            <div style="display:grid;grid-template-columns:1.15fr 1fr;gap:24px;align-items:start;">
              <div style="font-size:12px;color:${mutedCol};line-height:1.55;">
                ${block.payHtml ? `<div style="margin-bottom:10px;">${block.payHtml}</div>` : ''}
                ${block.showSoloTerms ? `<div style="margin-bottom:8px;"><strong style="color:${sec};display:block;">${block.termsLabel}</strong>${d.terms}</div>` : ''}
                ${block.hasNotes ? `<div><strong style="color:${sec};display:block;">${block.notesLabel}</strong>${d.notes}</div>` : ''}
              </div>
              <div style="display:flex;justify-content:flex-end;">
                ${this.renderTotalsCustom(d, { variant: 'splitBar', ac, sec, isDark: isDarkBg, width: '278px' })}
              </div>
            </div>
          </div>
        </div>

        <!-- Bottom Contact Badges + Split Color Edge Bar -->
        <div>
          <div style="padding:10px 38px 14px 38px;">
            ${(d.showThankYou !== false && d.thankYouText) ? `<div style="text-align:center;font-size:12px;font-weight:700;color:${ac};margin-bottom:8px;">${d.thankYouText}</div>` : ''}
            <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;font-size:11.5px;color:${mutedCol};flex-wrap:wrap;">
              <div style="width:28px;height:3px;background:${ac};"></div>
              ${d.biz && d.biz.email ? `<div style="display:flex;align-items:center;gap:6px;"><span style="width:18px;height:18px;border-radius:50%;background:${ac};color:${acTxt};display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:10px;">@</span><span>${d.biz.email}</span></div>` : ''}
              ${d.biz && d.biz.address ? `<div style="display:flex;align-items:center;gap:6px;"><span style="width:18px;height:18px;border-radius:50%;background:${sec};color:${secTxt};display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:10px;">A</span><span>${d.biz.address}</span></div>` : ''}
              ${bizPhone ? `<div style="display:flex;align-items:center;gap:6px;"><span style="width:18px;height:18px;border-radius:50%;background:${ac};color:${acTxt};display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:10px;">T</span><span>${bizPhone}</span></div>` : ''}
              <div style="width:28px;height:3px;background:${ac};"></div>
            </div>
            ${legalHtml ? `<div style="margin-top:6px;text-align:center;font-size:11px;color:${mutedCol};">${legalHtml}</div>` : ''}
          </div>
          <div style="display:grid;grid-template-columns:4fr 5fr 1fr;height:20px;">
            <div style="background:${ac};"></div>
            <div style="background:${sec};"></div>
            <div style="background:${ac};"></div>
          </div>
        </div>
      </div>`;
  },

  // ── Main render dispatcher ────────────────────────────────────────────
  render: function (templateId, data) {
    const rawData = data || this.collectData();
    const d = (typeof this.buildDocumentView === 'function')
      ? this.buildDocumentView(rawData)
      : rawData;
    let html = '';
    switch (templateId) {
      case 'minimalist':  html = this.renderMinimalist(d); break;
      case 'corporate':   html = this.renderCorporate(d); break;
      case 'elegant':     html = this.renderElegant(d); break;
      case 'modern':      html = this.renderModern(d); break;
      case 'clean':       html = this.renderClean(d); break;
      case 'editorial':   html = this.renderEditorial(d); break;
      case 'premium':     html = this.renderPremium(d); break;
      case 'strategy':    html = this.renderStrategy(d); break;
      case 'ribbon':      html = this.renderRibbon(d); break;
      case 'ledger':      html = this.renderLedger(d); break;
      case 'prism':       html = this.renderPrism(d); break;
      case 'horizon':     html = this.renderHorizon(d); break;
      case 'violet':      html = this.renderViolet(d); break;
      case 'cobalt':      html = this.renderCobalt(d); break;
      case 'sage':        html = this.renderSage(d); break;
      case 'mint':        html = this.renderMint(d); break;
      case 'amber':       html = this.renderAmber(d); break;
      default:            html = this.renderMinimalist(d); break;
    }

    return html;
  }
};

// Exposition globale universelle (A1)
window.buildDocumentView = function (docOrData, state) {
  if (window.KivoTemplates && typeof window.KivoTemplates.buildDocumentView === 'function') {
    return window.KivoTemplates.buildDocumentView(docOrData, state);
  }
  return docOrData || {};
};

console.log('[KivoTemplates]', window.KivoTemplates.builtIn.length, 'templates disponibles.');

