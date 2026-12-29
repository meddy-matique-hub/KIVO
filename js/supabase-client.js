/**
 * KIVO MATIQUE — Supabase Database Client (Official SDK)
 * Project: KIVO MATIQUE (fzdtdfymvhydtoyqpdxd)
 *
 * FIX: 'const supabase' was conflicting with window.supabase from CDN on re-load.
 * Renamed internal variable to _kivoClient and wrapped in a guard to prevent
 * double-initialization (KivoDb is not defined / already declared errors).
 */

// Guard: if already initialized (e.g. script loaded twice), skip entirely
if (window.KivoDb) {
  console.warn('[KivoDb] Already initialized — skipping duplicate load.');
} else {

  const SUPABASE_URL = 'https://fzdtdfymvhydtoyqpdxd.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ6ZHRkZnltdmh5ZHRveXFwZHhkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYzNjAyMTcsImV4cCI6MjEwMTkzNjIxN30.WK4pbZ1HYq5QDFasw3P3gKPz4KfMObGTfb721s5spdQ';

  // Named _kivoClient to avoid name collision with window.supabase exposed by the CDN.
  // Using 'const supabase' at the top level of a script would throw
  // "Identifier 'supabase' has already been declared" if the script runs twice.
  const _kivoClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  window.KivoDb = {
    // Expose the client for auth operations (KivoAuth.signIn, etc.)
    supabase: _kivoClient,

    // Espace de travail actif : null = espace personnel, sinon id du
    // propriétaire (un membre d'équipe lit/écrit dans l'espace de l'entreprise).
    workspaceOwnerId: null,

    /**
     * Identifiant de l'espace de travail pour les données métier.
     */
    dataScopeId: function () {
      return this.workspaceOwnerId || (window.KivoAuth && window.KivoAuth.user ? window.KivoAuth.user.id : null);
    },

    // ─── Generic CRUD ──────────────────────────────────────────────────

    select: async function (table, match = {}) {
      try {
        const { data, error } = await _kivoClient.from(table).select('*').match(match);
        if (error) throw error;
        return data;
      } catch (e) {
        console.error(`[KivoDb] select(${table}) error:`, e);
        return null;
      }
    },

    insert: async function (table, data) {
      try {
        const scopeId = this.dataScopeId();
        if (scopeId) {
          if (Array.isArray(data)) {
            data = data.map(d => ({ ...d, user_id: scopeId }));
          } else {
            data.user_id = scopeId;
          }
        }
        const { data: inserted, error } = await _kivoClient.from(table).insert(data).select();
        if (error) throw error;
        return inserted;
      } catch (e) {
        console.error(`[KivoDb] insert(${table}) error:`, e);
        return null;
      }
    },

    upsert: async function (table, data) {
      try {
        const scopeId = this.dataScopeId();
        if (scopeId) {
          if (Array.isArray(data)) {
            data = data.map(d => ({ ...d, user_id: scopeId }));
          } else {
            data.user_id = scopeId;
          }
        }
        const { data: upserted, error } = await _kivoClient.from(table).upsert(data).select();
        if (error) throw error;
        return upserted;
      } catch (e) {
        console.error(`[KivoDb] upsert(${table}) error:`, e);
        return null;
      }
    },

    update: async function (table, data, match) {
      try {
        const isMember = (this.workspaceOwnerId && window.KivoAuth?.user && this.workspaceOwnerId !== window.KivoAuth.user.id)
          || (window.KivoApp && typeof window.KivoApp.isTeamMember === 'function' && window.KivoApp.isTeamMember());
        if (table === 'business_settings' && isMember) {
          console.warn('[KivoDb] update(business_settings) bloqué pour un collaborateur.');
          return null;
        }
        const { data: updated, error } = await _kivoClient.from(table).update(data).match(match).select();
        if (error) throw error;
        return updated;
      } catch (e) {
        console.error(`[KivoDb] update(${table}) error:`, e);
        return null;
      }
    },

    delete: async function (table, match) {
      try {
        const isMember = (this.workspaceOwnerId && window.KivoAuth?.user && this.workspaceOwnerId !== window.KivoAuth.user.id)
          || (window.KivoApp && typeof window.KivoApp.isTeamMember === 'function' && window.KivoApp.isTeamMember());
        if ((table === 'documents' || table === 'business_settings' || table === 'team_members') && isMember) {
          console.warn(`[KivoDb] delete(${table}) bloqué pour un collaborateur.`);
          return false;
        }
        const { error } = await _kivoClient.from(table).delete().match(match);
        if (error) throw error;
        return true;
      } catch (e) {
        console.error(`[KivoDb] delete(${table}) error:`, e);
        return false;
      }
    },

    // ─── Domain-specific helpers ───────────────────────────────────────

    loadAll: async function () {
      console.log('[KivoDb] Loading all data from Supabase...');
      // Get current authenticated user to enforce strict isolation
      let user = window.KivoAuth?.user || null;
      if (!user) {
        try {
          const { data: userData } = await _kivoClient.auth.getUser();
          user = userData?.user || null;
        } catch (_) {}
      }
      if (!user) {
        console.warn('[KivoDb] loadAll: No authenticated user. Returning empty datasets.');
        return {
          settings:   [],
          clients:    [],
          catalog:    [],
          documents:  [],
          activities: []
        };
      }

      // Un membre d'équipe travaille dans l'espace du propriétaire.
      const scopeId = this.workspaceOwnerId || user.id;

      // Parallel execution with 10s safety timeout (guarantees boot never hangs)
      try {
        const fetchAllPromise = Promise.all([
          _kivoClient.from('business_settings').select('*').eq('user_id', scopeId).order('created_at', { ascending: false }).limit(1),
          _kivoClient.from('clients').select('*').eq('user_id', scopeId).order('created_at', { ascending: false }),
          _kivoClient.from('catalog').select('*').eq('user_id', scopeId).order('created_at', { ascending: true }),
          _kivoClient.from('documents').select('*').eq('user_id', scopeId).order('created_at', { ascending: false }),
          _kivoClient.from('activities').select('*').eq('user_id', scopeId).order('created_at', { ascending: false }).limit(50)
        ]);

        const [
          settingsRes,
          clientsRes,
          catalogRes,
          documentsRes,
          activitiesRes
        ] = await Promise.race([
          fetchAllPromise,
          new Promise((_, reject) => setTimeout(() => reject(new Error('KivoDb loadAll timeout (10s)')), 10000))
        ]);

        if (settingsRes.error) console.error('[KivoDb] settings error:', settingsRes.error);
        if (clientsRes.error) console.error('[KivoDb] clients error:', clientsRes.error);
        if (catalogRes.error) console.error('[KivoDb] catalog error:', catalogRes.error);
        if (documentsRes.error) console.error('[KivoDb] documents error:', documentsRes.error);

        const hasLoadErr = !!(settingsRes.error && !settingsRes.data);
        return {
          _loadError: hasLoadErr,
          settings:   settingsRes.data   || [],
          clients:    clientsRes.data    || [],
          catalog:    catalogRes.data    || [],
          documents:  documentsRes.data  || [],
          activities: activitiesRes.data || []
        };
      } catch (e) {
        console.error('[KivoDb] loadAll parallel fetch error:', e);
        return {
          _loadError: true,
          settings:   [],
          clients:    [],
          catalog:    [],
          documents:  [],
          activities: []
        };
      }
    },

    saveDocument: async function (doc) {
      let user = window.KivoAuth?.user || null;
      if (!user) {
        try {
          const { data: userData } = await _kivoClient.auth.getUser();
          user = userData?.user || null;
        } catch (_) {}
      }
      if (!user) throw new Error("Utilisateur non authentifié.");

      // Package lines and metadata cleanly in items JSON
      let rawLines = doc.items;
      if (typeof rawLines === 'string') {
        try {
          const parsed = JSON.parse(rawLines || '[]');
          rawLines = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.lines) ? parsed.lines : []);
        } catch (_) { rawLines = []; }
      } else if (rawLines && !Array.isArray(rawLines) && Array.isArray(rawLines.lines)) {
        rawLines = rawLines.lines;
      }
      const lines = Array.isArray(rawLines) ? rawLines : [];

      // Filet de sécurité : si le total/sous-total/TVA arrive à 0 alors que les
      // lignes contiennent des montants, ou si une remise de ligne est invalide
      // (> 100 % ou négative), on normalise avant l'enregistrement. Le document
      // ne doit jamais être stocké avec 0 alors qu'il contient de l'argent.
      const _num = (v, fallback) => {
        if (v === null || v === undefined || v === '') return fallback;
        const n = typeof v === 'number' ? v : Number(String(v).replace(/\u00A0/g, '').replace(/\s/g, '').replace(',', '.'));
        return isFinite(n) ? n : fallback;
      };
      let _hasLineMoney = false;
      const sanitizedLines = lines.map(it => {
        if (!it || typeof it !== 'object') return it;
        const hasDisc = it.discount !== undefined && it.discount !== null && it.discount !== '';
        const rawDisc = hasDisc ? Number(it.discount) : 0;
        const invalidDisc = hasDisc && (!isFinite(rawDisc) || rawDisc < 0 || rawDisc > 100);
        if (!invalidDisc) return it;
        const qty = _num(it.quantity !== undefined ? it.quantity : it.qty, 1);
        const price = _num(it.price !== undefined ? it.price : (it.unitPrice !== undefined ? it.unitPrice : it.unit_price), 0);
        const lineTaxRate = _num(it.taxRate !== undefined ? it.taxRate : it.tax_rate, 0);
        const ht = qty * price;
        return Object.assign({}, it, {
          discount: 0,
          totalHT: ht,
          total: ht + (lineTaxRate > 0 ? ht * (lineTaxRate / 100) : 0)
        });
      });
      let _lineSubtotal = 0;
      let _lineTax = 0;
      sanitizedLines.forEach(it => {
        if (!it || typeof it !== 'object') return;
        const qty = _num(it.quantity !== undefined ? it.quantity : (it.qty !== undefined ? it.qty : 1), 1);
        const price = _num(it.price !== undefined ? it.price : (it.unitPrice !== undefined ? it.unitPrice : it.unit_price), 0);
        const rawDisc = _num(it.discount, 0);
        const discountValid = rawDisc >= 0 && rawDisc <= 100;
        const rowDiscount = discountValid ? rawDisc : 0;
        let ht = qty * price;
        if (price <= 0 && ht <= 0) {
          const lineTotal = _num(it.total, 0);
          if (lineTotal > 0) ht = lineTotal;
        }
        if (rowDiscount > 0 && price > 0) ht = Math.max(0, ht - (ht * (rowDiscount / 100)));
        const storedHT = _num(it.totalHT !== undefined ? it.totalHT : it.total_ht, 0);
        if (discountValid && storedHT > 0 && price > 0) ht = storedHT;
        const rate = _num(it.taxRate !== undefined ? it.taxRate : it.tax_rate, 0);
        const lineTax = rate > 0 ? ht * (rate / 100) : 0;
        if (ht > 0) _hasLineMoney = true;
        _lineSubtotal += ht;
        _lineTax += lineTax;
      });

      const _storedSubtotal = _num(doc.subtotal, 0);
      const _storedDiscount = _num(doc.discount, 0);
      const _rawTaxIn = doc.taxAmount !== undefined ? doc.taxAmount : (doc.tax !== undefined ? doc.tax : doc.tax_amount);
      const _storedTax = _num(_rawTaxIn, 0);
      const _storedTotal = _num(doc.total, 0);
      const _subtotal = _storedSubtotal > 0 ? _storedSubtotal : (_hasLineMoney ? _lineSubtotal : 0);
      let _tax = _storedTax > 0 ? _storedTax : (_hasLineMoney ? _lineTax : 0);
      if (doc.showVat === false && _storedTax === 0) _tax = 0;
      let _total = _storedTotal;
      if (!(_total > 0) && (_hasLineMoney || _subtotal > 0)) {
        let _discount = _storedDiscount;
        if (_discount <= 0 && doc.showDiscount && _num(doc.discountVal, 0) > 0) {
          const dv = _num(doc.discountVal, 0);
          _discount = String(doc.discountType || 'percent') === 'percent' ? _subtotal * (dv / 100) : dv;
          _discount = Math.min(Math.max(0, _discount), _subtotal);
        }
        _total = Math.max(0, _subtotal - Math.max(0, _discount) + _tax);
      }
      const _statusLower = String(doc.status || '').toLowerCase().trim();
      const _isPaid = _statusLower === 'paid' || _statusLower === 'payée' || _statusLower === 'payee';
      let _amountPaid = _num(doc.amountPaid !== undefined ? doc.amountPaid : doc.amount_paid, 0);
      if (_isPaid && _amountPaid <= 0 && _total > 0) _amountPaid = _total;

      const isUUID = (str) => typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
      const rawClientId = doc.clientId || doc.client_id || null;
      const validClientId = (rawClientId && isUUID(rawClientId)) ? rawClientId : null;

      const rawIssueDate = doc.issueDate || doc.issue_date || doc.date_issued;
      const resolvedIssueDate = rawIssueDate ? String(rawIssueDate).trim() : new Date().toISOString().split('T')[0];

      const rawDueDate = doc.dueDate || doc.due_date || doc.date_due;
      const resolvedDueDate = (rawDueDate && String(rawDueDate).trim()) ? String(rawDueDate).trim() : null;

      const resolvedCurrency = doc.currency || (window.KivoApp && window.KivoApp.state && window.KivoApp.state.business && window.KivoApp.state.business.currency) || 'FCFA';

      const existingMeta = (doc.items && typeof doc.items === 'object' && !Array.isArray(doc.items)) ? doc.items : {};

      const itemsPayload = {
        lines: sanitizedLines,
        issueDate: resolvedIssueDate,
        dueDate: resolvedDueDate || '',
        currency: resolvedCurrency,
        primaryColor: doc.primaryColor || doc.primary_color || existingMeta.primaryColor || null,
        secondaryColor: doc.secondaryColor || doc.secondary_color || existingMeta.secondaryColor || null,
        bgColor: doc.bgColor || existingMeta.bgColor || null,
        templateId: (function () {
          const existingDoc = (window.KivoApp && window.KivoApp.state && Array.isArray(window.KivoApp.state.documents) && doc.id)
            ? window.KivoApp.state.documents.find(d => d && d.id === doc.id)
            : null;
          const rawTpl = doc.templateId || doc.visualTemplate || doc.template_id || existingMeta.templateId || (existingDoc && (existingDoc.templateId || existingDoc.visualTemplate)) || 'minimalist';
          return (!rawTpl || rawTpl === 'classic') ? 'minimalist' : rawTpl;
        })(),
        docTitleText: doc.docTitleText !== undefined ? doc.docTitleText : (existingMeta.docTitleText || ''),
        subject: doc.subject !== undefined ? doc.subject : (existingMeta.subject || ''),
        showSubject: doc.showSubject !== undefined ? !!doc.showSubject : (existingMeta.showSubject !== undefined ? !!existingMeta.showSubject : true),
        showLogo: doc.showLogo !== undefined ? !!doc.showLogo : (existingMeta.showLogo !== undefined ? !!existingMeta.showLogo : true),
        logoSize: doc.logoSize || existingMeta.logoSize || 70,
        logoPosition: doc.logoPosition || existingMeta.logoPosition || 'right',
        logoUrl: doc.logoUrl !== undefined ? doc.logoUrl : (existingMeta.logoUrl || null),
        issuerName: doc.issuerName !== undefined ? doc.issuerName : (existingMeta.issuerName || doc.bizName || ''),
        issuerAddress: doc.issuerAddress !== undefined ? doc.issuerAddress : (existingMeta.issuerAddress || ''),
        issuerPhone: doc.issuerPhone !== undefined ? doc.issuerPhone : (existingMeta.issuerPhone || ''),
        issuerEmail: doc.issuerEmail !== undefined ? doc.issuerEmail : (existingMeta.issuerEmail || ''),
        issuerLegal: doc.issuerLegal !== undefined ? doc.issuerLegal : (existingMeta.issuerLegal || ''),
        clientAddress: doc.clientAddress !== undefined ? doc.clientAddress : (existingMeta.clientAddress || ''),
        columnLabels: doc.columnLabels || existingMeta.columnLabels || {},
        showVat: doc.showVat !== undefined ? !!doc.showVat : (existingMeta.showVat !== undefined ? !!existingMeta.showVat : true),
        showDiscount: doc.showDiscount !== undefined ? !!doc.showDiscount : (existingMeta.showDiscount !== undefined ? !!existingMeta.showDiscount : false),
        discountType: doc.discountType || existingMeta.discountType || 'percent',
        discountVal: doc.discountVal !== undefined ? doc.discountVal : (existingMeta.discountVal || 0),
        showDeposit: doc.showDeposit !== undefined ? !!doc.showDeposit : (existingMeta.showDeposit !== undefined ? !!existingMeta.showDeposit : false),
        depositAmount: doc.depositAmount !== undefined ? doc.depositAmount : (existingMeta.depositAmount || 0),
        labels: doc.labels || existingMeta.labels || {},
        showPaymentMethods: doc.showPaymentMethods !== undefined ? !!doc.showPaymentMethods : (existingMeta.showPaymentMethods !== undefined ? !!existingMeta.showPaymentMethods : true),
        selectedPaymentMethods: Array.isArray(doc.selectedPaymentMethods) ? doc.selectedPaymentMethods : (existingMeta.selectedPaymentMethods || []),
        paymentConfig: doc.paymentConfig !== undefined ? doc.paymentConfig : (existingMeta.paymentConfig || null),
        paymentDetails: doc.paymentDetails !== undefined ? doc.paymentDetails : (existingMeta.paymentDetails || ''),
        showNotes: doc.showNotes !== undefined ? !!doc.showNotes : (existingMeta.showNotes !== undefined ? !!existingMeta.showNotes : true),
        showThankYou: doc.showThankYou !== undefined ? !!doc.showThankYou : (existingMeta.showThankYou !== undefined ? !!existingMeta.showThankYou : true),
        thankYouText: doc.thankYouText !== undefined ? doc.thankYouText : (existingMeta.thankYouText || ''),
        showLegalNotices: doc.showLegalNotices !== undefined ? !!doc.showLegalNotices : (existingMeta.showLegalNotices !== undefined ? !!existingMeta.showLegalNotices : true),
        legalNoticesText: doc.legalNoticesText !== undefined ? doc.legalNoticesText : (existingMeta.legalNoticesText || doc.legalNotices || ''),
        createdByName: doc.createdByName !== undefined ? doc.createdByName : (existingMeta.createdByName || ''),
        createdByEmail: doc.createdByEmail !== undefined ? doc.createdByEmail : (existingMeta.createdByEmail || ''),
        createdByUserId: doc.createdByUserId !== undefined ? doc.createdByUserId : (existingMeta.createdByUserId || ''),
        createdByRole: doc.createdByRole !== undefined ? doc.createdByRole : (existingMeta.createdByRole || ''),
        updatedByName: doc.updatedByName !== undefined ? doc.updatedByName : (existingMeta.updatedByName || ''),
        updatedByEmail: doc.updatedByEmail !== undefined ? doc.updatedByEmail : (existingMeta.updatedByEmail || '')
      };

      // Strict mapping to valid Supabase columns:
      // id, user_id, number, type, status, client_id, client_name, client_type,
      // client_tax_id, client_email, client_phone, date_issued, date_due, items,
      // subtotal, discount, tax_rate, tax_amount, total, amount_paid, notes,
      // Jeton cryptographique sécurisé sans tirets (remplace les anciens 'tok_...')
      let safePublicToken = doc.publicToken || doc.public_token || '';
      if (!safePublicToken || safePublicToken.startsWith('tok_') || safePublicToken.length !== 32 || safePublicToken.includes('-')) {
        try {
          safePublicToken = crypto.randomUUID().replace(/-/g, '');
        } catch (_) {
          safePublicToken = (Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2)).substring(0, 32);
        }
      }

      // Strict mapping to valid Supabase columns:
      const payload = {
        user_id: this.workspaceOwnerId || user.id,
        number: doc.number || ('FAC-' + Date.now().toString().slice(-6)),
        type: doc.type || 'invoice',
        status: doc.status || 'draft',
        date_issued: resolvedIssueDate,
        date_due: resolvedDueDate,
        client_id: validClientId,
        client_name: doc.clientName || doc.client_name || '',
        client_type: doc.clientType || doc.client_type || 'B2B',
        client_tax_id: doc.clientTaxId || doc.client_tax_id || '',
        client_email: doc.clientEmail || doc.client_email || '',
        client_phone: doc.clientPhone || doc.client_phone || '',
        items: itemsPayload,
        subtotal: _subtotal,
        discount: _storedDiscount,
        tax_rate: _num(doc.taxRate !== undefined ? doc.taxRate : doc.tax_rate, 0),
        tax_amount: _tax,
        total: _total,
        amount_paid: _amountPaid,
        notes: doc.notes || '',
        conditions: doc.conditions || doc.terms || '',
        public_token: safePublicToken,
        views_count: Number(doc.viewsCount !== undefined ? doc.viewsCount : doc.views_count) || 0
      };

      if (doc.id && isUUID(doc.id)) {
        payload.id = doc.id;
      }
      // Entreprise propriétaire du document (NULL = entreprise primaire)
      payload.company_id = this.companyColumnValue(this.resolveCompanyId(doc.companyId || doc.company_id));

      const { data: upserted, error } = await _kivoClient.from('documents').upsert(payload).select();
      if (error && this._isMissingCompanyColumn(error)) {
        console.warn('[KivoDb] Colonne company_id absente sur documents : sauvegarde sans company_id (exécutez KIVO_MULTI_ENTREPRISE.sql).');
        delete payload.company_id;
        const retry = await _kivoClient.from('documents').upsert(payload).select();
        if (retry.error) {
          console.error('[KivoDb] saveDocument error:', retry.error);
          throw retry.error;
        }
        return retry.data;
      }
      if (error) {
        console.error('[KivoDb] saveDocument error:', error);
        throw error;
      }
      return upserted;
    },

    saveClient: async function (client) {
      let user = window.KivoAuth?.user || null;
      if (!user) {
        try {
          const { data: userData } = await _kivoClient.auth.getUser();
          user = userData?.user || null;
        } catch (_) {}
      }
      if (!user) throw new Error("Utilisateur non authentifié.");

      // Valid Supabase columns for clients:
      // id, user_id, name, type, company, contact_name, email, phone, address
      // NOTE: clients_type_check constraint only allows 'Particulier' or 'Entreprise' (French).
      //   B2C / individual / particulier → 'Particulier'
      //   B2B / company / entreprise    → 'Entreprise'
      const rawType = (client.type || client.clientType || 'B2B').toString().toUpperCase();
      const dbType = (rawType === 'B2C' || rawType === 'INDIVIDUAL' || rawType === 'PARTICULIER' || rawType === 'PERSON')
        ? 'Particulier'
        : 'Entreprise'; // default: B2B → Entreprise

      const payload = {
        id: client.id,
        user_id: this.workspaceOwnerId || user.id,
        name: client.name,
        type: dbType,
        company: client.company || '',
        contact_name: client.contact_name || client.contactName || '',
        email: client.email || '',
        phone: client.phone || '',
        address: client.address || '',
        company_id: this.companyColumnValue(this.resolveCompanyId(client.companyId || client.company_id))
      };

      const { data: upserted, error } = await _kivoClient.from('clients').upsert(payload).select();
      if (error && this._isMissingCompanyColumn(error)) {
        console.warn('[KivoDb] Colonne company_id absente sur clients : sauvegarde sans company_id.');
        delete payload.company_id;
        const retry = await _kivoClient.from('clients').upsert(payload).select();
        if (retry.error) {
          console.error('[KivoDb] saveClient error:', retry.error);
          throw retry.error;
        }
        return retry.data;
      }
      if (error) {
        console.error('[KivoDb] saveClient error:', error);
        throw error;
      }
      return upserted;
    },

    saveCatalogItem: async function (item) {
      let user = window.KivoAuth?.user || null;
      if (!user) {
        try {
          const { data: userData } = await _kivoClient.auth.getUser();
          user = userData?.user || null;
        } catch (_) {}
      }
      if (!user) throw new Error("Utilisateur non authentifié.");
      const payload = {
        id: item.id,
        user_id: this.workspaceOwnerId || user.id,
        name: item.name,
        description: item.description || '',
        price: item.price,
        unit: item.unit,
        tax_rate: item.tax_rate !== undefined ? item.tax_rate : item.taxRate,
        company_id: this.companyColumnValue(this.resolveCompanyId(item.companyId || item.company_id))
      };
      const { data: upserted, error } = await _kivoClient.from('catalog').upsert(payload).select();
      if (error && this._isMissingCompanyColumn(error)) {
        console.warn('[KivoDb] Colonne company_id absente sur catalog : sauvegarde sans company_id.');
        delete payload.company_id;
        const retry = await _kivoClient.from('catalog').upsert(payload).select();
        if (retry.error) {
          console.error('[KivoDb] saveCatalogItem error:', retry.error);
          throw retry.error;
        }
        return retry.data;
      }
      if (error) {
        console.error('[KivoDb] saveCatalogItem error:', error);
        throw error;
      }
      return upserted;
    },

    // ─── Multi-entreprises (Facturation) ─────────────────────────────

    /** Identifiant d'entreprise normalisé ('primary' pour l'entreprise principale). */
    normalizeCompanyId: function (companyId) {
      if (!companyId || companyId === 'primary') return 'primary';
      return String(companyId);
    },

    /** Entreprise ciblée : explicite, sinon entreprise active de l'app, sinon primaire. */
    resolveCompanyId: function (explicit) {
      if (explicit) return this.normalizeCompanyId(explicit);
      try {
        if (window.KivoApp && typeof window.KivoApp.getActiveCompanyId === 'function') {
          return this.normalizeCompanyId(window.KivoApp.getActiveCompanyId());
        }
      } catch (_) {}
      return 'primary';
    },

    /** Valeur de la colonne company_id : NULL pour l'entreprise principale. */
    companyColumnValue: function (companyId) {
      const cid = this.normalizeCompanyId(companyId);
      return cid === 'primary' ? null : cid;
    },

    _isMissingCompanyColumn: function (error) {
      if (!error) return false;
      const code = String(error.code || '');
      const msg = String(error.message || error.details || '');
      return code === 'PGRST204' || (code === '42703' && /company_id/i.test(msg));
    },

    _isMissingExtraCompaniesColumn: function (error) {
      if (!error) return false;
      const code = String(error.code || '');
      const msg = String(error.message || error.details || '');
      return code === 'PGRST204' || (code === '42703' && /extra_companies/i.test(msg));
    },

    _SNAKE_TO_CAMEL: {
      company_name: 'name', owner: 'owner', email: 'email', phone: 'phone',
      address: 'address', website: 'website', industry: 'industry', country: 'country',
      currency: 'currency', fiscal_id: 'taxId', tax_id: 'taxId', rccm: 'rccm', niu: 'niu',
      logo_url: 'logoUrl', logo_text: 'logoText', logo_size: 'logoSize', logo_position: 'logoPosition',
      invoice_prefix: 'invoicePrefix', quote_prefix: 'quotePrefix',
      next_invoice_number: 'nextInvoiceNumber', next_quote_number: 'nextQuoteNumber',
      default_vat_rate: 'defaultVatRate', visual_template: 'visualTemplate',
      primary_color: 'primaryColor', secondary_color: 'secondaryColor',
      invoice_page_size: 'invoicePageSize', custom_templates: 'customTemplates',
      payment_methods: 'paymentMethods', doc_preference: 'docPreference',
      bank_details: 'bankDetails', legal_mentions: 'legalMentions',
      footer_text: 'footerText', slogan: 'slogan'
    },

    saveSettings: async function (settings, opts) {
      opts = opts || {};
      let user = window.KivoAuth?.user || null;
      if (!user) {
        try {
          const { data: userData } = await _kivoClient.auth.getUser();
          user = userData?.user || null;
        } catch (_) {}
      }
      if (!user) throw new Error("Utilisateur non authentifié.");

      // Les paramètres de l'entreprise sont gérés par son propriétaire : un
      // membre ne doit jamais créer/modifier une ligne business_settings.
      const isMember = (this.workspaceOwnerId && this.workspaceOwnerId !== user.id)
        || (window.KivoApp && typeof window.KivoApp.isTeamMember === 'function' && window.KivoApp.isTeamMember());
      if (isMember) {
        console.warn('[KivoDb] saveSettings ignoré pour un membre d\'équipe.');
        return { skipped: true, reason: 'TEAM_MEMBER' };
      }

      const payload = { ...(settings || {}), user_id: user.id };
      delete payload.current_plan;
      delete payload.plan_expires_at;

      const targetCid = opts.companyId
        ? this.normalizeCompanyId(opts.companyId)
        : this.resolveCompanyId(null);

      // Clés d'abonnement / compte : toujours écrites sur la ligne principale
      // (sauf colonnes supprimées volontairement ci-dessus).
      const GLOBAL_KEYS = [
        'subscriptionTier', 'subscription_tier', 'subscriptionStatus', 'subscription_status',
        'subscriptionCycle', 'subscription_cycle', 'plan_period_end', 'plan_period_start',
        'subscriptionExpiresAt', 'trialEndsAt', 'cancelAtPeriodEnd', 'cancel_at_period_end',
        'extraSeats', 'extra_seats', 'language', 'onboarding_completed', 'onboarding_answers',
        'extra_companies'
      ];
      const globalPart = {};
      const companyPart = {};
      Object.keys(payload).forEach(k => {
        if (GLOBAL_KEYS.includes(k)) globalPart[k] = payload[k];
        else if (k !== 'user_id') companyPart[k] = payload[k];
      });

      const loadPrimaryRow = async (withExtra) => {
        const cols = withExtra ? 'id, extra_companies' : 'id';
        return _kivoClient
          .from('business_settings')
          .select(cols)
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(1);
      };

      const writePrimaryRow = async (dataToWrite) => {
        const { data: existing, error: selErr } = await loadPrimaryRow(false);
        if (selErr) throw selErr;
        if (existing && existing.length > 0) {
          const updateData = { ...dataToWrite, updated_at: new Date().toISOString() };
          const { data: updated, error } = await _kivoClient
            .from('business_settings')
            .update(updateData)
            .eq('id', existing[0].id)
            .select();
          if (error) throw error;
          return updated;
        } else {
          const { data: inserted, error } = await _kivoClient
            .from('business_settings')
            .insert(dataToWrite)
            .select();
          if (error) throw error;
          return inserted;
        }
      };

      // Cas standard : entreprise primaire active → une seule ligne, comme avant.
      if (targetCid === 'primary') {
        try {
          return await writePrimaryRow(payload);
        } catch (err) {
          const msg = String(err?.message || err?.details || '');
          const code = String(err?.code || '');
          // Tolérance schéma : si une colonne optionnelle n'existe pas encore dans la base,
          // on retente avec le socle minimal pour garantir la persistance (notamment onboarding_completed).
          if (code === 'PGRST204' || /column/i.test(msg)) {
            const coreKeys = [
              'user_id', 'company_name', 'owner', 'email', 'phone',
              'industry', 'country', 'currency', 'fiscal_id',
              'onboarding_completed', 'onboarding_answers'
            ];
            const minimal = { user_id: user.id };
            coreKeys.forEach(k => {
              if (payload[k] !== undefined) minimal[k] = payload[k];
            });
            console.warn('[KivoDb] saveSettings fallback minimal suite à erreur colonne:', msg);
            return await writePrimaryRow(minimal);
          }
          throw err;
        }
      }

      // Entreprise secondaire : son profil et ses réglages vivent dans
      // business_settings.extra_companies[companyId] (jsonb) pour ne jamais
      // écraser le profil de l'entreprise principale.
      const cid = targetCid;
      let row = null;
      let existingExtra = {};
      let hasExtraCol = true;
      try {
        const { data: existing, error: selErr } = await loadPrimaryRow(true);
        if (selErr) {
          if (this._isMissingExtraCompaniesColumn(selErr)) {
            hasExtraCol = false;
          } else {
            throw selErr;
          }
        } else if (existing && existing.length > 0) {
          row = existing[0];
          let parsed = row.extra_companies;
          if (typeof parsed === 'string') { try { parsed = JSON.parse(parsed); } catch (_) { parsed = {}; } }
          existingExtra = (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? { ...parsed } : {};
        }
      } catch (e) {
        console.warn('[KivoDb] Lecture extra_companies impossible:', e);
        hasExtraCol = false;
      }

      if (!hasExtraCol && !row) {
        // Colonne extra_companies pas encore migrée : on ne perd pas les
        // réglages globaux, les réglages de l'entreprise secondaire seront
        // synchronisés après exécution de KIVO_MULTI_ENTREPRISE.sql.
        console.warn('[KivoDb] Colonne extra_companies absente : réglages de l\'entreprise secondaire non persistés (exécutez KIVO_MULTI_ENTREPRISE.sql).');
        if (Object.keys(globalPart).length > 0) {
          try { return await writePrimaryRow({ user_id: user.id, ...globalPart }); } catch (_) {}
        }
        return { skipped: true, reason: 'MISSING_EXTRA_COMPANIES_COLUMN' };
      }

      const entry = { ...(existingExtra[cid] || {}) };
      if (!entry.id) entry.id = cid;
      if (!entry.createdAt) entry.createdAt = (opts.companyMeta && opts.companyMeta.createdAt) || new Date().toISOString();
      const nextLocal = { ...(entry.local || {}) };

      // Profil local complet fourni par l'app (synchronisation de profil)
      if (opts.localProfile && typeof opts.localProfile === 'object') {
        Object.assign(nextLocal, opts.localProfile);
      }
      // Champs partiels (logo_size, next_invoice_number, custom_templates...)
      Object.keys(companyPart).forEach(snakeKey => {
        const camelKey = this._SNAKE_TO_CAMEL[snakeKey] || snakeKey.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
        const value = companyPart[snakeKey];
        // Les colonnes "plates" restent aussi à la racine de l'entrée pour
        // compatibilité / lecture externe.
        entry[snakeKey] = value;
        nextLocal[camelKey] = value;
      });
      entry.local = nextLocal;
      entry.name = nextLocal.name || entry.company_name || entry.name || (opts.companyMeta && opts.companyMeta.name) || 'Entreprise';
      entry.updatedAt = new Date().toISOString();
      const nextExtra = { ...existingExtra, [cid]: entry };

      const dataToWrite = {
        user_id: user.id,
        ...globalPart,
        extra_companies: nextExtra,
        updated_at: new Date().toISOString()
      };
      // À la création, garantir une ligne principale lisible (colonnes NOT NULL)
      if (!row && opts.companyMeta) {
        if (dataToWrite.company_name === undefined) dataToWrite.company_name = opts.companyMeta.name || entry.name;
      }

      try {
        if (row) {
          const { data: updated, error } = await _kivoClient
            .from('business_settings')
            .update(dataToWrite)
            .eq('id', row.id)
            .select();
          if (error) throw error;
          return updated;
        }
        const { data: inserted, error } = await _kivoClient
          .from('business_settings')
          .insert(dataToWrite)
          .select();
        if (error) throw error;
        return inserted;
      } catch (err) {
        const msg = String(err?.message || err?.details || '');
        if (this._isMissingExtraCompaniesColumn(err)) {
          console.warn('[KivoDb] extra_companies absent : réglages secondaires non persistés (exécutez KIVO_MULTI_ENTREPRISE.sql).');
          if (Object.keys(globalPart).length > 0) {
            try { return await writePrimaryRow({ user_id: user.id, ...globalPart }); } catch (_) {}
          }
          return { skipped: true, reason: 'MISSING_EXTRA_COMPANIES_COLUMN' };
        }
        console.error('[KivoDb] saveSettings (entreprise secondaire) error:', err, msg);
        throw err;
      }
    },

    /** Supprime toutes les lignes métier (documents, clients, catalogue) d'une entreprise. */
    deleteCompanyData: async function (companyId) {
      const cid = this.normalizeCompanyId(companyId);
      if (cid === 'primary') return false;
      const isMember = (this.workspaceOwnerId && window.KivoAuth?.user && this.workspaceOwnerId !== window.KivoAuth.user.id)
        || (window.KivoApp && typeof window.KivoApp.isTeamMember === 'function' && window.KivoApp.isTeamMember());
      if (isMember) return false;
      const scopeId = this.dataScopeId();
      if (!scopeId) return false;
      try {
        for (const table of ['documents', 'clients', 'catalog']) {
          const { error } = await _kivoClient.from(table).delete().eq('user_id', scopeId).eq('company_id', cid);
          if (error) throw error;
        }
        return true;
      } catch (e) {
        console.error('[KivoDb] deleteCompanyData error:', e);
        return false;
      }
    },

    /** Retire l'entrée d'une entreprise secondaire de business_settings.extra_companies. */
    removeExtraCompany: async function (companyId) {
      const cid = this.normalizeCompanyId(companyId);
      if (cid === 'primary') return false;
      let user = window.KivoAuth?.user || null;
      if (!user) return false;
      try {
        const { data: existing, error } = await loadExtraRow();
        if (error) throw error;
        if (!existing || existing.length === 0) return true;
        let parsed = existing[0].extra_companies;
        if (typeof parsed === 'string') { try { parsed = JSON.parse(parsed); } catch (_) { parsed = {}; } }
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return true;
        if (!(cid in parsed)) return true;
        delete parsed[cid];
        const { error: updErr } = await _kivoClient
          .from('business_settings')
          .update({ extra_companies: parsed, updated_at: new Date().toISOString() })
          .eq('id', existing[0].id);
        if (updErr) throw updErr;
        return true;
      } catch (e) {
        console.error('[KivoDb] removeExtraCompany error:', e);
        return false;
      }

      async function loadExtraRow() {
        return _kivoClient
          .from('business_settings')
          .select('id, extra_companies')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(1);
      }
    },

    uploadLogo: async function (file, userId) {
      try {
        const fileExt  = file.name.split('.').pop();
        const fileName = `${userId}/${Date.now()}.${fileExt}`;
        const { error } = await _kivoClient.storage.from('logos').upload(fileName, file, {
          upsert: true,
          cacheControl: '3600'
        });
        if (error) throw error;
        const { data: { publicUrl } } = _kivoClient.storage.from('logos').getPublicUrl(fileName);
        return publicUrl;
      } catch (e) {
        console.error('[KivoDb] uploadLogo error:', e);
        return null;
      }
    },

    logActivity:      async function (activity) { return this.insert('activities', activity); },
    deleteDocument:   async function (id)       { return this.delete('documents',  { id }); },
    deleteClient:     async function (id)       { return this.delete('clients',    { id }); },
    deleteCatalogItem: async function (id)      { return this.delete('catalog',    { id }); }
  };

  console.log('[KivoDb] Supabase client initialized successfully.');

} // end guard
