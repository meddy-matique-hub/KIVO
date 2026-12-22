/**
 * KIVO MATIQUE — Document Templates Engine
 * 7 professional templates based on reference designs + gallery system
 * Fully reactive to all builder inputs, line items, and logo customizations (size, position, color extraction).
 */

window.KivoTemplates = {

  // ── Template Registry (52 models — 7 Gratuit + 20 Pro + 25 Business) ───
  builtIn: [
    { id: 'minimalist',   name: 'Minimalist',      desc: 'Clair et concis, design épuré officiel KIVO.' },
    { id: 'corporate',    name: 'Corporate',       desc: 'Formel, bandeau bleu marine et structure nette.' },
    { id: 'elegant',      name: 'Elegant',         desc: 'Raffiné, dorure subtile et typographie noble.' },
    { id: 'modern',       name: 'Modern',          desc: 'Vibrant, dégradé coloré et badges arrondis.' },
    { id: 'clean',        name: 'Modern Clean',    desc: 'Clair, précis, liseré cyan et lisibilité optimale.' },
    { id: 'editorial',    name: 'Editorial',       desc: 'Typographie forte, contraste noir et rouge.' },
    { id: 'premium',      name: 'Premium',         desc: 'Édition exclusive sombre personnalisable à souhait.' },
    { id: 'strategy',     name: 'Studio Slate',    desc: 'Bandeau ardoise avec titre projet et colonne totaux.' },
    { id: 'ribbon',       name: 'Crimson Navy',    desc: 'Double ruban rose et marine avec badges structurés.' },
    { id: 'ledger',       name: 'Prestige Ledger', desc: 'Style mémorandum encadré marine, or et bordures.' },
    { id: 'prism',        name: 'Midnight Prism',  desc: 'En-tête géométrique prisme marine et accents or.' },
    { id: 'horizon',      name: 'Teal Horizon',    desc: 'Lignes épurées bleu pétrole et bloc total pastel.' },
    { id: 'violet',       name: 'Violet Studio',   desc: 'Design agence violet moderne avec pied structuré.' },
    { id: 'cobalt',       name: 'Cobalt Pill',     desc: 'Lignes en pilules arrondies bleu roi et fond doux.' },
    { id: 'sage',         name: 'Botanical Sage',  desc: 'Éditorial vert sauge raffiné sur papier crème.' },
    { id: 'mint',         name: 'Mint Curve',      desc: 'Moderne vert menthe avec pilules et arches épurées.' },
    { id: 'amber',        name: 'Amber Pixel',     desc: 'En-tête bicolore rouge et ambre à grille géométrique.' },
    { id: 'terracotta',   name: 'Terracotta Cut',  desc: 'Rubans terre cuite à découpe diagonale haute et basse.' },
    { id: 'olive',        name: 'Olive Ledger',    desc: 'En-tête bicolore bronze olive et badge Total Dû.' },
    { id: 'ocean',        name: 'Ocean Wave',      desc: 'Fond ardoise clair, tableau dégradé et vague fluide.' },
    { id: 'amberline',    name: 'Amber Classic',   desc: 'Lignes architecturales ambre avec bloc infos encadré.' },
    { id: 'emeraldframe', name: 'Emerald Frame',   desc: 'Cadre anthracite à encoches et accents vert émeraude.' },
    { id: 'skyblue',      name: 'Sky Wave',        desc: 'Bleu azur structuré avec vague courbée en pied de page.' },
    { id: 'noirslant',    name: 'Noir Slant',      desc: 'Bandeau incliné anthracite et panneau paiement biseauté.' },
    { id: 'azurearrow',   name: 'Azure Chevron',   desc: 'Bandeaux fléchés bleu cobalt et totaux en chevron.' },
    { id: 'tealcurve',    name: 'Teal Wave',       desc: 'Double vague courbée bleu sarcelle et anthracite.' },
    { id: 'cobaltarc',    name: 'Cobalt Frame',    desc: 'Titre vertical azur, barres marine et formes arrondies.' },
    { id: 'skysplit',     name: 'Split Sky',       desc: 'Moitié supérieure épurée et bloc inférieur bleu ciel.' },
    { id: 'indigoedge',   name: 'Indigo Edge',     desc: 'Angles arrondis bleu roi et en-tête biseauté.' },
    { id: 'studiosplit',  name: 'Studio Split',    desc: 'Colonne verticale grisée et barre orange ambre.' },
    { id: 'amberdots',    name: 'Amber Dots',      desc: 'Design aéré ponctué de cercles géométriques ambre.' },
    { id: 'flamecorner',  name: 'Flame Corner',    desc: 'Terre cuite dynamique avec bloc contact incliné.' },
    { id: 'cobaltbanner', name: 'Cobalt Banner',   desc: 'Bandeau total bleu cobalt et pied légal anthracite.' },
    { id: 'execnotch',    name: 'Executive Notch', desc: 'En-tête bleu nuit découpé et tableau bleu royal.' },
    { id: 'monoslate',    name: 'Mono Slate',      desc: 'Badge logo vertical ardoise et lignes gris sobre.' },
    { id: 'crimsoncard',  name: 'Crimson Card',    desc: 'Carte verticale rouge pour logo/client et total bicolore.' },
    { id: 'greenwave',    name: 'Green Wave',      desc: 'Vagues courbées vert émeraude et tableau quadrillé.' },
    { id: 'monoeditorial',  name: 'Mono Editorial',  desc: 'Haut clair éditorial avec bloc tableau noir et pilule totale.' },
    { id: 'tealrounded',    name: 'Teal Rounded',    desc: 'Cartes arrondies bleu pétrole avec pastilles orange ambre.' },
    { id: 'peachblur',      name: 'Peach Glow',      desc: 'Halo corail doux, bloc sombre arrondi et contraste épuré.' },
    { id: 'forestcard',     name: 'Forest Mint',     desc: 'En-tête menthe courbé, lignes sable et base vert forêt.' },
    { id: 'geoarchitect',   name: 'Geo Gold',        desc: 'Motif géométrique or, badge ardoise et tableau champagne.' },
    { id: 'royalarch',      name: 'Royal Folder',    desc: 'Arche violet royal, tableau en pilules et carte dorée.' },
    { id: 'plumsplit',      name: 'Plum Editorial',  desc: 'Colonne latérale anthracite/violette et tableau lilas doux.' },
    { id: 'bauhausblue',    name: 'Bauhaus Navy',    desc: 'Tuiles géométriques bleu marine et pied structuré contrasté.' },
    { id: 'embernoir',      name: 'Ember Noir',      desc: 'En-tête noir profond et doubles cartes orange vif.' },
    { id: 'sandcoral',      name: 'Sand Coral',      desc: 'Papier crème, bandeau corail arrondi et cartes duales.' },
    { id: 'vintagesepia',   name: 'Vintage Kraft',   desc: 'Style papier kraft rétro avec filets sombres classiques.' },
    { id: 'aquagrid',       name: 'Aqua Grid',       desc: 'Cadre bleu cyan biseauté et grille structurée complète.' },
    { id: 'jadewedge',      name: 'Jade Wedge',      desc: 'Diagonale verte émeraude et bandeau inférieur coordonné.' },
    { id: 'flamecard',      name: 'Flame Red',       desc: 'Carte latérale rouge carmin et tableau bicolore or.' },
    { id: 'champagneslate', name: 'Champagne Slate', desc: 'Luxe or champagne et anthracite à pied biseauté.' }
  ],

  defaultPalettes: {
    minimalist: { primary: '#0F172A', secondary: '#475569', bg: '#FFFFFF' },
    corporate: { primary: '#1E3A5F', secondary: '#2563EB', bg: '#FFFFFF' },
    elegant: { primary: '#C9A84C', secondary: '#6B5C2A', bg: '#FFFDF7' },
    modern: { primary: '#7C3AED', secondary: '#EC4899', bg: '#FFFFFF' },
    clean: { primary: '#0E7490', secondary: '#06B6D4', bg: '#FFFFFF' },
    editorial: { primary: '#EF4444', secondary: '#111827', bg: '#FFFFFF' },
    premium: { primary: '#D49B7A', secondary: '#B87352', bg: '#181A20' },
    strategy: { primary: '#2D3134', secondary: '#64748B', bg: '#FFFFFF' },
    ribbon: { primary: '#E11D48', secondary: '#0F2942', bg: '#FFFFFF' },
    ledger: { primary: '#0F2942', secondary: '#B4882E', bg: '#FFFFFF' },
    prism: { primary: '#0B1340', secondary: '#EAB308', bg: '#FFFFFF' },
    horizon: { primary: '#0B4F78', secondary: '#22A6B3', bg: '#FFFFFF' },
    violet: { primary: '#5B4FA3', secondary: '#8B5CF6', bg: '#FFFFFF' },
    cobalt: { primary: '#36499B', secondary: '#4F67D8', bg: '#F6F7FB' },
    sage: { primary: '#255442', secondary: '#6B8F7B', bg: '#F7F6F2' },
    mint: { primary: '#4CB963', secondary: '#16A34A', bg: '#FFFFFF' },
    amber: { primary: '#B91C1C', secondary: '#F59E0B', bg: '#FFFFFF' },
    terracotta: { primary: '#B43B0B', secondary: '#E06C3A', bg: '#FFFFFF' },
    olive: { primary: '#715C3A', secondary: '#E2E2E0', bg: '#FFFFFF' },
    ocean: { primary: '#3B4CCA', secondary: '#06B6D4', bg: '#EAEEF2' },
    amberline: { primary: '#E08E26', secondary: '#475569', bg: '#FFFFFF' },
    emeraldframe: { primary: '#2EB872', secondary: '#52585E', bg: '#FFFFFF' },
    skyblue: { primary: '#2B72C9', secondary: '#1D4ED8', bg: '#FFFFFF' },
    noirslant: { primary: '#33373B', secondary: '#64748B', bg: '#FFFFFF' },
    azurearrow: { primary: '#1E73FF', secondary: '#475569', bg: '#FFFFFF' },
    tealcurve: { primary: '#009E93', secondary: '#171C21', bg: '#FFFFFF' },
    cobaltarc: { primary: '#1C7EC8', secondary: '#0D2C54', bg: '#F8FAFC' },
    skysplit: { primary: '#0284C7', secondary: '#B8DCF2', bg: '#FFFFFF' },
    indigoedge: { primary: '#24288E', secondary: '#374151', bg: '#FFFFFF' },
    studiosplit: { primary: '#F59E0B', secondary: '#E5E7EB', bg: '#FFFFFF' },
    amberdots: { primary: '#F59E0B', secondary: '#1F2937', bg: '#FFFFFF' },
    flamecorner: { primary: '#EA580C', secondary: '#1E293B', bg: '#FFFFFF' },
    cobaltbanner: { primary: '#0284C7', secondary: '#3F3F46', bg: '#F1F5F9' },
    execnotch:    { primary: '#0284C7', secondary: '#0B1E33', bg: '#FFFFFF' },
    monoslate:    { primary: '#4B4E53', secondary: '#9CA3AF', bg: '#FFFFFF' },
    crimsoncard:  { primary: '#C81E2B', secondary: '#FACC15', bg: '#FFFFFF' },
    greenwave:    { primary: '#22C55E', secondary: '#15803D', bg: '#FFFFFF' },
    monoeditorial:  { primary: '#1C1E21', secondary: '#475569', bg: '#F3F4F6' },
    tealrounded:    { primary: '#0B435B', secondary: '#E67E22', bg: '#F8FAFC' },
    peachblur:      { primary: '#1F2937', secondary: '#F59E6C', bg: '#FDFCFB' },
    forestcard:     { primary: '#214732', secondary: '#5BB381', bg: '#FFFFFF' },
    geoarchitect:   { primary: '#1E2229', secondary: '#C9AE82', bg: '#F8F8F7' },
    royalarch:      { primary: '#3E2873', secondary: '#E5C687', bg: '#FFFFFF' },
    plumsplit:      { primary: '#6D529D', secondary: '#2E3036', bg: '#F4F4F6' },
    bauhausblue:    { primary: '#3B4677', secondary: '#64748B', bg: '#F8F9FA' },
    embernoir:      { primary: '#E57330', secondary: '#0B0B0D', bg: '#F9FAFB' },
    sandcoral:      { primary: '#EB7856', secondary: '#141519', bg: '#F9F4DF' },
    vintagesepia:   { primary: '#2B2825', secondary: '#8C6D46', bg: '#DFC7A7' },
    aquagrid:       { primary: '#0881A3', secondary: '#00A8CC', bg: '#FFFFFF' },
    jadewedge:      { primary: '#047857', secondary: '#10B981', bg: '#FFFFFF' },
    flamecard:      { primary: '#C61D23', secondary: '#FBBF24', bg: '#FFFFFF' },
    champagneslate: { primary: '#C29B61', secondary: '#2D2E32', bg: '#FFFFFF' }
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
    const bizName = (clean(rawBiz.name || rawBiz.company_name || rawBiz.owner) || '').trim();
    const bizOwner = (clean(rawBiz.owner) || '').trim();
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
    const rawClientName = clean(rawClient.name || raw.clientName);
    const clientName = (rawClientName && rawClientName !== 'Client Destinataire') ? rawClientName : '';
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
        description: descText,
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
      return `<tr><td colspan="${colspan}" style="padding:18px;">&nbsp;</td></tr>`;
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
      const descHtml = this.cleanDesc(it.name || it.description || '');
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

  hasClientData: function (d) {
    const c = d && d.client;
    return !!(c && (c.name || c.company || c.address || c.phone || c.email || c.taxId));
  },

  /**
   * En-tête universel avec logo autonome placé strictement au coin gauche,
   * centré en haut, ou au coin droit (jamais collé à côté du nom de l'émetteur),
   * et bloc émetteur toujours placé en haut.
   */
  renderCornerHeader: function (d, opts) {
    const o = opts || {};
    const pos = (d.biz && d.biz.logoPosition) || 'right';
    const logoSize = o.logoSize || 54;
    const logo = (d.showLogo !== false) ? this.logoHtml(d.biz, logoSize, 'square', !!o.darkLogo) : '';
    const bizName = (d.biz && (d.biz.name || d.biz.owner)) || '';
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';
    const titleCol = o.titleColor || '#0F172A';
    const docTitleCol = o.docTitleColor || o.ac || titleCol;
    const mutedCol = o.mutedColor || '#64748B';
    const docLbl = o.docLbl || this.docTitleLabel(d).toUpperCase();
    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');

    const issuerHtml = (bizName || (d.biz && (d.biz.address || bizPhone || d.biz.email || d.biz.legal))) ? `
      <div style="font-size:12.5px;line-height:1.5;color:${mutedCol};">
        ${bizName ? `<div style="font-size:17px;font-weight:800;color:${titleCol};line-height:1.2;margin-bottom:3px;">${bizName}</div>` : ''}
        ${d.biz && d.biz.address ? `<div>${d.biz.address}</div>` : ''}
        ${bizPhone ? `<div>Tél. : ${bizPhone}</div>` : ''}
        ${d.biz && d.biz.email ? `<div>${d.biz.email}</div>` : ''}
        ${d.biz && d.biz.legal ? `<div style="font-size:11px;margin-top:2px;">${d.biz.legal}</div>` : ''}
      </div>` : '';

    const docMetaHtml = `
      <div style="text-align:${pos === 'center' ? 'center' : 'right'};">
        <div style="font-size:${o.titleFontSize || '28px'};font-weight:900;color:${docTitleCol};letter-spacing:0.03em;line-height:1;">${docLbl}</div>
        <div style="margin-top:6px;font-size:12.5px;color:${mutedCol};line-height:1.55;">
          ${d.docNum ? `<div><strong style="color:${titleCol};">${d.docNum}</strong></div>` : ''}
          ${issueDateStr ? `<div>Date : <strong style="color:${titleCol};">${issueDateStr}</strong></div>` : ''}
          ${dueDateStr ? `<div>Échéance : <strong style="color:${titleCol};">${dueDateStr}</strong></div>` : ''}
        </div>
        ${this.docStatusBadge(d)}
      </div>`;

    const subjectHtml = (d.showSubject !== false && d.subject && d.subject.trim())
      ? `<div style="margin-top:10px;font-size:12.5px;font-weight:700;color:${titleCol};">${d.subject.trim()}</div>`
      : '';

    if (pos === 'center') {
      return `
        <div style="margin-bottom:20px;">
          ${logo ? `<div style="display:flex;justify-content:center;margin-bottom:12px;">${logo}</div>` : ''}
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:18px;">
            <div>${issuerHtml}</div>
            <div>${docMetaHtml}</div>
          </div>
          ${subjectHtml}
        </div>`;
    }

    if (pos === 'left') {
      return `
        <div style="margin-bottom:20px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:18px;">
            <div style="display:flex;flex-direction:column;align-items:flex-start;gap:10px;">
              ${logo}
              ${issuerHtml}
            </div>
            <div>${docMetaHtml}</div>
          </div>
          ${subjectHtml}
        </div>`;
    }

    // Default: 'right' corner (logo alone in top-right corner)
    return `
      <div style="margin-bottom:20px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:18px;">
          <div>
            ${issuerHtml}
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px;text-align:right;">
            ${logo}
            ${docMetaHtml}
          </div>
        </div>
        ${subjectHtml}
      </div>`;
  },

  /**
   * Client block rendered ONLY if the user entered client info.
   */
  renderClientClean: function (d, headCol, mutedCol, accentCol, boxBg, borderCol) {
    if (!this.hasClientData(d)) return '';
    const c = d.client || {};
    const cPhone = c.phone ? (this.formatPhoneNumber(c.phone) || c.phone) : '';
    return `
      <div style="${boxBg ? `background:${boxBg};padding:12px 16px;border-radius:6px;border-left:3.5px solid ${accentCol || headCol};` : ''}${borderCol ? `border:1px solid ${borderCol};` : ''}margin-bottom:18px;font-size:12.5px;line-height:1.55;">
        <div style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:${accentCol || mutedCol};margin-bottom:3px;">FACTURÉ À</div>
        ${c.name ? `<div style="font-size:14.5px;font-weight:800;color:${headCol};">${c.name}</div>` : ''}
        ${c.company ? `<div style="font-weight:600;color:${headCol};">${c.company}</div>` : ''}
        <div style="color:${mutedCol};">
          ${c.address ? `<div>${c.address}</div>` : ''}
          ${(cPhone || c.email) ? `<div>${[cPhone, c.email].filter(Boolean).join(' · ')}</div>` : ''}
          ${c.taxId ? `<div>${c.legalFieldName || 'N° Fiscal'} : <strong>${c.taxId}</strong></div>` : ''}
        </div>
      </div>`;
  },

  /**
   * Pied de page unifié strictement ancré EN BAS de la page A4 (margin-top:auto),
   * réservant la place des moyens de paiement + conditions + notes + adresse/mentions légales.
   */
  renderAnchoredFooter: function (d, opts) {
    const o = opts || {};
    const ac = o.ac || d.primaryColor || '#4F46E5';
    const isDark = !!o.isDark;
    const headCol = o.headCol || (isDark ? '#FFFFFF' : '#0F172A');
    const footerMutedCol = isDark ? '#CBD5E1' : '#475569';
    const mutedCol = o.mutedCol || footerMutedCol;
    const textCol = o.textCol || (isDark ? '#E2E8F0' : '#1E293B');
    const borderCol = o.borderCol || (isDark ? '#334155' : '#CBD5E1');
    const block = this.renderTermsNotesBlock(d, headCol, textCol, isDark);
    const legalHtml = this.formatLegalLine(d);
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';
    const bizLine = [(d.biz && (d.biz.name || d.biz.owner)), d.biz && d.biz.address, bizPhone, d.biz && d.biz.email].filter(Boolean).join(' · ');

    const hasBottomMeta = !!(block.payHtml || block.showSoloTerms || block.hasNotes);

    return `
      <div style="margin-top:auto;padding-top:16px;">
        <div style="display:flex;justify-content:flex-end;margin-bottom:${hasBottomMeta ? '16px' : '12px'};">
          ${o.totalsHtml || this.renderTotalsCustom(d, { variant: 'flat', ac, sec: o.sec || ac, isDark, width: '275px' })}
        </div>

        ${hasBottomMeta ? `
          <div style="display:grid;grid-template-columns:${(block.payHtml && (block.hasNotes || block.showSoloTerms)) ? '1fr 1fr' : '1fr'};gap:18px;padding:12px 14px;background:${o.boxBg || (isDark ? '#1E222B' : '#F8FAFC')};border:1px solid ${borderCol};border-radius:6px;margin-bottom:12px;font-size:12.5px;color:${textCol};line-height:1.55;">
            ${block.payHtml ? `<div>${block.payHtml}</div>` : ''}
            ${(block.showSoloTerms || block.hasNotes) ? `<div>
              ${block.showSoloTerms ? `<div style="margin-bottom:${block.hasNotes ? '6px' : '0'};"><strong style="color:${headCol};display:block;">${block.termsLabel}</strong>${d.terms}</div>` : ''}
              ${block.hasNotes ? `<div><strong style="color:${headCol};display:block;">${block.notesLabel}</strong>${d.notes}</div>` : ''}
            </div>` : ''}
          </div>` : ''}

        ${(d.showThankYou !== false && d.thankYouText) ? `<div style="text-align:center;font-size:13.5px;font-weight:700;color:${o.thankCol || ac};margin:6px 0 8px 0;">${d.thankYouText}</div>` : ''}

        ${(bizLine || legalHtml) ? `
          <div style="border-top:1px solid ${borderCol};padding-top:9px;text-align:center;font-size:12px;font-weight:500;color:${footerMutedCol};line-height:1.55;">
            ${bizLine ? `<div>${bizLine}</div>` : ''}
            ${legalHtml}
          </div>` : ''}
      </div>`;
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
      return `<tr><td colspan="5" style="padding:16px;">&nbsp;</td></tr>`;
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
      return `<tr><td colspan="5" style="padding:16px;">&nbsp;</td></tr>`;
    }
    return filtered.map((it, i) => {
      const unitStr = it.unit ? `\u00a0<span style="font-size:12px;color:${isDark ? '#94A3B8' : '#64748B'};">${it.unit}</span>` : '';
      const discStr = (it.discount && Number(it.discount) > 0) ? `<div style="font-size:12px;color:#EF4444;font-weight:600;white-space:nowrap;">-${it.discount}%</div>` : '';
      const taxStr = showVat ? ((it.taxRate !== undefined && it.taxRate !== '') ? it.taxRate + '\u00a0%' : '-') : '-';
      const rawDesc = it.name || it.description || '';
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
        <td style="padding:10px 12px;font-size:14px;text-align:right;vertical-align:top;font-weight:700;border-bottom:${border};${accBg ? 'background:' + accBg + ';' : ''}color:${isDark ? (d.primaryColor || '#F5D0B5') : '#0F172A'};white-space:nowrap;">${this.fmt(it.totalHT || it.total, currency)}</td>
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
    const liveLogoPos = posSelect ? posSelect.value : (biz.logoPosition || 'right');

    const activeBiz = Object.assign({}, biz, {
      name: get('builder-biz-name') || biz.name || biz.owner || '',
      address: get('builder-biz-address') || biz.address || '',
      phone: get('builder-biz-phone') || biz.phone || '',
      email: get('builder-biz-email') || biz.email || '',
      legal: get('builder-biz-legal') || '',
      logoUrl: liveLogoUrl,
      logoSize: liveLogoSize,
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
      const qtyInput = tr.querySelector('.item-qty');
      const unitInput = tr.querySelector('.item-unit');
      const priceInput = tr.querySelector('.item-price');
      const taxInput = tr.querySelector('.item-tax');
      const discInput = tr.querySelector('.item-discount');

      const name = nameInput ? nameInput.value.trim() : '';
      const qty = qtyInput ? (parseFloat(qtyInput.value) || 1) : 1;
      const unit = unitInput ? unitInput.value.trim() : '';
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
          name: name || '',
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
    const discountVal = parseFloat(get('builder-discount-value')) || 0;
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

    const taxable = Math.max(0, subtotal - discount);
    const grandTotal = Math.max(0, taxable + (showVat ? totalTaxAmount : 0));
    const balanceDue = Math.max(0, grandTotal - deposit);
    const currency = get('builder-doc-currency') || biz.currency || 'FCFA';

    return {
      biz: activeBiz,
      docTitleText: get('builder-doc-title-text') || '',
      docType: get('builder-doc-type') || 'invoice',
      docNum: get('builder-doc-number') || '',
      issueDate: get('builder-issue-date') || new Date().toISOString().split('T')[0],
      dueDate: get('builder-due-date') || '',
      status: get('builder-doc-status') || 'draft',
      subject: get('builder-doc-subject') || '',
      showSubject: getChecked('builder-toggle-subject'),
      showLogo: showLogo,
      client: {
        name: get('builder-client-name') || clientFound.name || clientFound.company || '',
        company: clientFound.company || '',
        phone: get('builder-client-phone') || clientFound.phone || '',
        email: get('builder-client-email') || clientFound.email || '',
        address: get('builder-client-address') || clientFound.address || '',
        taxId: get('builder-client-taxid') || clientFound.taxId || '',
        legalFieldName: clientFound.legalFieldName || ''
      },
      colDesc: get('builder-col-desc') || 'Description',
      colQty: get('builder-col-qty') || 'Quantité',
      colUnit: get('builder-col-unit') || 'Unité',
      colPrice: get('builder-col-price') || 'Prix Unitaire',
      colTax: get('builder-col-tax') || 'TVA',
      colDiscount: get('builder-col-discount') || 'Remise',
      colTotal: get('builder-col-total') || 'Total HT',
      lblSubtotal: get('builder-lbl-subtotal') || 'Sous-total HT',
      lblTax: get('builder-lbl-tax') || 'TVA',
      lblTotal: get('builder-lbl-total') || 'Total TTC',
      lblDeposit: get('builder-lbl-deposit') || 'Acompte déjà versé',
      lblBalance: get('builder-lbl-balance') || 'Solde net à payer',
      items, subtotal, discount, showDiscount, showVat,
      taxAmount: showVat ? totalTaxAmount : 0,
      grandTotal, deposit, showDeposit, balanceDue, currency,
      terms: get('builder-terms') || '',
      paymentMethod: get('builder-payment-method') || '',
      paymentDetails: get('builder-payment-details') || '',
      showPaymentMethods: getChecked('builder-toggle-payment-methods'),
      selectedPaymentMethods: (window.KivoApp && typeof window.KivoApp.getSelectedPaymentMethodsFromBuilder === 'function')
        ? window.KivoApp.getSelectedPaymentMethodsFromBuilder()
        : [],
      paymentConfig: (window.KivoApp && typeof window.KivoApp.getPaymentConfig === 'function')
        ? window.KivoApp.getPaymentConfig()
        : (biz.paymentConfig || null),
      notes: get('builder-notes') || '',
      showNotes: getChecked('builder-toggle-notes'),
      thankYouText: get('builder-thankyou') || '',
      showThankYou: getChecked('builder-toggle-thankyou'),
      legalNotices: get('builder-legal-notices') || '',
      showLegalNotices: getChecked('builder-toggle-legal'),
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
    const bizDisplayName = (d.biz && d.biz.name) ? d.biz.name : ((d.biz && d.biz.owner) || '');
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
            <div style="display:flex;flex-direction:column;align-items:flex-start;gap:8px;">
              ${logo}
              <div>
                ${bizDisplayName ? `<div style="font-size:17px;font-weight:700;color:${titleColor};">${bizDisplayName}</div>` : ''}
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
    const hasClient = this.hasClientData(d);
    if (!hasClient) return '';
    const secColor = d.secondaryColor || (isDark ? '#94A3B8' : '#64748B');
    const borderStyle = isDark ? '#2D323F' : (d.secondaryColor || '#E2E8F0');
    const textMuted = isDark ? '#94A3B8' : '#6B7280';
    const taxIdVal = (d.client && (d.client.taxId || d.clientTaxId));
    const phoneVal = (d.client && d.client.phone) ? (this.formatPhoneNumber(d.client.phone) || d.client.phone) : '';
    const emailVal = (d.client && d.client.email && d.client.email !== '--' && d.client.email !== '-') ? d.client.email : '';
    const hasContact = !!(phoneVal || emailVal);

    if (!hasContact) {
      return `
        <div style="margin-bottom:22px;background:${isDark ? '#222631' : '#F8FAFC'};padding:15px 18px;border-radius:8px;border:1px solid ${borderStyle};border-left:3px solid ${secColor};">
          <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:${textMuted};">${_t('doc_billed_to')}</div>
          ${(d.client && d.client.name) ? `<div style="font-size:15.5px;font-weight:700;color:${titleColor};margin-top:4px;">${d.client.name}</div>` : ''}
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
          ${(d.client && d.client.name) ? `<div style="font-size:15.5px;font-weight:700;color:${titleColor};margin-top:4px;">${d.client.name}</div>` : ''}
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
            <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:20px;font-weight:700;color:${ac};border-top:2.5px solid ${ac};padding-top:10px;margin-top:8px;">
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
        <div style="text-align:center;font-size:12px;font-weight:500;color:${isDark ? '#CBD5E1' : '#475569'};padding-top:10px;border-top:1px solid ${isDark ? '#334155' : '#CBD5E1'};line-height:1.6;">
          <div>${[(d.biz && d.biz.name) || (d.biz && d.biz.owner) || '', d.biz && d.biz.address, d.biz && d.biz.phone, d.biz && d.biz.email].filter(Boolean).join(' · ')}</div>
          ${d.legalNotices ? `<div style="margin-top:4px;font-size:12px;color:${isDark ? '#CBD5E1' : '#475569'};">${d.legalNotices}</div>` : ''}
          ${(() => {
          const legals = [];
          if (d.biz && d.biz.rccm) legals.push(`RCCM : <strong>${d.biz.rccm}</strong>`);
          if (d.biz && d.biz.niu) legals.push(`NIU : <strong>${d.biz.niu}</strong>`);
          if (legals.length === 0 && d.biz && d.biz.taxId) legals.push(`${this.getLegalLabel(d.biz)} : <strong>${d.biz.taxId}</strong>`);
          return legals.length > 0 ? `<div style="font-size:12px;color:${isDark ? '#CBD5E1' : '#475569'};margin-top:2px;">${legals.join(' · ')}</div>` : '';
        })()}
          ${(d.client && d.client.taxId) ? `<div style="font-size:12px;color:${isDark ? '#CBD5E1' : '#475569'};margin-top:2px;">Client : ${d.client.name || ''} · ${d.client.legalFieldName || 'N° Fiscal'} : <strong>${d.client.taxId}</strong></div>` : ''}
        </div>` : ''}
      </div>
    `;
  },

  // ── Logo SVG officiel KIVO & Exemple complet A4 pour aperçus modèles ──
  getKivoBrandLogoDataUri: function (accentHex) {
    const c1 = accentHex || '#4F46E5';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><defs><linearGradient id="kg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="#7C3AED"/></linearGradient></defs><rect width="96" height="96" rx="22" fill="url(#kg)"/><path d="M28 24V72M28 48L58 24M42 40L64 72" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  },

  getPreviewSample: function (templateId, customPrimary, customSecondary, customBg) {
    const pal = (this.defaultPalettes && this.defaultPalettes[templateId]) || { primary: '#0F172A', secondary: '#475569', bg: '#FFFFFF' };
    const pCol = customPrimary || pal.primary;
    const sCol = customSecondary || pal.secondary;
    const bCol = customBg || pal.bg;
    return {
      docType: 'invoice',
      docTitleText: 'FACTURE',
      docNum: 'FAC-2026-0042',
      issueDate: '2026-06-15',
      dueDate: '2026-07-15',
      status: 'paid',
      subject: 'Transformation Digitale & Déploiement SaaS',
      showSubject: true,
      showLogo: true,
      biz: {
        name: 'KIVO MATIQUE',
        owner: 'KIVO Studio',
        address: '14 Av. de l\'Indépendance, Brazzaville',
        phone: '+242 06 840 12 34',
        email: 'contact@kivomatique.com',
        legal: 'SARL · Capital 5 000 000 FCFA',
        rccm: 'CG-BZV-2026-B-0142',
        niu: 'NIU-M202600194',
        logoUrl: this.getKivoBrandLogoDataUri(pCol),
        logoSize: 60,
        logoPosition: 'left'
      },
      client: {
        name: 'Studio Horizon SARL',
        company: 'Groupe Horizon Afrique',
        address: '42 Avenue Foch, Pointe-Noire',
        phone: '+242 05 712 88 90',
        email: 'comptabilite@studiohorizon.cg',
        taxId: 'NIU-C4021889'
      },
      colDesc: 'Description',
      colQty: 'Qté',
      colPrice: 'Prix Unit.',
      colTax: 'TVA',
      colTotal: 'Total HT',
      lblSubtotal: 'Sous-total HT',
      lblTax: 'TVA (18%)',
      lblTotal: 'Total TTC',
      items: [
        { name: 'Design d\'interface & Maquette UI/UX\nPrototype interactif web & mobile', quantity: 1, price: 150000, taxRate: 18, totalHT: 150000 },
        { name: 'Développement Application Web SaaS\nPortail client & facturation automatisée', quantity: 2, price: 120000, taxRate: 18, totalHT: 240000 },
        { name: 'Intégration Mobile Money & Carte\nWave, MTN MoMo, Visa / Mastercard', quantity: 1, price: 85000, taxRate: 18, totalHT: 85000 },
        { name: 'Maintenance & Hébergement Cloud Annuel', quantity: 1, price: 45000, taxRate: 18, totalHT: 45000 }
      ],
      subtotal: 520000,
      discount: 20000,
      taxAmount: 90000,
      grandTotal: 590000,
      showVat: true,
      showDiscount: true,
      showDeposit: false,
      currency: 'FCFA',
      terms: 'Paiement net sous 30 jours à compter de la réception.',
      notes: 'Livraison, recette technique et support inclus.',
      showNotes: true,
      thankYouText: 'Merci pour votre confiance !',
      showThankYou: true,
      legalNotices: 'KIVO MATIQUE · Business, simplified.',
      showLegalNotices: true,
      showPaymentMethods: true,
      selectedPaymentMethods: ['bank', 'momo'],
      paymentConfig: {
        bank: { bankName: 'EcoBank Congo', accountHolder: 'KIVO MATIQUE SARL', iban: 'CG01 0040 1234 5678 9012 34' },
        momo: { accounts: [{ operator: 'MTN MoMo', holder: 'KIVO MATIQUE', phone: '+242 06 840 12 34' }] }
      },
      primaryColor: pCol,
      secondaryColor: sCol,
      bgColor: bCol,
      lang: 'fr'
    };
  },

  // ── Gallery Mini-Previews (Vrai aperçu A4 KIVO MATIQUE plein & fidèle) ──
  miniPreview: function (id, customPrimary, customSecondary, customBg) {
    const sample = this.getPreviewSample(id, customPrimary, customSecondary, customBg);
    const fullHtml = this.render(id, sample);
    return `<div class="tmpl-mini-wrap" style="background:${sample.bgColor || '#fff'};width:186px;height:263px;position:relative;overflow:hidden;border-radius:6px;box-shadow:0 12px 26px -4px rgba(15,23,42,0.22);box-sizing:border-box;">
      <div style="width:794px;height:1123px;min-height:1123px;transform:scale(0.2342);transform-origin:top left;pointer-events:none;overflow:hidden;">
        ${fullHtml}
      </div>
    </div>`;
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

  // 7. PREMIUM (100% Color-Reactive Dark/Light Studio)
  renderPremium: function (d) {
    const ac = d.primaryColor || '#D49B7A';
    const sec = d.secondaryColor || '#B87352';
    const bg = d.bgColor || '#181A20';
    const isDarkBg = this.isHexDark(bg);
    const titleCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const subCol = isDarkBg ? '#CBD5E1' : '#64748B';
    const theadBg = isDarkBg ? this.hexToRgba(ac, 0.16) : this.hexToRgba(ac, 0.1);
    const totalColBg = isDarkBg ? this.hexToRgba(ac, 0.14) : this.hexToRgba(ac, 0.07);
    const headerBandBg = isDarkBg ? this.hexToRgba(ac, 0.1) : this.hexToRgba(ac, 0.05);
    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:30px 40px;color:${isDarkBg ? '#F1F5F9' : '#1E293B'};border-top:5px solid ${ac};position:relative;">
        <div>
          <div style="background:${headerBandBg};padding:14px 16px 4px;border-radius:8px;margin-bottom:14px;border:1px solid ${this.hexToRgba(ac, 0.25)};">
            ${this.renderHeader(d, ac, subCol, isDarkBg)}
          </div>
          <div style="height:5px;background:linear-gradient(90deg,${ac} 0%,${sec} 100%);border-radius:2px;margin-bottom:20px;"></div>
          ${this.renderClient(d, titleCol, subCol, isDarkBg)}

          <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13.5px;table-layout:fixed;">
            ${this.tableColgroup()}
            <thead>
              <tr style="background:${theadBg};color:${ac};border-top:2px solid ${ac};border-bottom:2px solid ${ac};">
                <th style="padding:10px 12px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="padding:10px 12px;text-align:center;font-weight:700;">${d.colQty || 'Quantité'}</th>
                <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colPrice || 'Prix Unitaire'}</th>
                <th style="padding:10px 12px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.rows(d.items, d.currency, totalColBg, isDarkBg, d)}</tbody>
          </table>
        </div>

        ${this.renderBottom(d, ac, isDarkBg)}
      </div>
    `;
  },

  // 8. STUDIO SLATE (Bandeau plein cadre + colonne totaux ombrée)
  renderStrategy: function (d) {
    const ac = d.primaryColor || '#2D3134';
    const sec = d.secondaryColor || '#64748B';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acDark = this.isHexDark(ac);
    const bannerTxt = acDark ? '#FFFFFF' : '#0F172A';
    const bannerMuted = acDark ? 'rgba(255,255,255,0.78)' : '#475569';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const panelBg = isDarkBg ? '#222631' : '#F3F4F6';
    const totColBg = isDarkBg ? '#2A303D' : '#E5E7EB';
    const docLbl = this.docTitleLabel(d).toUpperCase();
    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');
    const heroTitle = (d.showSubject !== false && d.subject && d.subject.trim()) ? d.subject.trim().toUpperCase() : '';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <div style="background:${ac};color:${bannerTxt};padding:24px 38px 20px 38px;">
            ${this.renderCornerHeader(d, { ac, titleColor: bannerTxt, docTitleColor: bannerTxt, mutedColor: bannerMuted, darkLogo: acDark, docLbl, titleFontSize: '24px' })}
            ${heroTitle ? `<div style="font-size:24px;font-weight:900;letter-spacing:0.01em;line-height:1.15;color:${bannerTxt};margin-top:-6px;">${heroTitle}</div>` : ''}
          </div>

          <div style="padding:22px 38px 10px 38px;display:grid;grid-template-columns:${this.hasClientData(d) ? '175px 1fr' : '1fr'};gap:22px;align-items:start;">
            ${this.hasClientData(d) ? `<div>
              ${this.renderClientClean(d, headCol, mutedCol, sec)}
              <div style="margin-top:12px;font-size:12px;color:${mutedCol};">
                ${issueDateStr ? `<div><strong>DATE :</strong> ${issueDateStr}</div>` : ''}
                ${dueDateStr ? `<div style="margin-top:4px;"><strong>ÉCHÉANCE :</strong> ${dueDateStr}</div>` : ''}
              </div>
            </div>` : ''}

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
          </div>
        </div>

        <div style="margin-top:auto;padding:0 38px 24px 38px;">
          ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      boxBg: panelBg,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'flat', ac, sec, isDark: isDarkBg, width: '250px', lineColor: ac })
    })}
        </div>
      </div>`;
  },

  // 9. CRIMSON NAVY (Double ruban haut et bas)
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

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <div style="height:12px;background:${ac};"></div>
          <div style="height:7px;background:${sec};margin-bottom:20px;"></div>
          <div style="padding:0 38px;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
            ${this.renderClientClean(d, headCol, mutedCol, ac, rowNavy)}
            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;margin-bottom:14px;">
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
          </div>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 38px 14px 38px;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol, boxBg: rowRose,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '275px', rowBg: rowRose, totalBg: ac, totalTxt: acTxt })
    })}
          </div>
          <div style="height:6px;background:linear-gradient(125deg,${ac} 0%,${ac} 12%,#FFFFFF 12%,#FFFFFF 13.5%,${ac} 13.5%,${ac} 100%);"></div>
          <div style="height:14px;background:linear-gradient(125deg,${sec} 0%,${sec} 11%,${ac} 11%,${ac} 12.5%,#FFFFFF 12.5%,#FFFFFF 14.5%,${sec} 14.5%,${sec} 100%);"></div>
        </div>
      </div>`;
  },

  // 10. PRESTIGE LEDGER (Mémorandum encadré + filets or)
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
    const docLbl = this.docTitleLabel(d).toUpperCase();

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div style="padding:26px 36px 12px 36px;">
          ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: headCol, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '22px' })}

          <div style="display:flex;align-items:center;gap:14px;margin:4px 0 14px;">
            <div style="flex:1;height:1.5px;background:${sec};opacity:0.75;"></div>
            <div style="text-align:center;">
              <div style="font-size:19px;font-weight:900;color:${headCol};letter-spacing:0.06em;">${docLbl}</div>
              <div style="font-size:10px;color:${sec};">&#9670;</div>
            </div>
            <div style="flex:1;height:1.5px;background:${sec};opacity:0.75;"></div>
          </div>

          ${this.renderClientClean(d, headCol, mutedCol, ac, null, gridBdr)}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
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
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 36px 12px 36px;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '278px', rowBg: isDarkBg ? '#1E222B' : '#F8FAFC', totalBg: ac, totalTxt: this.isHexDark(ac) ? sec : '#0F172A' })
    })}
          </div>
          <div style="background:${ac};height:10px;border-top:2.5px solid ${sec};"></div>
        </div>
      </div>`;
  },

  // 11. MIDNIGHT PRISM (Bannière prisme + accents or)
  renderPrism: function (d) {
    const ac = d.primaryColor || '#0B1340';
    const sec = d.secondaryColor || '#EAB308';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acDark = this.isHexDark(ac);
    const acTxt = acDark ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;overflow:hidden;">
        <div>
          <div style="position:relative;background:${ac};color:${acTxt};padding:24px 40px 32px 40px;clip-path:polygon(0 0,100% 0,100% 84%,0 100%);overflow:hidden;">
            <svg viewBox="0 0 800 140" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">
              <polygon points="240,0 410,0 350,85" fill="rgba(255,255,255,0.08)"/>
              <polygon points="410,0 560,0 480,105" fill="rgba(0,0,0,0.14)"/>
              <polygon points="560,0 680,0 600,90" fill="rgba(255,255,255,0.06)"/>
              <polygon points="365,78 405,65 390,108" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/>
            </svg>
            <div style="position:relative;z-index:1;">
              ${this.renderCornerHeader(d, { ac, titleColor: acTxt, docTitleColor: sec, mutedColor: acDark ? 'rgba(255,255,255,0.78)' : '#475569', darkLogo: acDark, titleFontSize: '30px' })}
            </div>
          </div>

          <div style="padding:14px 40px;">
            ${this.renderClientClean(d, headCol, mutedCol, sec)}
            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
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
          </div>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 40px 14px 40px;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '275px', rowBg: isDarkBg ? '#222631' : '#F3F4F6', rowLabelColor: sec, totalBg: ac, totalTxt: sec })
    })}
          </div>
          <div style="position:relative;background:${ac};height:24px;clip-path:polygon(0 0,100% 35%,100% 100%,0 100%);"></div>
        </div>
      </div>`;
  },

  // 12. TEAL HORIZON (Minimaliste bleu pétrole + totaux pastel)
  renderHorizon: function (d) {
    const ac = d.primaryColor || '#0B4F78';
    const sec = d.secondaryColor || '#22A6B3';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:34px 42px;color:${textCol};position:relative;">
        <div>
          ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '34px' })}
          ${this.renderClientClean(d, headCol, mutedCol, ac)}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13.5px;">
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
        </div>

        ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'mintStack', ac, sec, isDark: isDarkBg, width: '265px' })
    })}
      </div>`;
  },

  // 13. VIOLET STUDIO
  renderViolet: function (d) {
    const ac = d.primaryColor || '#5B4FA3';
    const sec = d.secondaryColor || '#8B5CF6';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:34px 40px 28px 40px;color:${textCol};position:relative;">
        <div>
          ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '28px' })}
          ${this.renderClientClean(d, headCol, mutedCol, ac)}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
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
        </div>

        ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      borderCol: ac,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '270px', rowBg: bg, totalBg: ac, totalTxt: acTxt })
    })}
      </div>`;
  },

  // 14. COBALT PILL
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

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:34px 40px 28px 40px;color:${textCol};position:relative;">
        <div>
          <div style="border-bottom:1.5px solid ${ac};margin-bottom:16px;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '36px' })}
          </div>
          ${this.renderClientClean(d, headCol, mutedCol, ac)}

          <table style="width:100%;border-collapse:separate;border-spacing:0 6px;table-layout:fixed;font-size:13px;">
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
        </div>

        ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      boxBg: pillBg, borderCol: ac,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'pill', ac, sec, isDark: isDarkBg, width: '310px' })
    })}
      </div>`;
  },

  // 15. BOTANICAL SAGE
  renderSage: function (d) {
    const ac = d.primaryColor || '#255442';
    const sec = d.secondaryColor || '#6B8F7B';
    const bg = d.bgColor || '#F7F6F2';
    const isDarkBg = this.isHexDark(bg);
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:36px 42px 30px 42px;color:${textCol};position:relative;">
        <div>
          ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '32px' })}
          ${this.renderClientClean(d, headCol, mutedCol, ac)}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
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
        </div>

        ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      borderCol: ac,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'doubleRule', doubleRule: true, ac, sec, isDark: isDarkBg, width: '255px', totalColor: headCol })
    })}
      </div>`;
  },

  // 16. MINT CURVE
  renderMint: function (d) {
    const ac = d.primaryColor || '#4CB963';
    const sec = d.secondaryColor || '#16A34A';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;overflow:hidden;">
        <div style="padding:32px 40px 14px 40px;">
          ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '32px' })}
          <div style="height:8px;width:65%;background:${ac};border-radius:999px;margin:-4px 0 18px 0;"></div>
          ${this.renderClientClean(d, headCol, mutedCol, ac)}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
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
        </div>

        <div style="margin-top:auto;position:relative;padding:0 40px 20px 40px;">
          ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'flat', ac, sec, isDark: isDarkBg, width: '250px', lineColor: ac, totalColor: headCol })
    })}
          <div style="position:absolute;left:0;bottom:14px;width:22px;height:36px;background:${ac};border-radius:0 14px 14px 0;"></div>
        </div>
      </div>`;
  },

  // 17. AMBER PIXEL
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

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <div style="display:flex;justify-content:flex-end;">
            <div style="width:54%;height:18px;background:${sec};margin-right:34px;"></div>
          </div>
          <div style="padding:14px 38px 12px 38px;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: sec, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '28px' })}
            ${this.renderClientClean(d, headCol, mutedCol, ac)}

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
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
          </div>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 38px 14px 38px;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'splitBar', ac, sec, isDark: isDarkBg, width: '278px' })
    })}
          </div>
          <div style="display:grid;grid-template-columns:4fr 5fr 1fr;height:18px;">
            <div style="background:${ac};"></div>
            <div style="background:${sec};"></div>
            <div style="background:${ac};"></div>
          </div>
        </div>
      </div>`;
  },

  // 18. TERRACOTTA CUT (Rubans terre cuite diagonaux)
  renderTerracotta: function (d) {
    const ac = d.primaryColor || '#B43B0B';
    const sec = d.secondaryColor || '#E06C3A';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#1E293B';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const rowTint = isDarkBg ? '#261E1B' : this.hexToRgba(ac, 0.08);
    const rowLight = isDarkBg ? '#1D2029' : this.hexToRgba(sec, 0.05);

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <div style="height:26px;background:${ac};clip-path:polygon(0 0,100% 0,100% 100%,86% 42%,0 42%);margin-bottom:10px;"></div>
          <div style="padding:0 38px;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
            ${this.renderClientClean(d, headCol, mutedCol, ac, rowTint)}
            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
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
              <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: rowTint, rowOddBg: rowLight, borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#FFFFFF'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 38px 14px 38px;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol, boxBg: rowTint,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '275px', rowBg: rowTint, totalBg: ac, totalTxt: acTxt })
    })}
          </div>
          <div style="height:26px;background:${ac};clip-path:polygon(0 0,14% 58%,100% 58%,100% 100%,0 100%);"></div>
        </div>
      </div>`;
  },

  // 19. OLIVE LEDGER (En-tête bicolore bronze olive & badge Total Dû)
  renderOlive: function (d) {
    const ac = d.primaryColor || '#715C3A';
    const sec = d.secondaryColor || '#E2E2E0';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#1E293B';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const secPanel = isDarkBg ? '#232732' : sec;
    const secPanelTxt = this.isHexDark(secPanel) ? '#FFFFFF' : '#0F172A';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:28px 36px;color:${textCol};position:relative;">
        <div>
          <div style="display:grid;grid-template-columns:1fr 1.25fr;margin-bottom:20px;">
            <div style="background:${ac};color:${acTxt};padding:20px 22px;display:flex;flex-direction:column;justify-content:center;">
              <div style="font-size:28px;font-weight:900;letter-spacing:0.04em;line-height:1;">${this.docTitleLabel(d).toUpperCase()}</div>
              ${d.docNum ? `<div style="font-size:12.5px;margin-top:6px;opacity:0.9;">N° ${d.docNum}</div>` : ''}
            </div>
            <div style="background:${secPanel};color:${secPanelTxt};padding:18px 22px;">
              ${this.renderCornerHeader(d, { ac, titleColor: secPanelTxt, docTitleColor: ac, mutedColor: this.isHexDark(secPanel) ? '#CBD5E1' : '#475569', darkLogo: this.isHexDark(secPanel), docLbl: '', titleFontSize: '14px' })}
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:18px;margin-bottom:14px;">
            <div style="flex:1;">${this.renderClientClean(d, headCol, mutedCol, ac)}</div>
            <div style="background:${ac};color:${acTxt};padding:10px 18px;font-size:17px;font-weight:900;white-space:nowrap;">${this.fmt(d.grandTotal, d.currency)}</div>
          </div>

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
            ${this.tableColgroup()}
            <thead>
              <tr style="background:${ac};color:${acTxt};">
                <th style="padding:11px 12px;text-align:left;font-weight:700;">${(d.colDesc || 'Description').toUpperCase()}</th>
                <th style="padding:11px 8px;text-align:center;font-weight:700;">${(d.colQty || 'Qté').toUpperCase()}</th>
                <th style="padding:11px 10px;text-align:right;font-weight:700;">${(d.colPrice || 'Prix').toUpperCase()}</th>
                <th style="padding:11px 8px;text-align:center;font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                <th style="padding:11px 12px;text-align:right;font-weight:700;">${(d.colTotal || 'Total').toUpperCase()}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { gridBorder: true, isDark: isDarkBg, rowEvenBg: bg, rowOddBg: isDarkBg ? '#222631' : this.hexToRgba(sec, 0.45), borderCss: `1px solid ${isDarkBg ? '#334155' : '#D4D4D8'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
          </table>
        </div>

        ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'doubleRule', doubleRule: true, ac, sec, isDark: isDarkBg, width: '270px', totalColor: headCol })
    })}
      </div>`;
  },

  // 20. OCEAN WAVE (Fond ardoise clair + tableau dégradé + vague fluide)
  renderOcean: function (d) {
    const ac = d.primaryColor || '#3B4CCA';
    const sec = d.secondaryColor || '#06B6D4';
    const bg = d.bgColor || '#EAEEF2';
    const isDarkBg = this.isHexDark(bg);
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const stripBg = isDarkBg ? '#222631' : '#DFE5EC';
    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;overflow:hidden;">
        <div style="padding:32px 40px 14px 40px;">
          ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: headCol, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
          ${this.renderClientClean(d, headCol, mutedCol, sec)}

          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;background:${stripBg};padding:12px 14px;border-radius:4px;margin-bottom:18px;font-size:12px;">
            <div><div style="font-size:10px;color:${mutedCol};">Date</div><strong style="color:${headCol};">${issueDateStr}</strong></div>
            <div><div style="font-size:10px;color:${mutedCol};">N° Document</div><strong style="color:${headCol};">${d.docNum || '—'}</strong></div>
            <div><div style="font-size:10px;color:${mutedCol};">${dueDateStr ? 'Échéance' : 'Statut'}</div><strong style="color:${headCol};">${dueDateStr || d.statusLabel}</strong></div>
            <div style="text-align:right;"><div style="font-size:10px;color:${mutedCol};">Montant Dû</div><strong style="color:${ac};">${this.fmt(d.grandTotal, d.currency)}</strong></div>
          </div>

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
            ${this.tableColgroup()}
            <thead>
              <tr style="background:linear-gradient(90deg,${ac},${sec});color:#FFFFFF;">
                <th style="padding:10px 12px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="padding:10px 8px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                <th style="padding:10px 10px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                <th style="padding:10px 8px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: bg, borderCss: `1px solid ${isDarkBg ? '#334155' : '#CBD5E1'}`, textColor: textCol, mutedColor: mutedCol, totalColor: sec })}</tbody>
          </table>
        </div>

        <div style="margin-top:auto;position:relative;">
          <div style="padding:0 40px 26px 40px;position:relative;z-index:2;">
            ${this.renderAnchoredFooter(d, {
      ac: sec, sec: ac, isDark: isDarkBg, headCol, mutedCol, textCol,
      boxBg: stripBg,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac: sec, sec: ac, isDark: isDarkBg, width: '265px', rowBg: bg, totalBg: sec, totalTxt: '#FFFFFF' })
    })}
          </div>
          <svg viewBox="0 0 800 50" preserveAspectRatio="none" style="position:absolute;left:0;right:0;bottom:0;width:100%;height:46px;opacity:0.25;pointer-events:none;z-index:1;">
            <path d="M0,20 C200,55 400,-5 800,32 L800,50 L0,50 Z" fill="${sec}"/>
          </svg>
        </div>
      </div>`;
  },

  // 21. AMBER CLASSIC (Lignes architecturales + bloc encadré 3 cellules)
  renderAmberline: function (d) {
    const ac = d.primaryColor || '#E08E26';
    const sec = d.secondaryColor || '#475569';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const bdr = isDarkBg ? '#334155' : '#CBD5E1';
    const issueDateStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueDateStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:34px 40px 28px 40px;color:${textCol};position:relative;">
        <div>
          <div style="border-bottom:1px solid ${bdr};margin-bottom:18px;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '28px' })}
          </div>

          <div style="display:grid;grid-template-columns:1.5fr 1fr 1fr;border:1px solid ${bdr};margin-bottom:18px;font-size:12px;">
            <div style="padding:12px 14px;border-right:1px solid ${bdr};">
              ${this.renderClientClean(d, headCol, mutedCol, ac) || `<div style="color:${mutedCol};">—</div>`}
            </div>
            <div style="padding:12px 14px;border-right:1px solid ${bdr};line-height:1.6;">
              <div style="color:${mutedCol};font-size:10.5px;">N° Document</div>
              <strong style="color:${headCol};display:block;margin-bottom:4px;">${d.docNum || '—'}</strong>
              <div style="color:${mutedCol};font-size:10.5px;">Date : <strong style="color:${headCol};">${issueDateStr}</strong></div>
              ${dueDateStr ? `<div style="color:${mutedCol};font-size:10.5px;">Échéance : ${dueDateStr}</div>` : ''}
            </div>
            <div style="padding:12px 14px;display:flex;flex-direction:column;justify-content:center;">
              <div style="font-size:10.5px;font-weight:700;color:${mutedCol};text-transform:uppercase;">TOTAL DÛ</div>
              <div style="font-size:18px;font-weight:900;color:${ac};margin-top:3px;">${this.fmt(d.grandTotal, d.currency)}</div>
            </div>
          </div>

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
            ${this.tableColgroup()}
            <thead>
              <tr style="background:${ac};color:${acTxt};">
                <th style="padding:10px 12px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="padding:10px 8px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                <th style="padding:10px 10px;text-align:right;font-weight:700;">${d.colPrice || 'Prix Unitaire'}</th>
                <th style="padding:10px 8px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: bg, borderCss: `1px solid ${bdr}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
          </table>
        </div>

        ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '275px', rowBg: bg, totalBg: ac, totalTxt: acTxt })
    })}
      </div>`;
  },

  // 22. EMERALD FRAME (Cadre anthracite + table vert émeraude)
  renderEmeraldframe: function (d) {
    const ac = d.primaryColor || '#2EB872';
    const sec = d.secondaryColor || '#52585E';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#1E293B';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${sec};padding:18px;font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;position:relative;">
        <div style="background:${bg};flex:1;display:flex;flex-direction:column;justify-content:space-between;padding:28px 34px;color:${textCol};position:relative;">
          <div>
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
            ${this.renderClientClean(d, headCol, mutedCol, ac)}

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
              <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:68px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
              <thead>
                <tr style="background:${ac};color:${acTxt};">
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">N°</th>
                  <th style="padding:10px 10px;text-align:left;font-weight:700;">${(d.colDesc || 'DESCRIPTION').toUpperCase()}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colQty || 'QTÉ').toUpperCase()}</th>
                  <th style="padding:10px 8px;text-align:right;font-weight:700;">${(d.colPrice || 'PRIX').toUpperCase()}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                  <th style="padding:10px 10px;text-align:right;font-weight:700;">${(d.colTotal || 'TOTAL').toUpperCase()}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: bg, rowOddBg: isDarkBg ? '#1E222B' : '#F8FAFC', borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>

          ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '270px', rowBg: isDarkBg ? '#222631' : '#F8FAFC', totalBg: ac, totalTxt: acTxt })
    })}
        </div>
      </div>`;
  },

  // 23. SKY WAVE (Bleu azur structuré + vague courbée en pied de page)
  renderSkyblue: function (d) {
    const ac = d.primaryColor || '#2B72C9';
    const sec = d.secondaryColor || '#1D4ED8';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;overflow:hidden;">
        <div style="padding:32px 40px 14px 40px;">
          ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
          ${this.renderClientClean(d, headCol, mutedCol, ac)}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
            ${this.tableColgroup()}
            <thead>
              <tr style="background:${ac};color:${acTxt};">
                <th style="padding:10px 12px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="padding:10px 8px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                <th style="padding:10px 10px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                <th style="padding:10px 8px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="padding:10px 12px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: bg, borderCss: `1px solid ${isDarkBg ? '#334155' : '#CBD5E1'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
          </table>
        </div>

        <div style="margin-top:auto;position:relative;">
          <div style="padding:0 40px 36px 40px;position:relative;z-index:2;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '270px', rowBg: ac, rowLabelColor: acTxt, valueColor: acTxt, totalBg: sec, totalTxt: '#FFFFFF' })
    })}
          </div>
          <svg viewBox="0 0 800 54" preserveAspectRatio="none" style="position:absolute;right:0;bottom:0;width:62%;height:48px;pointer-events:none;z-index:1;">
            <path d="M80,54 C140,8 280,26 420,14 C560,2 690,8 800,0 L800,54 Z" fill="${ac}"/>
          </svg>
        </div>
      </div>`;
  },

  // 24. NOIR SLANT (Bandeau incliné anthracite + panneau paiement biseauté en bas)
  renderNoirslant: function (d) {
    const ac = d.primaryColor || '#33373B';
    const sec = d.secondaryColor || '#64748B';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acDark = this.isHexDark(ac);
    const acTxt = acDark ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#1E293B';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <div style="display:flex;justify-content:flex-end;">
            <div style="background:${ac};color:${acTxt};padding:12px 44px;font-size:24px;font-weight:900;letter-spacing:0.06em;clip-path:polygon(12% 0,100% 0,88% 100%,0 100%);margin-right:28px;">${this.docTitleLabel(d).toUpperCase()}</div>
          </div>
          <div style="padding:14px 38px 10px 38px;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, docLbl: '', titleFontSize: '18px' })}
            ${this.renderClientClean(d, headCol, mutedCol, ac)}

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
              <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:68px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
              <thead>
                <tr style="background:${ac};color:${acTxt};">
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">N°</th>
                  <th style="padding:10px 10px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                  <th style="padding:10px 8px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                  <th style="padding:10px 10px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: bg, rowOddBg: isDarkBg ? '#1E222B' : '#F8FAFC', borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:auto;padding:0 38px 24px 38px;border-left:10px solid ${ac};">
          ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'flat', ac, sec, isDark: isDarkBg, width: '260px', lineColor: ac })
    })}
        </div>
      </div>`;
  },

  // 25. AZURE CHEVRON (Bandeaux fléchés bleu cobalt)
  renderAzurearrow: function (d) {
    const ac = d.primaryColor || '#1E73FF';
    const sec = d.secondaryColor || '#475569';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#1E293B';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const topBand = isDarkBg ? '#1E222B' : '#ECEEF1';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <div style="background:${topBand};padding:22px 38px 12px 38px;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: headCol, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;background:${topBand};margin-bottom:20px;">
            <div style="background:${ac};color:${acTxt};padding:6px 34px 6px 38px;font-size:12px;font-weight:800;clip-path:polygon(0 0,94% 0,100% 50%,94% 100%,0 100%);">N° ${d.docNum || ''}</div>
            <div style="padding:6px 38px;font-size:12px;color:${mutedCol};">Date : <strong style="color:${headCol};">${d.issueDateFormatted || this.formatDocDate(d.issueDate)}</strong></div>
          </div>

          <div style="padding:0 38px;">
            ${this.renderClientClean(d, headCol, mutedCol, ac)}
            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
              <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:68px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
              <thead>
                <tr>
                  <th style="background:${ac};color:${acTxt};padding:10px 6px;text-align:center;font-weight:700;">N°</th>
                  <th style="background:${ac};color:${acTxt};padding:10px 10px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                  <th style="background:${topBand};color:${headCol};padding:10px 6px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                  <th style="background:${topBand};color:${headCol};padding:10px 8px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                  <th style="background:${topBand};color:${headCol};padding:10px 6px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                  <th style="background:${topBand};color:${headCol};padding:10px 10px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: bg, rowOddBg: isDarkBg ? '#1D222B' : '#F8FAFC', borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 38px 14px 38px;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '270px', rowBg: bg, totalBg: ac, totalTxt: acTxt })
    })}
          </div>
          <div style="background:${topBand};height:18px;display:flex;">
            <div style="width:52%;background:${ac};clip-path:polygon(0 0,94% 0,100% 50%,94% 100%,0 100%);"></div>
          </div>
        </div>
      </div>`;
  },

  // 26. TEAL WAVE (Double vague courbée sarcelle & anthracite)
  renderTealcurve: function (d) {
    const ac = d.primaryColor || '#009E93';
    const sec = d.secondaryColor || '#171C21';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const secTxt = this.isHexDark(sec) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#1E293B';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const theadBg = isDarkBg ? '#222631' : '#DFE3E8';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;overflow:hidden;">
        <div>
          <div style="position:relative;background:${sec};color:${secTxt};padding:22px 38px 34px 38px;overflow:hidden;">
            <svg viewBox="0 0 800 130" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">
              <path d="M0,0 L160,0 C310,95 540,120 800,105 L800,130 L0,130 Z" fill="${ac}"/>
              <path d="M0,78 C240,122 520,125 800,108 L800,130 L0,130 Z" fill="${bg}"/>
            </svg>
            <div style="position:relative;z-index:1;">
              ${this.renderCornerHeader(d, { ac, titleColor: acTxt, docTitleColor: ac, mutedColor: this.isHexDark(sec) ? 'rgba(255,255,255,0.8)' : '#475569', darkLogo: true, titleFontSize: '30px' })}
            </div>
          </div>

          <div style="padding:10px 38px;">
            ${this.renderClientClean(d, headCol, mutedCol, ac)}
            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
              <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:68px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
              <thead>
                <tr style="background:${theadBg};color:${headCol};">
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">N°</th>
                  <th style="padding:10px 10px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                  <th style="padding:10px 8px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                  <th style="padding:10px 10px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: bg, rowOddBg: isDarkBg ? '#1D222B' : '#F8FAFC', borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:auto;position:relative;">
          <div style="padding:0 38px 34px 38px;position:relative;z-index:2;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'flat', ac, sec, isDark: isDarkBg, width: '255px', lineColor: ac })
    })}
          </div>
          <svg viewBox="0 0 800 44" preserveAspectRatio="none" style="position:absolute;left:0;bottom:0;width:65%;height:40px;pointer-events:none;z-index:1;">
            <path d="M0,12 C220,0 420,16 580,44 L0,44 Z" fill="${ac}"/>
          </svg>
        </div>
      </div>`;
  },

  // 27. COBALT FRAME (Barres marine + titre azur + formes organiques)
  renderCobaltarc: function (d) {
    const ac = d.primaryColor || '#1C7EC8';
    const sec = d.secondaryColor || '#0D2C54';
    const bg = d.bgColor || '#F8FAFC';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#1E293B';
    const headCol = isDarkBg ? '#FFFFFF' : sec;
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;overflow:hidden;">
        <div>
          <div style="height:16px;background:${sec};position:relative;">
            <div style="position:absolute;right:0;top:16px;width:96px;height:44px;background:${ac};border-radius:0 0 0 36px;opacity:0.9;"></div>
          </div>
          <div style="padding:22px 40px 12px 40px;position:relative;z-index:1;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
            ${this.renderClientClean(d, headCol, mutedCol, ac)}

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
              ${this.tableColgroup()}
              <thead>
                <tr style="background:${ac};color:${acTxt};">
                  <th style="padding:10px 12px;text-align:left;font-weight:700;">${(d.colDesc || 'Description').toUpperCase()}</th>
                  <th style="padding:10px 8px;text-align:center;font-weight:700;">${(d.colQty || 'Qté').toUpperCase()}</th>
                  <th style="padding:10px 10px;text-align:right;font-weight:700;">${(d.colPrice || 'Prix Unitaire').toUpperCase()}</th>
                  <th style="padding:10px 8px;text-align:center;font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                  <th style="padding:10px 12px;text-align:right;font-weight:700;">${(d.colTotal || 'Total').toUpperCase()}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: bg, borderCss: `1px solid ${isDarkBg ? '#334155' : '#CBD5E1'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:auto;position:relative;">
          <div style="padding:0 40px 20px 40px;position:relative;z-index:1;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '275px', rowBg: ac, rowLabelColor: acTxt, valueColor: acTxt, totalBg: sec, totalTxt: '#FFFFFF' })
    })}
          </div>
          <div style="height:16px;background:${sec};"></div>
        </div>
      </div>`;
  },

  // 28. SPLIT SKY (Moitié supérieure blanche + moitié inférieure bleu ciel)
  renderSkysplit: function (d) {
    const ac = d.primaryColor || '#0284C7';
    const sec = d.secondaryColor || '#B8DCF2';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const botBg = isDarkBg ? '#1D2939' : sec;
    const botTxt = this.isHexDark(botBg) ? '#F1F5F9' : '#0F172A';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div style="padding:32px 40px 20px 40px;">
          ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: headCol, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
          ${this.renderClientClean(d, headCol, mutedCol, ac)}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
            ${this.tableColgroup()}
            <thead>
              <tr style="border-bottom:2px solid ${headCol};color:${headCol};">
                <th style="padding:9px 8px;text-align:left;font-weight:800;font-size:11.5px;">${d.colDesc || 'Description'}</th>
                <th style="padding:9px 8px;text-align:center;font-weight:800;font-size:11.5px;">${d.colQty || 'Qté'}</th>
                <th style="padding:9px 8px;text-align:right;font-weight:800;font-size:11.5px;">${d.colPrice || 'Prix Unit.'}</th>
                <th style="padding:9px 8px;text-align:center;font-weight:800;font-size:11.5px;">${d.colTax || 'TVA'}</th>
                <th style="padding:9px 8px;text-align:right;font-weight:800;font-size:11.5px;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: bg, borderCss: `1px solid ${isDarkBg ? '#334155' : '#CBD5E1'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol, pad: '10px 8px' })}</tbody>
          </table>
        </div>

        <div style="margin-top:auto;background:${botBg};color:${botTxt};padding:24px 40px 26px 40px;">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1.5px solid ${this.hexToRgba(ac, 0.35)};padding-bottom:14px;margin-bottom:14px;">
            <div style="font-size:12px;font-weight:800;text-transform:uppercase;color:${ac};">${d.lblTotal || 'Total TTC'}</div>
            <div style="font-size:26px;font-weight:900;color:${ac};">${this.fmt(d.grandTotal, d.currency)}</div>
          </div>
          ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: this.isHexDark(botBg), headCol: botTxt, mutedCol: this.isHexDark(botBg) ? '#CBD5E1' : '#334155', textCol: botTxt,
      boxBg: this.isHexDark(botBg) ? '#15202E' : 'rgba(255,255,255,0.65)', borderCol: this.hexToRgba(ac, 0.25),
      totalsHtml: this.renderTotalsCustom(d, { variant: 'flat', ac, sec, isDark: this.isHexDark(botBg), width: '260px', lineColor: ac })
    })}
        </div>
      </div>`;
  },

  // 29. INDIGO EDGE (Angles arrondis bleu roi & barre contrastée)
  renderIndigoedge: function (d) {
    const ac = d.primaryColor || '#24288E';
    const sec = d.secondaryColor || '#374151';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const secTxt = this.isHexDark(sec) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;overflow:hidden;">
        <div>
          <div style="position:relative;padding:30px 40px 14px 40px;">
            <div style="position:absolute;top:0;right:0;width:110px;height:66px;background:${ac};border-radius:0 0 0 38px;"></div>
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '28px' })}
            ${this.renderClientClean(d, headCol, mutedCol, ac)}

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
              <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:68px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
              <thead>
                <tr>
                  <th style="background:${ac};color:${acTxt};padding:10px 6px;text-align:center;font-weight:700;">N°</th>
                  <th style="background:${ac};color:${acTxt};padding:10px 10px;text-align:left;font-weight:700;">${(d.colDesc || 'Description').toUpperCase()}</th>
                  <th style="background:${sec};color:${secTxt};padding:10px 6px;text-align:center;font-weight:700;">${(d.colQty || 'Qté').toUpperCase()}</th>
                  <th style="background:${sec};color:${secTxt};padding:10px 8px;text-align:right;font-weight:700;">${(d.colPrice || 'Prix').toUpperCase()}</th>
                  <th style="background:${sec};color:${secTxt};padding:10px 6px;text-align:center;font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                  <th style="background:${sec};color:${secTxt};padding:10px 10px;text-align:right;font-weight:700;">${(d.colTotal || 'Total').toUpperCase()}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { showIndex: true, gridBorder: true, isDark: isDarkBg, rowEvenBg: bg, rowOddBg: bg, borderCss: `1px solid ${isDarkBg ? '#334155' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:auto;position:relative;padding:0 40px 28px 40px;">
          <div style="position:relative;z-index:2;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '270px', rowBg: bg, totalBg: ac, totalTxt: acTxt })
    })}
          </div>
          <div style="position:absolute;bottom:0;left:0;width:190px;height:44px;background:${ac};border-radius:0 28px 0 0;opacity:0.92;z-index:1;"></div>
        </div>
      </div>`;
  },

  // 30. STUDIO SPLIT (Colonne grisée droite & barre ambre)
  renderStudiosplit: function (d) {
    const ac = d.primaryColor || '#F59E0B';
    const sec = d.secondaryColor || '#E5E7EB';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const splitCol = isDarkBg ? '#222631' : sec;

    return `
      <div class="kivo-invoice-sheet" style="background:linear-gradient(90deg,${bg} 0%,${bg} 56%,${splitCol} 56%,${splitCol} 100%);font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:34px 40px 28px 40px;color:${textCol};position:relative;">
        <div>
          ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: headCol, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
          ${this.renderClientClean(d, headCol, mutedCol, ac)}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
            <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:68px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
            <thead>
              <tr>
                <th style="background:${isDarkBg ? '#2D323F' : '#E2E8F0'};color:${headCol};padding:10px 6px;text-align:center;font-weight:800;">N°</th>
                <th style="background:${isDarkBg ? '#2D323F' : '#E2E8F0'};color:${headCol};padding:10px 10px;text-align:left;font-weight:800;">${(d.colDesc || 'Description').toUpperCase()}</th>
                <th style="background:${ac};color:${acTxt};padding:10px 6px;text-align:center;font-weight:800;">${(d.colQty || 'Qté').toUpperCase()}</th>
                <th style="background:${ac};color:${acTxt};padding:10px 8px;text-align:right;font-weight:800;">${(d.colPrice || 'Prix').toUpperCase()}</th>
                <th style="background:${ac};color:${acTxt};padding:10px 6px;text-align:center;font-weight:800;">${(d.colTax || 'TVA').toUpperCase()}</th>
                <th style="background:${ac};color:${acTxt};padding:10px 10px;text-align:right;font-weight:800;">${(d.colTotal || 'Total').toUpperCase()}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: 'transparent', rowOddBg: 'transparent', borderCss: `1px solid ${isDarkBg ? '#334155' : '#CBD5E1'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
          </table>
        </div>

        ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '275px', rowBg: 'transparent', totalBg: ac, totalTxt: acTxt })
    })}
      </div>`;
  },

  // 31. AMBER DOTS (Cercles géométriques ambre)
  renderAmberdots: function (d) {
    const ac = d.primaryColor || '#F59E0B';
    const sec = d.secondaryColor || '#1F2937';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : sec;
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;overflow:hidden;">
        <div style="position:relative;padding:36px 40px 14px 40px;">
          <div style="position:absolute;top:-22px;left:-22px;width:90px;height:90px;border-radius:50%;background:${ac};opacity:0.9;"></div>
          <div style="position:relative;z-index:1;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: headCol, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '34px' })}
            ${this.renderClientClean(d, headCol, mutedCol, ac)}

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
              <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:68px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
              <thead>
                <tr style="border-bottom:2px solid ${ac};color:${headCol};">
                  <th style="padding:10px 6px;text-align:center;font-weight:800;">N°</th>
                  <th style="padding:10px 8px;text-align:left;font-weight:800;">${d.colDesc || 'Description'}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:800;">${d.colQty || 'Qté'}</th>
                  <th style="padding:10px 8px;text-align:right;font-weight:800;">${d.colPrice || 'Prix'}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:800;">${d.colTax || 'TVA'}</th>
                  <th style="padding:10px 8px;text-align:right;font-weight:800;">${d.colTotal || 'Total'}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: bg, rowOddBg: bg, borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#F1F5F9'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:auto;position:relative;padding:0 40px 28px 40px;">
          <div style="position:relative;z-index:2;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'flat', ac, sec, isDark: isDarkBg, width: '255px', lineColor: ac, totalColor: headCol })
    })}
          </div>
          <div style="position:absolute;bottom:-35px;right:-24px;width:130px;height:130px;border-radius:50%;background:${ac};opacity:0.9;z-index:1;"></div>
        </div>
      </div>`;
  },

  // 32. FLAME CORNER (Terre cuite dynamique avec bloc inférieur biseauté)
  renderFlamecorner: function (d) {
    const ac = d.primaryColor || '#EA580C';
    const sec = d.secondaryColor || '#1E293B';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : sec;
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const rowTint = isDarkBg ? '#261D19' : '#F8FAFC';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div style="padding:32px 40px 14px 40px;">
          <div style="border-bottom:2px solid ${ac};margin-bottom:18px;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
          </div>
          ${this.renderClientClean(d, headCol, mutedCol, ac)}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
            <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:68px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
            <thead>
              <tr style="background:${ac};color:${acTxt};">
                <th style="padding:10px 6px;text-align:center;font-weight:700;">N°</th>
                <th style="padding:10px 10px;text-align:left;font-weight:700;">${(d.colDesc || 'Description').toUpperCase()}</th>
                <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colQty || 'Qté').toUpperCase()}</th>
                <th style="padding:10px 8px;text-align:right;font-weight:700;">${(d.colPrice || 'Prix').toUpperCase()}</th>
                <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                <th style="padding:10px 10px;text-align:right;font-weight:700;">${(d.colTotal || 'Total').toUpperCase()}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: bg, rowOddBg: rowTint, borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
          </table>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 40px 18px 40px;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '270px', rowBg: bg, totalBg: ac, totalTxt: acTxt })
    })}
          </div>
          <div style="height:26px;background:${ac};clip-path:polygon(0 0,34% 0,42% 100%,0 100%);"></div>
        </div>
      </div>`;
  },

  // 33. COBALT BANNER (Bandeau plein total bleu cobalt + pied anthracite)
  renderCobaltbanner: function (d) {
    const ac = d.primaryColor || '#0284C7';
    const sec = d.secondaryColor || '#3F3F46';
    const bg = d.bgColor || '#F1F5F9';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const secTxt = this.isHexDark(sec) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div style="padding:28px 38px 14px 38px;">
          ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, docLbl: '', titleFontSize: '18px' })}

          <div style="background:${ac};color:${acTxt};padding:12px 18px;display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
            <div style="font-size:24px;font-weight:900;letter-spacing:0.04em;">${this.docTitleLabel(d).toUpperCase()}</div>
            <div style="text-align:right;font-size:19px;font-weight:900;">${this.fmt(d.grandTotal, d.currency)}</div>
          </div>

          ${this.renderClientClean(d, headCol, mutedCol, ac)}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
            ${this.tableColgroup()}
            <thead>
              <tr style="background:${ac};color:${acTxt};">
                <th style="padding:10px 10px;text-align:left;font-weight:700;">${(d.colDesc || 'Description').toUpperCase()}</th>
                <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colQty || 'Qté').toUpperCase()}</th>
                <th style="padding:10px 8px;text-align:right;font-weight:700;">${(d.colPrice || 'Prix').toUpperCase()}</th>
                <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                <th style="padding:10px 10px;text-align:right;font-weight:700;">${(d.colTotal || 'Total').toUpperCase()}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: isDarkBg ? '#1D222D' : '#E2E8F0', rowOddBg: bg, borderCss: `1px solid ${isDarkBg ? '#334155' : '#CBD5E1'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
          </table>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 38px 14px 38px;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '270px', rowBg: bg, totalBg: ac, totalTxt: acTxt })
    })}
          </div>
          <div style="background:${sec};color:${secTxt};height:16px;"></div>
        </div>
      </div>`;
  },

  // 34. EXECUTIVE NOTCH (En-tête bleu nuit découpé + bleu royal)
  renderExecnotch: function (d) {
    const ac = d.primaryColor || '#0284C7';
    const sec = d.secondaryColor || '#0B1E33';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const secDark = this.isHexDark(sec);
    const secTxt = secDark ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : sec;
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <div style="background:${sec};color:${secTxt};padding:24px 38px 26px 38px;clip-path:polygon(0 0,100% 0,100% 100%,52% 100%,44% 76%,0 76%);">
            ${this.renderCornerHeader(d, { ac, titleColor: secTxt, docTitleColor: secTxt, mutedColor: secDark ? 'rgba(255,255,255,0.8)' : '#475569', darkLogo: secDark, titleFontSize: '28px' })}
          </div>

          <div style="padding:8px 38px 14px 38px;">
            ${this.renderClientClean(d, headCol, mutedCol, ac)}

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
              <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:68px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
              <thead>
                <tr style="background:${ac};color:${acTxt};">
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">N°</th>
                  <th style="padding:10px 10px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                  <th style="padding:10px 8px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                  <th style="padding:10px 10px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { showIndex: true, gridBorder: true, isDark: isDarkBg, rowEvenBg: bg, rowOddBg: bg, borderCss: `1px solid ${isDarkBg ? '#334155' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 38px 14px 38px;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '270px', rowBg: bg, totalBg: ac, totalTxt: acTxt })
    })}
          </div>
          <div style="height:24px;background:${sec};clip-path:polygon(45% 0,100% 0,100% 100%,0 100%,0 66%,38% 66%);"></div>
        </div>
      </div>`;
  },

  // 35. MONO SLATE (Minimaliste gris ardoise + ruban bas plein)
  renderMonoslate: function (d) {
    const ac = d.primaryColor || '#4B4E53';
    const sec = d.secondaryColor || '#9CA3AF';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const oddBg = isDarkBg ? '#1E222B' : '#EAECEF';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div style="padding:0 40px 14px 40px;">
          <div style="border-top:10px solid ${ac};padding-top:22px;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
          </div>
          ${this.renderClientClean(d, headCol, mutedCol, ac)}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
            <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:68px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
            <thead>
              <tr style="background:${ac};color:${acTxt};">
                <th style="padding:10px 6px;text-align:center;font-weight:700;">#</th>
                <th style="padding:10px 10px;text-align:left;font-weight:700;">${(d.colDesc || 'Description').toUpperCase()}</th>
                <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colQty || 'Qté').toUpperCase()}</th>
                <th style="padding:10px 8px;text-align:right;font-weight:700;">${(d.colPrice || 'Prix').toUpperCase()}</th>
                <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                <th style="padding:10px 10px;text-align:right;font-weight:700;">${(d.colTotal || 'Total').toUpperCase()}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: bg, rowOddBg: oddBg, borderCss: 'none', textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
          </table>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 40px 16px 40px;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '275px', rowBg: bg, totalBg: ac, totalTxt: acTxt })
    })}
          </div>
          <div style="height:22px;background:${ac};"></div>
        </div>
      </div>`;
  },

  // 36. CRIMSON CARD (Carte verticale rouge haut-gauche + bicolore rouge/jaune)
  renderCrimsoncard: function (d) {
    const ac = d.primaryColor || '#C81E2B';
    const sec = d.secondaryColor || '#FACC15';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const secTxt = this.isHexDark(sec) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div style="padding:0 38px 14px 38px;">
          <div style="border-top:8px solid ${ac};padding-top:20px;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
          </div>
          ${this.renderClientClean(d, headCol, mutedCol, ac, isDarkBg ? '#291D20' : this.hexToRgba(ac, 0.06))}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
            ${this.tableColgroup()}
            <thead>
              <tr>
                <th style="background:${ac};color:${acTxt};padding:10px 10px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="background:${ac};color:${acTxt};padding:10px 6px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                <th style="background:${sec};color:${secTxt};padding:10px 8px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                <th style="background:${sec};color:${secTxt};padding:10px 6px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="background:${sec};color:${secTxt};padding:10px 10px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: isDarkBg ? '#222631' : '#F3F4F6', borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
          </table>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 38px 14px 38px;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'splitBar', ac, sec, isDark: isDarkBg, width: '275px' })
    })}
          </div>
          <div style="height:22px;background:${ac};clip-path:polygon(52% 0,100% 0,100% 100%,44% 100%);"></div>
        </div>
      </div>`;
  },

  // 37. GREEN WAVE (Vagues vert émeraude en haut-droite et bas-gauche)
  renderGreenwave: function (d) {
    const ac = d.primaryColor || '#22C55E';
    const sec = d.secondaryColor || '#15803D';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#1E293B';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;overflow:hidden;">
        <div>
          <svg viewBox="0 0 800 95" preserveAspectRatio="none" style="position:absolute;top:0;right:0;width:58%;height:88px;pointer-events:none;">
            <path d="M120,0 L800,0 L800,66 C560,92 340,62 120,0 Z" fill="${ac}" opacity="0.88"/>
            <path d="M240,0 L800,0 L800,48 C610,72 420,44 240,0 Z" fill="${sec}" opacity="0.65"/>
          </svg>
          <div style="padding:28px 40px 14px 40px;position:relative;z-index:1;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '28px' })}
            ${this.renderClientClean(d, headCol, mutedCol, ac)}

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
              <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:68px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
              <thead>
                <tr style="background:${ac};color:${acTxt};">
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">N°</th>
                  <th style="padding:10px 10px;text-align:left;font-weight:700;">${(d.colDesc || 'Description').toUpperCase()}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colQty || 'Qté').toUpperCase()}</th>
                  <th style="padding:10px 8px;text-align:right;font-weight:700;">${(d.colPrice || 'Prix').toUpperCase()}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                  <th style="padding:10px 10px;text-align:right;font-weight:700;">${(d.colTotal || 'Total').toUpperCase()}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { showIndex: true, gridBorder: true, isDark: isDarkBg, rowEvenBg: bg, rowOddBg: bg, borderCss: `1px solid ${isDarkBg ? '#334155' : '#CBD5E1'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:auto;position:relative;">
          <div style="padding:0 40px 44px 40px;position:relative;z-index:2;">
            ${this.renderAnchoredFooter(d, {
      ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
      totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '265px', rowBg: bg, totalBg: ac, totalTxt: acTxt })
    })}
          </div>
          <svg viewBox="0 0 800 66" preserveAspectRatio="none" style="position:absolute;left:0;bottom:0;width:62%;height:58px;pointer-events:none;z-index:1;">
            <path d="M0,14 C180,-8 360,24 560,66 L0,66 Z" fill="${ac}" opacity="0.88"/>
            <path d="M0,32 C150,12 310,36 470,66 L0,66 Z" fill="${sec}" opacity="0.65"/>
          </svg>
        </div>
      </div>`;
  },

  // 38. MONO EDITORIAL (Haut clair éditorial + bloc inférieur sombre avec tableau et pilule totale)
  renderMonoeditorial: function (d) {
    const ac = d.primaryColor || '#1C1E21';
    const sec = d.secondaryColor || '#475569';
    const bg = d.bgColor || '#F3F4F6';
    const isDarkBg = this.isHexDark(bg);
    const acDark = this.isHexDark(ac);
    const acTxt = acDark ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#FFFFFF' : '#111827';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const lineCol = isDarkBg ? '#334155' : '#94A3B8';
    const bizName = (d.biz && (d.biz.name || d.biz.owner)) || '';
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';
    const logo = (d.showLogo !== false) ? this.logoHtml(d.biz, 48, 'square', isDarkBg) : '';
    const pos = (d.biz && d.biz.logoPosition) || 'right';
    const docLbl = this.docTitleLabel(d);
    const issueStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div style="padding:28px 38px 18px 38px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;border-top:1px solid ${lineCol};border-bottom:1px solid ${lineCol};padding:14px 0;margin-bottom:16px;gap:16px;">
            <div style="flex:1;">
              ${this.renderClientClean(d, headCol, mutedCol, ac)}
            </div>
            <div style="text-align:right;font-size:12.5px;color:${mutedCol};line-height:1.55;">
              ${d.docNum ? `<div><strong style="color:${headCol};">N° :</strong> ${d.docNum}</div>` : ''}
              ${issueStr ? `<div><strong style="color:${headCol};">Date :</strong> ${issueStr}</div>` : ''}
              ${dueStr ? `<div><strong style="color:${headCol};">Échéance :</strong> ${dueStr}</div>` : ''}
              ${this.docStatusBadge(d)}
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:14px;flex-wrap:wrap;">
            ${pos === 'left' && logo ? `<div>${logo}</div>` : ''}
            <div>
              <div style="font-size:38px;font-weight:900;letter-spacing:-0.03em;color:${headCol};line-height:1;">${docLbl}</div>
              ${(d.showSubject !== false && d.subject && d.subject.trim()) ? `<div style="font-size:13px;font-weight:600;color:${mutedCol};margin-top:6px;">${d.subject.trim()}</div>` : ''}
            </div>
            <div style="display:flex;flex-direction:column;align-items:${pos === 'center' ? 'center' : 'flex-end'};gap:8px;">
              ${pos !== 'left' && logo ? `<div>${logo}</div>` : ''}
              ${bizName ? `<div style="background:${ac};color:${acTxt};padding:8px 18px;border-radius:999px;font-size:12px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;">${bizName}</div>` : ''}
            </div>
          </div>

          ${(d.biz && (d.biz.address || bizPhone || d.biz.email || d.biz.legal)) ? `
            <div style="display:inline-block;border:1px solid ${lineCol};padding:10px 14px;font-size:11.5px;color:${mutedCol};line-height:1.55;margin-top:4px;">
              <strong style="color:${headCol};display:block;margin-bottom:3px;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;">Émetteur</strong>
              ${d.biz.address ? `<div>${d.biz.address}</div>` : ''}
              ${(bizPhone || d.biz.email) ? `<div>${[bizPhone, d.biz.email].filter(Boolean).join(' · ')}</div>` : ''}
              ${d.biz.legal ? `<div>${d.biz.legal}</div>` : ''}
            </div>` : ''}
        </div>

        <div style="margin-top:auto;background:${ac};color:${acTxt};padding:22px 38px 24px 38px;">
          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin-bottom:16px;">
            ${this.tableColgroup()}
            <thead>
              <tr style="border-bottom:1.5px solid ${acDark ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.25)'};color:${acTxt};">
                <th style="padding:9px 8px;text-align:left;font-weight:800;font-size:11px;text-transform:uppercase;">${d.colDesc || 'Description'}</th>
                <th style="padding:9px 6px;text-align:center;font-weight:800;font-size:11px;text-transform:uppercase;">${d.colQty || 'Qté'}</th>
                <th style="padding:9px 8px;text-align:right;font-weight:800;font-size:11px;text-transform:uppercase;">${d.colPrice || 'Prix Unit.'}</th>
                <th style="padding:9px 6px;text-align:center;font-weight:800;font-size:11px;text-transform:uppercase;">${d.colTax || 'TVA'}</th>
                <th style="padding:9px 8px;text-align:right;font-weight:800;font-size:11px;text-transform:uppercase;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { isDark: acDark, rowEvenBg: ac, rowOddBg: ac, borderCss: `1px solid ${acDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)'}`, textColor: acTxt, mutedColor: acDark ? '#CBD5E1' : '#475569', totalColor: acTxt, pad: '9px 8px' })}</tbody>
          </table>

          ${this.renderAnchoredFooter(d, {
            ac: acDark ? '#FFFFFF' : ac,
            sec,
            isDark: acDark,
            headCol: acTxt,
            mutedCol: acDark ? '#CBD5E1' : '#475569',
            textCol: acTxt,
            boxBg: acDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)',
            borderCol: acDark ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.15)',
            thankCol: acTxt,
            totalsHtml: this.renderTotalsCustom(d, { variant: 'pill', ac: acDark ? '#FFFFFF' : sec, sec, isDark: acDark, width: '280px', valueColor: acTxt })
          })}
        </div>
      </div>`;
  },

  // 39. TEAL ROUNDED (Cartes arrondies bleu pétrole + pastille client orange ambre)
  renderTealrounded: function (d) {
    const ac = d.primaryColor || '#0B435B';
    const sec = d.secondaryColor || '#E67E22';
    const bg = d.bgColor || '#F8FAFC';
    const isDarkBg = this.isHexDark(bg);
    const acDark = this.isHexDark(ac);
    const acTxt = acDark ? '#FFFFFF' : '#0F172A';
    const secTxt = this.isHexDark(sec) ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#FFFFFF' : ac;
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const cardBg = isDarkBg ? '#1E222B' : '#FFFFFF';
    const c = d.client || {};
    const cPhone = c.phone ? (this.formatPhoneNumber(c.phone) || c.phone) : '';
    const hasCli = this.hasClientData(d);

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:28px 36px;color:${textCol};position:relative;">
        <div>
          ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}

          ${hasCli ? `
            <div style="background:${ac};color:${acTxt};border-radius:16px;padding:14px 18px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;">
              <div>
                <div style="font-size:10.5px;text-transform:uppercase;letter-spacing:0.06em;opacity:0.8;margin-bottom:5px;">FACTURÉ À</div>
                ${c.name ? `<span style="display:inline-block;background:${sec};color:${secTxt};padding:4px 14px;border-radius:999px;font-size:14px;font-weight:800;">${c.name}</span>` : ''}
                ${c.company ? `<div style="font-size:12.5px;font-weight:600;margin-top:5px;">${c.company}</div>` : ''}
              </div>
              <div style="text-align:right;font-size:12px;line-height:1.5;opacity:0.95;">
                ${c.address ? `<div>${c.address}</div>` : ''}
                ${cPhone ? `<div>${cPhone}</div>` : ''}
                ${c.email ? `<div>${c.email}</div>` : ''}
                ${c.taxId ? `<div>${c.legalFieldName || 'N° Fiscal'} : ${c.taxId}</div>` : ''}
              </div>
            </div>` : ''}

          <div style="background:${cardBg};border-radius:16px;overflow:hidden;border:1px solid ${isDarkBg ? '#2D323F' : '#E2E8F0'};box-shadow:0 4px 16px rgba(15,23,42,0.05);">
            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
              <colgroup><col style="width:38px;"><col style="width:auto;"><col style="width:66px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
              <thead>
                <tr style="background:${ac};color:${acTxt};">
                  <th style="padding:11px 6px;text-align:center;font-weight:700;">N°</th>
                  <th style="padding:11px 10px;text-align:left;font-weight:700;">${(d.colDesc || 'Description').toUpperCase()}</th>
                  <th style="padding:11px 6px;text-align:center;font-weight:700;">${(d.colQty || 'Qté').toUpperCase()}</th>
                  <th style="padding:11px 8px;text-align:right;font-weight:700;">${(d.colPrice || 'Prix').toUpperCase()}</th>
                  <th style="padding:11px 6px;text-align:center;font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                  <th style="padding:11px 10px;text-align:right;font-weight:700;">${(d.colTotal || 'Total').toUpperCase()}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: cardBg, rowOddBg: isDarkBg ? '#222631' : '#F8FAFC', borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#F1F5F9'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        ${this.renderAnchoredFooter(d, {
          ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
          boxBg: cardBg,
          totalsHtml: this.renderTotalsCustom(d, { variant: 'pill', ac, sec, isDark: isDarkBg, width: '275px' })
        })}
      </div>`;
  },

  // 40. PEACH GLOW (Halo corail doux + bloc sombre arrondi en bas)
  renderPeachblur: function (d) {
    const ac = d.primaryColor || '#1F2937';
    const sec = d.secondaryColor || '#F59E6C';
    const bg = d.bgColor || '#FDFCFB';
    const isDarkBg = this.isHexDark(bg);
    const acDark = this.isHexDark(ac);
    const acTxt = acDark ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#FFFFFF' : ac;
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const glowTop = this.hexToRgba(sec, 0.38);
    const glowBot = this.hexToRgba(sec, 0.32);

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:32px 38px;color:${textCol};position:relative;overflow:hidden;">
        <div style="position:absolute;top:-55px;right:-35px;width:240px;height:240px;border-radius:50%;background:radial-gradient(circle,${glowTop} 0%,transparent 72%);pointer-events:none;"></div>
        <div style="position:absolute;bottom:-60px;left:-45px;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,${glowBot} 0%,transparent 72%);pointer-events:none;"></div>

        <div style="position:relative;z-index:2;">
          ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: headCol, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '32px' })}
          ${this.renderClientClean(d, headCol, mutedCol, sec)}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
            ${this.tableColgroup()}
            <thead>
              <tr style="border-top:1.5px solid ${headCol};border-bottom:1.5px solid ${headCol};color:${headCol};">
                <th style="padding:10px 8px;text-align:left;font-weight:800;font-size:11px;text-transform:uppercase;">${d.colDesc || 'Description'}</th>
                <th style="padding:10px 6px;text-align:center;font-weight:800;font-size:11px;text-transform:uppercase;">${d.colQty || 'Qté'}</th>
                <th style="padding:10px 8px;text-align:right;font-weight:800;font-size:11px;text-transform:uppercase;">${d.colPrice || 'Prix Unit.'}</th>
                <th style="padding:10px 6px;text-align:center;font-weight:800;font-size:11px;text-transform:uppercase;">${d.colTax || 'TVA'}</th>
                <th style="padding:10px 8px;text-align:right;font-weight:800;font-size:11px;text-transform:uppercase;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: isDarkBg ? '#1E222B' : '#EAECEF', rowOddBg: 'transparent', borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
          </table>
        </div>

        <div style="margin-top:auto;position:relative;z-index:2;">
          <div style="border-left:5px solid ${ac};background:${isDarkBg ? '#1E222B' : '#FFFFFF'};border-radius:0 18px 18px 0;padding:10px 16px;box-shadow:0 4px 16px rgba(15,23,42,0.06);">
            ${this.renderAnchoredFooter(d, {
              ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
              totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '265px', rowBg: isDarkBg ? '#252A36' : '#F8FAFC', totalBg: ac, totalTxt: acTxt })
            })}
          </div>
        </div>
      </div>`;
  },

  // 41. FOREST MINT (En-tête menthe courbé + lignes sable + base vert forêt)
  renderForestcard: function (d) {
    const ac = d.primaryColor || '#214732';
    const sec = d.secondaryColor || '#5BB381';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acDark = this.isHexDark(ac);
    const acTxt = acDark ? '#FFFFFF' : '#0F172A';
    const secTxt = this.isHexDark(sec) ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#1E293B';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const sandBg = isDarkBg ? '#26231F' : '#EDE0CE';
    const docLbl = this.docTitleLabel(d).toUpperCase();

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:flex-start;">
            <div style="background:${sec};color:${secTxt};padding:18px 42px 18px 36px;border-radius:0 0 48px 0;font-size:28px;font-weight:900;letter-spacing:0.04em;">${docLbl}</div>
            <div style="background:${ac};color:${acTxt};width:78px;height:58px;border-radius:0 0 0 38px;display:flex;align-items:center;justify-content:center;font-size:18px;letter-spacing:4px;opacity:0.95;">&#8226;&#8226;</div>
          </div>

          <div style="padding:18px 36px 14px 36px;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, docLbl: '', titleFontSize: '18px' })}
            ${this.renderClientClean(d, headCol, mutedCol, ac)}

            <div style="border-radius:14px;overflow:hidden;border:1px solid ${isDarkBg ? '#2D323F' : '#DFD3C3'};">
              <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
                <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:66px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
                <thead>
                  <tr style="background:${sec};color:${secTxt};">
                    <th style="padding:10px 6px;text-align:center;font-weight:800;">N°</th>
                    <th style="padding:10px 10px;text-align:left;font-weight:800;">${d.colDesc || 'Description'}</th>
                    <th style="padding:10px 6px;text-align:center;font-weight:800;">${d.colQty || 'Qté'}</th>
                    <th style="padding:10px 8px;text-align:right;font-weight:800;">${d.colPrice || 'Prix'}</th>
                    <th style="padding:10px 6px;text-align:center;font-weight:800;">${d.colTax || 'TVA'}</th>
                    <th style="padding:10px 10px;text-align:right;font-weight:800;">${d.colTotal || 'Total'}</th>
                  </tr>
                </thead>
                <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: sandBg, rowOddBg: sandBg, borderCss: `1px solid ${isDarkBg ? '#334155' : 'rgba(255,255,255,0.65)'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
              </table>
            </div>
          </div>
        </div>

        <div style="margin-top:auto;background:${ac};color:${acTxt};padding:18px 36px 20px 36px;">
          ${this.renderAnchoredFooter(d, {
            ac: acDark ? '#FFFFFF' : ac,
            sec,
            isDark: acDark,
            headCol: acTxt,
            mutedCol: acDark ? '#D1FAE5' : '#475569',
            textCol: acTxt,
            boxBg: acDark ? 'rgba(255,255,255,0.08)' : '#F8FAFC',
            borderCol: acDark ? 'rgba(255,255,255,0.2)' : '#CBD5E1',
            thankCol: acTxt,
            totalsHtml: this.renderTotalsCustom(d, { variant: 'pill', ac: acDark ? '#FFFFFF' : sec, sec, isDark: acDark, width: '275px', valueColor: acTxt })
          })}
        </div>
      </div>`;
  },

  // 42. GEO GOLD (Motif géométrique or + badge ardoise + tableau champagne)
  renderGeoarchitect: function (d) {
    const ac = d.primaryColor || '#1E2229';
    const sec = d.secondaryColor || '#C9AE82';
    const bg = d.bgColor || '#F8F8F7';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const secTxt = this.isHexDark(sec) ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#FFFFFF' : '#0F172A';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const tintRow = isDarkBg ? '#26231C' : this.hexToRgba(sec, 0.2);

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <div style="height:56px;background:repeating-linear-gradient(60deg,${this.hexToRgba(sec, 0.24)} 0 2px,transparent 2px 14px),repeating-linear-gradient(-60deg,${this.hexToRgba(sec, 0.24)} 0 2px,transparent 2px 14px);border-bottom:3px solid ${sec};display:flex;justify-content:space-between;align-items:flex-end;padding:0 36px;">
            <div style="background:${ac};color:${acTxt};padding:10px 20px;font-weight:800;font-size:13px;letter-spacing:0.04em;transform:translateY(10px);">${(d.biz && (d.biz.name || d.biz.owner)) || this.docTitleLabel(d)}</div>
            <div style="background:${sec};color:${secTxt};padding:7px 22px;font-weight:900;font-size:17px;letter-spacing:0.08em;transform:translateY(12px);">${this.docTitleLabel(d).toUpperCase()}</div>
          </div>

          <div style="padding:26px 36px 14px 36px;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, docLbl: '', titleFontSize: '18px' })}
            ${this.renderClientClean(d, headCol, mutedCol, sec)}

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
              <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:66px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
              <thead>
                <tr style="background:${ac};color:${acTxt};">
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">N°</th>
                  <th style="padding:10px 10px;text-align:left;font-weight:700;">${(d.colDesc || 'Description').toUpperCase()}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colQty || 'Qté').toUpperCase()}</th>
                  <th style="padding:10px 8px;text-align:right;font-weight:700;">${(d.colPrice || 'Prix').toUpperCase()}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                  <th style="padding:10px 10px;text-align:right;font-weight:700;">${(d.colTotal || 'Total').toUpperCase()}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: tintRow, rowOddBg: bg, borderCss: `1px solid ${isDarkBg ? '#334155' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 36px 14px 36px;">
            ${this.renderAnchoredFooter(d, {
              ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
              totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac: sec, sec: ac, isDark: isDarkBg, width: '270px', rowBg: bg, totalBg: sec, totalTxt: secTxt })
            })}
          </div>
          <div style="height:10px;background:linear-gradient(90deg,${ac} 0%,${ac} 65%,${sec} 65%,${sec} 100%);"></div>
        </div>
      </div>`;
  },

  // 43. ROYAL FOLDER (Arche violet royal + tableau en pilules + carte dorée)
  renderRoyalarch: function (d) {
    const ac = d.primaryColor || '#3E2873';
    const sec = d.secondaryColor || '#E5C687';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const secTxt = this.isHexDark(sec) ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#FFFFFF' : ac;
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const panelBg = isDarkBg ? '#222631' : '#EAECEF';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <div style="height:26px;background:${ac};border-radius:0 0 24px 24px;"></div>
          <div style="padding:20px 36px 14px 36px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;">
              <div style="flex:1;">
                ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: headCol, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
              </div>
              <div style="background:${sec};color:${secTxt};border-radius:14px;padding:10px 16px;text-align:right;min-width:145px;">
                <div style="font-size:10px;font-weight:800;text-transform:uppercase;opacity:0.8;">${d.lblTotal || 'Total TTC'}</div>
                <div style="font-size:18px;font-weight:900;margin-top:2px;">${this.fmt(d.grandTotal, d.currency)}</div>
              </div>
            </div>

            ${this.renderClientClean(d, headCol, mutedCol, ac)}

            <div style="background:${panelBg};border-radius:16px;padding:14px;">
              <table style="width:100%;border-collapse:separate;border-spacing:0 7px;table-layout:fixed;font-size:12.5px;">
                <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:66px;"><col style="width:108px;"><col style="width:52px;"><col style="width:114px;"></colgroup>
                <thead>
                  <tr>
                    <th style="background:${ac};color:${acTxt};padding:9px 6px;text-align:center;font-weight:700;border-radius:999px 0 0 999px;">N°</th>
                    <th style="background:${ac};color:${acTxt};padding:9px 10px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                    <th style="background:${ac};color:${acTxt};padding:9px 6px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                    <th style="background:${ac};color:${acTxt};padding:9px 8px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                    <th style="background:${ac};color:${acTxt};padding:9px 6px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                    <th style="background:${ac};color:${acTxt};padding:9px 10px;text-align:right;font-weight:700;border-radius:0 999px 999px 0;">${d.colTotal || 'Total'}</th>
                  </tr>
                </thead>
                <tbody>${this.renderRowsCustom(d, { showIndex: true, pill: true, isDark: isDarkBg, rowEvenBg: isDarkBg ? '#181B24' : '#FFFFFF', rowOddBg: isDarkBg ? '#181B24' : '#FFFFFF', borderCss: 'none', textColor: textCol, mutedColor: mutedCol, totalColor: headCol, pad: '8px 8px' })}</tbody>
              </table>
            </div>
          </div>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 36px 16px 36px;">
            ${this.renderAnchoredFooter(d, {
              ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
              boxBg: this.hexToRgba(sec, 0.25),
              totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '275px', rowBg: this.hexToRgba(sec, 0.28), totalBg: sec, totalTxt: secTxt })
            })}
          </div>
          <div style="height:20px;background:${ac};border-radius:20px 20px 0 0;"></div>
        </div>
      </div>`;
  },

  // 44. PLUM EDITORIAL (Colonne gauche anthracite/violette + tableau lilas)
  renderPlumsplit: function (d) {
    const ac = d.primaryColor || '#6D529D';
    const sec = d.secondaryColor || '#2E3036';
    const bg = d.bgColor || '#F4F4F6';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const secDark = this.isHexDark(sec);
    const secTxt = secDark ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#FFFFFF' : '#1E293B';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const lilacBg = isDarkBg ? '#262135' : this.hexToRgba(ac, 0.14);
    const logo = (d.showLogo !== false) ? this.logoHtml(d.biz, 60, 'square', secDark) : '';
    const bizName = (d.biz && (d.biz.name || d.biz.owner)) || '';
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:grid;grid-template-columns:185px 1fr;color:${textCol};position:relative;">
        <div style="background:linear-gradient(180deg,${sec} 0%,${sec} 62%,${ac} 62%,${ac} 100%);color:#FFFFFF;padding:28px 18px;display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            ${logo ? `<div style="margin-bottom:18px;">${logo}</div>` : ''}
            ${bizName ? `<div style="font-size:15px;font-weight:800;line-height:1.25;margin-bottom:8px;">${bizName}</div>` : ''}
            <div style="font-size:11.5px;opacity:0.86;line-height:1.55;">
              ${d.biz && d.biz.address ? `<div>${d.biz.address}</div>` : ''}
              ${bizPhone ? `<div>${bizPhone}</div>` : ''}
              ${d.biz && d.biz.email ? `<div style="word-break:break-all;">${d.biz.email}</div>` : ''}
            </div>
          </div>
          ${(d.biz && d.biz.legal) ? `<div style="font-size:10.5px;opacity:0.85;border-top:1px solid rgba(255,255,255,0.22);padding-top:10px;">${d.biz.legal}</div>` : ''}
        </div>

        <div style="padding:28px 32px;display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px;">
              <div>
                <div style="font-size:34px;font-weight:900;color:${headCol};letter-spacing:-0.02em;line-height:1;">${this.docTitleLabel(d)}.</div>
                ${(d.showSubject !== false && d.subject && d.subject.trim()) ? `<div style="font-size:12.5px;color:${mutedCol};margin-top:4px;">${d.subject.trim()}</div>` : ''}
              </div>
              <div style="text-align:right;font-size:12px;color:${mutedCol};">
                ${d.docNum ? `<div style="font-weight:800;color:${headCol};font-size:14px;">${d.docNum}</div>` : ''}
                ${d.issueDate ? `<div>Date : ${this.formatDocDate(d.issueDate)}</div>` : ''}
                ${d.dueDate ? `<div>Échéance : ${this.formatDocDate(d.dueDate)}</div>` : ''}
                ${this.docStatusBadge(d)}
              </div>
            </div>

            ${this.renderClientClean(d, headCol, mutedCol, ac)}

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px;">
              ${this.tableColgroup()}
              <thead>
                <tr style="background:${ac};color:${acTxt};">
                  <th style="padding:9px 8px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                  <th style="padding:9px 6px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                  <th style="padding:9px 8px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                  <th style="padding:9px 6px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                  <th style="padding:9px 8px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: lilacBg, rowOddBg: lilacBg, borderCss: `1px solid ${isDarkBg ? '#334155' : 'rgba(255,255,255,0.65)'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>

          ${this.renderAnchoredFooter(d, {
            ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
            boxBg: lilacBg,
            totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '255px', rowBg: lilacBg, totalBg: ac, totalTxt: acTxt })
          })}
        </div>
      </div>`;
  },

  // 45. BAUHAUS NAVY (Tuiles géométriques marine + bloc bas plein)
  renderBauhausblue: function (d) {
    const ac = d.primaryColor || '#3B4677';
    const sec = d.secondaryColor || '#64748B';
    const bg = d.bgColor || '#F8F9FA';
    const isDarkBg = this.isHexDark(bg);
    const acDark = this.isHexDark(ac);
    const acTxt = acDark ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#FFFFFF' : '#111827';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const c = d.client || {};
    const cPhone = c.phone ? (this.formatPhoneNumber(c.phone) || c.phone) : '';
    const hasCli = this.hasClientData(d);

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;overflow:hidden;">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:flex-start;">
            <div style="display:grid;grid-template-columns:28px 28px;grid-template-rows:28px 28px;">
              <div style="background:${ac};"></div>
              <div style="background:${this.hexToRgba(ac, 0.45)};border-radius:0 0 28px 0;"></div>
              <div style="background:${this.hexToRgba(ac, 0.7)};border-radius:28px 0 0 0;"></div>
              <div style="background:${ac};"></div>
            </div>
            <div style="flex:1;padding:24px 36px 8px 20px;">
              ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: headCol, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '34px' })}
            </div>
          </div>

          <div style="padding:4px 36px 14px 36px;">
            ${hasCli ? `
              <div style="margin-bottom:16px;">
                <div style="font-size:11px;font-weight:700;color:${mutedCol};text-transform:uppercase;margin-bottom:4px;">FACTURÉ À</div>
                ${c.name ? `<div style="display:inline-block;background:${ac};color:${acTxt};padding:5px 16px;font-size:15px;font-weight:800;margin-bottom:5px;">${c.name}</div>` : ''}
                <div style="font-size:12.5px;color:${mutedCol};line-height:1.45;">
                  ${[c.company, c.address, cPhone, c.email, c.taxId].filter(Boolean).join(' · ')}
                </div>
              </div>` : ''}

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
              ${this.tableColgroup()}
              <thead>
                <tr style="background:${ac};color:${acTxt};">
                  <th style="padding:10px 10px;text-align:left;font-weight:700;">${(d.colDesc || 'Description').toUpperCase()}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colQty || 'Qté').toUpperCase()}</th>
                  <th style="padding:10px 8px;text-align:right;font-weight:700;">${(d.colPrice || 'Prix').toUpperCase()}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                  <th style="padding:10px 10px;text-align:right;font-weight:700;">${(d.colTotal || 'Total').toUpperCase()}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: isDarkBg ? '#222631' : '#EAECEF', borderCss: `1px solid ${isDarkBg ? '#334155' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 36px 14px 36px;display:flex;justify-content:flex-end;">
            ${this.renderTotalsCustom(d, { variant: 'flat', ac, sec, isDark: isDarkBg, width: '265px', totalColor: headCol })}
          </div>
          <div style="background:${ac};color:${acTxt};padding:18px 36px 20px 36px;">
            ${this.renderAnchoredFooter(d, {
              ac: acDark ? '#FFFFFF' : ac,
              sec,
              isDark: acDark,
              headCol: acTxt,
              mutedCol: acDark ? '#E2E8F0' : '#475569',
              textCol: acTxt,
              boxBg: acDark ? 'rgba(255,255,255,0.08)' : '#FFFFFF',
              borderCol: acDark ? 'rgba(255,255,255,0.22)' : '#CBD5E1',
              thankCol: acTxt,
              totalsHtml: '<div></div>'
            })}
          </div>
        </div>
      </div>`;
  },

  // 46. EMBER NOIR (En-tête noir profond + cartes orange vif)
  renderEmbernoir: function (d) {
    const ac = d.primaryColor || '#E57330';
    const sec = d.secondaryColor || '#0B0B0D';
    const bg = d.bgColor || '#F9FAFB';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const secDark = this.isHexDark(sec);
    const secTxt = secDark ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#FFFFFF' : '#111827';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <div style="background:${sec};color:${secTxt};padding:26px 38px 24px 38px;border-bottom:6px solid ${ac};">
            ${this.renderCornerHeader(d, { ac, titleColor: secTxt, docTitleColor: ac, mutedColor: secDark ? '#CBD5E1' : '#475569', darkLogo: secDark, titleFontSize: '34px' })}
          </div>

          <div style="padding:18px 38px 14px 38px;">
            ${this.renderClientClean(d, headCol, mutedCol, ac, isDarkBg ? '#261D17' : this.hexToRgba(ac, 0.1))}

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
              ${this.tableColgroup()}
              <thead>
                <tr>
                  <th style="background:${sec};color:${secTxt};padding:10px 12px;text-align:left;font-weight:700;border-radius:999px 0 0 999px;">${(d.colDesc || 'Description').toUpperCase()}</th>
                  <th style="background:${sec};color:${secTxt};padding:10px 6px;text-align:center;font-weight:700;">${(d.colQty || 'Qté').toUpperCase()}</th>
                  <th style="background:${sec};color:${secTxt};padding:10px 8px;text-align:right;font-weight:700;">${(d.colPrice || 'Prix').toUpperCase()}</th>
                  <th style="background:${sec};color:${secTxt};padding:10px 6px;text-align:center;font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                  <th style="background:${sec};color:${secTxt};padding:10px 12px;text-align:right;font-weight:700;border-radius:0 999px 999px 0;">${(d.colTotal || 'Total').toUpperCase()}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: isDarkBg ? '#222631' : '#EAECEF', borderCss: `1px solid ${isDarkBg ? '#334155' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 38px 14px 38px;">
            ${this.renderAnchoredFooter(d, {
              ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
              totalsHtml: this.renderTotalsCustom(d, { variant: 'pill', ac, sec, isDark: isDarkBg, width: '275px' })
            })}
          </div>
          <div style="height:24px;background:linear-gradient(125deg,${ac} 0%,${ac} 22%,${sec} 22%,${sec} 100%);"></div>
        </div>
      </div>`;
  },

  // 47. SAND CORAL (Papier crème + bandeau corail arrondi + cartes duales)
  renderSandcoral: function (d) {
    const ac = d.primaryColor || '#EB7856';
    const sec = d.secondaryColor || '#141519';
    const bg = d.bgColor || '#F9F4DF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const secDark = this.isHexDark(sec);
    const secTxt = secDark ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#FFFFFF' : '#111827';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const mutedCol = isDarkBg ? '#94A3B8' : '#475569';
    const c = d.client || {};
    const cPhone = c.phone ? (this.formatPhoneNumber(c.phone) || c.phone) : '';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <div style="background:${sec};color:${secTxt};padding:24px 36px 34px 36px;">
            ${this.renderCornerHeader(d, { ac, titleColor: secTxt, docTitleColor: secTxt, mutedColor: secDark ? '#CBD5E1' : '#475569', darkLogo: secDark, titleFontSize: '32px' })}
          </div>

          <div style="margin:-18px 36px 16px 36px;background:${ac};color:${acTxt};border-radius:16px;padding:14px 20px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;box-shadow:0 6px 16px rgba(15,23,42,0.08);">
            <div>
              ${this.hasClientData(d) ? `
                <div style="font-size:10.5px;font-weight:800;text-transform:uppercase;opacity:0.85;">FACTURÉ À</div>
                ${c.name ? `<div style="font-size:16px;font-weight:800;">${c.name}</div>` : ''}
                <div style="font-size:12px;opacity:0.9;">${[c.company, c.address, cPhone, c.email].filter(Boolean).join(' · ')}</div>` : `<div style="font-weight:800;font-size:15px;">${this.docTitleLabel(d)}</div>`}
            </div>
            <div style="background:#F6D354;color:#111827;padding:7px 16px;border-radius:999px;font-size:16px;font-weight:900;">${this.fmt(d.grandTotal, d.currency)}</div>
          </div>

          <div style="padding:0 36px 12px 36px;">
            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
              ${this.tableColgroup()}
              <thead>
                <tr>
                  <th style="background:${sec};color:${secTxt};padding:9px 12px;text-align:left;font-weight:700;border-radius:999px 0 0 999px;">${(d.colDesc || 'Description').toUpperCase()}</th>
                  <th style="background:${sec};color:${secTxt};padding:9px 6px;text-align:center;font-weight:700;">${(d.colQty || 'Qté').toUpperCase()}</th>
                  <th style="background:${sec};color:${secTxt};padding:9px 8px;text-align:right;font-weight:700;">${(d.colPrice || 'Prix').toUpperCase()}</th>
                  <th style="background:${sec};color:${secTxt};padding:9px 6px;text-align:center;font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                  <th style="background:${sec};color:${secTxt};padding:9px 12px;text-align:right;font-weight:700;border-radius:0 999px 999px 0;">${(d.colTotal || 'Total').toUpperCase()}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: isDarkBg ? '#26241E' : '#EFE7C8', borderCss: `1px solid ${isDarkBg ? '#334155' : 'rgba(15,23,42,0.08)'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="padding:0 36px 24px 36px;">
          ${this.renderAnchoredFooter(d, {
            ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
            boxBg: this.hexToRgba(ac, 0.16),
            totalsHtml: this.renderTotalsCustom(d, { variant: 'pill', ac: sec, sec: ac, isDark: isDarkBg, width: '270px' })
          })}
        </div>
      </div>`;
  },

  // 48. VINTAGE KRAFT (Style papier kraft rétro + bandeaux sombres classiques)
  renderVintagesepia: function (d) {
    const ac = d.primaryColor || '#2B2825';
    const sec = d.secondaryColor || '#8C6D46';
    const bg = d.bgColor || '#DFC7A7';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#F5EDE0' : ac;
    const textCol = isDarkBg ? '#E2D7C5' : '#2B2825';
    const mutedCol = isDarkBg ? '#C2B39B' : '#574C3D';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Georgia,'Times New Roman',serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:30px 38px;color:${textCol};position:relative;">
        <div>
          <div style="border-top:2px solid ${ac};border-bottom:1px solid ${ac};padding:14px 0 4px 0;margin-bottom:14px;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: headCol, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
          </div>

          ${this.renderClientClean(d, headCol, mutedCol, sec, isDarkBg ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.35)', ac)}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
            <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:66px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
            <thead>
              <tr style="background:${ac};color:${acTxt};">
                <th style="padding:9px 6px;text-align:center;font-weight:700;">N°</th>
                <th style="padding:9px 10px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="padding:9px 6px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                <th style="padding:9px 8px;text-align:right;font-weight:700;">${d.colPrice || 'Prix Unit.'}</th>
                <th style="padding:9px 6px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="padding:9px 10px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: 'transparent', rowOddBg: isDarkBg ? 'rgba(255,255,255,0.04)' : 'rgba(43,40,37,0.05)', borderCss: `1px solid ${this.hexToRgba(ac, 0.3)}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
          </table>
        </div>

        ${this.renderAnchoredFooter(d, {
          ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
          boxBg: isDarkBg ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.35)',
          borderCol: ac,
          totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '270px', rowBg: isDarkBg ? '#2B2825' : 'rgba(255,255,255,0.45)', totalBg: ac, totalTxt: acTxt })
        })}
      </div>`;
  },

  // 49. AQUA GRID (Cadre bleu cyan biseauté + grille complète structurée)
  renderAquagrid: function (d) {
    const ac = d.primaryColor || '#0881A3';
    const sec = d.secondaryColor || '#00A8CC';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#FFFFFF' : ac;
    const textCol = isDarkBg ? '#E2E8F0' : '#1E293B';
    const mutedCol = isDarkBg ? '#94A3B8' : '#475569';
    const gridBdr = isDarkBg ? '#334155' : this.hexToRgba(ac, 0.35);
    const cellTint = isDarkBg ? '#1D2935' : this.hexToRgba(sec, 0.1);

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <div style="height:24px;background:linear-gradient(90deg,${ac} 0%,${sec} 100%);clip-path:polygon(0 0,100% 0,100% 100%,88% 45%,12% 45%,0 100%);margin-bottom:8px;"></div>
          <div style="padding:8px 36px 14px 36px;">
            ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: ac, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
            ${this.renderClientClean(d, headCol, mutedCol, ac, cellTint, gridBdr)}

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
              <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:66px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
              <thead>
                <tr style="background:${ac};color:${acTxt};">
                  <th style="padding:9px 6px;text-align:center;border:1px solid ${ac};font-weight:700;">N°</th>
                  <th style="padding:9px 10px;text-align:left;border:1px solid ${ac};font-weight:700;">${(d.colDesc || 'Description').toUpperCase()}</th>
                  <th style="padding:9px 6px;text-align:center;border:1px solid ${ac};font-weight:700;">${(d.colQty || 'Qté').toUpperCase()}</th>
                  <th style="padding:9px 8px;text-align:right;border:1px solid ${ac};font-weight:700;">${(d.colPrice || 'Prix').toUpperCase()}</th>
                  <th style="padding:9px 6px;text-align:center;border:1px solid ${ac};font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                  <th style="padding:9px 10px;text-align:right;border:1px solid ${ac};font-weight:700;">${(d.colTotal || 'Total').toUpperCase()}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { showIndex: true, gridBorder: true, isDark: isDarkBg, rowEvenBg: cellTint, rowOddBg: bg, borderCss: `1px solid ${gridBdr}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 36px 14px 36px;">
            ${this.renderAnchoredFooter(d, {
              ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
              boxBg: cellTint, borderCol: gridBdr,
              totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '275px', rowBg: cellTint, totalBg: ac, totalTxt: acTxt })
            })}
          </div>
          <div style="height:22px;background:linear-gradient(90deg,${sec} 0%,${ac} 100%);clip-path:polygon(14% 0,86% 0,100% 100%,0 100%);"></div>
        </div>
      </div>`;
  },

  // 50. JADE WEDGE (Diagonale verte émeraude + bandeau bas plein)
  renderJadewedge: function (d) {
    const ac = d.primaryColor || '#047857';
    const sec = d.secondaryColor || '#10B981';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acDark = this.isHexDark(ac);
    const acTxt = acDark ? '#FFFFFF' : '#0F172A';
    const secTxt = this.isHexDark(sec) ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#FFFFFF' : ac;
    const textCol = isDarkBg ? '#E2E8F0' : '#1E293B';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const rowTint = isDarkBg ? '#182A24' : this.hexToRgba(sec, 0.12);

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div>
          <div style="background:linear-gradient(115deg,${ac} 0%,${ac} 36%,${sec} 36%,${sec} 100%);color:${secTxt};padding:22px 38px;">
            ${this.renderCornerHeader(d, { ac, titleColor: secTxt, docTitleColor: secTxt, mutedColor: this.isHexDark(sec) ? 'rgba(255,255,255,0.85)' : '#1E293B', darkLogo: this.isHexDark(sec), titleFontSize: '30px' })}
          </div>

          <div style="padding:18px 38px 14px 38px;">
            ${this.renderClientClean(d, headCol, mutedCol, ac)}

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
              <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:66px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
              <thead>
                <tr style="background:${ac};color:${acTxt};">
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">N°</th>
                  <th style="padding:10px 10px;text-align:left;font-weight:700;">${(d.colDesc || 'Description').toUpperCase()}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colQty || 'Qté').toUpperCase()}</th>
                  <th style="padding:10px 8px;text-align:right;font-weight:700;">${(d.colPrice || 'Prix').toUpperCase()}</th>
                  <th style="padding:10px 6px;text-align:center;font-weight:700;">${(d.colTax || 'TVA').toUpperCase()}</th>
                  <th style="padding:10px 10px;text-align:right;font-weight:700;">${(d.colTotal || 'Total').toUpperCase()}</th>
                </tr>
              </thead>
              <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: rowTint, rowOddBg: bg, borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 38px 14px 38px;">
            ${this.renderAnchoredFooter(d, {
              ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
              totalsHtml: this.renderTotalsCustom(d, { variant: 'filledBox', ac, sec, isDark: isDarkBg, width: '275px', rowBg: rowTint, totalBg: ac, totalTxt: acTxt })
            })}
          </div>
          <div style="height:22px;background:${ac};"></div>
        </div>
      </div>`;
  },

  // 51. FLAME RED (Carte rouge latérale + tableau bicolore rouge/or)
  renderFlamecard: function (d) {
    const ac = d.primaryColor || '#C61D23';
    const sec = d.secondaryColor || '#FBBF24';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acDark = this.isHexDark(ac);
    const acTxt = acDark ? '#FFFFFF' : '#0F172A';
    const secTxt = this.isHexDark(sec) ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#FFFFFF' : '#111827';
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';
    const logo = (d.showLogo !== false) ? this.logoHtml(d.biz, 56, 'square', acDark) : '';
    const bizName = (d.biz && (d.biz.name || d.biz.owner)) || '';
    const bizPhone = d.biz && d.biz.phone ? (this.formatPhoneNumber(d.biz.phone) || d.biz.phone) : '';
    const c = d.client || {};
    const cPhone = c.phone ? (this.formatPhoneNumber(c.phone) || c.phone) : '';
    const issueStr = d.issueDateFormatted || this.formatDocDate(d.issueDate);
    const dueStr = d.dueDateFormatted || (d.dueDate ? this.formatDocDate(d.dueDate) : '');

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div style="padding:0 36px 14px 36px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:24px;margin-bottom:18px;">
            <div style="background:${ac};color:${acTxt};padding:22px 20px;border-radius:0 0 16px 16px;min-width:225px;max-width:270px;">
              ${logo ? `<div style="margin-bottom:10px;">${logo}</div>` : ''}
              ${bizName ? `<div style="font-size:15px;font-weight:800;margin-bottom:6px;">${bizName}</div>` : ''}
              <div style="font-size:11.5px;opacity:0.9;line-height:1.45;margin-bottom:${this.hasClientData(d) ? '12px' : '0'};">
                ${d.biz && d.biz.address ? `<div>${d.biz.address}</div>` : ''}
                ${bizPhone ? `<div>${bizPhone}</div>` : ''}
                ${d.biz && d.biz.email ? `<div>${d.biz.email}</div>` : ''}
              </div>
              ${this.hasClientData(d) ? `
                <div style="border-top:1px solid rgba(255,255,255,0.28);padding-top:10px;">
                  <div style="font-size:10px;text-transform:uppercase;opacity:0.85;">FACTURÉ À</div>
                  ${c.name ? `<div style="font-size:14px;font-weight:800;margin-top:2px;">${c.name}</div>` : ''}
                  <div style="font-size:11.5px;opacity:0.9;">${[c.company, c.address, cPhone, c.email].filter(Boolean).join(' · ')}</div>
                </div>` : ''}
            </div>

            <div style="flex:1;padding-top:24px;text-align:right;">
              <div style="font-size:32px;font-weight:900;color:${ac};letter-spacing:0.04em;line-height:1;">${this.docTitleLabel(d).toUpperCase()}</div>
              <div style="margin-top:10px;font-size:12.5px;color:${mutedCol};line-height:1.6;">
                ${d.docNum ? `<div><strong style="color:${headCol};">${d.docNum}</strong></div>` : ''}
                ${issueStr ? `<div>Date : <strong style="color:${headCol};">${issueStr}</strong></div>` : ''}
                ${dueStr ? `<div>Échéance : <strong style="color:${headCol};">${dueStr}</strong></div>` : ''}
              </div>
              ${this.docStatusBadge(d)}
              <div style="margin-top:14px;display:inline-block;border-bottom:2px solid ${ac};padding-bottom:4px;">
                <div style="font-size:10.5px;color:${mutedCol};font-weight:700;text-transform:uppercase;">${d.lblTotal || 'Total TTC'}</div>
                <div style="font-size:21px;font-weight:900;color:${headCol};">${this.fmt(d.grandTotal, d.currency)}</div>
              </div>
            </div>
          </div>

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
            ${this.tableColgroup()}
            <thead>
              <tr>
                <th style="background:${ac};color:${acTxt};padding:10px 10px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="background:${ac};color:${acTxt};padding:10px 6px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                <th style="background:${sec};color:${secTxt};padding:10px 8px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                <th style="background:${sec};color:${secTxt};padding:10px 6px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="background:${sec};color:${secTxt};padding:10px 10px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { isDark: isDarkBg, rowEvenBg: bg, rowOddBg: isDarkBg ? '#222631' : '#F3F4F6', borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
          </table>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 36px 14px 36px;">
            ${this.renderAnchoredFooter(d, {
              ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
              totalsHtml: this.renderTotalsCustom(d, { variant: 'splitBar', ac: sec, sec: ac, isDark: isDarkBg, width: '275px' })
            })}
          </div>
          <div style="height:22px;background:linear-gradient(120deg,transparent 0%,transparent 48%,${sec} 48%,${sec} 51%,${ac} 51%,${ac} 100%);"></div>
        </div>
      </div>`;
  },

  // 52. CHAMPAGNE SLATE (Luxe or champagne & anthracite à pied biseauté)
  renderChampagneslate: function (d) {
    const ac = d.primaryColor || '#C29B61';
    const sec = d.secondaryColor || '#2D2E32';
    const bg = d.bgColor || '#FFFFFF';
    const isDarkBg = this.isHexDark(bg);
    const acTxt = this.isHexDark(ac) ? '#FFFFFF' : '#0F172A';
    const secDark = this.isHexDark(sec);
    const secTxt = secDark ? '#FFFFFF' : '#0F172A';
    const headCol = isDarkBg ? '#FFFFFF' : sec;
    const textCol = isDarkBg ? '#E2E8F0' : '#334155';
    const mutedCol = isDarkBg ? '#94A3B8' : '#64748B';

    return `
      <div class="kivo-invoice-sheet" style="background:${bg};font-family:Inter,Arial,sans-serif;height:100%;min-height:100%;width:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:${textCol};position:relative;">
        <div style="padding:32px 40px 14px 40px;">
          ${this.renderCornerHeader(d, { ac, titleColor: headCol, docTitleColor: headCol, mutedColor: mutedCol, darkLogo: isDarkBg, titleFontSize: '30px' })}
          <div style="width:68px;height:3px;background:${ac};margin:-10px 0 18px 0;"></div>
          ${this.renderClientClean(d, headCol, mutedCol, ac)}

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;">
            <colgroup><col style="width:36px;"><col style="width:auto;"><col style="width:68px;"><col style="width:110px;"><col style="width:54px;"><col style="width:116px;"></colgroup>
            <thead>
              <tr>
                <th style="background:${ac};color:${acTxt};padding:10px 6px;text-align:center;font-weight:700;">N°</th>
                <th style="background:${sec};color:${secTxt};padding:10px 10px;text-align:left;font-weight:700;">${d.colDesc || 'Description'}</th>
                <th style="background:${sec};color:${secTxt};padding:10px 6px;text-align:center;font-weight:700;">${d.colQty || 'Qté'}</th>
                <th style="background:${sec};color:${secTxt};padding:10px 8px;text-align:right;font-weight:700;">${d.colPrice || 'Prix'}</th>
                <th style="background:${sec};color:${secTxt};padding:10px 6px;text-align:center;font-weight:700;">${d.colTax || 'TVA'}</th>
                <th style="background:${sec};color:${secTxt};padding:10px 10px;text-align:right;font-weight:700;">${d.colTotal || 'Total'}</th>
              </tr>
            </thead>
            <tbody>${this.renderRowsCustom(d, { showIndex: true, isDark: isDarkBg, rowEvenBg: bg, rowOddBg: isDarkBg ? '#222631' : '#F3F4F6', borderCss: `1px solid ${isDarkBg ? '#2D323F' : '#E2E8F0'}`, textColor: textCol, mutedColor: mutedCol, totalColor: headCol })}</tbody>
          </table>
        </div>

        <div style="margin-top:auto;">
          <div style="padding:0 40px 16px 40px;">
            ${this.renderAnchoredFooter(d, {
              ac, sec, isDark: isDarkBg, headCol, mutedCol, textCol,
              totalsHtml: this.renderTotalsCustom(d, { variant: 'splitBar', ac: sec, sec: ac, isDark: isDarkBg, width: '275px' })
            })}
          </div>
          <div style="height:26px;background:linear-gradient(125deg,${sec} 0%,${sec} 66%,${ac} 66%,${ac} 100%);"></div>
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
      case 'minimalist': html = this.renderMinimalist(d); break;
      case 'corporate': html = this.renderCorporate(d); break;
      case 'elegant': html = this.renderElegant(d); break;
      case 'modern': html = this.renderModern(d); break;
      case 'clean': html = this.renderClean(d); break;
      case 'editorial': html = this.renderEditorial(d); break;
      case 'premium': html = this.renderPremium(d); break;
      case 'strategy': html = this.renderStrategy(d); break;
      case 'ribbon': html = this.renderRibbon(d); break;
      case 'ledger': html = this.renderLedger(d); break;
      case 'prism': html = this.renderPrism(d); break;
      case 'horizon': html = this.renderHorizon(d); break;
      case 'violet': html = this.renderViolet(d); break;
      case 'cobalt': html = this.renderCobalt(d); break;
      case 'sage': html = this.renderSage(d); break;
      case 'mint': html = this.renderMint(d); break;
      case 'amber': html = this.renderAmber(d); break;
      case 'terracotta': html = this.renderTerracotta(d); break;
      case 'olive': html = this.renderOlive(d); break;
      case 'ocean': html = this.renderOcean(d); break;
      case 'amberline': html = this.renderAmberline(d); break;
      case 'emeraldframe': html = this.renderEmeraldframe(d); break;
      case 'skyblue': html = this.renderSkyblue(d); break;
      case 'noirslant': html = this.renderNoirslant(d); break;
      case 'azurearrow': html = this.renderAzurearrow(d); break;
      case 'tealcurve': html = this.renderTealcurve(d); break;
      case 'cobaltarc': html = this.renderCobaltarc(d); break;
      case 'skysplit': html = this.renderSkysplit(d); break;
      case 'indigoedge': html = this.renderIndigoedge(d); break;
      case 'studiosplit': html = this.renderStudiosplit(d); break;
      case 'amberdots': html = this.renderAmberdots(d); break;
      case 'flamecorner': html = this.renderFlamecorner(d); break;
      case 'cobaltbanner': html = this.renderCobaltbanner(d); break;
      case 'execnotch':    html = this.renderExecnotch(d); break;
      case 'monoslate':    html = this.renderMonoslate(d); break;
      case 'crimsoncard':  html = this.renderCrimsoncard(d); break;
      case 'greenwave':    html = this.renderGreenwave(d); break;
      case 'monoeditorial':  html = this.renderMonoeditorial(d); break;
      case 'tealrounded':    html = this.renderTealrounded(d); break;
      case 'peachblur':      html = this.renderPeachblur(d); break;
      case 'forestcard':     html = this.renderForestcard(d); break;
      case 'geoarchitect':   html = this.renderGeoarchitect(d); break;
      case 'royalarch':      html = this.renderRoyalarch(d); break;
      case 'plumsplit':      html = this.renderPlumsplit(d); break;
      case 'bauhausblue':    html = this.renderBauhausblue(d); break;
      case 'embernoir':      html = this.renderEmbernoir(d); break;
      case 'sandcoral':      html = this.renderSandcoral(d); break;
      case 'vintagesepia':   html = this.renderVintagesepia(d); break;
      case 'aquagrid':       html = this.renderAquagrid(d); break;
      case 'jadewedge':      html = this.renderJadewedge(d); break;
      case 'flamecard':      html = this.renderFlamecard(d); break;
      case 'champagneslate': html = this.renderChampagneslate(d); break;
      default:             html = this.renderMinimalist(d); break;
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

