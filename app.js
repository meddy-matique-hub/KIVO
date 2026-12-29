/**
 * Global HTML Sanitizer Helper — Prevents XSS and render crashes
 * @param {any} str
 * @returns {string}
 */
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/[&<>"']/g, function (c) {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c] || c;
  });
}
window.escapeHtml = escapeHtml;

// Global Error Boundary to prevent non-critical errors from crashing the whole app
window.addEventListener('error', function (event) {
  const msg = event.error?.message || event.message || '(unknown error)';
  const src = event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : '';
  console.error('[KivoApp/ErrorBoundary] Uncaught error:', msg, src, event.error);
  if (window._kivoDebugLog) window._kivoDebugLog('[ERROR] ' + msg + (src ? ' @ ' + src : ''));
  // Only suppress default browser error dialog when app is initialized; never suppress logic errors
  if (window.KivoApp && window.KivoApp._isInitialized) {
    event.preventDefault();
  }
});
window.addEventListener('unhandledrejection', function (event) {
  // CRITICAL FIX: Do NOT call event.preventDefault() here — doing so silently swallows ALL
  // unhandled promise rejections including those from logout/template save, hiding [DEBUG-*] logs.
  // We only log + forward to debug panel. Let the rejection propagate normally.
  const reason = event.reason;
  const msg = reason?.message || String(reason) || '(unknown rejection)';
  console.warn('[KivoApp/ErrorBoundary] Unhandled promise rejection:', msg, reason);
  if (window._kivoDebugLog) window._kivoDebugLog('[REJECTION] ' + msg);
  // DO NOT call event.preventDefault() — removed intentionally
});

// ── Debug Panel (A.4) — activated via ?debug=1 in URL ────────────────────────
(function initKivoDebugPanel() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('debug') && !window.location.href.includes('debug=1')) return;
  const panel = document.createElement('div');
  panel.id = 'kivo-debug-panel';
  panel.style.cssText = 'position:fixed;bottom:10px;right:10px;background:#0a0a0a;color:#00ff88;' +
    'font-family:monospace;font-size:11px;padding:10px 12px;max-width:370px;max-height:220px;' +
    'overflow-y:auto;z-index:2147483647;border-radius:8px;border:1px solid #00ff8844;' +
    'box-shadow:0 4px 24px #000a;pointer-events:none;line-height:1.5;';
  panel.innerHTML = '<div style="color:#888;margin-bottom:4px;font-size:10px;">KIVO Debug Panel (debug=1)</div>';
  document.addEventListener('DOMContentLoaded', function() {
    document.body.appendChild(panel);
  });
  // Fallback: insert immediately if DOM already ready
  if (document.body) document.body.appendChild(panel);

  window._kivoDebugLog = function(msg) {
    const p = document.getElementById('kivo-debug-panel');
    if (!p) return;
    const time = new Date().toISOString().slice(11, 23);
    const line = document.createElement('div');
    line.style.cssText = 'border-top:1px solid #ffffff11;padding-top:2px;margin-top:2px;word-break:break-all;';
    const col = msg.startsWith('[ERROR') || msg.startsWith('[REJECTION') ? '#ff6b6b' :
                msg.startsWith('[WARN') ? '#ffd93d' : '#00ff88';
    line.innerHTML = '<span style="color:#666;">' + time + '</span> ' +
      '<span style="color:' + col + ';">' + msg.replace(/</g,'&lt;') + '</span>';
    p.appendChild(line);
    p.scrollTop = p.scrollHeight;
  };

  // Intercept console.log/warn/error for logout+template keywords
  const _origLog   = console.log.bind(console);
  const _origWarn  = console.warn.bind(console);
  const _origError = console.error.bind(console);
  const _shouldCapture = (args) => {
    const s = args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ');
    return s.includes('DEBUG-LOGOUT') || s.includes('DEBUG-TEMPLATE') || s.includes('DEBUG-MODAL') ||
           s.includes('AUDIT') || s.includes('KivoAuth') || s.includes('SIGNED_') ||
           s.includes('ErrorBoundary') || s.includes('signOut') || s.includes('REJECTION');
  };
  console.log = function(...args) { _origLog(...args); if(_shouldCapture(args)) window._kivoDebugLog('[LOG] ' + args.join(' ')); };
  console.warn = function(...args) { _origWarn(...args); if(_shouldCapture(args)) window._kivoDebugLog('[WARN] ' + args.join(' ')); };
  console.error = function(...args) { _origError(...args); if(_shouldCapture(args)) window._kivoDebugLog('[ERR] ' + args.join(' ')); };
})();
// ─────────────────────────────────────────────────────────────────────────────

window.KivoApp = {
  state: null,
  _isInitialized: false,
  _logoutInFlight: false,

  /**
   * Safe HTML Escaping method
   */
  escapeHtml: function (str) {
    return escapeHtml(str);
  },
  _escapeHtml: function (str) {
    return escapeHtml(str);
  },

  PLAN_FEATURES: {
    gratuit:  { docsPerMonth: 3,        maxClients: 3,        users: 1, maxCompanies: 1, autosave: false, ai: 'soon', allTemplates: false, advancedStyle: false, fullStats: false, team: false, integrations: false, notificationsEmail: false, exportCsv: true,  exportExcel: false },
    pro:      { docsPerMonth: Infinity, maxClients: Infinity, users: 1, maxCompanies: 3, autosave: true,  ai: 'soon', allTemplates: false, advancedStyle: true,  fullStats: true,  team: false, integrations: false, notificationsEmail: false, exportCsv: true,  exportExcel: true },
    business: { docsPerMonth: Infinity, maxClients: Infinity, users: 5, maxCompanies: Infinity, autosave: true,  ai: 'soon', allTemplates: true,  advancedStyle: true,  fullStats: true,  team: true,  integrations: true,  notificationsEmail: 'soon', exportCsv: true,  exportExcel: true }
  },

  /**
   * Champs d'abonnement globaux au compte : ils restent identiques pour toutes
   * les entreprises et ne sont jamais échangés lors d'un changement d'entreprise.
   */
  _GLOBAL_ACCOUNT_KEYS: [
    'subscriptionTier', 'subscription_tier', 'current_plan',
    'subscriptionStatus', 'subscription_status',
    'subscriptionCycle', 'subscription_cycle',
    'plan_expires_at', 'plan_period_end', 'plan_period_start',
    'subscriptionExpiresAt', 'trialEndsAt',
    'cancelAtPeriodEnd', 'cancel_at_period_end',
    'extraSeats', 'extra_seats'
  ],

  getPlan: function () {
    const biz = (this.state && this.state.business) || {};
    let raw = (biz.subscriptionTier || biz.subscription_tier || biz.current_plan || 'gratuit').toLowerCase().trim();
    if (raw === 'free') raw = 'gratuit';

    const plansModule = window.KivoPlans;
    if (plansModule) {
      const evaluation = plansModule.evaluateSubscriptionStatus({
        plan: raw,
        period_end: biz.plan_expires_at || biz.plan_period_end || biz.subscriptionExpiresAt,
        status: biz.subscription_status || 'active'
      });
      const planDef = plansModule.getPlan(evaluation.effectivePlan);
      return {
        name: planDef.id,
        planDef: planDef,
        features: planDef.limits,
        status: evaluation.status,
        isGratuit: planDef.id === 'gratuit',
        isPro: planDef.id === 'pro',
        isBusiness: planDef.id === 'business',
        isExpired: evaluation.isExpired,
        isPastDue: evaluation.isPastDue,
        isInGracePeriod: evaluation.isInGracePeriod,
        graceDaysLeft: evaluation.graceDaysLeft || 0,
        periodEnd: biz.plan_expires_at || biz.plan_period_end || null,
        cancelAtPeriodEnd: !!biz.cancel_at_period_end
      };
    }

    if (!this.PLAN_FEATURES[raw]) raw = 'gratuit';
    const expiresAt = biz.plan_expires_at || biz.subscriptionExpiresAt;
    if (expiresAt && raw !== 'gratuit') {
      const expDate = new Date(expiresAt);
      if (!isNaN(expDate.getTime()) && expDate < new Date()) {
        raw = 'gratuit';
      }
    }

    return {
      name: raw,
      features: this.PLAN_FEATURES[raw],
      status: 'active',
      isGratuit: raw === 'gratuit',
      isPro: raw === 'pro',
      isBusiness: raw === 'business',
      isExpired: false,
      isPastDue: false,
      isInGracePeriod: false
    };
  },

  /**
   * Compteur de documents par mois : calendaire, fuseau Africa/Brazzaville.
   * RÈGLE B2 : Un document est compté dès qu'il est enregistré avec un nom de client.
   * La suppression ne décrémente pas le compteur.
   */
  getMonthlyDocsCount: function () {
    const docs = (this.state && this.state.documents) || [];
    let startIso = null;
    let endIso = null;

    if (window.KivoPlans && typeof window.KivoPlans.getCurrentBrazzavilleMonthBounds === 'function') {
      const bounds = window.KivoPlans.getCurrentBrazzavilleMonthBounds();
      startIso = bounds.startIso;
      endIso = bounds.endIso;
    } else {
      const now = new Date();
      startIso = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      endIso = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();
    }

    // 1. Documents vivants créés ce mois-ci avec un nom de client non vide
    const liveNamedDocs = docs.filter(d => {
      if (!d) return false;
      const clientName = (d.clientName || d.client_name || '').trim();
      if (!clientName || clientName === 'Client sans nom') return false;

      const rawDate = d.createdAt || d.created_at || d.issueDate || d.date_issued || d.date;
      if (!rawDate) return false;
      const dt = new Date(rawDate);
      if (isNaN(dt.getTime())) return false;
      const iso = dt.toISOString();
      return iso >= startIso && iso < endIso;
    });

    const liveDocIds = new Set(liveNamedDocs.map(d => d.id));

    // 2. Documents archivés/supprimés tracés dans activities pour ne pas décrémenter
    let archivedCount = 0;
    const activities = (this.state && this.state.activities) || [];
    activities.forEach(act => {
      if (act && act.type === 'document_created' && act.details && act.details.document_id) {
        if (!liveDocIds.has(act.details.document_id)) {
          const actDate = act.created_at || act.date || act.timestamp;
          if (actDate) {
            const dt = new Date(actDate);
            if (!isNaN(dt.getTime())) {
              const iso = dt.toISOString();
              if (iso >= startIso && iso < endIso) {
                archivedCount++;
              }
            }
          }
        }
      }
    });

    return liveDocIds.size + archivedCount;
  },

  /**
   * canUse(feature, meta) — Vérifie si la fonctionnalité est accessible avec le forfait actif.
   * @param {string} feature  - 'create_doc' | 'create_client' | 'template' | 'customizer' | 'ai' | 'team' | 'autosave' | 'stats'
   * @param {string} [meta]   - templateId si feature === 'template'
   * @returns {boolean}
   */
  getTemplateTierRequired: function (templateId) {
    const FREE_TEMPLATES = ['minimalist', 'corporate', 'elegant', 'modern', 'clean', 'editorial', 'premium'];
    if (FREE_TEMPLATES.includes(templateId)) return 'gratuit';
    const list = (window.KivoTemplates && Array.isArray(window.KivoTemplates.builtIn)) ? window.KivoTemplates.builtIn : [];
    const idx = list.findIndex(t => t.id === templateId);
    if (idx !== -1 && idx < 27) return 'pro';
    const PRO_FALLBACK = [
      'strategy', 'ribbon', 'ledger', 'prism', 'horizon', 'violet', 'cobalt', 'sage', 'mint', 'amber',
      'terracotta', 'olive', 'ocean', 'amberline', 'emeraldframe', 'skyblue', 'noirslant', 'azurearrow', 'tealcurve', 'cobaltarc'
    ];
    if (PRO_FALLBACK.includes(templateId)) return 'pro';
    return 'business';
  },

  canUse: function (feature, meta) {
    const plan = this.getPlan();
    switch (feature) {
      case 'create_doc':
      case 'new_document':
        if (plan.isGratuit) {
          const limit = (plan.features && plan.features.docsPerMonth) || 3;
          return this.getMonthlyDocsCount() < limit;
        }
        return true;
      case 'create_client':
        if (plan.isGratuit) {
          const limit = (plan.features && plan.features.maxClients) || 3;
          return (this.state.clients || []).length < limit;
        }
        return true;
      case 'template': {
        if (plan.isBusiness || (plan.features && plan.features.allTemplates)) return true;
        const req = this.getTemplateTierRequired(meta);
        if (req === 'gratuit') return true;
        if (req === 'pro') return !!plan.isPro;
        return false;
      }
      case 'customizer':
      case 'advancedStyle':
        return !!plan.features.advancedStyle;
      case 'ai':
        return plan.features.ai === true;
      case 'team':
        return !!plan.features.team;
      case 'autosave':
        return !!plan.features.autosave;
      case 'stats':
      case 'fullStats':
        return !!plan.features.fullStats;
      case 'integrations':
        return !!plan.features.integrations && plan.features.integrations !== 'soon';
      case 'notificationsEmail':
        return !!plan.features.notificationsEmail && plan.features.notificationsEmail !== 'soon';
      case 'exportCsv':
        return !!plan.features.exportCsv;
      case 'exportExcel':
        return !!plan.features.exportExcel;
      case 'multi_company':
        return this.getMaxCompanies() > 1;
      case 'create_company':
        return this.canCreateCompany();
      default:
        return true;
    }
  },

  /**
   * showUpgradePrompt(feature, meta) — Ouvre la modale d'upgrade explicite.
   * Aucune redirection silencieuse. Deux boutons : "Voir les forfaits" & "Fermer".
   */
  showUpgradePrompt: function (feature, meta) {
    const titleEl = document.getElementById('upgrade-prompt-title');
    const descEl  = document.getElementById('upgrade-prompt-desc');
    const MSGS = {
      create_doc:  {
        title: 'Limite du forfait Gratuit atteinte',
        desc:  'Vous avez utilisé vos 3 documents gratuits de ce mois-ci. Passez au forfait Pro ou Business pour créer des factures et devis en illimité.'
      },
      new_document: {
        title: 'Limite du forfait Gratuit atteinte',
        desc:  'Vous avez utilisé vos 3 documents gratuits de ce mois-ci. Passez au forfait Pro ou Business pour créer des factures et devis en illimité.'
      },
      create_client: {
        title: 'Limite de 3 clients atteinte',
        desc:  'Le forfait Gratuit permet d\'enregistrer jusqu\'à 3 clients. Passez au forfait Pro pour une gestion illimitée de votre carnet clients.'
      },
      template: (() => {
        const list = (window.KivoTemplates && Array.isArray(window.KivoTemplates.builtIn)) ? window.KivoTemplates.builtIn : [];
        const found = list.find(t => t.id === meta || t.name === meta);
        const reqTier = found ? this.getTemplateTierRequired(found.id) : 'pro';
        if (reqTier === 'business') {
          return {
            title: 'Modèle réservé au forfait Business',
            desc: `Le modèle « ${meta || 'sélectionné'} » est inclus dans le forfait Business (52 modèles complets). Gratuit : 7 modèles · Pro : 27 modèles.`
          };
        }
        return {
          title: 'Modèle réservé Pro & Business',
          desc: `Le modèle « ${meta || 'sélectionné'} » nécessite Pro (27 modèles) ou Business (52 modèles). Le forfait Gratuit inclut 7 modèles.`
        };
      })(),
      customizer: {
        title: 'Personnalisation avancée — Pro & Business',
        desc:  'La sauvegarde de modèles personnalisés est réservée aux forfaits Pro et Business.'
      },
      ai: {
        title: 'Assistant IA — Bientôt disponible',
        desc:  "L'assistant IA de génération intelligente arrive très prochainement pour les forfaits Pro et Business."
      },
      team: {
        title: 'Espace équipe — Business uniquement',
        desc:  "L'espace équipe et la collaboration multi-utilisateurs sont réservés au forfait Business (5 sièges inclus)."
      },
      autosave: {
        title: 'Sauvegarde automatique — Pro & Business',
        desc:  'La sauvegarde automatique des brouillons dans le cloud est réservée aux forfaits Pro et Business.'
      },
      integrations: {
        title: 'Intégrations & API — Bientôt disponible',
        desc:  'Les intégrations de passerelles de paiement et clés API arrivent prochainement pour le forfait Business.'
      },
      exportExcel: {
        title: 'Export Excel (.xlsx) — Pro & Business',
        desc:  "L'export Excel multi-onglets avec le détail des lignes d'articles est réservé aux forfaits Pro et Business. L'export CSV reste disponible pour tous les forfaits."
      },
      analyticsWhatsApp: {
        title: 'Résumé WhatsApp — Pro & Business',
        desc:  "Le partage instantané du résumé financier mensuel sur WhatsApp est réservé aux forfaits Pro et Business."
      },
      notificationsEmail: {
        title: 'Notifications & Alertes — Bientôt disponible',
        desc:  'Les alertes automatiques par email et WhatsApp sont en cours de déploiement et seront incluses automatiquement dans le forfait Business.'
      },
      multi_company: {
        title: 'Multi-entreprises — Pro & Business',
        desc:  "Le forfait Gratuit permet 1 seule entreprise. Passez au forfait Pro (jusqu'à 3 entreprises) ou Business (entreprises illimitées) pour gérer plusieurs entreprises séparément."
      },
      create_company: {
        title: 'Multi-entreprises — Pro & Business',
        desc:  "Le forfait Gratuit permet 1 seule entreprise. Passez au forfait Pro (jusqu'à 3 entreprises) ou Business (entreprises illimitées) pour gérer plusieurs entreprises séparément."
      }
    };
    const msg = MSGS[feature] || { title: 'Fonctionnalité réservée', desc: 'Cette fonctionnalité est disponible dans un forfait supérieur.' };
    if (titleEl) titleEl.textContent = msg.title;
    if (descEl)  descEl.textContent  = msg.desc;
    this.openModal('modal-upgrade-prompt');
  },

  _getSupportAddress: function () {
    return ['kivo', 'matique', '@', 'gmail.', 'com'].join('');
  },

  openSupportPage: function (topic) {
    this.navigate('support');
    this.loadSupportTickets();
    if (topic) {
      setTimeout(() => this.openSupportTicketModal(topic), 80);
    }
  },

  selectSupportTopic: function (topicText) {
    this.openSupportTicketModal(topicText);
  },

  submitSupportRedirect: function () {
    this.submitSupportTicket();
  },

  contactSupportEmail: function (subject, extraBody) {
    this.openSupportTicketModal();
    const msgEl = document.getElementById('support-message-input');
    if (msgEl && extraBody) msgEl.value = extraBody;
  },

  /**
   * Ouvre la modale « Nouveau ticket » en présélectionnant un sujet.
   */
  openSupportTicketModal: function (topic) {
    const sel = document.getElementById('support-topic-select');
    const msgEl = document.getElementById('support-message-input');
    const errEl = document.getElementById('support-ticket-error');
    if (msgEl) msgEl.value = '';
    if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
    if (sel && topic) {
      const match = Array.from(sel.options).find(o =>
        o.value.toLowerCase().includes(String(topic).toLowerCase()) ||
        o.textContent.toLowerCase().includes(String(topic).toLowerCase())
      );
      if (match) sel.value = match.value;
    }
    this.openModal('modal-support-ticket');
    setTimeout(() => { if (msgEl) msgEl.focus(); }, 150);
  },

  /**
   * Envoie un ticket au support : trace en base + e-mail à l'équipe.
   */
  submitSupportTicket: async function () {
    const sel = document.getElementById('support-topic-select');
    const msgEl = document.getElementById('support-message-input');
    const errEl = document.getElementById('support-ticket-error');
    const btn = document.getElementById('btn-support-submit');
    const subject = (sel && sel.value ? sel.value : '').trim();
    const message = (msgEl && msgEl.value ? msgEl.value : '').trim();
    const showError = (text) => {
      if (!errEl) return;
      errEl.textContent = text;
      errEl.style.display = 'block';
    };

    if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
    if (!subject) return showError('Choisissez un sujet.');
    if (message.length < 5) return showError('Décrivez votre demande (5 caractères minimum).');

    const label = btn ? btn.textContent : 'Créer le ticket';
    if (btn) { btn.disabled = true; btn.textContent = 'Envoi en cours...'; }

    try {
      const token = await this._getAuthAccessToken();
      if (!token) { this.handleSessionExpired(); return; }
      const res = await fetch('/api/support/ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ subject, message, page: this.activeView || 'support' })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Envoi impossible. Réessayez.');
      if (msgEl) msgEl.value = '';
      this.closeModal('modal-support-ticket', true);
      this.showToast(data.message || `Ticket ${data.ref} reçu.`, 'success', 6000);
      this.loadSupportTickets();
    } catch (e) {
      showError((e && e.message) || 'Envoi impossible. Vérifiez votre connexion.');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = label || 'Créer le ticket'; }
    }
  },

  /**
   * Charge les tickets du client et les affiche sur la page Support.
   */
  loadSupportTickets: async function (manual) {
    const listEl = document.getElementById('support-ticket-list');
    if (!listEl || !window.KivoAuth || !window.KivoAuth.user) return;
    try {
      const token = await this._getAuthAccessToken();
      if (!token) return;
      const res = await fetch('/api/support/ticket', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json().catch(() => ({}));
      this.renderSupportTickets(Array.isArray(data.tickets) ? data.tickets : []);
      if (manual) this.showToast('Demandes actualisées.', 'info', 2500);
    } catch (_) {
      // Silencieux : la page reste utilisable même si le chargement échoue.
    }
  },

  renderSupportTickets: function (tickets) {
    const listEl = document.getElementById('support-ticket-list');
    const emptyEl = document.getElementById('support-ticket-empty');
    if (!listEl) return;
    if (!tickets || tickets.length === 0) {
      listEl.innerHTML = '';
      if (emptyEl) emptyEl.style.display = 'block';
      return;
    }
    if (emptyEl) emptyEl.style.display = 'none';
    const esc = (v) => this.escapeHtml(String(v == null ? '' : v));
    listEl.innerHTML = tickets.map(t => {
      let dateLabel = '';
      if (t.createdAt) {
        try {
          dateLabel = new Date(t.createdAt).toLocaleString('fr-FR', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
          });
        } catch (_) {}
      }
      const meta = [t.ref ? '<strong>' + esc(t.ref) + '</strong>' : '', esc(dateLabel)].filter(Boolean).join(' · ');
      const excerpt = t.message
        ? `<div style="margin-top:0.55rem;font-size:0.82rem;color:var(--text-secondary);line-height:1.5;white-space:pre-wrap;max-height:4.5em;overflow:hidden;">${esc(t.message)}</div>`
        : '';
      return `
        <div style="border:1px solid var(--border-color);border-radius:12px;padding:0.9rem 1rem;background:var(--bg-card);">
          <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:flex-start;flex-wrap:wrap;">
            <div style="min-width:0;">
              <div style="font-size:0.9rem;font-weight:700;color:var(--text-primary);">${esc(t.subject || 'Demande')}</div>
              <div style="font-size:0.76rem;color:var(--text-secondary);margin-top:3px;">${meta}</div>
            </div>
            <span style="font-size:0.72rem;font-weight:700;color:#047857;background:#ECFDF5;border:1px solid #A7F3D0;padding:3px 9px;border-radius:999px;white-space:nowrap;">Reçu</span>
          </div>
          ${excerpt}
        </div>`;
    }).join('');
  },

  copySupportEmail: function () {
    this.openSupportPage();
  },

  /** Support siège supplémentaire : ouvre la page Support puis redirige vers le mail */
  requestAdditionalSeatWhatsApp: function () {
    this.openSupportPage('Siège supplémentaire Business');
  },

  /** Support abonnement : ouvre la page Support puis redirige vers le mail */
  contactSupportWhatsApp: function () {
    this.openSupportPage('Abonnement, code promo ou paiement');
  },

  /** Affiche un message dans la modale d'ajout de siège (toujours visible) + toast. */
  _seatError: function (message, type) {
    const el = document.getElementById('add-seat-error');
    if (el) {
      el.textContent = message;
      el.style.display = 'block';
    }
    if (message) this.showToast(message, type || 'warning', 7000);
  },

  _clearSeatError: function () {
    const el = document.getElementById('add-seat-error');
    if (el) {
      el.textContent = '';
      el.style.display = 'none';
    }
  },

  /** Ouvre la modale de paiement SasPay pour ajouter un siège supplémentaire */
  openAddSeatModal: function () {
    if (this.isTeamMember()) {
      this.showToast('L\'abonnement et les sièges sont gérés par le propriétaire de l\'entreprise.', 'info');
      return;
    }

    this._clearSeatError();
    const biz = (this.state && this.state.business) || {};
    const rawCycle = String(biz.subscriptionCycle || 'monthly').toLowerCase();
    const cycle = (rawCycle === 'annual' || rawCycle === 'yearly') ? 'annual' : 'monthly';
    const plansMod = window.KivoPlans;
    const bizPlan = plansMod ? plansMod.getPlan('business') : null;
    const seatAmount = cycle === 'annual'
      ? Number((bizPlan && bizPlan.pricing && bizPlan.pricing.extraSeatAnnual) || 14400)
      : Number((bizPlan && bizPlan.pricing && bizPlan.pricing.extraSeatMonthly) || 1500);
    const seatLabel = seatAmount.toLocaleString('fr-FR') + ' FCFA';
    const periodLabel = cycle === 'annual' ? ' / an' : ' / mois';

    const amountEl = document.getElementById('add-seat-amount');
    const periodEl = document.getElementById('add-seat-period');
    const badgeEl = document.getElementById('add-seat-cycle-badge');
    const payBtn = document.getElementById('btn-add-seat-pay');
    if (amountEl) amountEl.textContent = seatLabel;
    if (periodEl) periodEl.textContent = periodLabel;
    if (badgeEl) badgeEl.textContent = cycle === 'annual' ? 'Paiement pour 12 mois' : 'Paiement pour 1 mois';
    if (payBtn) {
      payBtn.disabled = false;
      payBtn.textContent = `Payer ${seatLabel}`;
    }

    this.openModal('modal-add-seat');
    // Rafraîchit l'état du paiement en arrière-plan (sans bloquer l'ouverture).
    this._refreshSasPayConfig();
  },

  /** Lance un vrai paiement SasPay pour un siège supplémentaire */
  startSeatPayment: async function () {
    if (this.isTeamMember()) {
      this._seatError('Les sièges sont gérés par le propriétaire de l\'entreprise.', 'info');
      return;
    }

    const planInfo = this.getPlan();
    if (!planInfo.isBusiness || planInfo.isExpired) {
      const currentName = (planInfo.planDef && planInfo.planDef.name) || planInfo.name || 'Gratuit';
      const reason = planInfo.isExpired
        ? 'Votre abonnement Business est expiré. Renouvelez-le depuis la page Forfaits pour pouvoir ajouter un siège.'
        : `Votre forfait actuel (${currentName}) ne permet pas d'ajouter un siège. Les sièges supplémentaires sont réservés au forfait Business actif.`;
      this._seatError(reason, 'warning');
      return;
    }

    this._clearSeatError();
    const btn = document.getElementById('btn-add-seat-pay');
    const originalText = btn ? btn.textContent : '';
    const setBtn = (text, disabled) => {
      if (!btn) return;
      btn.disabled = !!disabled;
      if (text) btn.textContent = text;
    };

    const token = await this._getAuthAccessToken();
    if (!token) {
      this._seatError('Veuillez vous connecter pour ajouter un siège.', 'warning');
      this.navigate('auth');
      return;
    }

    if (!this._saspayEnabled) {
      await this._refreshSasPayConfig();
    }
    if (!this._saspayEnabled) {
      const disabledMessages = {
        SASPAY_API_KEY_MISSING: 'Le paiement en ligne n\'est pas encore configuré sur le serveur. Contactez le support KIVO.',
        SUPABASE_SERVICE_ROLE_KEY_MISSING: 'Le paiement en ligne n\'est pas encore configuré sur le serveur. Contactez le support KIVO.',
        SASPAY_KEY_INVALID: 'Le paiement en ligne est momentanément indisponible. Contactez le support KIVO.',
        EMAIL_NOT_ALLOWED: 'Le paiement en ligne n\'est pas encore activé pour votre compte. Contactez le support KIVO.',
        COUNTRY_NOT_SUPPORTED: 'Le paiement en ligne n\'est pas disponible dans votre pays. Contactez le support KIVO.'
      };
      const msg = disabledMessages[this._saspayReason] || 'Le paiement en ligne est momentanément indisponible. Réessayez dans un instant.';
      this._seatError(msg, 'error');
      return;
    }

    setBtn('Préparation du paiement…', true);
    let isRedirecting = false;
    let errorText = '';
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000);

    try {
      this.showToast('Préparation du paiement du siège…', 'info');
      const res = await fetch('/api/payments/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          planId: 'seat',
          forceNew: true,
          workspace: (this._workspace && this._workspace.workspace) || 'personal'
        }),
        signal: controller.signal
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        this.handleSessionExpired();
        return;
      }
      if (!res.ok || !data.checkoutUrl) {
        errorText = data.error || `Impossible de démarrer le paiement (HTTP ${res.status}).`;
        console.error('[SasPay] Achat de siège échoué :', res.status, data);
        this._seatError(errorText, 'error');
        return;
      }

      isRedirecting = true;
      setBtn('Redirection vers le paiement…', true);
      window.location.href = data.checkoutUrl;
    } catch (err) {
      const isTimeout = err && err.name === 'AbortError';
      errorText = isTimeout
        ? 'Le serveur de paiement ne répond pas. Réessayez dans un instant.'
        : 'Impossible de joindre le serveur de paiement. Veuillez réessayer.';
      console.error('[SasPay] Erreur achat de siège :', err);
      this._seatError(errorText, 'error');
    } finally {
      clearTimeout(timeoutId);
      if (!isRedirecting) {
        setBtn(originalText, false);
      }
    }
  },

  updatePlanUsageBadge: function () {
    const badgeEl = document.getElementById('sidebar-plan-badge');
    if (!badgeEl) return;

    // Espace membre : forfait géré par l'entreprise, pas d'achat possible ici.
    if (this.isTeamMember()) {
      const company = (this._workspace && this._workspace.companyName) || 'Entreprise';
      const roleLabel = (this._workspace && this._workspace.memberRole) === 'directeur' ? 'Directeur' : 'Collaborateur';
      badgeEl.innerHTML = `
        <div class="sidebar-plan-pill business" style="cursor:default;background:rgba(79,70,229,0.2);border:1px solid rgba(129,140,248,0.38);border-radius:10px;padding:0.6rem 0.75rem;">
          <div style="display:flex;align-items:center;gap:6px;font-size:0.76rem;font-weight:700;color:#E0E7FF;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
            ${escapeHtml(roleLabel)}
          </div>
          <div style="font-size:0.7rem;color:#A5B4FC;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(company)}</div>
        </div>
      `;
      return;
    }

    const plan = this.getPlan();
    const count = this.getMonthlyDocsCount();
    const maxDocs = plan.features.docsPerMonth;

    if (plan.isGratuit) {
      const pct = Math.min(100, Math.round((count / maxDocs) * 100));
      const isLimit = count >= maxDocs;
      badgeEl.innerHTML = `
        <div class="sidebar-plan-pill gratuit ${isLimit ? 'limit-reached' : ''}" onclick="KivoApp.navigate('pricing')" title="Forfait Gratuit - Cliquez pour passer à Pro">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; font-size:0.75rem;">
            <span style="font-weight:600; color:#F8FAFC;">Plan Gratuit</span>
            <span style="font-weight:700; color:${isLimit ? '#FCA5A5' : '#A5B4FC'};">${count}/${maxDocs} docs</span>
          </div>
          <div style="height:4px; background:rgba(255,255,255,0.14); border-radius:2px; overflow:hidden;">
            <div style="width:${pct}%; height:100%; background:${isLimit ? '#EF4444' : '#6366F1'}; border-radius:2px; transition:width 0.3s ease;"></div>
          </div>
          ${isLimit ? `<div style="font-size:0.68rem; color:#FCA5A5; margin-top:3px; font-weight:600;">Limite atteinte • Passer à Pro →</div>` : `<div style="font-size:0.68rem; color:#94A3B8; margin-top:3px;">Passer à Pro (Illimité) →</div>`}
        </div>
      `;
    } else if (plan.isPro) {
      badgeEl.innerHTML = `
        <div class="sidebar-plan-pill pro" onclick="KivoApp.navigate('pricing')" title="Forfait Pro Actif">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-weight:700; color:#C7D2FE; font-size:0.76rem; display:inline-flex; align-items:center; gap:4px;">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
              PLAN PRO
            </span>
            <span style="font-size:0.68rem; background:rgba(99,102,241,0.25); color:#E0E7FF; padding:1px 6px; border-radius:10px; font-weight:600;">Illimité</span>
          </div>
        </div>
      `;
    } else {
      badgeEl.innerHTML = `
        <div class="sidebar-plan-pill business" onclick="KivoApp.navigate('team')" title="Forfait Business Actif">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-weight:700; color:#DDD6FE; font-size:0.76rem; display:inline-flex; align-items:center; gap:4px;">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              PLAN BUSINESS
            </span>
            <span style="font-size:0.68rem; background:rgba(139,92,246,0.28); color:#EDE9FE; padding:1px 6px; border-radius:10px; font-weight:600;">5 sièges</span>
          </div>
        </div>
      `;
    }
  },

  promptProTemplate: function (templateName) {
    this.showUpgradePrompt('template', templateName);
  },

  ensurePublicToken: async function (doc) {
    if (!doc) return null;
    let token = doc.public_token || doc.publicToken;
    const isWeakToken = !token || token.startsWith('tok_') || token.length !== 32 || token.includes('-');

    if (isWeakToken) {
      try {
        token = crypto.randomUUID().replace(/-/g, '');
      } catch (_) {
        token = (Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2)).substring(0, 32);
      }
      doc.public_token = token;
      doc.publicToken = token;
      this.saveState();

      if (window.KivoDb && window.KivoDb.supabase && doc.id) {
        window.KivoDb.supabase
          .from('documents')
          .update({ public_token: token })
          .eq('id', doc.id)
          .then(({ error }) => {
            if (error) console.error('[KivoApp] Failed to update public_token in Supabase:', error);
          })
          .catch(err => console.error('[KivoApp] Error updating public_token:', err));
      }
    }
    return token;
  },

  getPublicDocShareUrl: function (doc) {
    if (!doc) return '';
    const token = doc.public_token || doc.publicToken;
    if (token && token.length === 32 && !token.includes('-')) {
      return `${window.location.origin}/#public-doc?token=${token}`;
    }
    return `${window.location.origin}/#public-doc?id=${doc.id}`;
  },
  activeView: 'dashboard',
  selectedReminderTone: 'courtois',
  activeReminderDocId: null,
  pendingDeleteAction: null,

  /**
   * Hides the full-screen loading overlay with a smooth fade.
   * Must be called AFTER handleRoute() to guarantee no content flash.
   */
  _hideLoadingOverlay: function () {
    const overlay = document.getElementById('app-loading-overlay');
    if (!overlay) return;
    // Cancel the CSS safety-timeout animation so it doesn't interfere
    overlay.style.animation = 'none';
    overlay.style.opacity = '0';
    overlay.style.visibility = 'hidden';
    overlay.style.pointerEvents = 'none';
    // Remove from layout after transition
    setTimeout(() => { if (overlay) overlay.style.display = 'none'; }, 400);
  },

  /**
   * Shows the full-screen loading overlay (used during auth transitions).
   */
  _showLoadingOverlay: function () {
    const overlay = document.getElementById('app-loading-overlay');
    if (!overlay) return;
    overlay.style.opacity = '1';
    overlay.style.visibility = 'visible';
    overlay.style.pointerEvents = 'all';
  },

  /**
   * Génère un UUID v4 valide compatible avec le type uuid de PostgreSQL/Supabase.
   * Utilise crypto.randomUUID() natif si disponible, sinon un fallback RFC 4122.
   */
  generateUUID: function () {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    // Fallback RFC 4122 v4
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  },

  // ---------------------------------------------------------------------------
  // Multi-entreprises (Facturation)
  // L'entreprise active vit dans les champs top-level (business, documents,
  // clients, catalog, activities) : tout le code existant continue de
  // fonctionner sans réécriture. Les autres entreprises sont conservées dans
  // state.companySnapshots. Le forfait reste global (state.account).
  // ---------------------------------------------------------------------------

  _cloneData: function (value) {
    try { return JSON.parse(JSON.stringify(value)); } catch (_) { return value; }
  },

  _normalizeCompanyId: function (companyId) {
    if (!companyId || companyId === 'primary') return 'primary';
    return String(companyId);
  },

  getActiveCompanyId: function () {
    if (!this.state) return 'primary';
    return this._normalizeCompanyId(this.state.activeCompanyId || 'primary');
  },

  _blankCompanyData: function () {
    return {
      business: this._cloneData(this.BLANK_STATE.business),
      documents: [],
      clients: [],
      catalog: [],
      activities: []
    };
  },

  _copyAccountFieldsToBusiness: function (biz) {
    if (!biz) return;
    const acc = (this.state && this.state.account) || {};
    (this._GLOBAL_ACCOUNT_KEYS || []).forEach(k => {
      if (acc[k] !== undefined) biz[k] = acc[k];
    });
  },

  _captureAccountFieldsFromBusiness: function (biz) {
    if (!biz || !this.state) return;
    this.state.account = this.state.account || {};
    (this._GLOBAL_ACCOUNT_KEYS || []).forEach(k => {
      if (biz[k] !== undefined) this.state.account[k] = biz[k];
    });
  },

  ensureCompaniesStructure: function () {
    if (!this.state) this.state = this._cloneData(this.BLANK_STATE);
    const s = this.state;
    if (!s.business || typeof s.business !== 'object') {
      s.business = this._cloneData(this.BLANK_STATE.business);
    }
    if (!Array.isArray(s.companies)) s.companies = [];
    if (!s.companySnapshots || typeof s.companySnapshots !== 'object' || Array.isArray(s.companySnapshots)) {
      s.companySnapshots = {};
    }
    if (!s.account || typeof s.account !== 'object' || Array.isArray(s.account)) s.account = {};

    // Migration douce : les champs d'abonnement du business deviennent globaux
    (this._GLOBAL_ACCOUNT_KEYS || []).forEach(k => {
      if (s.business[k] !== undefined && s.account[k] === undefined) s.account[k] = s.business[k];
    });
    if (s.account.subscriptionTier === undefined && s.account.subscription_tier === undefined && s.account.current_plan === undefined) {
      s.account.subscriptionTier = s.business.subscriptionTier || 'Gratuit';
    }
    if (s.account.subscriptionStatus === undefined && s.account.subscription_status === undefined) {
      s.account.subscriptionStatus = s.business.subscriptionStatus || 'active';
    }

    // L'entreprise primaire existe toujours (migration de l'existant)
    if (!s.companies.some(c => c && c.id === 'primary')) {
      s.companies.unshift({
        id: 'primary',
        name: s.business.name || s.business.company_name || s.business.owner || 'Mon Entreprise',
        createdAt: s.business.createdAt || new Date().toISOString()
      });
    }
    // Nettoyage / normalisation des métadonnées + dédoublonnage
    const seen = new Set();
    s.companies = s.companies.filter(c => c && c.id).map(c => {
      const id = this._normalizeCompanyId(c.id);
      return {
        id: id,
        name: c.name || c.company_name || (id === 'primary' ? (s.business.name || 'Mon Entreprise') : 'Entreprise'),
        createdAt: c.createdAt || c.created_at || new Date().toISOString()
      };
    }).filter(c => {
      if (seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    });
    // Primaire en tête
    const primaryIdx = s.companies.findIndex(c => c.id === 'primary');
    if (primaryIdx > 0) {
      const [p] = s.companies.splice(primaryIdx, 1);
      s.companies.unshift(p);
    }
    if (!s.companies.some(c => c.id === 'primary')) {
      s.companies.unshift({ id: 'primary', name: s.business.name || 'Mon Entreprise', createdAt: new Date().toISOString() });
    }

    if (!s.activeCompanyId || !s.companies.some(c => c.id === s.activeCompanyId)) {
      s.activeCompanyId = 'primary';
    }

    // Le nom affiché de chaque entreprise suit son profil
    s.companies.forEach(c => {
      if (c.id === s.activeCompanyId) {
        const activeName = s.business.name || s.business.company_name;
        if (activeName) c.name = activeName;
      } else {
        const snap = s.companySnapshots[c.id];
        const snapName = snap && snap.business && (snap.business.name || snap.business.company_name);
        if (snapName) c.name = snapName;
      }
    });

    this._copyAccountFieldsToBusiness(s.business);
    return s;
  },

  getCompanies: function () {
    const s = this.ensureCompaniesStructure();
    return s.companies;
  },

  getActiveCompany: function () {
    const s = this.ensureCompaniesStructure();
    return s.companies.find(c => c.id === s.activeCompanyId) || s.companies[0];
  },

  getMaxCompanies: function () {
    const plan = this.getPlan();
    const fromLimits = plan && plan.features && plan.features.maxCompanies;
    if (typeof fromLimits === 'number') return fromLimits;
    if (plan && plan.isBusiness) return Infinity;
    if (plan && plan.isPro) return 3;
    return 1;
  },

  canCreateCompany: function () {
    return this.getCompanies().length < this.getMaxCompanies();
  },

  _companyLimitSummary: function () {
    const count = this.getCompanies().length;
    const max = this.getMaxCompanies();
    const plan = this.getPlan();
    const planName = (plan && (plan.planDef ? plan.planDef.name : plan.name)) || 'Gratuit';
    if (!isFinite(max)) return `${count} entreprise${count > 1 ? 's' : ''} · Forfait ${planName} (illimité)`;
    return `${count} / ${max} entreprise${max > 1 ? 's' : ''} utilisée${count > 1 ? 's' : ''} · Forfait ${planName}`;
  },

  showCompanyLimitPrompt: function () {
    const plan = this.getPlan();
    const planName = (plan && (plan.planDef ? plan.planDef.name : plan.name)) || 'Gratuit';
    const titleEl = document.getElementById('upgrade-prompt-title');
    const descEl = document.getElementById('upgrade-prompt-desc');
    let title = 'Multi-entreprises — Pro & Business';
    let desc = "Le forfait Gratuit permet 1 seule entreprise. Passez au forfait Pro (jusqu'à 3 entreprises) ou Business (entreprises illimitées) pour gérer plusieurs entreprises séparément.";
    if (plan && plan.isPro) {
      title = 'Limite de 3 entreprises atteinte (forfait Pro)';
      desc = "Votre forfait Pro permet jusqu'à 3 entreprises. Passez au forfait Business pour ajouter autant d'entreprises que nécessaire, sans limite.";
    } else if (planName.toLowerCase() === 'business') {
      // Ne devrait jamais arriver (illimité), mais on reste explicite
      title = 'Multi-entreprises';
      desc = "Le forfait Business permet d'ajouter des entreprises sans limite.";
    }
    if (titleEl) titleEl.textContent = title;
    if (descEl) descEl.textContent = desc;
    this.openModal('modal-upgrade-prompt');
  },

  switchCompany: async function (companyId, opts) {
    opts = opts || {};
    if (this.isTeamMember()) {
      this.showToast("La gestion des entreprises est réservée au propriétaire du compte.", 'info', 6000);
      return false;
    }
    this.ensureCompaniesStructure();
    const targetId = this._normalizeCompanyId(companyId);
    const currentId = this.state.activeCompanyId || 'primary';
    if (targetId === currentId) return true;
    const targetMeta = this.state.companies.find(c => c.id === targetId);
    if (!targetMeta) return false;

    // 1) Mémoriser l'entreprise active courante
    const curBiz = this._cloneData(this.state.business || {});
    const curMeta = this.state.companies.find(c => c.id === currentId);
    if (curMeta && curBiz.name) curMeta.name = curBiz.name;
    (this._GLOBAL_ACCOUNT_KEYS || []).forEach(k => { delete curBiz[k]; });
    this.state.companySnapshots[currentId] = {
      business: curBiz,
      documents: this._cloneData(this.state.documents || []),
      clients: this._cloneData(this.state.clients || []),
      catalog: this._cloneData(this.state.catalog || []),
      activities: this._cloneData(this.state.activities || [])
    };

    // 2) Charger l'entreprise cible
    const snap = this.state.companySnapshots[targetId];
    const defaultData = this._blankCompanyData();
    const targetBiz = (snap && snap.business) ? this._cloneData(snap.business) : defaultData.business;
    if (!targetBiz.name) targetBiz.name = targetMeta.name || 'Entreprise';
    (this._GLOBAL_ACCOUNT_KEYS || []).forEach(k => { delete targetBiz[k]; });

    this.state.business = targetBiz;
    this.state.documents = (snap && Array.isArray(snap.documents)) ? snap.documents : [];
    this.state.clients = (snap && Array.isArray(snap.clients)) ? snap.clients : [];
    this.state.catalog = (snap && Array.isArray(snap.catalog)) ? snap.catalog : [];
    this.state.activities = (snap && Array.isArray(snap.activities)) ? snap.activities : [];
    this.state.activeCompanyId = targetId;
    // Les données actives vivent désormais au top-level
    delete this.state.companySnapshots[targetId];
    this._copyAccountFieldsToBusiness(this.state.business);
    if (this.state.business.name) targetMeta.name = this.state.business.name;

    // 3) Réinitialiser les caches d'interface liés à l'entreprise
    this._settingsSnapshot = null;
    this._settingsPendingSubTab = null;
    this.saveState();
    if (typeof this._publishCaisseBizSnapshot === 'function') this._publishCaisseBizSnapshot();
    this.updateUserBrandingUI();
    if (typeof this.updatePlanUsageBadge === 'function') this.updatePlanUsageBadge();
    if (typeof this.updateSubscriptionExpiryBanner === 'function') this.updateSubscriptionExpiryBanner();
    this.renderCompanySwitcher();
    this.renderCompaniesSettings();

    // 4) Ne jamais éditer un document appartenant à l'ancienne entreprise
    const editorViews = ['document-builder', 'document-preview', 'builder', 'public-doc'];
    if (editorViews.includes(this.activeView)) {
      this.navigate('dashboard');
    } else if (this.activeView === 'settings') {
      if (typeof this.renderSettings === 'function') this.renderSettings('identity');
    } else if (typeof this.renderCurrentView === 'function') {
      this.renderCurrentView();
    }

    if (!opts.silent && targetMeta) {
      this.showToast(`Entreprise active : ${targetMeta.name}`, 'success');
    }
    return true;
  },

  onCompanySwitcherChange: function (value) {
    if (!value || value === this.getActiveCompanyId()) return;
    this.switchCompany(value);
  },

  renderCompanySwitcher: function () {
    const box = document.getElementById('company-switcher-box');
    if (!box) return;
    if (!this.state || this.isTeamMember()) {
      box.style.display = 'none';
      return;
    }
    this.ensureCompaniesStructure();
    const companies = this.state.companies || [];
    const activeId = this.state.activeCompanyId || 'primary';
    const select = document.getElementById('company-switcher-select');
    if (select) {
      select.innerHTML = companies.map(c => {
        const label = c.name || 'Entreprise';
        return `<option value="${escapeHtml(c.id)}" ${c.id === activeId ? 'selected' : ''}>${escapeHtml(label)}</option>`;
      }).join('');
    }
    const addBtn = document.getElementById('company-switcher-add-btn');
    if (addBtn) {
      addBtn.style.display = '';
      addBtn.title = this.canCreateCompany()
        ? 'Ajouter une entreprise'
        : 'Ajouter une entreprise (forfait supérieur requis)';
    }
    box.style.display = 'block';
  },

  openCompanyModal: function () {
    if (this.isTeamMember()) {
      this.showToast("La gestion des entreprises est réservée au propriétaire du compte.", 'info', 6000);
      return;
    }
    this.ensureCompaniesStructure();
    if (!this.canCreateCompany()) {
      this.showCompanyLimitPrompt();
      return;
    }
    const input = document.getElementById('new-company-name');
    const errEl = document.getElementById('new-company-error');
    if (input) input.value = '';
    if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
    const info = document.getElementById('new-company-limit-info');
    if (info) {
      const max = this.getMaxCompanies();
      info.textContent = isFinite(max)
        ? `${this._companyLimitSummary()} — chaque entreprise possède ses propres documents, clients, catalogue et réglages.`
        : `${this._companyLimitSummary()} — chaque entreprise possède ses propres documents, clients, catalogue et réglages.`;
    }
    this.openModal('modal-new-company');
    setTimeout(() => { try { if (input) input.focus(); } catch (_) {} }, 80);
  },

  submitCreateCompany: async function () {
    const input = document.getElementById('new-company-name');
    const errEl = document.getElementById('new-company-error');
    const btn = document.getElementById('btn-submit-new-company');
    const name = input ? input.value.trim() : '';
    const showErr = (msg) => {
      if (errEl) { errEl.textContent = msg; errEl.style.display = 'block'; }
    };
    if (!name) { showErr("Veuillez saisir le nom de la nouvelle entreprise."); return; }
    if (this.getCompanies().some(c => String(c.name || '').trim().toLowerCase() === name.toLowerCase())) {
      showErr("Une entreprise porte déjà ce nom.");
      return;
    }
    if (!this.canCreateCompany()) {
      this.closeModal('modal-new-company');
      this.showCompanyLimitPrompt();
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = 'Création...'; }
    try {
      const id = await this.createCompany(name);
      if (id) this.closeModal('modal-new-company');
    } catch (e) {
      console.error('[KivoApp] createCompany error:', e);
      showErr("Impossible de créer l'entreprise. Veuillez réessayer.");
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Créer et activer'; }
    }
  },

  createCompany: async function (name) {
    if (this.isTeamMember()) return null;
    this.ensureCompaniesStructure();
    if (!this.canCreateCompany()) {
      this.showCompanyLimitPrompt();
      return null;
    }
    const cleanName = String(name || '').trim() || 'Nouvelle entreprise';
    const id = this.generateUUID();
    const createdAt = new Date().toISOString();
    const year = new Date().getFullYear();
    const cur = this.state.business || {};
    const newBiz = this._cloneData(this.BLANK_STATE.business);
    newBiz.name = cleanName;
    newBiz.owner = cur.owner || '';
    newBiz.email = cur.email || '';
    newBiz.country = cur.country || newBiz.country;
    newBiz.currency = cur.currency || newBiz.currency;
    newBiz.currencySymbol = cur.currencySymbol || newBiz.currency;
    newBiz.defaultVatRate = cur.defaultVatRate !== undefined ? cur.defaultVatRate : 0;
    newBiz.invoicePrefix = `FAC-${year}-`;
    newBiz.quotePrefix = `DEV-${year}-`;
    newBiz.nextInvoiceNumber = 1001;
    newBiz.nextQuoteNumber = 1001;
    // Les coordonnées et l'identité propres à la nouvelle entreprise démarrent vides
    newBiz.phone = '';
    newBiz.address = '';
    newBiz.website = '';
    newBiz.taxId = '';
    newBiz.rccm = '';
    newBiz.niu = '';
    newBiz.vatNumber = '';
    newBiz.logoUrl = '';
    newBiz.logoText = (cleanName.replace(/[^A-Za-z0-9]/g, '').slice(0, 2) || 'EN').toUpperCase();
    newBiz.bankDetails = { bankName: '', accountName: '', accountNumber: '', iban: '', bic: '', mobileMoney: { wave: '', orangeMoney: '', mtn: '' } };
    newBiz.paymentMethods = [];
    newBiz.customTemplates = [];
    (this._GLOBAL_ACCOUNT_KEYS || []).forEach(k => { delete newBiz[k]; });

    this.state.companies.push({ id, name: cleanName, createdAt });
    this.state.companySnapshots[id] = {
      business: newBiz,
      documents: [],
      clients: [],
      catalog: [],
      activities: []
    };

    const switched = await this.switchCompany(id, { silent: true });
    if (!switched) return null;

    // Synchroniser le profil de la nouvelle entreprise vers Supabase (si connecté)
    try {
      if (this.supabaseConnected && window.KivoDb) {
        await this._cloudSaveActiveCompanyProfile();
      }
    } catch (e) {
      console.warn('[KivoApp] Nouvelle entreprise non synchronisée dans le cloud:', e);
    }
    this.showToast(`Entreprise « ${cleanName} » créée et activée.`, 'success');
    return id;
  },

  renameCompany: async function (companyId) {
    if (this.isTeamMember()) return;
    this.ensureCompaniesStructure();
    const id = this._normalizeCompanyId(companyId);
    if (id === 'primary') {
      this.showToast("Modifiez le nom de l'entreprise principale dans l'onglet Identité puis enregistrez.", 'info', 6000);
      if (this.activeView === 'settings') this.switchProfileTab('identity', true);
      return;
    }
    const meta = this.state.companies.find(c => c.id === id);
    if (!meta) return;
    let newName = null;
    try { newName = window.prompt("Nouveau nom de l'entreprise :", meta.name); } catch (_) { newName = null; }
    if (newName === null) return;
    const clean = String(newName).trim();
    if (!clean) { this.showToast('Le nom ne peut pas être vide.', 'warning'); return; }
    if (this.state.companies.some(c => c.id !== id && String(c.name || '').trim().toLowerCase() === clean.toLowerCase())) {
      this.showToast('Une autre entreprise porte déjà ce nom.', 'warning');
      return;
    }
    meta.name = clean;
    if (id === this.state.activeCompanyId) {
      this.state.business.name = clean;
      this._copyAccountFieldsToBusiness(this.state.business);
      this.updateUserBrandingUI();
    } else {
      const snap = this.state.companySnapshots[id];
      if (snap && snap.business) snap.business.name = clean;
    }
    this.saveState();
    this.renderCompanySwitcher();
    this.renderCompaniesSettings();
    this.updatePlanUsageBadge();
    if (this.supabaseConnected && window.KivoDb) {
      try {
        if (id === this.state.activeCompanyId) {
          await this._cloudSaveActiveCompanyProfile();
        } else {
          this._cloudSaveCompanyProfileById(id);
        }
      } catch (e) { console.warn('[KivoApp] Renommage non synchronisé:', e); }
    }
    this.showToast('Entreprise renommée.', 'success');
  },

  deleteCompany: function (companyId) {
    if (this.isTeamMember()) return;
    this.ensureCompaniesStructure();
    const id = this._normalizeCompanyId(companyId);
    if (id === 'primary') {
      this.showToast("L'entreprise principale ne peut pas être supprimée.", 'warning');
      return;
    }
    const meta = this.state.companies.find(c => c.id === id);
    if (!meta) return;
    this.confirmAction(
      `Supprimer l'entreprise « ${meta.name} » ?`,
      'Toutes ses factures, devis, clients, articles et réglages seront supprimés définitivement. Les autres entreprises ne sont pas touchées.',
      async () => {
        try {
          if (this.state.activeCompanyId === id) {
            await this.switchCompany('primary', { silent: true });
          }
          if (this.state.companySnapshots) delete this.state.companySnapshots[id];
          this.state.companies = (this.state.companies || []).filter(c => c.id !== id);
          this.saveState();
          this.renderCompanySwitcher();
          this.renderCompaniesSettings();
          this.updatePlanUsageBadge();
          if (this.supabaseConnected && window.KivoDb) {
            try { await this._cloudDeleteCompany(id); } catch (e) { console.warn('[KivoApp] Suppression cloud incomplète:', e); }
          }
          this.showToast(`Entreprise « ${meta.name} » supprimée.`, 'success');
        } catch (e) {
          console.error('[KivoApp] deleteCompany error:', e);
          this.showToast("Impossible de supprimer l'entreprise.", 'error');
        }
      },
      'Supprimer'
    );
  },

  renderCompaniesSettings: function () {
    const body = document.getElementById('companies-settings-body');
    if (!body) return;
    this.ensureCompaniesStructure();
    const companies = this.state.companies || [];
    const activeId = this.state.activeCompanyId || 'primary';
    const max = this.getMaxCompanies();
    const count = companies.length;
    const plan = this.getPlan();
    const planName = (plan && (plan.planDef ? plan.planDef.name : plan.name)) || 'Gratuit';
    const maxLabel = !isFinite(max) ? 'illimité' : String(max);
    const canAdd = count < max;
    const rows = companies.map(c => {
      const isActive = c.id === activeId;
      let docCount = 0, clientCount = 0, catalogCount = 0;
      if (isActive) {
        docCount = (this.state.documents || []).length;
        clientCount = (this.state.clients || []).length;
        catalogCount = (this.state.catalog || []).length;
      } else {
        const snap = this.state.companySnapshots[c.id] || {};
        docCount = (snap.documents || []).length;
        clientCount = (snap.clients || []).length;
        catalogCount = (snap.catalog || []).length;
      }
      const idAttr = escapeHtml(c.id);
      return `
        <div class="companies-row ${isActive ? 'is-active' : ''}" data-company-id="${idAttr}">
          <div class="companies-row-main">
            <div class="companies-row-avatar">${escapeHtml((String(c.name || 'E').trim().slice(0, 2) || 'E').toUpperCase())}</div>
            <div class="companies-row-info">
              <div class="companies-row-name">
                ${escapeHtml(c.name || 'Entreprise')}
                ${isActive ? '<span class="companies-badge-active">Active</span>' : ''}
                ${c.id === 'primary' ? '<span class="companies-badge-primary">Principale</span>' : ''}
              </div>
              <div class="companies-row-meta">${docCount} document${docCount > 1 ? 's' : ''} · ${clientCount} client${clientCount > 1 ? 's' : ''} · ${catalogCount} article${catalogCount > 1 ? 's' : ''}</div>
            </div>
          </div>
          <div class="companies-row-actions">
            ${isActive ? '' : `<button type="button" class="btn btn-primary btn-sm" onclick="KivoApp.switchCompany('${idAttr}')">Basculer</button>`}
            ${c.id === 'primary' ? '' : `<button type="button" class="btn btn-secondary btn-sm" onclick="KivoApp.renameCompany('${idAttr}')">Renommer</button>`}
            ${c.id === 'primary' ? '' : `<button type="button" class="btn btn-danger btn-sm" onclick="KivoApp.deleteCompany('${idAttr}')">Supprimer</button>`}
          </div>
        </div>
      `;
    }).join('');

    body.innerHTML = `
      <div class="companies-toolbar">
        <div>
          <div class="companies-plan-line">Forfait ${escapeHtml(planName)} · <strong>${count}${isFinite(max) ? ' / ' + maxLabel : ''}</strong> entreprise${count > 1 ? 's' : ''}${!isFinite(max) ? ' (illimité)' : ''}</div>
          <div class="companies-plan-hint">
            ${plan && plan.isBusiness
              ? 'Ajoutez autant d’entreprises que vous le souhaitez : chacune garde ses factures, devis, clients, articles et réglages séparés.'
              : plan && plan.isPro
                ? 'Le forfait Pro permet jusqu’à 3 entreprises. Chaque entreprise a ses propres documents, clients, articles et réglages.'
                : 'Le forfait Gratuit inclut 1 entreprise. Passez au forfait Pro (3 entreprises) ou Business (illimité) pour gérer plusieurs entreprises.'}
          </div>
        </div>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          ${canAdd
            ? `<button type="button" class="btn btn-primary" onclick="KivoApp.openCompanyModal()">+ Nouvelle entreprise</button>`
            : `<button type="button" class="btn btn-primary" onclick="KivoApp.showCompanyLimitPrompt()">Passer à plus d’entreprises</button>`}
          ${!plan || plan.isGratuit ? `<button type="button" class="btn btn-secondary" onclick="KivoApp.navigate('pricing')">Voir les forfaits</button>` : ''}
        </div>
      </div>
      <div class="companies-list">${rows}</div>
      <p class="companies-footnote">Le forfait et l’abonnement sont communs à toutes les entreprises. Chaque entreprise possède ses propres profils, coordonnées, mentions légales, numérotation, logo, clients, documents, catalogue et moyens de paiement.</p>
    `;
  },

  _businessToCloudPayload: function (biz) {
    biz = biz || {};
    return {
      company_name: biz.name || '',
      owner: biz.owner || '',
      email: biz.email || '',
      phone: biz.phone || '',
      address: biz.address || '',
      website: biz.website || '',
      fiscal_id: biz.taxId || '',
      rccm: biz.rccm || '',
      niu: biz.niu || '',
      currency: biz.currency || 'FCFA',
      invoice_prefix: biz.invoicePrefix || 'FAC-2026-',
      quote_prefix: biz.quotePrefix || 'DEV-2026-',
      default_vat_rate: biz.defaultVatRate !== undefined ? biz.defaultVatRate : 0,
      logo_url: biz.logoUrl || '',
      primary_color: biz.primaryColor || '#4F46E5',
      secondary_color: biz.secondaryColor || '#64748B',
      payment_methods: biz.paymentMethods || []
    };
  },

  _localProfileFromBusiness: function (biz) {
    const profile = this._cloneData(biz || {});
    (this._GLOBAL_ACCOUNT_KEYS || []).forEach(k => { delete profile[k]; });
    return profile;
  },

  /**
   * Enregistre le profil (et les réglages) de l'entreprise active vers
   * business_settings : ligne principale si 'primary', sinon entrée
   * extra_companies[companyId]. Retourne null si non connecté / membre.
   */
  saveSettingsToCloud: async function (extraPayload, opts) {
    if (!window.KivoDb || typeof window.KivoDb.saveSettings !== 'function') return null;
    if (!(window.KivoAuth && window.KivoAuth.user) || this.isTeamMember()) return null;
    this.ensureCompaniesStructure();
    const biz = this.state.business || {};
    const extra = extraPayload || {};
    const payload = Object.assign({}, this._businessToCloudPayload(biz), extra);
    // Le profil local complet doit aussi refléter les champs partiels envoyés
    // (ex. rccm/niu) pour que extra_companies[cid].local reste cohérent.
    const profileBiz = Object.assign({}, biz);
    const snakeToCamel = (window.KivoDb && window.KivoDb._SNAKE_TO_CAMEL) || {};
    Object.keys(extra).forEach(k => {
      const camelKey = snakeToCamel[k] || k.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
      profileBiz[camelKey] = extra[k];
    });
    return window.KivoDb.saveSettings(payload, Object.assign({
      companyId: this.getActiveCompanyId(),
      localProfile: this._localProfileFromBusiness(profileBiz)
    }, opts || {}));
  },

  _cloudSaveActiveCompanyProfile: async function () {
    if (!window.KivoDb || typeof window.KivoDb.saveSettings !== 'function') return null;
    if (!(window.KivoAuth && window.KivoAuth.user)) return null;
    if (this.isTeamMember()) return null;
    this.ensureCompaniesStructure();
    const activeId = this.state.activeCompanyId || 'primary';
    const meta = this.state.companies.find(c => c.id === activeId) || { id: activeId };
    const biz = this.state.business || {};
    return window.KivoDb.saveSettings(this._businessToCloudPayload(biz), {
      companyId: activeId,
      companyMeta: {
        name: biz.name || meta.name || 'Entreprise',
        createdAt: meta.createdAt || new Date().toISOString()
      },
      localProfile: this._localProfileFromBusiness(biz)
    });
  },

  _cloudSaveCompanyProfileById: function (companyId) {
    if (!window.KivoDb || typeof window.KivoDb.saveSettings !== 'function') return Promise.resolve(null);
    if (!(window.KivoAuth && window.KivoAuth.user) || this.isTeamMember()) return Promise.resolve(null);
    const id = this._normalizeCompanyId(companyId);
    const meta = (this.state.companies || []).find(c => c.id === id) || { id, name: 'Entreprise' };
    let biz = null;
    if (id === this.state.activeCompanyId) biz = this.state.business;
    else if (this.state.companySnapshots && this.state.companySnapshots[id]) biz = this.state.companySnapshots[id].business;
    if (!biz) return Promise.resolve(null);
    return window.KivoDb.saveSettings(this._businessToCloudPayload(biz), {
      companyId: id,
      companyMeta: { name: biz.name || meta.name, createdAt: meta.createdAt },
      localProfile: this._localProfileFromBusiness(biz)
    });
  },

  _cloudDeleteCompany: async function (companyId) {
    if (!window.KivoDb) return;
    const id = this._normalizeCompanyId(companyId);
    if (id === 'primary') return;
    if (typeof window.KivoDb.deleteCompanyData === 'function') {
      try { await window.KivoDb.deleteCompanyData(id); } catch (e) { console.warn('[KivoApp] deleteCompanyData:', e); }
    }
    if (typeof window.KivoDb.removeExtraCompany === 'function') {
      try { await window.KivoDb.removeExtraCompany(id); } catch (e) { console.warn('[KivoApp] removeExtraCompany:', e); }
    }
  },

  /**
   * Translations Dictionary for i18n (Français, English, Español)
   */
  translations: {
    fr: {
      appName: "KIVO MATIQUE",
      dashboard: "Tableau de bord",
      documents: "Documents",
      clients: "Clients",
      catalog: "Modèles",
      reminders: "Relances Intelligentes",
      analytics: "Statistiques",
      settings: "Paramètres",
      newDoc: "+ Nouveau document",
      save: "Enregistrer",
      cancel: "Annuler",
      delete: "Supprimer",
      confirmDelete: "Confirmer la suppression",
      paid: "Payée",
      overdue: "En retard",
      sent: "Envoyée",
      draft: "Brouillon",
      refunded: "Remboursée",
      cancelled: "Annulée",
      accepted: "Accepté",
      totalTtc: "TOTAL TTC",
      subtotalHt: "Sous-total HT",
      taxVat: "TVA / Taxe"
    },
    en: {
      appName: "KIVO MATIQUE",
      dashboard: "Dashboard",
      documents: "Documents",
      clients: "Clients",
      catalog: "Templates",
      reminders: "Smart Reminders",
      analytics: "Analytics",
      settings: "Settings",
      newDoc: "+ New Document",
      save: "Save",
      cancel: "Cancel",
      delete: "Delete",
      confirmDelete: "Confirm Deletion",
      paid: "Paid",
      overdue: "Overdue",
      sent: "Sent",
      draft: "Draft",
      refunded: "Refunded",
      cancelled: "Cancelled",
      accepted: "Accepted",
      totalTtc: "GRAND TOTAL",
      subtotalHt: "Subtotal (excl. tax)",
      taxVat: "VAT / Tax"
    },
    es: {
      appName: "KIVO MATIQUE",
      dashboard: "Panel de Control",
      documents: "Documentos",
      clients: "Clientes",
      catalog: "Plantillas",
      reminders: "Recordatorios",
      analytics: "Estadísticas",
      settings: "Ajustes",
      newDoc: "+ Nuevo Documento",
      save: "Guardar",
      cancel: "Cancelar",
      delete: "Eliminar",
      confirmDelete: "Confirmar eliminación",
      paid: "Pagado",
      overdue: "Vencido",
      sent: "Enviado",
      draft: "Borrador",
      refunded: "Reembolsado",
      cancelled: "Cancelado",
      accepted: "Aceptado",
      totalTtc: "TOTAL FINAL",
      subtotalHt: "Subtotal sin impuestos",
      taxVat: "IVA / Impuesto"
    }
  },

  /**
   * Default BLANK initial state for new users
   */
  BLANK_STATE: {
    isOnboarded: false,
    language: 'fr',
    userEmail: null,
    // NOTE: passwords are NEVER stored — auth is handled by Supabase
    business: {
      name: "Mon Entreprise",
      owner: "",
      email: "",
      phone: "",
      industry: "Prestations & Commerce",
      country: "Sénégal",
      currency: "FCFA",
      currencySymbol: "FCFA",
      defaultVatRate: 0,
      address: "",
      taxId: "",
      logoText: "KM",
      logoBg: "linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)",
      stripeKey: "pk_test_51KivoMastiqueDemoStripeKey998",
      invoicePrefix: "FAC-2026-",
      quotePrefix: "DEV-2026-",
      nextInvoiceNumber: 1001,
      nextQuoteNumber: 1001,
      bankDetails: { bankName: "", accountName: "", iban: "", mobileMoney: { wave: "", orangeMoney: "", mtn: "" } },
      subscriptionTier: "Gratuit",
      subscriptionStatus: "active"
    },
    // Multi-entreprises (Facturation) : l'entreprise active vit dans les champs
    // top-level (business, documents, clients, catalog, activities) pour ne pas
    // réécrire tout le code existant. Les autres vivent dans companySnapshots.
    companies: [
      { id: "primary", name: "Mon Entreprise", createdAt: null }
    ],
    activeCompanyId: "primary",
    companySnapshots: {},
    // Réglages globaux du compte (forfait, cycle, expiration) communs à toutes
    // les entreprises. Recopiés sur state.business pour la compatibilité.
    account: {
      subscriptionTier: "Gratuit",
      subscriptionStatus: "active"
    },
    clients: [],
    documents: [],
    catalog: [],
    activities: []
  },

  /**
   * Returns a user-scoped localStorage key.
   * Each user's data is isolated under their own key to prevent data bleed.
   */
  getUserStorageKey: function () {
    const userId = window.KivoAuth?.user?.id || null;
    if (!userId) return 'kivo_app_state_guest';
    const ownerId = window.KivoDb && window.KivoDb.workspaceOwnerId;
    const scopeSuffix = (ownerId && ownerId !== userId) ? `company_${ownerId}` : 'personal';
    return `kivo_app_state_${userId}_${scopeSuffix}`;
  },

  _getWorkspacePrefKey: function () {
    const userId = window.KivoAuth?.user?.id || null;
    return userId ? `kivo_workspace_${userId}` : 'kivo_workspace';
  },

  /**
   * Initializes application state and router
   * Centralized single source of truth for boot & routing
   */
  init: async function () {
    console.log("[KivoApp] Initializing KIVO MATIQUE application...");

    // ── FIX CRITIQUE : PORTAL PATTERN — Déplacer toutes les modales en enfant direct de <body> ──
    // Cela échappe à tout contexte d'empilement (stacking context) parent qui pourrait piéger
    // leur z-index (ex: .app-wrapper avec position:relative, ou sidebar avec position:fixed/z-index:40).
    // Sans ce fix, z-index:99999 sur une modale imbriquée dans un sous-contexte ne garantit
    // pas qu'elle passe AU-DESSUS d'éléments dans un autre contexte d'empilement (la sidebar).
    (function escapeModalsToBody() {
      const modalIds = [
        'modal-confirm-logout',
        'modal-confirm-delete',
        'modal-invite-member',
        'modal-new-doc-choice',
        'modal-upgrade-prompt',
        'modal-ai-prompt',
        'modal-whatsapp-share',
        'modal-payment-checkout',
        'modal-new-client',
        'modal-new-company',
        'modal-builder-catalog',
        'modal-catalog-item',
        'modal-client-details',
        'modal-change-password',
        'modal-connected-accounts',
        'modal-add-seat',
        'modal-template-editor'
      ];
      modalIds.forEach(function(id) {
        const el = document.getElementById(id);
        if (el && el.parentElement !== document.body) {
          document.body.appendChild(el);
          console.log('[DEBUG-MODAL] Portal fix: modale', id, 'déplacée en enfant direct de <body>.');
        }
      });
    })();

    // ── SÉCURITÉ AU DÉMARRAGE : nettoyer tout verrouillage de scroll résiduel ──
    document.body.style.overflow = '';
    document.body.classList.remove('modal-open', 'no-scroll');
    this.isSessionLoading = true;

    // Safety timeout: force-hide the overlay after 30 s in case of unexpected silence
    const _overlayTimeout = setTimeout(() => {
      console.warn('[KivoApp] Safety timeout: force-hiding loading overlay after 30 s.');
      this._hideLoadingOverlay();
    }, 30000);

    const _withTimeout = (promise, ms = 10000, errorMsg = 'Timeout') => {
      return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error(errorMsg)), ms))
      ]);
    };

    try {
      if (!this.state) {
        this.state = JSON.parse(JSON.stringify(this.BLANK_STATE));
      }
      this.setupRouting();
      this.setupEventListeners();
      this.initSpatial3DEffects();

      // 1. Check if returning from Google OAuth or an expired Supabase auth/confirmation link
      const hasOAuthCallback = window.location.hash.includes('access_token=') || window.location.search.includes('code=');
      const _rawHashParams = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
      const _rawSearchParams = new URLSearchParams(window.location.search || '');
      const _authErrCode = _rawHashParams.get('error_code') || _rawSearchParams.get('error_code') || '';
      const _authErr = _rawHashParams.get('error') || _rawSearchParams.get('error') || '';
      const _authErrDesc = _rawHashParams.get('error_description') || _rawSearchParams.get('error_description') || '';
      if (_authErrCode || _authErr) {
        if (_authErrCode === 'otp_expired' || /expired|invalid/i.test(_authErrDesc)) {
          this._pendingAuthLinkError = "Ce lien e-mail a expiré ou a déjà été utilisé. Connectez-vous avec votre mot de passe ou demandez un nouveau lien.";
        } else {
          this._pendingAuthLinkError = _authErrDesc || "Le lien de connexion est invalide. Veuillez réessayer.";
        }
        try {
          if (window.history && window.history.replaceState) {
            window.history.replaceState(null, '', window.location.pathname + '#auth');
          } else {
            window.location.hash = '#auth';
          }
        } catch (_) {}
      }

      // 2. Initialize Auth client with 25s timeout (graceful fallback if network is slow/offline)
      if (window.KivoAuth && typeof window.KivoAuth.init === 'function') {
        try {
          await _withTimeout(window.KivoAuth.init(), 25000, 'Auth init timeout (25s)');
        } catch (authErr) {
          console.warn('[KivoApp] Auth init timed out or network error, proceeding with guest mode:', authErr?.message || authErr);
        }
      }

      const session = window.KivoAuth?.session || null;
      const user = window.KivoAuth?.user || null;

      // Session expirée lors d'une visite précédente : on déconnecte et on
      // affiche directement l'écran de connexion avec le message explicite.
      try {
        if (!user && localStorage.getItem('kivo_session_expired') === '1') {
          localStorage.removeItem('kivo_session_expired');
          this._pendingAuthLinkError = 'Votre session a expiré. Veuillez vous reconnecter.';
          window.location.hash = '#auth?tab=login';
        }
      } catch (_) {}

      // Retour d'une invitation d'équipe (lien magique ou OAuth Google) :
      // revient sur la racine (URL déjà autorisée côté Supabase), puis on ouvre
      // la page d'acceptation avec le jeton.
      const _inviteTarget = this._getPendingInviteRedirect();
      if (_inviteTarget) {
        this._clearPendingInviteRedirect();
        window.location.replace(_inviteTarget);
        return;
      }

      // If returning from OAuth, clean URL hash/query smoothly without breaking router
      if (hasOAuthCallback && session) {
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, '', window.location.pathname);
        }
      }

      if (user) {
        localStorage.removeItem('kivo_app_state'); // Purge legacy unscoped state
        localStorage.removeItem(`kivo_app_state_${user.id}`); // Purge legacy non-workspace-scoped cache
        localStorage.removeItem('kivo_workspace'); // Purge legacy non-user-scoped workspace pref

        // Détermine l'espace de travail : propriétaire ou membre d'une équipe.
        // Doit être fait AVANT le chargement des données pour scoper les requêtes.
        await this.resolveWorkspaceRole();

        this.loadState();
        this.state.userEmail = user.email || '';
        this.supabaseConnected = true;

        // Sync user data from Supabase with 25s timeout (mobile networks can be slow)
        try {
          await _withTimeout(this.syncFromSupabase(), 25000, 'Supabase sync timeout (25s)');
        } catch (e) {
          // Timeout or network error: continue with local state, don't block the user
          console.warn('[KivoApp] Supabase sync skipped (timeout/offline), using local state:', e.message);
          this.supabaseConnected = false;
        }

        if (this._memberInactive) {
          this.showToast("L'abonnement Business de votre entreprise a expiré. Contactez votre directeur pour le renouveler.", 'error', 9000);
        }

        // If user is not onboarded yet, pre-fill form with OAuth/signup metadata
        if (!this.state.isOnboarded) {
          this.prefillOnboardingWithAuthUser(user);
        }

        this.isSessionLoading = false;
        this.handleRoute();
        this._isInitialized = true;
      } else {
        // Unauthenticated visitor: start with clean blank state, no fake data
        console.log('[KivoApp] Visitor session — rendering public landing view.');
        this.supabaseConnected = false;
        this.state = JSON.parse(JSON.stringify(this.BLANK_STATE));
        this.state.isOnboarded = false;
        this.isSessionLoading = false;
        this.handleRoute();
        this._isInitialized = true;
      }
    } catch (err) {
      console.error("[KivoApp] Erreur critique au démarrage :", err);
      this.showStartupErrorScreen(err);
    } finally {
      clearTimeout(_overlayTimeout);
      this.isSessionLoading = false;
      this._hideLoadingOverlay();
    }
  },

  /**
   * Displays a clean error screen with a "Réessayer" button on critical boot failure
   */
  showStartupErrorScreen: function (err) {
    let errContainer = document.getElementById('app-error-screen');
    if (!errContainer) {
      errContainer = document.createElement('div');
      errContainer.id = 'app-error-screen';
      errContainer.style.cssText = 'position:fixed;inset:0;z-index:99999;background:var(--bg-main,#F4F7FA);display:flex;align-items:center;justify-content:center;padding:24px;font-family:Inter,sans-serif;';
      document.body.appendChild(errContainer);
    }
    const errMsg = (err && err.message) ? err.message : 'Une erreur inattendue est survenue au démarrage.';
    const safeMsg = this._escapeHtml ? this._escapeHtml(errMsg) : errMsg;
    errContainer.innerHTML = `
      <div style="max-width:440px;width:100%;background:#ffffff;border:1px solid #E2E8F0;border-radius:16px;box-shadow:0 20px 25px -5px rgba(0,0,0,0.1),0 10px 10px -5px rgba(0,0,0,0.04);padding:32px;text-align:center;">
        <div style="width:52px;height:52px;border-radius:12px;background:#FEE2E2;color:#DC2626;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        </div>
        <h2 style="font-family:Outfit,sans-serif;font-size:1.25rem;font-weight:700;color:#0F172A;margin-bottom:8px;">Impossible de charger KIVO MATIQUE</h2>
        <p style="font-size:0.9rem;color:#64748B;line-height:1.5;margin-bottom:24px;">${safeMsg}</p>
        <button onclick="window.location.reload()" style="display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px 20px;border-radius:10px;background:linear-gradient(135deg,#2563EB,#7C3AED);color:#fff;font-weight:600;font-size:0.95rem;border:none;cursor:pointer;box-shadow:0 4px 12px rgba(37,99,235,0.25);">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
          Réessayer
        </button>
      </div>
    `;
    errContainer.style.display = 'flex';
  },

  _getPendingInviteRedirect: function () {
    try {
      const p = new URLSearchParams(window.location.search);
      let tok = p.get('invite_token') || '';
      let eml = p.get('invite_email') || '';
      if (!tok) {
        const storedTok = localStorage.getItem('kivo_pending_invite_token') || '';
        const storedTs = Number(localStorage.getItem('kivo_pending_invite_ts') || 0);
        if (storedTok && (!storedTs || (Date.now() - storedTs) < 15 * 60 * 1000)) {
          tok = storedTok;
          eml = localStorage.getItem('kivo_pending_invite_email') || '';
        }
      }
      if (!tok) return null;
      return '/accept-invite.html?token=' + encodeURIComponent(tok) +
        (eml ? '&email=' + encodeURIComponent(eml) : '');
    } catch (_) {
      return null;
    }
  },

  _clearPendingInviteRedirect: function () {
    try {
      localStorage.removeItem('kivo_pending_invite_token');
      localStorage.removeItem('kivo_pending_invite_email');
      localStorage.removeItem('kivo_pending_invite_ts');
    } catch (_) {}
  },

  /**
   * Central callback when a user authenticates (via email form or OAuth)
   */
  onUserAuthenticated: async function (user) {
    if (!user) return;
    const pendingInvite = this._getPendingInviteRedirect();
    if (pendingInvite) {
      this._clearPendingInviteRedirect();
      window.location.replace(pendingInvite);
      return;
    }
    if (this._isAuthenticating) return;
    const now = Date.now();
    if (this._lastAuthUserId === user.id && (now - (this._lastAuthTimestamp || 0)) < 4000) {
      console.log('[KivoApp] Debouncing duplicate onUserAuthenticated within 4s for:', user.id);
      return;
    }
    this._isAuthenticating = true;
    this._lastAuthUserId = user.id;
    this._lastAuthTimestamp = now;
    this.isSessionLoading = true;
    this._showLoadingOverlay(); // Block all UI until session + settings resolved

    try {
      console.log('[KivoApp] onUserAuthenticated for:', user.email);

      // Résoudre l'espace de travail AVANT de charger les données : un membre
      // d'équipe doit lire/écrire dans l'espace du propriétaire dès la connexion.
      localStorage.removeItem(`kivo_app_state_${user.id}`);
      localStorage.removeItem('kivo_workspace');
      await this.resolveWorkspaceRole();

      this.loadState();
      this.state.userEmail = user.email || '';
      this.supabaseConnected = true;

      try {
        await this.syncFromSupabase();
      } catch (e) {
        console.error('[KivoApp] syncFromSupabase error:', e);
      }

      this.isSessionLoading = false;

      if (this._memberInactive) {
        this.showToast("L'abonnement Business de votre entreprise a expiré. Contactez votre directeur pour le renouveler.", 'error', 9000);
      }

      if (this.state.isOnboarded) {
        this.showToast(this._t('toast_login_success'), "success");
        this.navigate('dashboard');
        // Forfait choisi sur la page d'accueil avant connexion : on ouvre
        // immédiatement le paiement SasPay.
        this._consumePendingPlanCheckout();
      } else {
        this.prefillOnboardingWithAuthUser(user);
        this.showToast(this._t('toast_welcome_setup'), "info");
        this.navigate('onboarding');
      }
      this._hideLoadingOverlay();
    } finally {
      this.isSessionLoading = false;
      this._isAuthenticating = false;
    }
  },

  /**
   * Pre-fills wizard fields with the real authenticated user's details.
   * Called after OAuth/email sign-in when onboarding is needed.
   */
  prefillOnboardingWithAuthUser: function (user) {
    if (!user) return;
    // Legacy hidden compat fields
    const emailEl = document.getElementById('onboard-biz-email');
    if (emailEl) emailEl.value = user.email || '';
    const ownerEl = document.getElementById('onboard-biz-owner');
    if (ownerEl && !ownerEl.value) {
      const metaName = user.user_metadata?.full_name || user.user_metadata?.name || '';
      ownerEl.value = metaName || (user.email ? user.email.split('@')[0] : '');
    }
    // Wizard fields
    const wzEmail = document.getElementById('wz-email');
    if (wzEmail && !wzEmail.value) wzEmail.value = user.email || '';
    const wzOwner = document.getElementById('wz-owner');
    if (wzOwner && !wzOwner.value) {
      const metaName = user.user_metadata?.full_name || user.user_metadata?.name || '';
      wzOwner.value = metaName || (user.email ? user.email.split('@')[0] : '');
    }
    // Init wizard state if not already set
    if (!this._wizard) this.wizardInit();
  },

  /**
   * Tests Supabase connectivity and syncs cloud data into local state
   */
  initSupabase: async function () {
    if (!window.KivoDb) return;
    try {
      const { data: { session } } = await KivoDb.supabase.auth.getSession();
      if (!session) {
        return;
      }
      this.supabaseConnected = true;
      await this.resolveWorkspaceRole();
      await this.syncFromSupabase();
    } catch (e) {
      console.error('[KivoApp] Supabase init error:', e);
    }
  },

  /**
   * Convertit une ligne `business_settings` (ou un profil d'entreprise
   * secondaire) en profil `state.business` local, en conservant les valeurs de
   * `baseBusiness` non fournies par le cloud.
   */
  _mapCloudProfileToBusiness: function (src, baseBusiness) {
    const s = src || {};
    const base = baseBusiness
      ? this._cloneData(baseBusiness)
      : this._cloneData(this.BLANK_STATE.business);
    // Champs locaux d'abord (pour les profils secondaires stockés en JSON)
    const localSrc = (s.local && typeof s.local === 'object') ? s.local : null;
    const merged = localSrc ? Object.assign({}, base, this._cloneData(localSrc)) : base;

    let parsedCustomTemplates = merged.customTemplates || [];
    if (Array.isArray(s.custom_templates)) parsedCustomTemplates = s.custom_templates;
    else if (typeof s.custom_templates === 'string') {
      try { parsedCustomTemplates = JSON.parse(s.custom_templates); } catch (_) { parsedCustomTemplates = merged.customTemplates || []; }
    }

    return Object.assign(merged, {
      name: s.company_name || s.name || localSrc?.name || merged.name,
      owner: s.owner || localSrc?.owner || merged.owner,
      email: s.email || localSrc?.email || merged.email,
      phone: s.phone || localSrc?.phone || merged.phone,
      website: s.website || localSrc?.website || merged.website || '',
      industry: s.industry || localSrc?.industry || merged.industry,
      country: s.country || localSrc?.country || merged.country,
      currency: s.currency || localSrc?.currency || merged.currency,
      defaultVatRate: s.default_vat_rate !== undefined
        ? s.default_vat_rate
        : (localSrc && localSrc.defaultVatRate !== undefined ? localSrc.defaultVatRate : merged.defaultVatRate),
      address: s.address || localSrc?.address || merged.address,
      taxId: s.fiscal_id || s.tax_id || localSrc?.taxId || merged.taxId,
      logoUrl: s.logo_url || s.logoUrl || localSrc?.logoUrl || merged.logoUrl || '',
      invoicePrefix: s.invoice_prefix || localSrc?.invoicePrefix || merged.invoicePrefix,
      quotePrefix: s.quote_prefix || localSrc?.quotePrefix || merged.quotePrefix,
      rccm: (s.rccm !== undefined && s.rccm !== null) ? s.rccm : (localSrc?.rccm ?? merged.rccm ?? ''),
      niu: (s.niu !== undefined && s.niu !== null) ? s.niu : (localSrc?.niu ?? merged.niu ?? ''),
      paymentMethods: Array.isArray(s.payment_methods)
        ? s.payment_methods
        : (Array.isArray(localSrc?.paymentMethods) ? localSrc.paymentMethods : (merged.paymentMethods || [])),
      nextInvoiceNumber: s.next_invoice_number || localSrc?.nextInvoiceNumber || merged.nextInvoiceNumber,
      nextQuoteNumber: s.next_quote_number || localSrc?.nextQuoteNumber || merged.nextQuoteNumber,
      visualTemplate: (s.visual_template && s.visual_template !== 'classic')
        ? s.visual_template
        : ((merged.visualTemplate && merged.visualTemplate !== 'classic') ? merged.visualTemplate : 'minimalist'),
      primaryColor: (!s.primary_color || s.primary_color === '#000000' || s.primary_color === '#000')
        ? (localSrc?.primaryColor || merged.primaryColor || '#4F46E5')
        : s.primary_color,
      secondaryColor: (!s.secondary_color || s.secondary_color === '#000000' || s.secondary_color === '#000')
        ? (localSrc?.secondaryColor || merged.secondaryColor || '#64748B')
        : s.secondary_color,
      logoSize: s.logo_size !== undefined ? s.logo_size : (merged.logoSize || 100),
      logoPosition: s.logo_position || merged.logoPosition || 'right',
      invoicePageSize: s.invoice_page_size || merged.invoicePageSize || 'a4',
      customTemplates: parsedCustomTemplates
    });
  },

  _mergeExtraCompanyProfile: function (companyId, entry, baseBusiness) {
    // Les entrées `extra_companies` contiennent le profil local complet dans `.local`
    // (et les colonnes cloud à plat pour la compatibilité / lecture externe).
    // `_mapCloudProfileToBusiness` part de `.local` puis applique les colonnes cloud.
    const mapped = this._mapCloudProfileToBusiness(entry || {}, baseBusiness);
    (this._GLOBAL_ACCOUNT_KEYS || []).forEach(k => { delete mapped[k]; });
    if (!mapped.name) {
      mapped.name = (entry && (entry.name || (entry.local && entry.local.name))) || 'Entreprise';
    }
    return mapped;
  },

  _mapCloudClientRow: function (c) {
    const rawDbType = (c.type || '').toLowerCase();
    const kivoType = (rawDbType === 'particulier' || rawDbType === 'individual' || rawDbType === 'person' || rawDbType === 'b2c')
      ? 'B2C' : 'B2B';
    return {
      id: c.id,
      name: c.name,
      type: kivoType,
      clientType: kivoType,
      company: c.company || '',
      contactName: c.contact_name || '',
      taxId: c.tax_id || '',
      email: c.email || '',
      phone: c.phone || '',
      address: c.address || '',
      totalInvoiced: Number(c.total_invoiced) || 0,
      totalPaid: Number(c.total_paid) || 0,
      balanceDue: Number(c.balance_due) || 0
    };
  },

  _mapCloudCatalogRow: function (p) {
    return {
      id: p.id,
      name: p.name,
      description: p.description || '',
      price: Number(p.price) || 0,
      unit: p.unit || 'unité',
      taxRate: p.tax_rate !== undefined ? Number(p.tax_rate) : 18
    };
  },

  _mapCloudDocumentRow: function (d) {
    let parsedItems = d.items || [];
    let storedIssueDate = d.issue_date || (d.created_at ? d.created_at.split('T')[0] : '') || '';
    let storedDueDate = d.date_due || d.due_date || '';
    let storedCurrency = d.currency || 'FCFA';

    let storedPrimaryColor = null;
    let storedSecondaryColor = null;
    let storedBgColor = null;
    let storedTemplateId = null;
    let storedMeta = null;

    if (typeof parsedItems === 'string') {
      try {
        const wrapper = JSON.parse(parsedItems);
        if (wrapper && !Array.isArray(wrapper) && Array.isArray(wrapper.lines)) {
          storedMeta = wrapper;
          parsedItems = wrapper.lines;
          storedIssueDate = wrapper.issueDate || storedIssueDate;
          storedDueDate = wrapper.dueDate || storedDueDate;
          storedCurrency = wrapper.currency || storedCurrency;
          storedPrimaryColor = wrapper.primaryColor || null;
          storedSecondaryColor = wrapper.secondaryColor || null;
          storedBgColor = wrapper.bgColor || null;
          storedTemplateId = (wrapper.templateId && wrapper.templateId !== 'classic') ? wrapper.templateId : null;
        } else if (Array.isArray(wrapper)) {
          parsedItems = wrapper;
        } else {
          parsedItems = [];
        }
      } catch (_) { parsedItems = []; }
    } else if (parsedItems && !Array.isArray(parsedItems) && Array.isArray(parsedItems.lines)) {
      storedMeta = parsedItems;
      storedIssueDate = parsedItems.issueDate || storedIssueDate;
      storedDueDate = parsedItems.dueDate || storedDueDate;
      storedCurrency = parsedItems.currency || storedCurrency;
      storedPrimaryColor = parsedItems.primaryColor || null;
      storedSecondaryColor = parsedItems.secondaryColor || null;
      storedBgColor = parsedItems.bgColor || null;
      storedTemplateId = (parsedItems.templateId && parsedItems.templateId !== 'classic') ? parsedItems.templateId : null;
      parsedItems = parsedItems.lines;
    }

    const resolvedTpl = storedTemplateId || 'minimalist';
    const metaFields = storedMeta ? {
      docTitleText: storedMeta.docTitleText,
      subject: storedMeta.subject,
      showSubject: storedMeta.showSubject,
      showLogo: storedMeta.showLogo,
      logoSize: storedMeta.logoSize,
      logoPosition: storedMeta.logoPosition,
      logoUrl: storedMeta.logoUrl,
      issuerName: storedMeta.issuerName,
      issuerAddress: storedMeta.issuerAddress,
      issuerPhone: storedMeta.issuerPhone,
      issuerEmail: storedMeta.issuerEmail,
      issuerLegal: storedMeta.issuerLegal,
      clientAddress: storedMeta.clientAddress,
      columnLabels: storedMeta.columnLabels,
      labels: storedMeta.labels,
      showVat: storedMeta.showVat,
      showDiscount: storedMeta.showDiscount,
      discountType: storedMeta.discountType,
      discountVal: storedMeta.discountVal,
      showDeposit: storedMeta.showDeposit,
      depositAmount: storedMeta.depositAmount,
      showPaymentMethods: storedMeta.showPaymentMethods,
      selectedPaymentMethods: storedMeta.selectedPaymentMethods,
      paymentConfig: storedMeta.paymentConfig,
      paymentDetails: storedMeta.paymentDetails,
      showNotes: storedMeta.showNotes,
      showThankYou: storedMeta.showThankYou,
      thankYouText: storedMeta.thankYouText,
      showLegalNotices: storedMeta.showLegalNotices,
      legalNoticesText: storedMeta.legalNoticesText,
      createdByName: storedMeta.createdByName || '',
      createdByEmail: storedMeta.createdByEmail || '',
      createdByUserId: storedMeta.createdByUserId || '',
      createdByRole: storedMeta.createdByRole || '',
      updatedByName: storedMeta.updatedByName || '',
      updatedByEmail: storedMeta.updatedByEmail || ''
    } : {};

    const mapped = Object.assign({
      id: d.id,
      number: d.number,
      type: d.type || 'invoice',
      status: d.status || 'draft',
      currency: storedCurrency,
      clientId: d.client_id,
      clientName: d.client_name,
      clientType: d.client_type,
      clientTaxId: d.client_tax_id,
      clientEmail: d.client_email,
      clientPhone: d.client_phone,
      issueDate: storedIssueDate,
      dueDate: storedDueDate,
      items: parsedItems,
      subtotal: parseFloat(d.subtotal) || 0,
      discount: parseFloat(d.discount) || 0,
      taxRate: parseFloat(d.tax_rate) || 0,
      tax: parseFloat(d.tax_amount) || 0,
      total: parseFloat(d.total) || 0,
      amountPaid: parseFloat(d.amount_paid) || 0,
      notes: d.notes || '',
      terms: d.conditions || d.terms || '',
      publicToken: d.public_token,
      viewsCount: d.views_count || 0,
      primaryColor: storedPrimaryColor,
      secondaryColor: storedSecondaryColor,
      bgColor: storedBgColor,
      templateId: resolvedTpl,
      visualTemplate: resolvedTpl
    }, metaFields);
    // Si la base a un total à 0 alors que les lignes contiennent des montants,
    // on corrige immédiatement (affichage + réparation ciblée en base).
    this._repairDocumentTotals(mapped);
    return mapped;
  },

  _dedupeCloudDocuments: function (cloudDocs) {
    const seenDraftNumbers = new Map();
    const deduplicated = [];
    const purgeIds = [];
    const sorted = (cloudDocs || []).slice().sort((a, b) =>
      new Date(b.created_at || b.issueDate || 0) - new Date(a.created_at || a.issueDate || 0)
    );
    sorted.forEach(d => {
      const isDraft = d.status === 'draft' || d.status === 'brouillon';
      if (isDraft && d.number) {
        const key = `${d.type || 'invoice'}_${String(d.number).trim().toUpperCase()}`;
        if (seenDraftNumbers.has(key)) { purgeIds.push(d.id); return; }
        seenDraftNumbers.set(key, d.id);
      }
      deduplicated.push(d);
    });
    return { docs: deduplicated, purgeIds };
  },

  _mergeCloudAccountIntoState: function (s) {
    if (!s) return;
    const acc = this.state.account = this.state.account || {};
    const tier = s.current_plan || s.subscription_tier || acc.subscriptionTier || acc.subscription_tier || acc.current_plan || 'Gratuit';
    acc.subscriptionTier = tier;
    acc.subscription_tier = s.subscription_tier || tier;
    acc.current_plan = s.current_plan || tier;
    acc.subscriptionStatus = s.subscription_status || acc.subscriptionStatus || acc.subscription_status || 'active';
    acc.subscription_status = acc.subscriptionStatus;
    acc.subscriptionCycle = s.subscription_cycle || acc.subscriptionCycle || acc.subscription_cycle || 'monthly';
    acc.subscription_cycle = acc.subscriptionCycle;
    const expires = s.plan_expires_at || s.plan_period_end || acc.plan_expires_at || acc.plan_period_end || null;
    acc.plan_expires_at = expires;
    acc.plan_period_end = s.plan_period_end || s.plan_expires_at || acc.plan_period_end || expires;
    acc.plan_period_start = s.plan_period_start || acc.plan_period_start || null;
    acc.extraSeats = s.extra_seats !== undefined ? s.extra_seats : (acc.extraSeats !== undefined ? acc.extraSeats : 0);
    acc.extra_seats = acc.extraSeats;
    acc.cancelAtPeriodEnd = s.cancel_at_period_end !== undefined ? !!s.cancel_at_period_end : !!acc.cancelAtPeriodEnd;
    acc.cancel_at_period_end = acc.cancelAtPeriodEnd;
    this._copyAccountFieldsToBusiness(this.state.business);
  },

  /**
   * Loads all data from Supabase and merges into local state.
   * A user is considered onboarded if they have a business_settings record with a non-empty owner.
   * company_name is OPTIONAL (independants/particuliers may not have one).
   */
  syncFromSupabase: async function () {
    if (!window.KivoDb || !this.supabaseConnected) return;
    const data = await window.KivoDb.loadAll();
    if (!data) return;

    // Un membre peut ne pas avoir les droits RLS de lire business_settings :
    // /api/team/me renvoie alors les réglages de l'entreprise (service role).
    let s = (data.settings && data.settings.length > 0) ? data.settings[0] : null;
    if (!s && this._workspace && this._workspace.role === 'member' && this._workspace.settings) {
      s = this._workspace.settings;
    }
    const _uid = window.KivoAuth?.user?.id || '';
    let _localOnboarded = false;
    try {
      if (_uid) _localOnboarded = localStorage.getItem(`kivo_onboarded_${_uid}`) === 'true';
    } catch (_) {}

    if (data._loadError) {
      if (this.state?.isOnboarded || _localOnboarded || ((this.state?.documents?.length || 0) > 0) || ((this.state?.clients?.length || 0) > 0)) {
        this.state.isOnboarded = true;
      }
      console.warn('[KivoApp] syncFromSupabase aborted due to load error; preserving existing onboarding state.');
      return;
    }

    const hasExistingWorkspaceData = !!(
      (Array.isArray(data.documents) && data.documents.length > 0) ||
      (Array.isArray(data.clients) && data.clients.length > 0) ||
      (Array.isArray(data.catalog) && data.catalog.length > 0)
    );
    const hasPaidPlanInSettings = !!(s && ['pro', 'business'].includes(String(s.current_plan || s.subscription_tier || '').toLowerCase().trim()));
    const hasProfileInSettings = !!(s && (
      s.onboarding_completed === true ||
      (s.onboarding_answers && Number(s.onboarding_answers.step) >= 12) ||
      hasPaidPlanInSettings ||
      (_localOnboarded && (s.owner || s.company_name)) ||
      (s.company_name && s.company_name.trim() !== '') ||
      (s.owner && s.owner.trim() !== '' && s.onboarding_completed !== false)
    ));

    const isCompleted = !!(
      (this._workspace && this._workspace.role === 'member') ||
      hasExistingWorkspaceData ||
      hasProfileInSettings ||
      (_localOnboarded && !!(this.state?.business?.owner || this.state?.business?.name))
    );

    this.state.isOnboarded = isCompleted;
    if (isCompleted && _uid) {
      try { localStorage.setItem(`kivo_onboarded_${_uid}`, 'true'); } catch (_) {}
      // Auto-réparation silencieuse si un utilisateur déjà actif avait onboarding_completed = false/null en base
      if (s && s.onboarding_completed !== true && !this.isTeamMember() && window.KivoDb) {
        window.KivoDb.saveSettings({ onboarding_completed: true }).catch(() => {});
      }
    }

    if (s && s.onboarding_answers && !isCompleted) {
      this._cloudWizardProgress = s.onboarding_answers;
      console.log('[KivoApp] Cloud onboarding progress detected:', s.onboarding_answers);
    }

    this.ensureCompaniesStructure();
    const activeId = this.state.activeCompanyId || 'primary';
    const snapshotFor = (cid) => {
      if (cid === activeId) {
        return {
          business: this.state.business,
          clients: this.state.clients || [],
          catalog: this.state.catalog || [],
          documents: this.state.documents || [],
          activities: this.state.activities || []
        };
      }
      if (!this.state.companySnapshots[cid] || typeof this.state.companySnapshots[cid] !== 'object') {
        this.state.companySnapshots[cid] = this._blankCompanyData();
      }
      const snap = this.state.companySnapshots[cid];
      if (!snap.business || typeof snap.business !== 'object') snap.business = this._cloneData(this.BLANK_STATE.business);
      if (!Array.isArray(snap.clients)) snap.clients = [];
      if (!Array.isArray(snap.catalog)) snap.catalog = [];
      if (!Array.isArray(snap.documents)) snap.documents = [];
      if (!Array.isArray(snap.activities)) snap.activities = [];
      return snap;
    };

    // 0) Répertoire des entreprises : locales + cloud (extra_companies)
    const metaMap = new Map();
    (this.state.companies || []).forEach(c => {
      if (c && c.id) metaMap.set(this._normalizeCompanyId(c.id), { ...c, id: this._normalizeCompanyId(c.id) });
    });
    if (!metaMap.has('primary')) {
      metaMap.set('primary', {
        id: 'primary',
        name: (s && s.company_name) || 'Mon Entreprise',
        createdAt: (s && s.created_at) || new Date().toISOString()
      });
    } else if (s && s.company_name) {
      const p = metaMap.get('primary');
      p.name = s.company_name;
    }
    let extra = (s && s.extra_companies) ? s.extra_companies : {};
    if (typeof extra === 'string') { try { extra = JSON.parse(extra); } catch (_) { extra = {}; } }
    if (!extra || typeof extra !== 'object' || Array.isArray(extra)) extra = {};
    Object.keys(extra).forEach(rawCid => {
      const key = this._normalizeCompanyId(rawCid);
      if (key === 'primary') return;
      const e = extra[rawCid] || {};
      const existing = metaMap.get(key);
      metaMap.set(key, {
        id: key,
        name: e.name || (e.local && e.local.name) || e.company_name || (existing && existing.name) || 'Entreprise',
        createdAt: e.createdAt || e.created_at || (existing && existing.createdAt) || new Date().toISOString()
      });
    });
    const ensureCompanyMeta = (rawCid) => {
      const cid = this._normalizeCompanyId(rawCid);
      if (!metaMap.has(cid)) {
        metaMap.set(cid, { id: cid, name: 'Entreprise', createdAt: new Date().toISOString() });
      }
      return cid;
    };
    // Les lignes cloud peuvent référencer une entreprise absente des métadonnées
    ['documents', 'clients', 'catalog', 'activities'].forEach(k => {
      (data[k] || []).forEach(row => { if (row && row.company_id) ensureCompanyMeta(row.company_id); });
    });

    // 1) Profils / réglages par entreprise (l'entreprise active reste au top-level)
    if (s) {
      const primaryBase = (activeId === 'primary') ? this.state.business : snapshotFor('primary').business;
      const primaryProfile = this._mapCloudProfileToBusiness(s, primaryBase);
      if (activeId === 'primary') this.state.business = primaryProfile;
      else snapshotFor('primary').business = primaryProfile;
    } else {
      const authUser = window.KivoAuth?.user;
      if (authUser && this.state.business) {
        this.state.business.owner = this.state.business.owner || authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || '';
        this.state.business.email = this.state.business.email || authUser.email || '';
      }
    }
    Object.keys(extra).forEach(rawCid => {
      const cid = this._normalizeCompanyId(rawCid);
      if (cid === 'primary') return;
      const entry = extra[rawCid] || {};
      const targetIsActive = (cid === activeId);
      const baseBiz = targetIsActive ? this.state.business : snapshotFor(cid).business;
      const profile = this._mergeExtraCompanyProfile(cid, entry, baseBiz);
      if (targetIsActive) this.state.business = profile;
      else snapshotFor(cid).business = profile;
    });

    // Liste finale des entreprises (primaire en tête) + noms synchronisés
    const primaryMeta = metaMap.get('primary');
    this.state.companies = [primaryMeta].concat(Array.from(metaMap.values()).filter(c => c && c.id !== 'primary'));
    this.state.companies.forEach(c => {
      const biz = c.id === activeId
        ? this.state.business
        : (this.state.companySnapshots[c.id] && this.state.companySnapshots[c.id].business);
      if (biz && (biz.name || biz.company_name)) c.name = biz.name || biz.company_name;
    });

    // Réglages globaux du compte : le forfait est commun à toutes les entreprises
    this._mergeCloudAccountIntoState(s);

    // S'assurer que toutes les entreprises inactives ont un profil de base
    this.state.companies.forEach(c => {
      if (c.id !== activeId) {
        const snap = snapshotFor(c.id);
        if (!snap.business) snap.business = this._cloneData(this.BLANK_STATE.business);
      }
    });

    // Update UI elements with current settings (sans écraser le modèle d'un document en cours d'édition)
    const isEditingSpecificDoc = !!(document.getElementById('builder-doc-id')?.value) || this.activeView === 'document-builder';
    const tSelect = document.getElementById('builder-visual-template');
    if (tSelect && !isEditingSpecificDoc) {
      const safeBizTpl = (this.state.business.visualTemplate && this.state.business.visualTemplate !== 'classic') ? this.state.business.visualTemplate : 'minimalist';
      tSelect.value = safeBizTpl;
    }
    const pColor = document.getElementById('builder-color-primary');
    if (pColor) pColor.value = this.state.business.primaryColor;
    const sColor = document.getElementById('builder-color-secondary');
    if (sColor) sColor.value = this.state.business.secondaryColor;
    if (typeof this.updateDocumentPreviewVisuals === 'function') {
      this.updateDocumentPreviewVisuals();
    }

    // 1-3. Sync & Merge Clients / Catalogue / Documents PAR ENTREPRISE.
    // Chaque ligne cloud porte company_id (NULL = entreprise primaire). Les
    // données de l'entreprise active restent au top-level (state.clients,
    // state.catalog, state.documents), les autres dans companySnapshots[cid].
    const getCompanyList = (cid, key) => {
      if (cid === activeId) {
        if (!Array.isArray(this.state[key])) this.state[key] = [];
        return this.state[key];
      }
      const snap = snapshotFor(cid);
      if (!Array.isArray(snap[key])) snap[key] = [];
      return snap[key];
    };
    const setCompanyList = (cid, key, value) => {
      if (cid === activeId) { this.state[key] = value; return; }
      snapshotFor(cid)[key] = value;
    };
    const groupByCompany = (rows) => {
      const map = new Map();
      (rows || []).forEach(r => {
        if (!r) return;
        const cid = this._normalizeCompanyId(r.company_id);
        if (!map.has(cid)) map.set(cid, []);
        map.get(cid).push(r);
      });
      return map;
    };
    const allCompanyIds = new Set([activeId]);
    this.state.companies.forEach(c => allCompanyIds.add(c.id));
    ['clients', 'catalog', 'documents'].forEach(k => {
      (data[k] || []).forEach(r => {
        if (r && r.company_id) allCompanyIds.add(this._normalizeCompanyId(r.company_id));
      });
    });

    // 1. Clients
    const cloudClientsByCid = groupByCompany(data.clients);
    allCompanyIds.forEach(cid => {
      const cloudClients = (cloudClientsByCid.get(cid) || []).map(c =>
        Object.assign(this._mapCloudClientRow(c), { companyId: cid })
      );
      const cloudClientIds = new Set(cloudClients.map(c => c.id));
      const pendingLocalClients = getCompanyList(cid, 'clients')
        .filter(c => c && c.id && !cloudClientIds.has(c.id));
      setCompanyList(cid, 'clients', [...cloudClients, ...pendingLocalClients]);

      // Background push any pending local clients to Supabase (entreprise ciblée)
      if (pendingLocalClients.length > 0 && window.KivoDb && typeof window.KivoDb.saveClient === 'function') {
        pendingLocalClients.forEach(c => {
          window.KivoDb.saveClient(Object.assign({}, c, { companyId: cid }))
            .catch(e => console.warn('[KivoApp] Background sync client error:', e));
        });
      }
    });

    // 2. Catalogue / Services & Prestations
    const cloudCatalogByCid = groupByCompany(data.catalog);
    allCompanyIds.forEach(cid => {
      const cloudCatalog = (cloudCatalogByCid.get(cid) || []).map(p =>
        Object.assign(this._mapCloudCatalogRow(p), { companyId: cid })
      );
      const cloudCatalogIds = new Set(cloudCatalog.map(p => p.id));
      const pendingLocalCatalog = getCompanyList(cid, 'catalog')
        .filter(p => p && p.id && !cloudCatalogIds.has(p.id));
      setCompanyList(cid, 'catalog', [...cloudCatalog, ...pendingLocalCatalog]);

      if (pendingLocalCatalog.length > 0 && window.KivoDb && typeof window.KivoDb.saveCatalogItem === 'function') {
        pendingLocalCatalog.forEach(p => {
          window.KivoDb.saveCatalogItem(Object.assign({}, p, { companyId: cid }))
            .catch(e => console.warn('[KivoApp] Background sync catalog error:', e));
        });
      }
    });

    // 3. Documents (réparation totaux + dédoublonnage des brouillons par entreprise)
    const docsToRepairInCloud = [];
    const duplicateDraftIdsToPurge = [];
    const cloudDocsByCid = groupByCompany(data.documents);
    allCompanyIds.forEach(cid => {
      const rawRows = (cloudDocsByCid.get(cid) || []).slice()
        .sort((x, y) => new Date(y.created_at || y.issue_date || 0) - new Date(x.created_at || x.issue_date || 0));
      const seenDraftNumbers = new Map();
      const cloudDocs = [];
      rawRows.forEach(d => {
        const rawDbTotal = parseFloat(d.total) || 0;
        const mapped = this._mapCloudDocumentRow(d);
        mapped.companyId = cid;
        if (mapped.__rawItemsCreatedAt) delete mapped.__rawItemsCreatedAt;
        if (!(rawDbTotal > 0) && mapped.total > 0) {
          docsToRepairInCloud.push(mapped);
        }
        const isDraft = mapped.status === 'draft' || mapped.status === 'brouillon';
        if (isDraft && mapped.number) {
          const key = `${mapped.type || 'invoice'}_${String(mapped.number).trim().toUpperCase()}`;
          if (seenDraftNumbers.has(key)) {
            duplicateDraftIdsToPurge.push(mapped.id);
            return;
          }
          seenDraftNumbers.set(key, mapped.id);
        }
        cloudDocs.push(mapped);
      });

      const cloudDocIds = new Set(cloudDocs.map(d => d.id));
      const pendingLocalDocs = getCompanyList(cid, 'documents')
        .filter(d => d && d.id && !cloudDocIds.has(d.id));
      pendingLocalDocs.forEach(d => this._repairDocumentTotals(d));
      setCompanyList(cid, 'documents', [...cloudDocs, ...pendingLocalDocs]);

      if (pendingLocalDocs.length > 0 && window.KivoDb && typeof window.KivoDb.saveDocument === 'function') {
        pendingLocalDocs.forEach(d => {
          window.KivoDb.saveDocument(Object.assign({}, d, { companyId: cid }))
            .catch(e => console.warn('[KivoApp] Background sync doc error:', e));
        });
      }
    });

    if (duplicateDraftIdsToPurge.length > 0 && window.KivoDb && typeof window.KivoDb.deleteDocument === 'function') {
      duplicateDraftIdsToPurge.forEach(dupId => {
        window.KivoDb.deleteDocument(dupId).catch(err => console.warn('[KivoApp] Cleaned duplicate draft:', dupId, err));
      });
    }

    // Réparation ciblée des totaux à 0 en base (sans toucher aux lignes/modèles)
    if (docsToRepairInCloud.length > 0) {
      docsToRepairInCloud.forEach(d => this._persistDocumentTotalsToCloud(d));
    }

    // 4. Activities
    if (data.activities && data.activities.length > 0) {
      this.state.activities = data.activities.map(a => ({
        id: a.id, timestamp: a.timestamp, type: a.type,
        icon: a.icon, title: a.title, details: a.details
      }));
    }

    this.saveState();
    if (typeof this._publishCaisseBizSnapshot === 'function') this._publishCaisseBizSnapshot();
    if (typeof this.updateSubscriptionExpiryBanner === 'function') {
      this.updateSubscriptionExpiryBanner();
    }
    if (this.activeView && this.activeView !== 'landing' && this.activeView !== 'auth') {
      this.renderCurrentView();
    }
    console.log('[KivoApp] Supabase sync complete. isOnboarded:', this.state.isOnboarded, 'Clients:', this.state.clients.length, 'Docs:', this.state.documents.length);
  },

  /**
   * Pushes local state changes to Supabase (async, fire-and-forget)
   */
  syncDocumentToSupabase: async function (doc) {
    if (!window.KivoDb || !this.supabaseConnected) return;
    try {
      await window.KivoDb.saveDocument(Object.assign({}, doc, {
        currency: doc.currency || (this.state && this.state.business && this.state.business.currency) || 'FCFA',
        taxAmount: doc.taxAmount !== undefined ? doc.taxAmount : doc.tax,
        amountPaid: doc.amountPaid || 0,
        conditions: doc.conditions || doc.terms || '',
        templateId: doc.templateId || doc.visualTemplate || 'minimalist',
        visualTemplate: doc.visualTemplate || doc.templateId || 'minimalist',
        viewsCount: doc.viewsCount || 0
      }));
    } catch (e) {
      console.error('[KivoApp] Supabase doc sync error:', e);
    }
  },

  /**
   * Extrait les lignes d'articles d'un document (tableau direct ou enveloppe
   * { lines: [...] } telle que stockée dans la colonne items).
   */
  _getDocLines: function (doc) {
    if (!doc) return [];
    let raw = doc.items;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw || '[]'); } catch (_) { raw = []; }
    }
    if (Array.isArray(raw)) return raw;
    if (raw && typeof raw === 'object' && Array.isArray(raw.lines)) return raw.lines;
    return [];
  },

  /**
   * Recalcule sous-total HT et TVA à partir des lignes (source de vérité).
   */
  _computeTotalsFromLines: function (lines) {
    if (!Array.isArray(lines) || lines.length === 0) return null;
    let subtotal = 0;
    let tax = 0;
    let hasMoney = false;
    lines.forEach(it => {
      if (!it || typeof it !== 'object') return;
      const qtyRaw = it.quantity !== undefined ? it.quantity : (it.qty !== undefined ? it.qty : 1);
      const qty = Number(qtyRaw);
      const q = isFinite(qty) ? qty : 1;
      let price = Number(it.price !== undefined ? it.price : (it.unitPrice !== undefined ? it.unitPrice : (it.unit_price !== undefined ? it.unit_price : 0)));
      if (!isFinite(price)) price = 0;
      const rawDiscount = Number(it.discount) || 0;
      const discountValid = rawDiscount >= 0 && rawDiscount <= 100;
      const rowDiscount = discountValid ? rawDiscount : 0;
      const rate = Number(it.taxRate !== undefined ? it.taxRate : (it.tax_rate !== undefined ? it.tax_rate : 0));
      let ht = q * price;
      if (price <= 0 && ht <= 0) {
        const lineTotal = Number(it.total);
        if (isFinite(lineTotal) && lineTotal > 0) ht = lineTotal;
      }
      if (rowDiscount > 0 && price > 0) {
        ht = Math.max(0, ht - (ht * (rowDiscount / 100)));
      }
      const storedHT = Number(it.totalHT !== undefined ? it.totalHT : it.total_ht);
      if (discountValid && isFinite(storedHT) && storedHT > 0 && price > 0) ht = storedHT;
      const lineTax = (isFinite(rate) && rate > 0) ? ht * (rate / 100) : 0;
      if (ht > 0) hasMoney = true;
      subtotal += ht;
      tax += lineTax;
    });
    if (!hasMoney) return null;
    return { subtotal, tax };
  },

  /**
   * Répare un document dont le total/sous-total/TVA enregistré vaut 0 alors
   * que ses lignes contiennent des montants, et neutralise toute remise de
   * ligne invalide (> 100 % ou négative) qui aurait mis le montant à 0.
   * Ne modifie jamais un total valide, ni le modèle ou les couleurs.
   * Retourne true si le document a été corrigé.
   */
  _repairDocumentTotals: function (doc) {
    if (!doc || typeof doc !== 'object') return false;
    const lines = this._getDocLines(doc);
    let changed = false;

    // Une remise de ligne doit être comprise entre 0 et 100 %. Une valeur
    // aberrante (ex. 150 %) ne doit jamais effacer le prix de la ligne.
    lines.forEach(it => {
      if (!it || typeof it !== 'object') return;
      if (it.discount === undefined || it.discount === null || it.discount === '') return;
      const rawDisc = Number(it.discount);
      if (!isFinite(rawDisc) || rawDisc < 0 || rawDisc > 100) {
        const qtyRaw = it.quantity !== undefined ? it.quantity : (it.qty !== undefined ? it.qty : 1);
        const qty = Number(qtyRaw);
        const q = isFinite(qty) ? qty : 1;
        const price = Number(it.price !== undefined ? it.price : (it.unitPrice !== undefined ? it.unitPrice : (it.unit_price !== undefined ? it.unit_price : 0))) || 0;
        const rate = Number(it.taxRate !== undefined ? it.taxRate : (it.tax_rate !== undefined ? it.tax_rate : 0)) || 0;
        it.discount = 0;
        if (price > 0) {
          const ht = q * price;
          it.totalHT = ht;
          it.total = ht + (rate > 0 ? ht * (rate / 100) : 0);
        }
        changed = true;
      }
    });

    const calc = this._computeTotalsFromLines(lines);
    const storedSubtotal = parseFloat(doc.subtotal) || 0;
    const rawStoredTax = doc.tax !== undefined ? doc.tax : (doc.taxAmount !== undefined ? doc.taxAmount : doc.tax_amount);
    const storedTax = parseFloat(rawStoredTax) || 0;
    const storedTotal = parseFloat(doc.total) || 0;
    const storedDiscount = parseFloat(doc.discount) || 0;
    const statusLower = String(doc.status || '').toLowerCase().trim();
    const isPaid = statusLower === 'paid' || statusLower === 'payée' || statusLower === 'payee';

    if (!calc) {
      if (doc.total === undefined || doc.total === null || doc.total === '') {
        doc.total = storedTotal;
        return true;
      }
      return changed;
    }

    const subtotal = storedSubtotal > 0 ? storedSubtotal : calc.subtotal;
    let tax = storedTax > 0 ? storedTax : calc.tax;
    if (doc.showVat === false && storedTax === 0) tax = 0;

    let total = storedTotal;
    if (!(total > 0)) {
      let discount = storedDiscount;
      if (discount <= 0 && doc.showDiscount && Number(doc.discountVal) > 0) {
        const dv = Number(doc.discountVal) || 0;
        discount = String(doc.discountType || 'percent') === 'percent' ? subtotal * (dv / 100) : dv;
        discount = Math.min(Math.max(0, discount), subtotal);
      }
      total = Math.max(0, subtotal - Math.max(0, discount) + tax);
      if (total > 0 && isPaid && !(parseFloat(doc.amountPaid) > 0)) {
        doc.amountPaid = total;
      }
    }

    if (storedSubtotal !== subtotal) { doc.subtotal = subtotal; changed = true; }
    if (storedTax !== tax) { doc.tax = tax; changed = true; }
    if (storedTotal !== total) { doc.total = total; changed = true; }
    return changed;
  },

  /**
   * Enregistre le document réparé dans Supabase (lignes + totaux). On passe
   * par saveDocument pour que la correction des remises invalides et des
   * montants soit persistée ensemble, sans perdre modèle/couleurs/métadonnées.
   */
  _persistDocumentTotalsToCloud: function (doc) {
    if (!doc || !doc.id) return;
    if (!(window.KivoAuth && window.KivoAuth.user)) return; // visiteur anonyme : lecture seule
    if (!window.KivoDb) return;
    if (typeof this.isTeamMember === 'function' && this.isTeamMember()) {
      const perm = String(doc.type || '').toLowerCase() === 'quote' ? 'quotes' : 'invoices';
      if (typeof this.hasPermission === 'function' && !this.hasPermission(perm)) return;
    }
    try {
      if (typeof window.KivoDb.saveDocument === 'function') {
        const p = window.KivoDb.saveDocument(doc);
        if (p && typeof p.catch === 'function') {
          p.catch(err => console.warn('[KivoApp] Document réparé non enregistré:', err));
        }
        return;
      }
      if (!window.KivoDb.supabase) return;
      window.KivoDb.supabase
        .from('documents')
        .update({
          subtotal: Number(doc.subtotal) || 0,
          discount: Number(doc.discount) || 0,
          tax_amount: Number(doc.tax) || 0,
          total: Number(doc.total) || 0,
          amount_paid: Number(doc.amountPaid) || 0
        })
        .eq('id', doc.id)
        .then(({ error }) => {
          if (error) console.warn('[KivoApp] Totaux corrigés non enregistrés:', error.message || error);
        })
        .catch(err => console.warn('[KivoApp] Totaux corrigés non enregistrés:', err));
    } catch (err) {
      console.warn('[KivoApp] Totaux corrigés non enregistrés:', err);
    }
  },

  /**
   * Loads state from localStorage
   */
  loadState: function () {
    const key = this.getUserStorageKey();
    const saved = localStorage.getItem(key);
    if (saved) {
      try {
        this.state = JSON.parse(saved);
        if (this.state.isOnboarded === undefined) {
          this.state.isOnboarded = false;
        }
        if (!this.state.business.invoicePrefix) {
          this.state.business.invoicePrefix = "FAC-2026-";
          this.state.business.quotePrefix = "DEV-2026-";
          this.state.business.nextInvoiceNumber = 1001;
          this.state.business.nextQuoteNumber = 1001;
        }
        if (this.state.business.defaultVatRate === undefined) {
          this.state.business.defaultVatRate = 0;
        }
      } catch (e) {
        console.error("[KivoApp] State parse error, resetting.", e);
        this.state = JSON.parse(JSON.stringify(this.BLANK_STATE));
        this.saveState();
      }
    } else {
      this.state = JSON.parse(JSON.stringify(this.BLANK_STATE));
      this.saveState();
    }
    if (Array.isArray(this.state.documents)) {
      let repairedLocal = false;
      this.state.documents.forEach(d => {
        if (this._repairDocumentTotals(d)) repairedLocal = true;
      });
      if (repairedLocal) {
        try { this.saveState(); } catch (_) {}
      }
    }
    // Migration automatique de l'état existant vers le multi-entreprises
    this.ensureCompaniesStructure();
    try { this.saveState(); } catch (_) {}
    this.applyLanguage(this.state.language || 'fr');
  },

  /**
   * Persists state to localStorage (Supabase sync is handled per-entity)
   */
  saveState: function () {
    // Marque chaque enregistrement de l'entreprise active avec son identifiant
    // pour que la synchronisation cloud sache à quelle entreprise il appartient.
    try {
      if (this.state) {
        const cid = this.state.activeCompanyId || 'primary';
        ['documents', 'clients', 'catalog'].forEach(listKey => {
          const list = this.state[listKey];
          if (Array.isArray(list)) {
            list.forEach(it => { if (it && typeof it === 'object') it.companyId = cid; });
          }
        });
      }
    } catch (_) {}
    const key = this.getUserStorageKey();
    localStorage.setItem(key, JSON.stringify(this.state));
  },

  /**
   * Loads demo data seed for MD Creative Studio
   */
  loadDemoData: function () {
    const demo = JSON.parse(JSON.stringify(window.KIVO_DEMO_DATA));
    demo.isOnboarded = true;
    this.state = demo;
    this.saveState();
    if (typeof this._publishCaisseBizSnapshot === 'function') this._publishCaisseBizSnapshot();
    this.updateUserBrandingUI();
    if (typeof this.updateSubscriptionExpiryBanner === 'function') {
      this.updateSubscriptionExpiryBanner();
    }
    this.showToast(this._t('toast_demo_activated'), "success");
    this.navigate('dashboard');
  },

  /**
   * Logs out: signs out of Supabase AND clears local state
   * FIX: Must call supabase.auth.signOut() to clear the session token from localStorage.
   * Without this, getSession() finds the old token and auto-logs in the user.
   */
  /**
   * Déconnexion forcée quand la session Supabase n'est plus valide.
   * Evite l'écran mort : l'utilisateur revient sur la connexion et peut se reconnecter.
   */
  handleSessionExpired: function () {
    if (this._sessionExpiredHandled) return;
    this._sessionExpiredHandled = true;
    try { localStorage.setItem('kivo_session_expired', '1'); } catch (_) {}
    this.logout(true, '#auth?tab=login', { sessionExpired: true });
  },

  logout: async function (confirmed = false, redirectHash = '#landing', options = {}) {
    // ── VERROU ANTI DOUBLE-APPEL ──────────────────────────────────────────
    if (this._logoutInFlight) {
      console.warn('[DEBUG-LOGOUT] Appel ignoré : une déconnexion est déjà en cours.');
      return;
    }
    console.log('[DEBUG-LOGOUT] 1. Clic détecté à', new Date().toISOString(), 'confirmed:', confirmed);

    if (!confirmed) {
      const sidebar = document.getElementById('sidebar');
      const wasMobileOpen = sidebar && sidebar.classList.contains('mobile-open');
      if (wasMobileOpen && typeof this.toggleMobileSidebar === 'function') {
        this.toggleMobileSidebar(false);
      }
      // Découplage temporel systématique pour éviter que l'événement de clic du bouton
      // ne soit capturé par la modale lors de son affichage
      setTimeout(() => {
        this.openModal('modal-confirm-logout');
      }, wasMobileOpen ? 300 : 60);
      return;
    }

    this._logoutInFlight = true;

    const confirmBtn = document.getElementById('confirm-logout-action-btn');
    if (confirmBtn) {
      confirmBtn.disabled = true;
      confirmBtn.style.opacity = '0.7';
    }

    this.closeModal('modal-confirm-logout', true);

    this.isSessionLoading = false;
    this._isAuthenticating = false;
    if (window.KivoAuth) {
      window.KivoAuth._isLoggingIn = false;
    }

    // Réinitialiser l'espace de travail : le prochain compte ne doit jamais
    // hériter du périmètre de données d'un précédent membre/entreprise.
    this._workspace = null;
    this._memberInactive = false;
    if (window.KivoDb) window.KivoDb.workspaceOwnerId = null;

    try {
      console.log('[DEBUG-LOGOUT] 2. Appel supabase.auth.signOut()...');
      let signOutError = null;
      if (window.KivoDb && window.KivoDb.supabase) {
        try {
          const res = await Promise.race([
            window.KivoDb.supabase.auth.signOut(),
            new Promise(resolve => setTimeout(() => resolve({ error: null }), 2500))
          ]);
          signOutError = res?.error || null;
        } catch (authErr) {
          signOutError = authErr;
        }
      } else {
        console.warn('[DEBUG-LOGOUT] 2-WARN: window.KivoDb.supabase non disponible');
      }

      console.log('[DEBUG-LOGOUT] 3. Réponse signOut reçue. Erreur ?', signOutError);
      if (signOutError) {
        console.error('[DEBUG-LOGOUT] ERREUR signOut:', signOutError.message || signOutError, signOutError);
        // En cas de session déjà expirée, inutile d'alarmer : on nettoie et on reconnecte.
        if (!options || !options.sessionExpired) {
          alert('Erreur de déconnexion : ' + (signOutError.message || JSON.stringify(signOutError)));
        }
      }

      console.log('[DEBUG-LOGOUT] 4. Nettoyage du state local...');
      const currentUid = window.KivoAuth?.user?.id || '';
      const userKey = this.getUserStorageKey();
      if (userKey) localStorage.removeItem(userKey);
      if (currentUid) localStorage.removeItem(`kivo_app_state_${currentUid}`);
      localStorage.removeItem('kivo_app_state');
      localStorage.removeItem('kivo_app_state_guest');
      localStorage.removeItem('kivo_workspace');

      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (
          k.startsWith('sb-') || k.startsWith('supabase.') || k.includes('auth-token') || k.includes('kivo-auth') ||
          (currentUid && k.startsWith(`kivo_app_state_${currentUid}_`))
        )) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));

      if (window.KivoAuth) {
        window.KivoAuth.user = null;
        window.KivoAuth.session = null;
      }
      this.supabaseConnected = false;
      this.state = JSON.parse(JSON.stringify(this.BLANK_STATE));
      this.state.isOnboarded = false;

      console.log('[DEBUG-LOGOUT] 5. Redirection vers', redirectHash || '#landing');
      window.location.hash = redirectHash || '#landing';

      console.log('[DEBUG-LOGOUT] 6. Rechargement forcé...');
      window.location.reload();
    } catch (e) {
      console.error('[DEBUG-LOGOUT] EXCEPTION NON CATCHÉE:', e);
      alert('Exception lors de la déconnexion : ' + (e.message || JSON.stringify(e)));
    } finally {
      this._logoutInFlight = false;
      if (confirmBtn) {
        confirmBtn.disabled = false;
        confirmBtn.style.opacity = '';
      }
    }
  },

  /**
   * Resets demo data seed
   */
  resetDemoData: function () {
    this.confirmAction(
      'Réinitialiser les données ?',
      'Voulez-vous réinitialiser toutes les données avec la démo KIVO MATIQUE ?',
      () => this.loadDemoData(),
      'Réinitialiser'
    );
  },

  /**
   * Hash routing configuration
   */
  setupRouting: function () {
    window.addEventListener('hashchange', () => {
      this.handleRoute();
    });
  },

  /**
   * Handles hash navigation and auth guards
   */
  handleRoute: function () {
    if (this.isSessionLoading) {
      console.log('[KivoApp] handleRoute deferred — session loading in progress.');
      return;
    }

    const hash = window.location.hash || '';
    let rawView = hash.split('?')[0].replace('#', '');
    let viewName = rawView;
    let anchorTarget = null;

    if (rawView.startsWith('landing-')) {
      viewName = 'landing';
      anchorTarget = rawView;
    }

    // Gestion des sous-onglets de la page Profil (#settings/identite, #settings/securite, etc.)
    let settingsSubTab = null;
    if (rawView === 'settings' || rawView.startsWith('settings/') || rawView.startsWith('settings-')) {
      viewName = 'settings';
      const parts = rawView.split(/[/_-]/);
      if (parts.length > 1 && parts[1]) {
        settingsSubTab = parts[1].toLowerCase();
      }
      this._settingsPendingSubTab = settingsSubTab;
    }

    const publicViews = ['landing', 'auth', 'public-doc', 'pricing'];
    const appViews = ['dashboard', 'documents', 'document-builder', 'clients', 'services', 'products-services', 'catalog', 'reminders', 'analytics', 'caisse', 'settings', 'ai', 'team', 'integrations', 'subscription-return', 'support'];
    const validViews = [...publicViews, ...appViews, 'onboarding'];

    if (!validViews.includes(viewName)) {
      viewName = '';
    }

    const isAuthenticated = !!(window.KivoAuth && window.KivoAuth.user);
    let _uidOnb = false;
    try {
      const uid = window.KivoAuth?.user?.id;
      if (uid) _uidOnb = localStorage.getItem(`kivo_onboarded_${uid}`) === 'true';
    } catch (_) {}
    const hasExistingDataOnb = !!((this.state?.documents?.length || 0) > 0 || (this.state?.clients?.length || 0) > 0);
    if (this.state && !this.state.isOnboarded && isAuthenticated && (hasExistingDataOnb || _uidOnb)) {
      this.state.isOnboarded = true;
    }
    const isOnboarded = this.state && this.state.isOnboarded === true;

    // Single Central Decision Logic:
    if (!isAuthenticated) {
      // 1. VISITOR: strictly public views only. No fake accounts, no demo bypass.
      if (!publicViews.includes(viewName)) {
        viewName = 'landing';
        if (window.location.hash && window.location.hash !== '#landing' && window.location.hash !== '#') {
          if (window.history && window.history.replaceState) {
            window.history.replaceState(null, '', '#landing');
          } else {
            window.location.hash = '#landing';
          }
        }
      }
    } else if (!isOnboarded) {
      // 2. AUTHENTICATED BUT ONBOARDING INCOMPLETE:
      // L'utilisateur peut revenir à l'accueil (#landing) ou changer de compte,
      // ou finaliser son retour de paiement (#subscription-return), sans rester bloqué.
      const allowedIncomplete = ['onboarding', 'public-doc', 'landing', 'pricing', 'subscription-return'];
      if (!allowedIncomplete.includes(viewName)) {
        viewName = 'onboarding';
        if (window.location.hash !== '#onboarding') {
          if (window.history && window.history.replaceState) {
            window.history.replaceState(null, '', '#onboarding');
          } else {
            window.location.hash = '#onboarding';
          }
        }
      }
    } else {
      // 3. AUTHENTICATED AND ONBOARDED:
      // Redirect from root (''), auth, or onboarding to dashboard.
      // Explicit #landing remains accessible (avec accès direct au tableau de bord).
      if (!viewName || viewName === 'auth' || viewName === 'onboarding') {
        viewName = 'dashboard';
      }

      // Restrict integrations view to Business plan only (Gratuit & Pro -> showUpgradePrompt)
      if (viewName === 'integrations') {
        const plan = this.getPlan();
        if (!plan.isBusiness) {
          viewName = 'dashboard';
          if (window.location.hash !== '#dashboard') {
            try { history.replaceState(null, '', '#dashboard'); } catch (e) {}
          }
          setTimeout(() => {
            this.showUpgradePrompt('integrations');
          }, 100);
        }
      }
    }

    // Interface conditionnelle stricte pour les Collaborateurs :
    // aucune vue administrative ni outil non autorisé n'est accessible, même par URL directe.
    if (this.isTeamMember() && !['landing', 'public-doc'].includes(viewName)) {
      const isForbiddenAdmin = this._COLLABORATOR_ADMIN_VIEWS.includes(viewName);
      const isAllowedTool = !isForbiddenAdmin && this.hasPermission(viewName);
      if (!isAllowedTool) {
        viewName = 'dashboard';
        try { history.replaceState(null, '', '#dashboard'); } catch (_) {}
        setTimeout(() => {
          this.showToast(
            isForbiddenAdmin
              ? "Cette section est réservée au Directeur de l'entreprise."
              : "Accès non autorisé : cette fonctionnalité n'est pas activée pour votre compte.",
            'warning'
          );
        }, 120);
      }
    }

    // Flush immédiat d'un brouillon en cours lorsqu'on quitte l'éditeur (Pro & Business uniquement)
    if (this.activeView === 'document-builder' && viewName !== 'document-builder' && !this._isDraftFinalizing && this.canUse('autosave')) {
      if (this._draftTimer) {
        clearTimeout(this._draftTimer);
        this._draftTimer = null;
      }
      try {
        this.executeBuilderDraftSave(true);
      } catch (e) {
        console.warn('[KivoApp] Leave builder draft flush error:', e);
      }
    }

    this.activeView = viewName;
    this.applyWorkspaceUi();

    // Purge any lingering or stale toast elements when navigating
    const tc = document.getElementById('toast-container');
    if (tc) tc.innerHTML = '';

    document.querySelectorAll('.view-section').forEach(sec => {
      sec.style.display = 'none';
    });

    let targetSectionId = `view-${viewName}`;
    if (viewName === 'services' || viewName === 'products-services') {
      targetSectionId = 'view-services';
    }
    const targetSection = document.getElementById(targetSectionId);
    if (targetSection) {
      targetSection.style.display = 'block';
    }

    if (viewName === 'support') {
      this.loadSupportTickets();
    }

    // Handle view-auth tab selection based on hash query param
    if (viewName === 'auth') {
      const queryPart = hash.includes('?') ? hash.split('?')[1] : '';
      const params = new URLSearchParams(queryPart);
      const tab = params.get('tab');
      if (tab === 'register' || tab === 'signup') {
        this.switchAuthTab('register');
      } else if (tab === 'forgot') {
        this.switchAuthTab('forgot');
      } else {
        this.switchAuthTab('login');
      }
    }

    // public-doc and onboarding are ALWAYS fullwidth — no sidebar, no account chrome — regardless of auth state
    const alwaysFullWidth = ['public-doc', 'onboarding', 'landing', 'auth', 'subscription-return'];
    const isFullWidthView = alwaysFullWidth.includes(viewName) || (!isAuthenticated && viewName === 'pricing');
    document.body.classList.toggle('full-width-view', isFullWidthView);

    const sidebar = document.getElementById('sidebar');
    const mobileBottomNav = document.querySelector('.mobile-bottom-nav');
    const mobileHeader = document.querySelector('.mobile-header');

    if (sidebar) {
      if (isFullWidthView) {
        sidebar.style.display = 'none';
      } else {
        sidebar.style.display = 'flex';
      }
    }
    if (mobileBottomNav) mobileBottomNav.style.display = isFullWidthView ? 'none' : '';
    if (mobileHeader) {
      if (isFullWidthView) {
        mobileHeader.style.display = 'none';
      } else {
        mobileHeader.style.display = window.innerWidth <= 1024 ? 'flex' : '';
      }
    }

    const pricingTopbar = document.querySelector('.pricing-topbar');
    if (pricingTopbar) {
      pricingTopbar.style.display = isAuthenticated ? 'none' : 'flex';
    }

    const mainContent = document.querySelector('.main-content');
    if (mainContent) {
      if (isFullWidthView) {
        mainContent.style.marginLeft = '0';
        mainContent.style.maxWidth = '100vw';
        mainContent.style.padding = '0';
      } else if (viewName === 'ai') {
        mainContent.style.marginLeft = '';
        mainContent.style.maxWidth = '';
        mainContent.style.padding = '0';
      } else {
        mainContent.style.marginLeft = '';
        mainContent.style.maxWidth = '';
        mainContent.style.padding = '';
      }
    }

    document.querySelectorAll('.nav-item, .mobile-nav-item, .nav-sub-item').forEach(item => {
      item.classList.remove('active');
      const itemDataView = item.getAttribute('data-view');
      if (itemDataView === viewName || ((viewName === 'documents' || viewName === 'document-builder') && itemDataView === 'documents') || ((viewName === 'services' || viewName === 'products-services') && itemDataView === 'services')) {
        item.classList.add('active');
      }
    });

    // Keep AI nav items visible with "Bientôt" badge only when permitted
    const aiAllowed = !this.isTeamMember() || this.hasPermission('ai');
    document.querySelectorAll('[data-view="ai"]').forEach(el => {
      el.style.display = aiAllowed ? '' : 'none';
    });
    const modalAiBtn = document.getElementById('modal-new-doc-ai-btn');
    if (modalAiBtn) modalAiBtn.style.display = aiAllowed ? '' : 'none';


    // Auto-expand and highlight Billing group when in documents or document-builder
    const billingGroup = document.getElementById('nav-group-billing-items');
    const billingTrigger = document.querySelector('[data-group="billing"]');
    const billingChevron = document.getElementById('chevron-billing');
    if (viewName === 'documents' || viewName === 'document-builder') {
      if (billingGroup) billingGroup.classList.add('open');
      if (billingChevron) billingChevron.style.transform = 'rotate(180deg)';
      if (billingTrigger) billingTrigger.classList.add('group-active');
    } else {
      if (billingTrigger) billingTrigger.classList.remove('group-active');
    }

    // Auto-expand and highlight Settings group when in settings/pricing/team/integrations
    const settingsGroup = document.getElementById('nav-group-settings-items');
    const settingsTrigger = document.querySelector('[data-group="settings"]');
    const settingsChevron = document.getElementById('chevron-settings');
    const settingsViews = ['settings', 'pricing', 'team', 'integrations'];
    if (settingsViews.includes(viewName)) {
      if (settingsGroup) settingsGroup.classList.add('open');
      if (settingsChevron) settingsChevron.style.transform = 'rotate(180deg)';
      if (settingsTrigger) settingsTrigger.classList.add('group-active');
    } else {
      if (settingsTrigger) settingsTrigger.classList.remove('group-active');
    }

    // Auto close mobile drawer on view navigation (also clears backdrop + body scroll lock)
    // NOTE: We skip the auto-close if the sidebar is already being closed by a touch handler
    // (i.e. within 200ms of a touch-initiated close) to avoid race conditions.
    if (sidebar && sidebar.classList.contains('mobile-open')) {
      const msSinceLastToggle = Date.now() - (this._lastToggleMobileSidebarTime || 0);
      if (msSinceLastToggle > 200) {
        this.toggleMobileSidebar(false);
      }
    }

    this.renderCurrentView();
    if (anchorTarget) {
      setTimeout(() => {
        const el = document.getElementById(anchorTarget);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 50);
    } else {
      window.scrollTo(0, 0);
    }
  },

  /**
   * Programmatic navigation helper
   */
  navigate: function (viewName, params = '') {
    const targetHash = `#${viewName}${params ? '?' + params : ''}`;
    if (window.location.hash === targetHash) {
      this.handleRoute();
    } else {
      window.location.hash = targetHash;
    }
  },

  /**
   * Toggles the sidebar between expanded and collapsed (icon-only) states
   */
  toggleSidebar: function () {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;

    if (sidebar.classList.contains('mobile-open')) {
      sidebar.classList.remove('mobile-open');
      const backdrop = document.getElementById('sidebar-backdrop');
      if (backdrop) backdrop.classList.remove('active');
      document.body.style.overflow = '';
      return;
    }

    sidebar.classList.toggle('collapsed');
    const isCollapsed = sidebar.classList.contains('collapsed');

    // Mémorisation de la préférence utilisateur
    try {
      localStorage.setItem('kivo_sidebar_collapsed', isCollapsed ? 'true' : 'false');
    } catch (e) {}

    // Mise à jour de l'infobulle et accessibilité du bouton de contrôle
    const toggleBtn = document.getElementById('sidebar-toggle-btn');
    if (toggleBtn) {
      const tooltip = isCollapsed ? 'Agrandir la barre latérale' : 'Réduire la barre latérale';
      toggleBtn.title = tooltip;
      toggleBtn.setAttribute('aria-label', tooltip);
      toggleBtn.setAttribute('data-tooltip', tooltip);
    }

    if (this.activeView === 'document-builder') {
      setTimeout(() => this._resizeLivePreviewSheet(), 240);
    }
  },

  /**
   * Restaure l'état de la sidebar sur Desktop au démarrage
   */
  restoreSidebarState: function () {
    if (window.innerWidth > 1024) {
      try {
        const saved = localStorage.getItem('kivo_sidebar_collapsed');
        if (saved === 'true') {
          const sidebar = document.getElementById('sidebar');
          if (sidebar) {
            sidebar.classList.add('collapsed');
            const toggleBtn = document.getElementById('sidebar-toggle-btn');
            if (toggleBtn) {
              const tooltip = 'Agrandir la barre latérale';
              toggleBtn.title = tooltip;
              toggleBtn.setAttribute('aria-label', tooltip);
              toggleBtn.setAttribute('data-tooltip', tooltip);
            }
          }
        }
      } catch (e) {}
    }
  },

  _lastToggleMobileSidebarTime: 0,

  /**
   * Toggle mobile sidebar drawer (open/close)
   * @param {boolean|undefined} forceState - true=open, false=close, undefined=toggle
   */
  toggleMobileSidebar: function (forceState) {
    const now = Date.now();
    // Guard against rapid duplicate trigger on touch devices (e.g. touchend + click within 350ms)
    if (forceState === undefined && now - this._lastToggleMobileSidebarTime < 350) {
      return;
    }
    this._lastToggleMobileSidebarTime = now;

    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (!sidebar) return;

    const isCurrentlyOpen = sidebar.classList.contains('mobile-open');
    const shouldOpen = (typeof forceState === 'boolean') ? forceState : !isCurrentlyOpen;

    if (shouldOpen) {
      sidebar.style.display = 'flex';
      sidebar.classList.add('mobile-open');
      if (backdrop) backdrop.classList.add('active');
      document.body.style.overflow = 'hidden'; // prevent background scroll
      // Record open time for backdrop guard (prevents immediate close from synthetic click)
      this._lastToggleMobileSidebarTime = now;

      // Auto-expand navigation groups so user sees all choices immediately on mobile
      const billingGroup = document.getElementById('nav-group-billing-items');
      const settingsGroup = document.getElementById('nav-group-settings-items');
      const billingChevron = document.getElementById('chevron-billing');
      const settingsChevron = document.getElementById('chevron-settings');
      if (billingGroup) billingGroup.classList.add('open');
      if (settingsGroup) settingsGroup.classList.add('open');
      if (billingChevron) billingChevron.style.transform = 'rotate(180deg)';
      if (settingsChevron) settingsChevron.style.transform = 'rotate(180deg)';
    } else {
      sidebar.classList.remove('mobile-open');
      if (backdrop) backdrop.classList.remove('active');
      document.body.style.overflow = '';
      // Remove inline display style so CSS media queries resume control
      // Desktop: sidebar remains visible via CSS; Mobile: hidden by default (no .mobile-open)
      if (window.innerWidth <= 1024) {
        sidebar.style.display = '';
      }
    }
  },

  /**
   * Switch between Formulaire and Aperçu tabs in mobile Document Builder
   * @param {'form'|'preview'} tabName
   */
  switchBuilderMobileTab: function (tabName) {
    const container = document.querySelector('.builder-view-container');
    if (!container) return;

    // Update container mode class
    container.classList.remove('mobile-mode-form', 'mobile-mode-preview');
    container.classList.add(tabName === 'preview' ? 'mobile-mode-preview' : 'mobile-mode-form');

    // Update toggle button active states
    document.querySelectorAll('.builder-mobile-toggle-btn').forEach(btn => {
      btn.classList.remove('active');
    });
    const activeBtns = document.querySelectorAll(`.builder-mobile-toggle-btn[data-tab="${tabName}"]`);
    activeBtns.forEach(btn => btn.classList.add('active'));

    // Re-render live preview to guarantee fresh data and precise scale calculation
    if (tabName === 'preview') {
      requestAnimationFrame(() => {
        this.updateLiveInvoicePreview();
      });
    }

    // Scroll to top of the visible panel
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  /**
   * Toggles a collapsible nav group (e.g. Facturation)
   */
  toggleNavGroup: function (groupId) {
    const groupItems = document.getElementById(`nav-group-${groupId}-items`);
    const chevron = document.getElementById(`chevron-${groupId}`);
    if (groupItems) {
      groupItems.classList.toggle('open');
      const isOpen = groupItems.classList.contains('open');
      if (chevron) {
        chevron.style.transform = isOpen ? 'rotate(180deg)' : 'rotate(0deg)';
      }
    }
  },

  /**
   * Micro-interactions 3D fluides 2026 (desktop pointer fine uniquement)
   * + sauvegarde brouillon immédiate avant fermeture/changement d'onglet.
   */
  initSpatial3DEffects: function () {
    if (this._spatial3dBound) return;
    this._spatial3dBound = true;

    // Flush brouillon si l'utilisateur change d'onglet ou ferme la page (Pro & Business)
    const flushBuilderDraftOnLeave = () => {
      if (this.activeView === 'document-builder' && !this._isDraftFinalizing && this.canUse('autosave')) {
        if (this._draftTimer) {
          clearTimeout(this._draftTimer);
          this._draftTimer = null;
        }
        try { this.executeBuilderDraftSave(true); } catch (_) {}
      }
    };
    window.addEventListener('pagehide', flushBuilderDraftOnLeave);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushBuilderDraftOnLeave();
    });

    // Effet tilt 3D léger sur les cartes desktop sans perturber les clics ni la saisie
    if (window.matchMedia && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const TILT_SELECTOR = '.kivo-dash-card, .tmpl-card, .pricing-card, .kivo-feature-card, .kivo-testimonial-card, .kivo-3d-card';
    let activeEl = null;
    let rafId = null;

    document.addEventListener('mousemove', (e) => {
      const card = e.target && e.target.closest ? e.target.closest(TILT_SELECTOR) : null;
      if (activeEl && activeEl !== card) {
        activeEl.style.removeProperty('--tilt-rx');
        activeEl.style.removeProperty('--tilt-ry');
        activeEl = null;
      }
      if (!card) return;
      activeEl = card;
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = ((e.clientX - rect.left) / rect.width) - 0.5;
      const py = ((e.clientY - rect.top) / rect.height) - 0.5;
      const rx = (-py * 5.5).toFixed(2) + 'deg';
      const ry = (px * 5.5).toFixed(2) + 'deg';
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (activeEl) {
          activeEl.style.setProperty('--tilt-rx', rx);
          activeEl.style.setProperty('--tilt-ry', ry);
        }
      });
    }, { passive: true });

    document.addEventListener('mouseleave', () => {
      if (activeEl) {
        activeEl.style.removeProperty('--tilt-rx');
        activeEl.style.removeProperty('--tilt-ry');
        activeEl = null;
      }
    }, { passive: true });
  },

  /**
   * Setup event listeners
   */
  setupEventListeners: function () {
    // 1. Mobile menu toggle button
    // Strategy: on touch devices, we listen to `touchend` only and call preventDefault()
    // to prevent the subsequent synthetic `click` from firing a second toggle.
    // On non-touch devices (desktop), `click` fires normally.
    const toggleBtn = document.getElementById('mobile-menu-toggle');
    if (toggleBtn && !toggleBtn.dataset.bound) {
      toggleBtn.dataset.bound = 'true';
      let _touchHandled = false;
      let _tbStartX = 0, _tbStartY = 0, _tbIsScroll = false;
      toggleBtn.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length > 0) {
          _tbStartX = e.touches[0].clientX;
          _tbStartY = e.touches[0].clientY;
        }
        _tbIsScroll = false;
      }, { passive: true });
      toggleBtn.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches.length > 0) {
          if (Math.abs(e.touches[0].clientX - _tbStartX) > 8 || Math.abs(e.touches[0].clientY - _tbStartY) > 8) {
            _tbIsScroll = true;
          }
        }
      }, { passive: true });
      toggleBtn.addEventListener('touchend', (e) => {
        if (_tbIsScroll) return; // User was scrolling, ignore
        e.preventDefault(); // Stops synthetic click generation
        e.stopPropagation();
        _touchHandled = true;
        this.toggleMobileSidebar();
        setTimeout(() => { _touchHandled = false; }, 400);
      }, { passive: false });
      toggleBtn.addEventListener('click', (e) => {
        if (_touchHandled) { return; } // Swallow synthetic click after touchend
        e.stopPropagation();
        this.toggleMobileSidebar();
      });
    }

    // 2. Sidebar drawer mobile close button (X)
    const closeBtn = document.querySelector('.sidebar-mobile-close-btn');
    if (closeBtn && !closeBtn.dataset.bound) {
      closeBtn.dataset.bound = 'true';
      let _cbTouchHandled = false;
      let _cbStartX = 0, _cbStartY = 0, _cbIsScroll = false;
      closeBtn.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length > 0) {
          _cbStartX = e.touches[0].clientX;
          _cbStartY = e.touches[0].clientY;
        }
        _cbIsScroll = false;
      }, { passive: true });
      closeBtn.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches.length > 0) {
          if (Math.abs(e.touches[0].clientX - _cbStartX) > 8 || Math.abs(e.touches[0].clientY - _cbStartY) > 8) {
            _cbIsScroll = true;
          }
        }
      }, { passive: true });
      closeBtn.addEventListener('touchend', (e) => {
        if (_cbIsScroll) return;
        e.preventDefault();
        e.stopPropagation();
        _cbTouchHandled = true;
        this.toggleMobileSidebar(false);
        setTimeout(() => { _cbTouchHandled = false; }, 400);
      }, { passive: false });
      closeBtn.addEventListener('click', (e) => {
        if (_cbTouchHandled) { return; }
        e.stopPropagation();
        this.toggleMobileSidebar(false);
      });
    }

    // 3. Sidebar backdrop overlay
    // Guard: ignore any event fired within 400ms of the sidebar opening
    // to prevent the trailing synthetic click from immediately closing it.
    const backdropEl = document.getElementById('sidebar-backdrop');
    if (backdropEl && !backdropEl.dataset.bound) {
      backdropEl.dataset.bound = 'true';
      let _bdTouchHandled = false;
      let _bdStartX = 0, _bdStartY = 0, _bdIsScroll = false;
      const handleBackdrop = (e) => {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
        }
        // Guard: sidebar was just opened — ignore trailing event
        const now = Date.now();
        if (now - this._lastToggleMobileSidebarTime < 400) { return; }
        this.toggleMobileSidebar(false);
      };
      backdropEl.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length > 0) {
          _bdStartX = e.touches[0].clientX;
          _bdStartY = e.touches[0].clientY;
        }
        _bdIsScroll = false;
      }, { passive: true });
      backdropEl.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches.length > 0) {
          if (Math.abs(e.touches[0].clientX - _bdStartX) > 8 || Math.abs(e.touches[0].clientY - _bdStartY) > 8) {
            _bdIsScroll = true;
          }
        }
      }, { passive: true });
      backdropEl.addEventListener('touchend', (e) => {
        if (_bdIsScroll) return; // User was scrolling, do not close menu
        e.preventDefault();
        e.stopPropagation();
        _bdTouchHandled = true;
        const now = Date.now();
        if (now - this._lastToggleMobileSidebarTime < 400) { return; }
        this.toggleMobileSidebar(false);
        setTimeout(() => { _bdTouchHandled = false; }, 400);
      }, { passive: false });
      backdropEl.addEventListener('click', (e) => {
        if (_bdTouchHandled) { return; }
        handleBackdrop(e);
      });
    }

    // 4. Robust navigation handler for all sidebar links on mobile and desktop
    // On iOS/Android, we fire navigation on touchend ONLY IF it was a true tap (not a scroll).
    // The subsequent 'click' event is swallowed to prevent double-fire.
    const sidebarNavLinks = document.querySelectorAll('.sidebar-nav a, .sidebar-footer-section a');
    sidebarNavLinks.forEach(link => {
      // Apply touch-action: manipulation to remove 300ms click delay on mobile
      link.style.touchAction = 'manipulation';

      let _linkTouchFired = false;
      let _linkStartX = 0, _linkStartY = 0, _linkIsScroll = false;

      const doNavigate = (e) => {
        const customOnClick = link.getAttribute('onclick');
        const view = link.getAttribute('data-view');
        const href = link.getAttribute('href');

        if (!customOnClick && (view || (href && href.startsWith('#')))) {
          e.preventDefault();
          const targetView = view || href.replace('#', '');
          this.navigate(targetView);
        } else if (customOnClick) {
          // For links with inline onclick (like 'Devis'), let the onclick run
          // but still close the sidebar
        }

        if (window.innerWidth <= 1024) {
          // Small delay so the view transition starts before the drawer closes
          setTimeout(() => this.toggleMobileSidebar(false), 80);
        }
      };

      link.addEventListener('touchstart', (e) => {
        // Track start position to distinguish scroll gesture from intentional tap
        if (e.touches && e.touches.length > 0) {
          _linkStartX = e.touches[0].clientX;
          _linkStartY = e.touches[0].clientY;
        }
        _linkIsScroll = false;
        _linkTouchFired = false;
      }, { passive: true });

      link.addEventListener('touchmove', (e) => {
        // If movement exceeds threshold, user is scrolling the drawer, NOT tapping
        if (e.touches && e.touches.length > 0) {
          const dx = Math.abs(e.touches[0].clientX - _linkStartX);
          const dy = Math.abs(e.touches[0].clientY - _linkStartY);
          if (dx > 8 || dy > 8) {
            _linkIsScroll = true;
          }
        }
      }, { passive: true });

      link.addEventListener('touchend', (e) => {
        if (_linkIsScroll) {
          // User was scrolling the sidebar, do not navigate or close drawer!
          return;
        }
        // Fire navigation immediately on deliberate tap (before synthetic click)
        e.preventDefault(); // Prevents the 300ms delayed synthetic click
        _linkTouchFired = true;
        doNavigate(e);
        setTimeout(() => { _linkTouchFired = false; }, 500);
      }, { passive: false });

      link.addEventListener('click', (e) => {
        if (_linkTouchFired) {
          // Touch already handled this, swallow the synthetic click
          e.preventDefault();
          return;
        }
        doNavigate(e);
      });
    });

    const userCard = document.querySelector('.sidebar-user-card');
    if (userCard) {
      userCard.addEventListener('click', () => {
        if (window.innerWidth <= 1024) {
          this.toggleMobileSidebar(false);
        }
      });
    }

    // 5. Sidebar logout button: Handled solely by native onclick="KivoApp.logout()"
    // with touch-action: manipulation in CSS, avoiding any double event firing.

    const filterPills = document.querySelectorAll('#doc-filter-pills button');
    filterPills.forEach(btn => {
      btn.addEventListener('click', (e) => {
        filterPills.forEach(b => b.classList.remove('active-pill'));
        const targetBtn = e.currentTarget;
        targetBtn.classList.add('active-pill');
        const filter = targetBtn.getAttribute('data-filter');
        const searchVal = document.getElementById('doc-search-input')?.value || '';
        this.renderDocumentsTable(filter, searchVal);
      });
    });

    const searchInput = document.getElementById('doc-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const activeFilter = document.querySelector('#doc-filter-pills button.active-pill')?.getAttribute('data-filter') || 'all';
        this.renderDocumentsTable(activeFilter, e.target.value);
      });
    }

    // 5. Smart mobile header — hides on scroll-down, reappears on scroll-up
    this._setupSmartMobileHeader();

    // 6. Phone formatting & prefix selectors
    this.setupPhoneInputs();

    // 7. Restauration de l'état réduit/agrandi de la sidebar sur Desktop
    this.restoreSidebarState();

    // 8. Raccourci clavier universel Ctrl+B / Cmd+B pour basculer la sidebar
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B')) {
        const tag = document.activeElement ? document.activeElement.tagName : '';
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          this.toggleSidebar();
        }
      }
    });
  },

  /**
   * Country ISO to phone prefix map
   */
  _countryPhonePrefixMap: {
    SN: '+221', CG: '+242', CD: '+243', CM: '+237', CI: '+225',
    ML: '+223', BF: '+226', TG: '+228', BJ: '+229', GN: '+224',
    GA: '+241', NE: '+227', TD: '+235', CF: '+236', MG: '+261',
    MR: '+222', FR: '+33',  BE: '+32',  CH: '+41',  CA: '+1',
    MA: '+212', TN: '+216', DZ: '+213', RW: '+250', KE: '+254',
    NG: '+234', GH: '+233'
  },

  /**
   * Formats a raw phone string into standardized spaced groups according to country prefix
   */
  formatPhoneNumber: function (rawVal, prefix) {
    if (!rawVal) return '';
    const trimmed = String(rawVal).trim();
    if (trimmed === '+') return '+';
    const digits = trimmed.replace(/\D/g, '');
    if (!digits) return trimmed.startsWith('+') ? '+' : '';

    const cleanPrefix = (prefix || '').replace(/\D/g, '');

    // France (+33)
    if (cleanPrefix === '33') {
      if (digits.startsWith('0')) {
        const parts = [];
        for (let i = 0; i < Math.min(digits.length, 10); i += 2) {
          parts.push(digits.slice(i, i + 2));
        }
        return parts.join(' ');
      } else {
        const parts = [digits.slice(0, 1)];
        for (let i = 1; i < Math.min(digits.length, 9); i += 2) {
          parts.push(digits.slice(i, i + 2));
        }
        return parts.join(' ');
      }
    }

    // Congo-Brazzaville (+242): ex prompt: "06 812 3456"
    if (cleanPrefix === '242') {
      if (digits.startsWith('0')) {
        const parts = [
          digits.slice(0, 2),
          digits.slice(2, 5),
          digits.slice(5, 9)
        ].filter(Boolean);
        return parts.join(' ');
      } else {
        if (digits.length <= 8) {
          const parts = [
            digits.slice(0, 1),
            digits.slice(1, 4),
            digits.slice(4, 8)
          ].filter(Boolean);
          return parts.join(' ');
        } else {
          const parts = [
            digits.slice(0, 2),
            digits.slice(2, 5),
            digits.slice(5, 9)
          ].filter(Boolean);
          return parts.join(' ');
        }
      }
    }

    // Senegal (+221): ex: 77 123 45 67
    if (cleanPrefix === '221') {
      const parts = [
        digits.slice(0, 2),
        digits.slice(2, 5),
        digits.slice(5, 7),
        digits.slice(7, 9)
      ].filter(Boolean);
      return parts.join(' ');
    }

    // Cameroon (+237): ex: 6 77 12 34 56
    if (cleanPrefix === '237') {
      if (digits.length >= 9) {
        const parts = [
          digits.slice(0, 1),
          digits.slice(1, 3),
          digits.slice(3, 5),
          digits.slice(5, 7),
          digits.slice(7, 9)
        ].filter(Boolean);
        return parts.join(' ');
      }
    }

    // Ivory Coast (+225) & Benin (+229): 10 digits in pairs (07 12 34 56 78)
    if (cleanPrefix === '225' || cleanPrefix === '229') {
      const parts = [];
      for (let i = 0; i < Math.min(digits.length, 10); i += 2) {
        parts.push(digits.slice(i, i + 2));
      }
      return parts.join(' ');
    }

    // DR Congo (+243): ex: 81 234 5678
    if (cleanPrefix === '243') {
      const parts = [
        digits.slice(0, 2),
        digits.slice(2, 5),
        digits.slice(5, 9)
      ].filter(Boolean);
      return parts.join(' ');
    }

    // USA / Canada (+1): ex: 202 555 0123
    if (cleanPrefix === '1') {
      const parts = [
        digits.slice(0, 3),
        digits.slice(3, 6),
        digits.slice(6, 10)
      ].filter(Boolean);
      return parts.join(' ');
    }

    // 8-digit African countries (Mali 223, Burkina 226, Togo 228, Niger 227, etc.)
    if (['223', '226', '228', '227', '235', '236', '222'].includes(cleanPrefix)) {
      const parts = [];
      for (let i = 0; i < Math.min(digits.length, 8); i += 2) {
        parts.push(digits.slice(i, i + 2));
      }
      return parts.join(' ');
    }

    // Belgium (+32) / Switzerland (+41)
    if (cleanPrefix === '32' || cleanPrefix === '41') {
      const parts = [];
      for (let i = 0; i < Math.min(digits.length, 10); i += 2) {
        parts.push(digits.slice(i, i + 2));
      }
      return parts.join(' ');
    }

    // General fallback
    if (digits.length <= 8) {
      const parts = [];
      for (let i = 0; i < digits.length; i += 2) {
        parts.push(digits.slice(i, i + 2));
      }
      return parts.join(' ');
    } else {
      const parts = [
        digits.slice(0, 2),
        digits.slice(2, 5),
        digits.slice(5, 7),
        digits.slice(7, 10)
      ].filter(Boolean);
      return parts.join(' ');
    }
  },

  /**
   * Helper to format an input element value and keep cursor position intact
   */
  formatPhoneInput: function (inputEl, prefix) {
    if (!inputEl) return;
    let raw = inputEl.value;
    if (!raw) return;

    // Si l'utilisateur vient de taper '+' seul, ne jamais l'effacer
    if (raw.trim() === '+') return;

    const group = inputEl.closest('.phone-input-group');
    const select = group ? group.querySelector('.phone-prefix-select') : null;

    if (select) {
      // Champ avec sélecteur de préfixe dédié (ex: modal client, wizard, paramètres)
      const prefixMatch = raw.match(/^\s*(\+\d{1,4})/);
      if (prefixMatch) {
        const detected = prefixMatch[1];
        let matched = false;
        for (let i = 0; i < select.options.length; i++) {
          if (select.options[i].value === detected) {
            select.selectedIndex = i;
            select.dispatchEvent(new Event('change'));
            prefix = detected;
            matched = true;
            break;
          }
        }
        if (matched) {
          raw = raw.replace(prefixMatch[0], '');
        }
      }
      raw = raw.replace(/^\+/, '');

      const formatted = this.formatPhoneNumber(raw, prefix || select.value);
      if (formatted !== inputEl.value) {
        const oldLen = inputEl.value.length;
        const oldPos = inputEl.selectionStart || 0;
        inputEl.value = formatted;
        const newPos = Math.max(0, oldPos + (formatted.length - oldLen));
        inputEl.setSelectionRange(newPos, newPos);
      }
    } else {
      // Champ SANS sélecteur d'indicatif (ex: builder-client-phone, builder-biz-phone)
      if (raw.startsWith('+')) {
        const prefixMatch = raw.match(/^(\+\d{1,4})(\s*.*)?$/);
        if (prefixMatch) {
          const detected = prefixMatch[1];
          const remainder = (prefixMatch[2] || '').trim();
          if (!remainder) {
            const valWithSpace = detected + ' ';
            if (inputEl.value !== valWithSpace && inputEl.value !== detected) {
              inputEl.value = detected;
            }
            return;
          }
          const formatted = this.formatPhoneNumber(remainder, detected);
          const full = `${detected} ${formatted}`.trim();
          if (full !== inputEl.value) {
            const oldLen = inputEl.value.length;
            const oldPos = inputEl.selectionStart || 0;
            inputEl.value = full;
            const newPos = Math.max(0, oldPos + (full.length - oldLen));
            inputEl.setSelectionRange(newPos, newPos);
          }
        }
      } else {
        const defaultPrefix = (this.state && this.state.business && (this.state.business.phonePrefix || this.state.business.phone)) || '+242';
        const formatted = this.formatPhoneNumber(raw, defaultPrefix);
        if (formatted !== inputEl.value) {
          const oldLen = inputEl.value.length;
          const oldPos = inputEl.selectionStart || 0;
          inputEl.value = formatted;
          const newPos = Math.max(0, oldPos + (formatted.length - oldLen));
          inputEl.setSelectionRange(newPos, newPos);
        }
      }
    }
  },

  /**
   * Parses a phone string like "+33 6 12 34 56 78" into prefix and number
   */
  parsePhoneAndPrefix: function (phoneStr) {
    if (!phoneStr) return { prefix: '+242', number: '' };
    const trimmed = String(phoneStr).trim();
    if (trimmed === '+') return { prefix: '+', number: '' };
    const prefixes = [
      '+243', '+242', '+241', '+237', '+229', '+228', '+227', '+226', '+225',
      '+224', '+223', '+222', '+221', '+216', '+213', '+212', '+254', '+250',
      '+234', '+233', '+33', '+32', '+41', '+1'
    ];
    for (const p of prefixes) {
      if (trimmed.startsWith(p)) {
        return {
          prefix: p,
          number: trimmed.slice(p.length).trim()
        };
      }
    }
    const match = trimmed.match(/^(\+\d{1,4})\s*(.*)$/);
    if (match) {
      return { prefix: match[1], number: match[2].trim() };
    }
    return { prefix: '+242', number: trimmed };
  },

  /**
   * Attaches auto-spacing and prefix synchronization to all phone inputs
   */
  setupPhoneInputs: function () {
    const bindPhone = (inputId, selectId) => {
      const input = document.getElementById(inputId);
      const select = selectId ? document.getElementById(selectId) : null;
      if (!input) return;

      if (!input.dataset.phoneBound) {
        input.dataset.phoneBound = 'true';

        const getPrefix = () => select ? select.value : '';

        input.addEventListener('input', () => {
          this.formatPhoneInput(input, getPrefix());
        });

        input.addEventListener('keydown', (e) => {
          if (e.key === 'Backspace') {
            const pos = input.selectionStart;
            if (pos > 1 && input.value[pos - 1] === ' ') {
              e.preventDefault();
              const val = input.value;
              const newVal = val.slice(0, pos - 2) + val.slice(pos);
              input.value = newVal;
              input.setSelectionRange(pos - 2, pos - 2);
              input.dispatchEvent(new Event('input'));
            }
          }
        });
      }

      if (select && !select.dataset.phoneBound) {
        select.dataset.phoneBound = 'true';
        select.addEventListener('change', () => {
          this.formatPhoneInput(input, select.value);
        });
      }
    };

    // 1. Wizard phone
    bindPhone('wz-phone', 'wz-phone-prefix');
    // 2. Client modal phone
    bindPhone('new-cli-phone', 'new-cli-phone-prefix');
    // 3. Settings business phone
    bindPhone('setting-biz-phone', 'setting-biz-phone-prefix');
    // 4. Builder phones
    bindPhone('builder-biz-phone', null);
    bindPhone('builder-client-phone', null);

    // Aperçu A4 en temps réel : toute saisie/modification dans le formulaire
    // (y compris les champs sans handler inline) rafraîchit la facture.
    const builderView = document.getElementById('view-document-builder');
    if (builderView && !builderView.dataset.livePreviewBound) {
      builderView.dataset.livePreviewBound = 'true';
      const refreshPreview = () => {
        if (this._livePreviewRaf) cancelAnimationFrame(this._livePreviewRaf);
        this._livePreviewRaf = requestAnimationFrame(() => {
          this._livePreviewRaf = null;
          if (this.activeView === 'document-builder') this.updateLiveInvoicePreview();
        });
      };
      builderView.addEventListener('input', (e) => {
        if (e.target && e.target.closest && e.target.closest('#live-paper-preview-container')) return;
        refreshPreview();
      });
      builderView.addEventListener('change', (e) => {
        if (e.target && e.target.closest && e.target.closest('#live-paper-preview-container')) return;
        refreshPreview();
      });
    }

    // Remplit les sélecteurs de pays / indicatifs avec la liste mondiale avant
    // de construire les composants personnalisés (drapeaux).
    this.populateCountrySelects();

    // Initialise les sélecteurs personnalisés d'indicatifs téléphoniques avec drapeaux (PC Windows & Mobile)
    this.initCustomPhonePrefixPickers();
  },

  /**
   * Alimente tous les <select> de pays et d'indicatifs à partir de COUNTRY_DATA.
   * Evite les listes partielles codées en dur dans le HTML et garantit que
   * chaque utilisateur trouve son pays, quel qu'il soit.
   */
  populateCountrySelects: function () {
    const countries = this.COUNTRY_DATA || [];
    if (!countries.length) return;

    // Complète le catalogue de devises avec celles des pays (ex. AOA, BWP...).
    if (Array.isArray(this.CURRENCY_DATA)) {
      const known = new Set(this.CURRENCY_DATA.map(c => c.value));
      countries.forEach(c => {
        if (c.currency && !known.has(c.currency)) {
          known.add(c.currency);
          this.CURRENCY_DATA.push({ value: c.currency, label: c.currency + ' - Devise locale' });
        }
      });
    }

    const defaultIso = (this.state && this.state.business && this.state.business.country) || 'SN';

    // Sélecteurs de pays (valeur = ISO).
    const countrySelects = document.querySelectorAll('#new-cli-country, #onboard-biz-country, select.country-select');
    countrySelects.forEach(sel => {
      const current = sel.value;
      sel.innerHTML = countries
        .filter(c => c.iso !== 'XX')
        .map(c => `<option value="${c.iso}">${c.name}</option>`)
        .join('');
      const target = (current && sel.querySelector(`option[value="${current}"]`)) ? current : defaultIso;
      if (sel.querySelector(`option[value="${target}"]`)) sel.value = target;
    });

    // Sélecteurs d'indicatif (valeur = +XXX, une seule entrée par indicatif).
    // Certains indicatifs sont partagés (+1, +7, +39) : on privilégie le pays
    // principal pour que le drapeau affiché corresponde à l'usage courant.
    const dialPreferred = { '+1': 'US', '+7': 'RU', '+39': 'IT' };
    const dialMap = new Map();
    countries.forEach(c => {
      if (!c.dialCode) return;
      const pref = dialPreferred[c.dialCode];
      if (!dialMap.has(c.dialCode) || pref === c.iso) {
        dialMap.set(c.dialCode, c);
      }
    });
    const prefixOptions = Array.from(dialMap.values())
      .map(c => `<option value="${c.dialCode}">${c.dialCode} (${c.iso})</option>`);
    document.querySelectorAll('.phone-prefix-select').forEach(sel => {
      const current = sel.value;
      sel.innerHTML = prefixOptions.join('');
      if (current && sel.querySelector(`option[value="${current}"]`)) sel.value = current;
    });
  },

  /**
   * Custom phone prefix pickers with country flag images
   * Solves Windows native select emoji bug while ensuring mobile compatibility
   */
  initCustomPhonePrefixPickers: function () {
    const prefixSelects = document.querySelectorAll('.phone-prefix-select');
    prefixSelects.forEach(selectEl => {
      if (!selectEl || selectEl.dataset.customPickerInit === 'true') return;
      selectEl.dataset.customPickerInit = 'true';

      // Hide original select visually while keeping it accessible in DOM
      selectEl.style.display = 'none';

      // Parse options
      const options = Array.from(selectEl.options).map(opt => {
        const text = opt.textContent.trim();
        const match = text.match(/\(([A-Z]{2})/);
        const countryCode = match ? match[1].toLowerCase() : 'sn';
        return {
          value: opt.value,
          text: text,
          code: countryCode,
          flagUrl: `https://flagcdn.com/20x15/${countryCode}.png`
        };
      });

      const getSelectedOpt = () => {
        const currentVal = selectEl.value;
        return options.find(o => o.value === currentVal) || options[0] || { value: '+221', text: '+221', code: 'sn', flagUrl: 'https://flagcdn.com/20x15/sn.png' };
      };

      const wrap = document.createElement('div');
      wrap.className = 'phone-prefix-custom-picker';
      wrap.id = `custom-picker-${selectEl.id}`;

      const initialOpt = getSelectedOpt();
      wrap.innerHTML = `
        <button type="button" class="phone-prefix-btn" aria-haspopup="listbox" aria-expanded="false" title="Choisir l'indicatif téléphonique">
          <div class="phone-prefix-selected">
            <img class="phone-flag-img" src="${initialOpt.flagUrl}" alt="${initialOpt.code}" onerror="this.style.display='none'">
            <span class="phone-prefix-label">${initialOpt.value}</span>
          </div>
          <svg class="phone-prefix-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="phone-prefix-dropdown-list" role="listbox">
          ${options.map(opt => `
            <div class="phone-prefix-option ${opt.value === selectEl.value ? 'active' : ''}" data-value="${opt.value}" role="option">
              <img class="phone-flag-img" src="${opt.flagUrl}" alt="${opt.code}" onerror="this.style.display='none'">
              <span>${opt.text}</span>
            </div>
          `).join('')}
        </div>
      `;

      selectEl.parentNode.insertBefore(wrap, selectEl);

      const btn = wrap.querySelector('.phone-prefix-btn');
      const dropdown = wrap.querySelector('.phone-prefix-dropdown-list');
      const flagImg = wrap.querySelector('.phone-prefix-selected .phone-flag-img');
      const label = wrap.querySelector('.phone-prefix-selected .phone-prefix-label');

      const updateDisplay = (opt) => {
        if (!opt) return;
        flagImg.src = opt.flagUrl;
        flagImg.style.display = 'inline-block';
        label.textContent = opt.value;
        wrap.querySelectorAll('.phone-prefix-option').forEach(el => {
          el.classList.toggle('active', el.dataset.value === opt.value);
        });
      };

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const isOpen = wrap.classList.contains('open');
        document.querySelectorAll('.phone-prefix-custom-picker.open').forEach(p => {
          if (p !== wrap) p.classList.remove('open');
        });
        wrap.classList.toggle('open', !isOpen);
      });

      wrap.querySelectorAll('.phone-prefix-option').forEach(optEl => {
        optEl.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const val = optEl.dataset.value;
          selectEl.value = val;
          const opt = options.find(o => o.value === val);
          updateDisplay(opt);
          wrap.classList.remove('open');
          selectEl.dispatchEvent(new Event('change', { bubbles: true }));
        });
      });

      selectEl.addEventListener('change', () => {
        updateDisplay(getSelectedOpt());
      });

      const observer = new MutationObserver(() => {
        updateDisplay(getSelectedOpt());
      });
      observer.observe(selectEl, { attributes: true, attributeFilter: ['value'] });
    });

    if (!window._phonePrefixDocClickBound) {
      window._phonePrefixDocClickBound = true;
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.phone-prefix-custom-picker')) {
          document.querySelectorAll('.phone-prefix-custom-picker.open').forEach(p => p.classList.remove('open'));
        }
        if (!e.target.closest('.export-dropdown-wrap')) {
          document.querySelectorAll('.export-dropdown-menu').forEach(m => { m.style.display = 'none'; });
        }
      });
    }

    if (!window._kivoPreviewResizeBound) {
      window._kivoPreviewResizeBound = true;
      let resizeTimer = null;
      window.addEventListener('resize', () => {
        if (this.activeView !== 'document-builder') return;
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => this._resizeLivePreviewSheet(), 90);
      });
    }

    if (!window._kivoPublicPaperResizeBound) {
      window._kivoPublicPaperResizeBound = true;
      let pubResizeTimer = null;
      window.addEventListener('resize', () => {
        if (this.activeView !== 'public-doc') return;
        clearTimeout(pubResizeTimer);
        pubResizeTimer = setTimeout(() => this._fitPublicPaper(), 90);
      });
    }

    // Un collaborateur qui revient sur l'onglet KIVO récupère aussitôt ses
    // permissions à jour (cocher/décocher côté Directeur, sans reconnexion).
    if (!window._kivoMemberRefreshBound) {
      window._kivoMemberRefreshBound = true;
      let lastMemberRefresh = 0;
      const tryRefreshMember = () => {
        const now = Date.now();
        if (now - lastMemberRefresh < 8000) return;
        if (!this.isTeamMember()) return;
        lastMemberRefresh = now;
        this._refreshMemberWorkspace();
      };
      window.addEventListener('focus', tryRefreshMember);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') tryRefreshMember();
      });
    }
  },

  /**
   * Met à jour de façon réactive et synchrone un sélecteur custom d'indicatif téléphonique
   * avec le drapeau du pays et le code indicatif.
   * @param {string} selectId - ID du select natif (ex. 'wz-phone-prefix')
   * @param {string} dialCode - Indicatif (ex. '+242')
   * @param {string} countryIso - Code ISO (ex. 'CG')
   */
  updatePhonePrefixPicker: function (selectId, dialCode, countryIso) {
    const selectEl = document.getElementById(selectId);
    if (!selectEl) return;
    const iso = (countryIso || 'CG').toLowerCase();

    // S'assurer que le select natif possède l'option
    let found = Array.from(selectEl.options).find(o => o.value === dialCode);
    if (!found) {
      const newOpt = document.createElement('option');
      newOpt.value = dialCode;
      newOpt.textContent = `${dialCode} (${iso.toUpperCase()})`;
      selectEl.appendChild(newOpt);
    }
    selectEl.value = dialCode;

    // Mise à jour visuelle immédiate du custom picker
    const wrap = document.getElementById(`custom-picker-${selectId}`);
    if (wrap) {
      const flagImg = wrap.querySelector('.phone-flag-img');
      const label = wrap.querySelector('.phone-prefix-label');
      if (flagImg) {
        flagImg.src = `https://flagcdn.com/w40/${iso}.png`;
        flagImg.alt = iso.toUpperCase();
        flagImg.style.display = 'inline-block';
      }
      if (label) {
        label.textContent = dialCode;
      }
      wrap.querySelectorAll('.phone-prefix-option').forEach(optEl => {
        optEl.classList.toggle('active', optEl.dataset.value === dialCode);
      });
    }
  },

  /**
   * Smart sticky mobile header: hides when scrolling down, shows when scrolling up.
   * Only active on mobile (<= 1024px). Uses rAF for 60fps performance.
   */
  _setupSmartMobileHeader: function () {
    const mobileHeader = document.querySelector('.mobile-header');
    if (!mobileHeader) return;

    let lastScrollY = window.scrollY;
    let rafId = null;
    let ticking = false;

    const updateHeader = () => {
      if (window.innerWidth > 1024) {
        // Desktop: always show, no classes
        mobileHeader.classList.remove('mobile-header--hidden', 'mobile-header--scrolled');
        ticking = false;
        return;
      }

      const currentScrollY = window.scrollY;
      const delta = currentScrollY - lastScrollY;

      if (currentScrollY > 8) {
        mobileHeader.classList.add('mobile-header--scrolled');
      } else {
        mobileHeader.classList.remove('mobile-header--scrolled');
      }

      if (delta > 4 && currentScrollY > 60) {
        // Scrolling down significantly — hide header
        mobileHeader.classList.add('mobile-header--hidden');
      } else if (delta < -4 || currentScrollY <= 10) {
        // Scrolling up or near top — show header
        mobileHeader.classList.remove('mobile-header--hidden');
      }

      lastScrollY = currentScrollY;
      ticking = false;
    };

    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        rafId = requestAnimationFrame(updateHeader);
      }
    }, { passive: true });

    // Re-show header whenever a new view is navigated to
    const origNavigate = this.navigate ? this.navigate.bind(this) : null;
    if (origNavigate) {
      this.navigate = function (...args) {
        mobileHeader.classList.remove('mobile-header--hidden');
        return origNavigate(...args);
      };
    }
  },

  /**
   * Render Dispatcher
   */
  renderCurrentView: function () {
    if (this.isTeamMember() && !['landing', 'public-doc', 'dashboard'].includes(this.activeView)) {
      if (this._COLLABORATOR_ADMIN_VIEWS.includes(this.activeView) || !this.hasPermission(this.activeView)) {
        this.activeView = 'dashboard';
        try { history.replaceState(null, '', '#dashboard'); } catch (_) {}
      }
    }
    this.updateUserBrandingUI();
    if (typeof this.updateSubscriptionExpiryBanner === 'function') {
      this.updateSubscriptionExpiryBanner();
    }

    switch (this.activeView) {
      case 'landing':
        this._updateLandingAuthUI();
        break;
      case 'auth':
        if (this._pendingAuthLinkError) {
          const msg = this._pendingAuthLinkError;
          this._pendingAuthLinkError = null;
          this.showAuthMessage(msg, 'error');
        }
        break;
      case 'onboarding':
        this.wizardInit();
        break;
      case 'dashboard':
        this.renderDashboard();
        break;
      case 'documents':
        this.renderDocumentsTable('all');
        break;
      case 'clients':
        this.renderClients();
        break;
      case 'services':
      case 'products-services':
        this.renderServices();
        break;
      case 'catalog':
        this.renderCatalog();
        break;
      case 'reminders':
        this.renderReminders();
        break;
      case 'analytics':
        this.renderAnalytics();
        break;
      case 'caisse':
        if (typeof this._publishCaisseBizSnapshot === 'function') this._publishCaisseBizSnapshot();
        if (window.KivoCaisse && typeof window.KivoCaisse.open === 'function') {
          window.KivoCaisse.open();
        }
        break;
      case 'team':
        this.renderTeam();
        break;
      case 'public-doc':
        this.renderPublicDocView();
        break;
      case 'settings':
        this.renderSettings(this._settingsPendingSubTab);
        this._settingsPendingSubTab = null;
        break;
      case 'ai':
        this.renderAiPage();
        break;
      case 'pricing':
        this.renderPricingPage();
        break;
      case 'subscription-return':
        this.renderSubscriptionReturn();
        break;
      case 'document-builder':
        // Reset mobile tab to "form" view each time builder is opened
        this.switchBuilderMobileTab('form');
        this.populateBuilderCatalogDropdown();
        {
          const pmBox = document.getElementById('builder-pm-checkboxes-container');
          if (pmBox && pmBox.children.length === 0 && typeof this.renderBuilderPaymentMethodsSelection === 'function') {
            this.renderBuilderPaymentMethodsSelection([]);
          }
          const chkDisc = document.getElementById('builder-toggle-discount');
          const rowDisc = document.getElementById('builder-discount-inputs-row');
          if (chkDisc && rowDisc) rowDisc.style.display = chkDisc.checked ? 'flex' : 'none';
          const chkDep = document.getElementById('builder-toggle-deposit');
          const rowDep = document.getElementById('builder-deposit-inputs-row');
          if (chkDep && rowDep) rowDep.style.display = chkDep.checked ? 'flex' : 'none';
        }
        this.updateLiveInvoicePreview();
        {
          const previewCol = document.querySelector('.builder-preview-column');
          if (previewCol && typeof ResizeObserver === 'function' && !this._previewResizeObserver) {
            this._previewResizeObserver = new ResizeObserver(() => {
              if (this.activeView === 'document-builder') {
                this._resizeLivePreviewSheet();
              }
            });
            this._previewResizeObserver.observe(previewCol);
          }
        }
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => this._resizeLivePreviewSheet());
        }
        setTimeout(() => { if (this.activeView === 'document-builder') this._resizeLivePreviewSheet(); }, 180);
        break;
      default:
        break;
    }
  },

  _publishCaisseBizSnapshot: function () {
    try {
      const st = this.state || {};
      const biz = st.business || {};
      const snap = {
        activeCompanyId: st.activeCompanyId || 'primary',
        company: {
          id: st.activeCompanyId || 'primary',
          name: biz.company_name || biz.name || biz.owner || '',
          owner: biz.owner || '',
          phone: biz.phone || '',
          email: biz.email || '',
          address: biz.address || '',
          logoUrl: biz.logoUrl || '',
          taxId: biz.taxId || biz.nif || biz.niu || '',
          tradeRegister: biz.rccm || biz.tradeRegister || '',
          legalMentions: biz.legal || '',
          currency: biz.currency || 'FCFA',
          country: biz.country || 'Congo',
          defaultVatRate: Number(biz.defaultVatRate) || 0
        },
        catalog: Array.isArray(st.catalog) ? st.catalog.slice(0, 1000) : [],
        updatedAt: new Date().toISOString()
      };
      localStorage.setItem('kivo_caisse_biz_snapshot', JSON.stringify(snap));
    } catch (_) {}
  },

  /**
   * Retourne l'identité enregistrée (nom, email, userId, rôle) de l'utilisateur
   * actuellement connecté qui crée ou modifie un document.
   */
  getCurrentActorInfo: function () {
    const authUser = window.KivoAuth && window.KivoAuth.user;
    const authMeta = (authUser && authUser.user_metadata) || {};
    const biz = (this.state && this.state.business) || {};
    const email = (this._workspace && this._workspace.email) || (authUser && authUser.email) || biz.email || '';
    const isMember = this.isTeamMember();
    const role = isMember ? ((this._workspace && this._workspace.memberRole) || 'membre') : 'owner';
    const name = isMember
      ? ((this._workspace && this._workspace.memberName) || authMeta.full_name || authMeta.name || (email ? email.split('@')[0] : 'Collaborateur'))
      : ((this._workspace && this._workspace.ownerName) || biz.owner || authMeta.full_name || authMeta.name || (email ? email.split('@')[0] : 'Propriétaire'));
    return {
      userId: (authUser && authUser.id) || '',
      name: String(name || '').trim(),
      email: String(email || '').trim().toLowerCase(),
      role
    };
  },

  /**
   * Helper pour obtenir le nom commercial ou personnel de l'utilisateur
   */
  getBusinessName: function () {
    const biz = (this.state && this.state.business) || {};
    return biz.company_name || biz.name || biz.owner || (window.KivoAuth?.user?.user_metadata?.full_name) || 'Mon Entreprise';
  },

  /**
   * Updates sidebar and header branding elements
   */
  updateUserBrandingUI: function () {
    // Ensure state exists before accessing business data
    if (!this.state) {
      this.state = JSON.parse(JSON.stringify(this.BLANK_STATE));
    }
    const biz = (this.state && this.state.business) || {};
    const bizEl = document.getElementById('sidebar-business-name');
    if (bizEl) bizEl.textContent = this.getBusinessName();
    
    const teamOwnerName = document.getElementById('team-owner-name');
    const teamOwnerEmail = document.getElementById('team-owner-email');
    if (teamOwnerName) teamOwnerName.textContent = biz.owner || 'Propriétaire';
    if (teamOwnerEmail) teamOwnerEmail.textContent = biz.email || '';


    const previewBadge = document.getElementById('setting-logo-preview-badge');
    if (previewBadge) {
      if (biz.logoUrl) {
        previewBadge.innerHTML = `<img src="${biz.logoUrl}" style="width: 100%; height: 100%; object-fit: contain;">`;
      } else {
        previewBadge.innerHTML = biz.logoText || "KM";
      }
    }

    // Update builder logo UI
    const promptEl = document.getElementById('builder-logo-upload-prompt');
    const boxEl = document.getElementById('builder-logo-preview-box');
    const imgEl = document.getElementById('builder-logo-preview-img');
    if (promptEl && boxEl && imgEl) {
      if (biz.logoUrl) {
        imgEl.src = biz.logoUrl;
        boxEl.style.display = 'flex';
        promptEl.style.display = 'none';
      } else {
        boxEl.style.display = 'none';
        promptEl.style.display = 'block';
      }
    }

    const authUser = window.KivoAuth && window.KivoAuth.user;
    const authMeta = (authUser && authUser.user_metadata) || {};
    const personalEmail = (this._workspace && this._workspace.email) || (authUser && authUser.email) || '';
    const memberDisplayName = (this._workspace && this._workspace.memberName)
      || authMeta.full_name
      || authMeta.name
      || (personalEmail ? personalEmail.split('@')[0] : 'Collaborateur');

    const identityName = this.isTeamMember() ? memberDisplayName : (biz.owner || biz.name || 'Mon compte');
    const identityEmail = this.isTeamMember() ? personalEmail : (biz.email || personalEmail);
    const identityInitials = identityName.split(' ').filter(w => w.length > 0).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'KM';

    // Update mobile header avatar initials
    const mobileInitialsEl = document.getElementById('mobile-user-initials');
    if (mobileInitialsEl) {
      mobileInitialsEl.textContent = identityInitials;
    }

    // Update sidebar user card (for Collaborator: always display personal identity, never the Director's)
    const sidebarUserName = document.getElementById('sidebar-user-name');
    const sidebarUserEmail = document.getElementById('sidebar-user-email');
    const sidebarUserAvatarEl = document.getElementById('sidebar-user-avatar');
    if (sidebarUserName) sidebarUserName.textContent = identityName;
    if (sidebarUserEmail) sidebarUserEmail.textContent = identityEmail;
    if (sidebarUserAvatarEl) sidebarUserAvatarEl.textContent = identityInitials;

    // Sélecteur multi-entreprises de la sidebar (masqué pour les membres)
    if (typeof this.renderCompanySwitcher === 'function') this.renderCompanySwitcher();
  },

  removeBusinessLogo: function () {
    if (this.isTeamMember()) {
      this.showToast("Le logo de l'entreprise est géré par le Directeur.", 'info');
      return;
    }
    this.state.business.logoUrl = '';
    this.saveState();
    if (typeof this._publishCaisseBizSnapshot === 'function') this._publishCaisseBizSnapshot();
    this.updateUserBrandingUI();
    if (typeof this.updateSubscriptionExpiryBanner === 'function') {
      this.updateSubscriptionExpiryBanner();
    }
    this.updateLiveInvoicePreview();
    if (window.KivoDb && this.supabaseConnected) {
      this.saveSettings();
    }
    this.showToast(this._t('toast_logo_deleted'), "info");
  },

  /**
   * Supprime le logo uniquement de la facture en cours d'édition
   * Ne touche PAS au logo du profil d'entreprise
   */
  removeBuilderLogo: function () {
    this.builderCustomLogoUrl = null;
    this._invoiceLogoRemoved = true;
    const logoImg = document.getElementById('builder-logo-preview-img');
    const previewBox = document.getElementById('builder-logo-preview-box');
    const uploadPrompt = document.getElementById('builder-logo-upload-prompt');
    if (logoImg) { logoImg.src = ''; logoImg.style.display = 'none'; }
    if (previewBox) previewBox.style.display = 'none';
    if (uploadPrompt) uploadPrompt.style.display = 'block';
    this.updateLiveInvoicePreview();
    this.showToast(this._t('toast_logo_removed_invoice'), 'info');
  },

  /**
   * Multi-language switcher helper
   */
  setLanguage: function (lang) {
    const targetLang = (this.translations && this.translations[lang]) ? lang : 'fr';
    this.state.language = targetLang;
    this.saveState();
    this.applyLanguage(targetLang);

    if (window.KivoDb && this.supabaseConnected && !this.isTeamMember()) {
      window.KivoDb.saveSettings({ language: targetLang }).catch(() => {});
    }

    const langNames = { fr: 'Français', en: 'English', es: 'Español' };
    this.showToast(this._t('toast_lang_applied').replace('{lang}', langNames[targetLang] || targetLang.toUpperCase()), "success");
    this.renderCurrentView();
  },

  applyLanguage: function (lang) {
    const l = lang || (this.state && this.state.language) || 'fr';
    const dict = {
      fr: {
        dashboard: 'Tableau de bord',
        documents: 'Facturation',
        clients: 'Clients',
        services: 'Services / Prestations',
        catalog: 'Modèles',
        ai: 'Création avec IA',
        analytics: 'Rapports',
        settings: 'Paramètres',
        profile: 'Mon profil',
        pricing: 'Abonnement & Paiement',
        team: 'Équipe',
        integrations: 'Intégrations',
        newDoc: '+ Nouveau document'
      },
      en: {
        dashboard: 'Dashboard',
        documents: 'Billing & Invoices',
        clients: 'Clients & CRM',
        services: 'Services & Items',
        catalog: 'Templates',
        ai: 'AI Assistant',
        analytics: 'Reports & Analytics',
        settings: 'Settings',
        profile: 'My Profile',
        pricing: 'Plans & Billing',
        team: 'Team Members',
        integrations: 'Integrations',
        newDoc: '+ New Document'
      },
      es: {
        dashboard: 'Panel de Control',
        documents: 'Facturación',
        clients: 'Clientes y CRM',
        services: 'Servicios y Artículos',
        catalog: 'Plantillas',
        ai: 'Asistente IA',
        analytics: 'Informes y Estadísticas',
        settings: 'Ajustes',
        profile: 'Mi Perfil',
        pricing: 'Suscripciones y Pagos',
        team: 'Equipo',
        integrations: 'Integraciones',
        newDoc: '+ Nuevo Documento'
      }
    };

    const t = dict[l] || dict.fr;

    // Update sidebar navigation items
    const navMap = {
      dashboard: t.dashboard,
      documents: t.documents,
      clients: t.clients,
      services: t.services,
      catalog: t.catalog,
      ai: t.ai,
      analytics: t.analytics,
      settings: t.profile,
      pricing: t.pricing,
      team: t.team,
      integrations: t.integrations
    };

    Object.keys(navMap).forEach(view => {
      const el = document.querySelector(`.nav-item[data-view="${view}"] .nav-label, .nav-sub-item[data-view="${view}"] .nav-label`);
      if (el) el.textContent = navMap[view];
    });

    const settingsTrigger = document.querySelector('.nav-group-trigger[data-group="settings"] .nav-label');
    if (settingsTrigger) settingsTrigger.textContent = t.settings;

    const langSelect = document.getElementById('setting-biz-language');
    if (langSelect && langSelect.value !== l) {
      langSelect.value = l;
    }

    document.documentElement.lang = l;

    // Sync the new i18n engine so all KivoI18n.t() calls use the same language
    if (window.KivoI18n) window.KivoI18n.setLang(l);
    this.translateModals();
  },

  /**
   * Primary translation shorthand helper for KivoApp.
   * Delegates to window.KivoI18n.t() with fallback to legacy dict.
   */
  _t: function (key) {
    if (window.KivoI18n && typeof window.KivoI18n.t === 'function') {
      return window.KivoI18n.t(key, (this.state && this.state.language) || 'fr');
    }
    return this.t(key);
  },

  /**
   * Synchronizes all modal headers, titles, and static elements to active language
   */
  translateModals: function () {
    const setText = (selector, key) => {
      const el = document.querySelector(selector);
      if (el) el.textContent = this._t(key);
    };

    setText('#confirm-modal-title', 'modal_confirm_delete_title');
    setText('#modal-confirm-logout h2', 'modal_confirm_logout_title');
    setText('#modal-confirm-logout p', 'modal_confirm_logout_body');
    setText('#confirm-logout-action-btn span', 'modal_confirm_logout_btn');
    setText('#modal-new-client .modal-header h2', 'modal_new_client_title');
    setText('#modal-invite-member .modal-title', 'modal_invite_member_title');
    setText('#modal-new-doc-choice .modal-header h2', 'modal_new_doc_title');
    setText('#modal-payment-checkout .modal-header h2', 'modal_payment_checkout_title');
    setText('#modal-payment-checkout h4', 'modal_payment_title');
    setText('#modal-change-password .modal-header h2', 'modal_change_password_title');
    setText('#modal-catalog-title', 'modal_catalog_title');
    setText('#modal-connected-accounts .modal-header h2', 'modal_connected_accounts_title');
  },

  t: function (key) {
    const lang = (this.state && this.state.language) || 'fr';
    return (this.translations[lang] && this.translations[lang][key]) || this.translations.fr[key] || key;
  },

  formatCurrency: function (val, customCurrency = null) {
    const rawCurrency = customCurrency || (this.state && this.state.business && this.state.business.currency) || 'FCFA';
    const num = parseFloat(val) || 0;
    const currencyMap = {
      'FCFA': 'XOF', 'XOF': 'XOF', 'XAF': 'XAF',
      'EUR': 'EUR', 'USD': 'USD', 'GBP': 'GBP', 'CAD': 'CAD',
      'CDF': 'CDF', 'GNF': 'GNF', 'MAD': 'MAD', 'TND': 'TND',
    };
    const iso = currencyMap[rawCurrency];
    if (iso && iso !== 'XOF' && iso !== 'XAF') {
      try {
        return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: iso })
          .format(num)
          .replace(/[\u202F\u00A0]/g, ' ');
      } catch (e) {}
    }
    // Remplacement explicite de l'espace insécable fin (\u202F) par un espace standard
    // pour garantir la visibilité du séparateur de milliers dans tous les navigateurs et SVG
    const formattedNum = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
      .format(Math.round(num))
      .replace(/[\u202F\u00A0]/g, ' ');
    return formattedNum + ' ' + rawCurrency;
  },

  /**
   * Animation progressive de comptage de 0 à la valeur cible (700 ms, une seule fois)
   */
  animateCountUp: function (element, endVal, durationMs = 700, formatFn = null) {
    if (!element) return;
    const finalNum = typeof endVal === 'number' ? endVal : (parseFloat(endVal) || 0);
    const isReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (isReduced || element.dataset.counted === 'true') {
      element.textContent = formatFn ? formatFn(finalNum) : String(finalNum);
      element.dataset.counted = 'true';
      return;
    }

    element.dataset.counted = 'true';
    const startTime = performance.now();
    const startVal = 0;

    const tick = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      // Easing out cubic pour une décélération naturelle
      const eased = 1 - Math.pow(1 - progress, 3);
      const currentVal = startVal + (finalNum - startVal) * eased;

      element.textContent = formatFn ? formatFn(currentVal) : Math.round(currentVal);

      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        element.textContent = formatFn ? formatFn(finalNum) : String(finalNum);
      }
    };

    requestAnimationFrame(tick);
  },

  /**
   * Renders Dashboard KPIs and Recent Documents
   */
  renderDashboard: function () {
    const docs = this.state.documents || [];
    const biz = this.state.business;
    // Garantit que chaque document possède son vrai montant avant tout calcul KPI
    docs.forEach(d => this._repairDocumentTotals(d));

    let paidTotal = 0;
    let pendingTotal = 0;
    let overdueTotal = 0;
    
    let totalInvoices = 0;
    let paidInvoicesCount = 0;
    let pendingInvoicesCount = 0;
    let overdueInvoicesCount = 0;
    let totalQuotes = 0;

    docs.forEach(doc => {
      const docTotal = doc.total || 0;
      const rawType = (doc.type || 'invoice').toLowerCase().trim();
      const isInvoice = rawType === 'invoice' || rawType === 'facture';
      const isQuote = rawType === 'quote' || rawType === 'devis';

      if (isInvoice) {
        totalInvoices++;
        const s = (doc.status || '').toLowerCase().trim();
        const isDocPaid = s === 'paid' || s === 'payée' || s === 'payee';
        const isDocDraft = s === 'draft' || s === 'brouillon';
        const isDocCancelled = s === 'cancelled' || s === 'annulée' || s === 'annulee' || s === 'rejected';

        let isPastDue = false;
        if (!isDocPaid && !isDocDraft && !isDocCancelled && doc.dueDate) {
          try {
            const dStr = String(doc.dueDate);
            const dt = new Date(dStr + (dStr.includes('T') ? '' : 'T23:59:59'));
            if (!isNaN(dt.getTime()) && dt < new Date()) {
              isPastDue = true;
            }
          } catch (_) {}
        }

        if (isDocPaid) {
          paidTotal += docTotal;
          paidInvoicesCount++;
        } else if (s === 'overdue' || isPastDue) {
          overdueTotal += docTotal;
          overdueInvoicesCount++;
        } else if (s === 'sent' || s === 'viewed') {
          pendingTotal += docTotal;
          pendingInvoicesCount++;
        }
      } else if (isQuote) {
        totalQuotes++;
      }
    });

    // Utiliser le formateur centralisé de devise
    const formatCurrency = (val) => this.formatCurrency(val);

    // Update total documents counter with count-up animation
    const totalDocs = totalInvoices + totalQuotes;
    const totalDocsEl = document.getElementById('kpi-total-docs');
    if (totalDocsEl) {
      this.animateCountUp(totalDocsEl, totalDocs, 700, (v) => Math.round(v));
    }

    // Segmented bar (Invoices in blue #3B82F6, Quotes in purple #8B5CF6)
    const barInv = document.getElementById('kpi-bar-invoices');
    const barQuotes = document.getElementById('kpi-bar-quotes');
    if (barInv && barQuotes) {
      if (totalDocs > 0) {
        const invPct = Math.round((totalInvoices / totalDocs) * 100);
        const quotePct = 100 - invPct;
        barInv.style.width = invPct + '%';
        barQuotes.style.width = quotePct + '%';
      } else {
        barInv.style.width = '0%';
        barQuotes.style.width = '0%';
      }
    }

    const docsLegendEl = document.getElementById('kpi-docs-legend');
    if (docsLegendEl) {
      docsLegendEl.textContent = `${totalInvoices} facture${totalInvoices > 1 ? 's' : ''} · ${totalQuotes} devis`;
    }

    // Salutation contextuelle avec l'heure ("Bonjour" ou "Bonsoir" + prénom)
    const greetingEl = document.getElementById('dash-greeting');
    if (greetingEl) {
      const userMeta = (window.KivoAuth && window.KivoAuth.user && window.KivoAuth.user.user_metadata) || {};
      const emailPrefix = (window.KivoAuth && window.KivoAuth.user && window.KivoAuth.user.email)
        ? window.KivoAuth.user.email.split('@')[0]
        : '';
      const fullName = this.isTeamMember()
        ? ((this._workspace && this._workspace.memberName) || userMeta.full_name || userMeta.name || emailPrefix)
        : ((biz && biz.owner) || userMeta.full_name || emailPrefix);
      const firstName = (fullName || '').split(' ')[0] || '';

      const hour = new Date().getHours();
      const salutation = (hour >= 18 || hour < 5) ? 'Bonsoir' : 'Bonjour';
      greetingEl.textContent = firstName ? `${salutation} ${firstName},` : `${salutation},`;
    }
    
    // Revenue calculations: current month vs. previous month
    const now = new Date();
    const currY = now.getFullYear();
    const currM = now.getMonth();
    const prevDate = new Date(currY, currM - 1, 1);
    const prevY = prevDate.getFullYear();
    const prevM = prevDate.getMonth();

    let currMonthPaid = 0;
    let prevMonthPaid = 0;
    let hasPrevMonthDocs = false;

    docs.forEach(doc => {
      const rawType = (doc.type || 'invoice').toLowerCase().trim();
      if (rawType !== 'invoice' && rawType !== 'facture') return;
      const rawDate = doc.issueDate || doc.date_issued || doc.createdAt;
      if (!rawDate) return;
      const dt = new Date(rawDate);
      if (isNaN(dt.getTime())) return;
      const s = (doc.status || '').toLowerCase().trim();
      const isPaid = s === 'paid' || s === 'payée' || s === 'payee';

      if (dt.getFullYear() === currY && dt.getMonth() === currM) {
        if (isPaid) currMonthPaid += (doc.total || 0);
      } else if (dt.getFullYear() === prevY && dt.getMonth() === prevM) {
        hasPrevMonthDocs = true;
        if (isPaid) prevMonthPaid += (doc.total || 0);
      } else if (dt < prevDate) {
        hasPrevMonthDocs = true;
      }
    });

    let trendHtml = '';
    if (!hasPrevMonthDocs || prevMonthPaid === 0) {
      if (currMonthPaid > 0) {
        trendHtml = ` · <span style="color:#6B7280; font-weight:600;">Premier mois d'activité</span>`;
      } else {
        trendHtml = '';
      }
    } else if (prevMonthPaid > 0) {
      if (currMonthPaid === 0) {
        trendHtml = ` · <span style="color:#6B7280; font-weight:500;">En cours ce mois</span>`;
      } else {
        const diffPct = Math.round(((currMonthPaid - prevMonthPaid) / prevMonthPaid) * 100);
        if (diffPct > 0) {
          trendHtml = ` · <span style="color:#10B981; font-weight:700;">▲ +${diffPct} % vs. dernier mois</span>`;
        } else if (diffPct < 0) {
          trendHtml = ` · <span style="color:#EF4444; font-weight:700;">▼ ${diffPct} % vs. dernier mois</span>`;
        } else {
          trendHtml = ` · <span style="color:#6B7280; font-weight:600;">= 0 % vs. dernier mois</span>`;
        }
      }
    }

    const paidEl = document.getElementById('kpi-paid');
    if (paidEl) {
      this.animateCountUp(paidEl, paidTotal, 700, (v) => formatCurrency(v));
    }
    
    const paidInvEl = document.getElementById('kpi-paid-invoices');
    if (paidInvEl) {
      paidInvEl.textContent = `${paidInvoicesCount} facture${paidInvoicesCount > 1 ? 's' : ''} payée${paidInvoicesCount > 1 ? 's' : ''}`;
    }
    const paidTrendEl = document.getElementById('kpi-paid-trend');
    if (paidTrendEl) {
      if (trendHtml) {
        paidTrendEl.innerHTML = trendHtml;
        paidTrendEl.style.display = 'inline';
      } else {
        paidTrendEl.innerHTML = '';
        paidTrendEl.style.display = 'none';
      }
    }
    
    // Inverser la hiérarchie : Montant en grand, nombre de factures en détail
    const pendAmountEl = document.getElementById('kpi-pending-amount');
    if (pendAmountEl) {
      this.animateCountUp(pendAmountEl, pendingTotal, 700, (v) => formatCurrency(v));
    }
    const pendCountEl = document.getElementById('kpi-pending-count');
    if (pendCountEl) {
      if (pendingInvoicesCount > 0) {
        pendCountEl.textContent = `${pendingInvoicesCount} facture${pendingInvoicesCount > 1 ? 's' : ''} à encaisser`;
      } else {
        pendCountEl.innerHTML = `<span style="color:#9CA3AF; font-size:13px; font-style:italic;">Aucune facture en attente</span>`;
      }
    }
    
    const overAmountEl = document.getElementById('kpi-overdue-amount');
    if (overAmountEl) {
      this.animateCountUp(overAmountEl, overdueTotal, 700, (v) => formatCurrency(v));
    }
    const overCountEl = document.getElementById('kpi-overdue-count');
    if (overCountEl) {
      if (overdueInvoicesCount > 0) {
        overCountEl.textContent = `${overdueInvoicesCount} facture${overdueInvoicesCount > 1 ? 's' : ''} en retard`;
      } else {
        overCountEl.innerHTML = `<span style="color:#9CA3AF; font-size:13px; font-style:italic;">Aucune facture en retard</span>`;
      }
    }

    const tbody = document.getElementById('dashboard-recent-docs-tbody');
    if (tbody) {
      const tableEl = tbody.closest('table');
      const thead = tableEl ? tableEl.querySelector('thead') : null;
      const recentInvoices = docs.filter(d => d.type === 'invoice').slice(0, 5);
      const _t = window.KivoI18n ? (k) => KivoI18n.t(k, this.state.language || 'fr') : (k) => k;
      if (recentInvoices.length === 0) {
        if (thead) thead.style.display = 'none';
        tbody.innerHTML = `
          <tr>
            <td colspan="5" style="padding: 2.75rem 1rem; text-align: center; border: none;">
              <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:0.65rem; width:100%; max-width:100%;">
                <div style="width:52px; height:52px; border-radius:14px; background:#EFF6FF; display:flex; align-items:center; justify-content:center; color:#2563EB;">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                    <line x1="12" y1="18" x2="12" y2="12"></line>
                    <line x1="9" y1="15" x2="15" y2="15"></line>
                  </svg>
                </div>
                <div style="font-weight:700; font-size:0.95rem; color:#0F172A; font-family:var(--font-heading, 'Outfit', sans-serif);">${_t('dash_no_recent_invoices') || 'Aucune facture récente'}</div>
                <p style="color:#64748B; font-size:0.82rem; margin:0; max-width:320px; line-height:1.5;">Créez votre première facture professionnelle et commencez à encaisser vos clients.</p>
                <button onclick="KivoApp.openNewDocModal('invoice')" class="btn-dash-create-primary" style="margin-top:0.4rem; padding:0.5rem 1.15rem; font-size:0.85rem;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  <span>Créer une facture</span>
                </button>
              </div>
            </td>
          </tr>
        `;
      } else {
        if (thead) thead.style.display = '';
        tbody.innerHTML = recentInvoices.map(doc => {
          let badgeClass = 'pending';
          const rawSt = (doc.status || '').toLowerCase().trim();
          const isDocPaid = rawSt === 'paid' || rawSt === 'payée' || rawSt === 'payee';
          const statusKey = isDocPaid ? 'status_paid' : (rawSt === 'overdue' ? 'status_overdue' : 'status_sent');
          let badgeText = _t(statusKey);
          if (isDocPaid) badgeClass = 'paid';
          else if (rawSt === 'overdue') badgeClass = 'overdue';

          let docDate = doc.date;
          if (!docDate || docDate === 'undefined') {
            docDate = doc.createdAt ? new Date(doc.createdAt).toLocaleDateString('fr-FR') : 'N/A';
          }

          const showEmitter = !this.isTeamMember();
          const clientDisplayName = doc.clientName || 'Client';
          const emitterName = showEmitter ? (doc.createdByName || '') : '';
          const emitterEmail = showEmitter ? (doc.createdByEmail || '') : '';
          const emitterLabel = (showEmitter && (emitterName || emitterEmail))
            ? (emitterName && emitterEmail
              ? `${escapeHtml(emitterName)} (${escapeHtml(emitterEmail)})`
              : escapeHtml(emitterName || emitterEmail || ''))
            : '';
          return `
            <tr onclick="KivoApp.viewPublicDoc('${doc.id}')" style="cursor: pointer;" title="${_t('btn_edit')} ${doc.number}">
              <td><strong style="color: var(--primary); font-weight: 600;">${doc.number}</strong></td>
              <td title="${escapeHtml(clientDisplayName)}" style="max-width: 190px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                <div>${escapeHtml(clientDisplayName)}</div>
                ${emitterLabel ? `<div style="font-size: 0.72rem; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis;">Émis par : ${emitterLabel}</div>` : ''}
              </td>
              <td style="color: var(--text-secondary);">${docDate}</td>
              <td><strong>${formatCurrency(doc.total || 0)}</strong></td>
              <td style="text-align: right;"><span class="kivo-dash-badge ${badgeClass}">${badgeText}</span></td>
            </tr>
          `;
        }).join('');
      }
    }

    // Dynamic Revenue Chart
    this.renderRevenueChart();

    // Invoice Preview Widget
    const widget = document.getElementById('dash-invoice-widget');
    if (widget) {
      const lastInvoice = docs.find(d => d.type === 'invoice');
      if (!lastInvoice) {
        widget.innerHTML = `
          <div style="text-align: center; color: #9CA3AF; padding: 2rem; margin-top: 50%;">
            <div style="margin-bottom: 0.5rem;"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg></div>
            <div>Aucune facture disponible</div>
          </div>
        `;
      } else {
        const linesHtml = (lastInvoice.items || []).slice(0,3).map(i => {
          const name = i.name || i.description || 'Item';
          const qty = i.quantity || i.qty || 1;
          const total = i.total || i.amount || (i.price ? i.price * qty : 0);
          return `
            <tr>
              <td style="padding-top: 0.5rem; font-size: 0.85rem;">${name}</td>
              <td style="text-align: center; padding-top: 0.5rem; font-size: 0.85rem;">${qty}</td>
              <td style="text-align: right; padding-top: 0.5rem; font-size: 0.85rem;">${formatCurrency(total)}</td>
            </tr>
          `;
        }).join('');

        let docDate = lastInvoice.date;
        if (!docDate || docDate === 'undefined') {
          docDate = lastInvoice.createdAt ? new Date(lastInvoice.createdAt).toLocaleDateString('fr-FR') : 'N/A';
        }

        widget.innerHTML = `
          <div style="background: #FFF; border-radius: 12px; padding: 2rem; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1); width: 100%; border: 1px solid #E5E7EB; transform: scale(0.95); transform-origin: top center;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 2rem;">
              <div style="display: flex; align-items: center; gap: 0.5rem;">
                <div style="color: #111827; font-weight: 800; font-size: 1.25rem; font-family: var(--font-heading);">
                  <svg width="20" height="20" viewBox="0 0 32 32" fill="none" style="vertical-align: middle; margin-right: 4px;">
                    <path d="M7 6L14 16L7 26" stroke="#111827" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M16 6L23 16L16 26" stroke="#D1D5DB" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                  KIVO
                </div>
              </div>
              <div style="text-align: right;">
                <div style="font-weight: 700; font-size: 0.9rem;">FACTURE</div>
                <div style="color: #6B7280; font-size: 0.7rem;">${lastInvoice.number}</div>
              </div>
            </div>

            <div style="display: flex; justify-content: space-between; margin-bottom: 1.5rem;">
              <div>
                <div style="color: #6B7280; font-size: 0.7rem; font-weight: 600;">Client</div>
                <div style="font-weight: 600; font-size: 0.85rem;">${lastInvoice.clientName}</div>
              </div>
              <div style="text-align: right;">
                <div style="color: #6B7280; font-size: 0.7rem; font-weight: 600;">Date</div>
                <div style="font-weight: 600; font-size: 0.85rem;">${docDate}</div>
              </div>
            </div>

            <table style="width: 100%; border-collapse: collapse;">
              <thead>
                <tr>
                  <th style="text-align: left; font-size: 0.8rem; color: #6B7280; font-weight: 600; border-bottom: 1px solid #E5E7EB; padding-bottom: 0.5rem;">Item</th>
                  <th style="text-align: center; font-size: 0.8rem; color: #6B7280; font-weight: 600; border-bottom: 1px solid #E5E7EB; padding-bottom: 0.5rem;">Qty</th>
                  <th style="text-align: right; font-size: 0.8rem; color: #6B7280; font-weight: 600; border-bottom: 1px solid #E5E7EB; padding-bottom: 0.5rem;">Montant</th>
                </tr>
              </thead>
              <tbody>
                ${linesHtml}
              </tbody>
            </table>

            <div style="margin-top: 1.5rem; border-top: 1px solid #E5E7EB; padding-top: 1rem;">
              <div style="display: flex; justify-content: space-between; margin-bottom: 0.25rem;">
                <span style="font-weight: 600;">Total</span>
                <span style="font-weight: 700;">${formatCurrency(lastInvoice.total || 0)}</span>
              </div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 0.25rem; color: #6B7280;">
                <span>Payment deals</span>
                <span>${formatCurrency(0)}</span>
              </div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 1rem; color: #6B7280;">
                <span>Status</span>
                <span>${lastInvoice.status === 'paid' ? 'Payée' : (lastInvoice.status === 'overdue' ? 'En retard' : 'En attente')}</span>
              </div>
            </div>

            <div style="text-align: center; margin-top: 2rem;">
              <div style="color: #6B7280; font-size: 0.65rem; margin-bottom: 0.5rem;">Facture info@kivo.com</div>
              ${lastInvoice.status === 'paid' ? `<div style="background: linear-gradient(to right, #92400E, #D97706); color: #FFF; padding: 0.5rem; border-radius: 6px; font-weight: 600; font-size: 0.75rem;">PAYÉE</div>` : `<div style="background: #111827; color: #FFF; padding: 0.5rem; border-radius: 6px; font-weight: 600; font-size: 0.75rem;">A PAYER</div>`}
            </div>
          </div>
        `;
      }
    }
  },

  /**
   * Draws dynamic SVG Revenue Chart
   */
  renderRevenueChart: function () {
    const container = document.getElementById('revenue-chart-container');
    if (!container) return;

    const docs = (this.state && this.state.documents) || [];
    const self = this;

    // Last 6 months labels & revenue
    const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
    const now = new Date();
    const monthlyPoints = [];
    let totalRevenue6M = 0;

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      const label = monthNames[m];

      const rev = docs
        .filter(doc => {
          const type = (doc.type || 'invoice').toLowerCase().trim();
          if (type !== 'invoice' && type !== 'facture') return false;
          const s = (doc.status || '').toLowerCase().trim();
          if (s !== 'paid' && s !== 'payée' && s !== 'payee') return false;
          const raw = doc.issueDate || doc.date || doc.createdAt;
          if (!raw) return false;
          const dt = new Date(raw);
          return !isNaN(dt.getTime()) && dt.getFullYear() === y && dt.getMonth() === m;
        })
        .reduce((sum, doc) => sum + (parseFloat(doc.total) || 0), 0);

      totalRevenue6M += rev;
      monthlyPoints.push({ label: label, amount: rev, month: m, year: y });
    }

    const badgeLabel = document.getElementById('dash-chart-total-label');
    if (badgeLabel) {
      const avgMonthly = Math.round(totalRevenue6M / 6);
      badgeLabel.textContent = totalRevenue6M > 0 
        ? 'Moy. ' + self.formatCurrency(avgMonthly) + ' / mois'
        : 'Synchronisé en direct';
    }

    // Empty state if zero documents
    if (totalRevenue6M === 0 && docs.length === 0) {
      container.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2.5rem 1rem;text-align:center;">
          <div style="width:48px;height:48px;border-radius:12px;background:rgba(79,70,229,0.06);display:flex;align-items:center;justify-content:center;margin-bottom:0.75rem;color:#4F46E5;">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
            </svg>
          </div>
          <div style="font-weight:600;font-size:0.95rem;color:#374151;margin-bottom:0.25rem;">Aucun encaissement sur les 6 derniers mois</div>
          <p style="color:#9CA3AF;font-size:0.82rem;margin:0 0 0.75rem;max-width:380px;">Émettez vos premières factures. Vos encaissements réels et l'évolution de votre chiffre d'affaires apparaîtront ici automatiquement.</p>
          <button onclick="KivoApp.openNewDocModal('invoice')" class="btn-dash-create-secondary" style="font-size:0.82rem; padding:0.45rem 1rem;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            <span>Créer une facture</span>
          </button>
        </div>
      `;
      return;
    }

    // Paramètres SVG équilibrés pour éviter toute troncature à gauche (labels FCFA) et à droite (dernier mois / montant)
    const svgW = 660;
    const svgH = 180;
    const padTop = 24;
    const padBottom = 32;
    const padLeft = 75;
    const padRight = 50;
    const chartW = svgW - padLeft - padRight;
    const chartH = svgH - padTop - padBottom;

    const maxVal = Math.max.apply(null, monthlyPoints.map(p => p.amount).concat([1]));
    const ceiling = Math.max(1, Math.ceil(maxVal * 1.15));

    const coords = monthlyPoints.map((p, idx) => {
      const x = padLeft + (idx / (monthlyPoints.length - 1)) * chartW;
      const y = padTop + chartH - (p.amount / ceiling) * chartH;
      return { x: x, y: y, label: p.label, amount: p.amount };
    });

    // Build smooth curve
    let curvePath = 'M ' + coords[0].x.toFixed(1) + ' ' + coords[0].y.toFixed(1);
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[i];
      const p1 = coords[i + 1];
      const cpX1 = p0.x + (p1.x - p0.x) / 2;
      const cpX2 = cpX1;
      curvePath += ' C ' + cpX1.toFixed(1) + ' ' + p0.y.toFixed(1) + ', ' + cpX2.toFixed(1) + ' ' + p1.y.toFixed(1) + ', ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1);
    }
    const lastPt = coords[coords.length - 1];
    const firstPt = coords[0];
    const areaPath = curvePath + ' L ' + lastPt.x.toFixed(1) + ' ' + (padTop + chartH).toFixed(1) + ' L ' + firstPt.x.toFixed(1) + ' ' + (padTop + chartH).toFixed(1) + ' Z';

    // Grid lines
    const gridLevels = [0.25, 0.5, 0.75, 1];
    const gridLines = gridLevels.map(pct => {
      const gy = (padTop + chartH * (1 - pct)).toFixed(1);
      const val = self.formatCurrency(ceiling * pct);
      return '<line x1="' + padLeft + '" y1="' + gy + '" x2="' + (svgW - padRight) + '" y2="' + gy + '" stroke="#F1F5F9" stroke-width="1" stroke-dasharray="3,4" />' +
        '<text x="' + (padLeft - 10) + '" y="' + (parseFloat(gy) + 3.5).toFixed(1) + '" text-anchor="end" font-size="9" fill="#94A3B8" font-family="Inter,sans-serif">' + val + '</text>';
    }).join('');

    // Markers and labels
    const markers = coords.map((pt, idx) => {
      const valStr = self.formatCurrency(pt.amount);
      const isLast = idx === coords.length - 1;
      return '<g class="chart-point-group" style="cursor:pointer;">' +
        '<text x="' + pt.x.toFixed(1) + '" y="' + (padTop + chartH + 18).toFixed(1) + '" text-anchor="middle" font-size="10.5" fill="#64748B" font-family="Inter,sans-serif">' + pt.label + '</text>' +
        '<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="' + (isLast ? '5' : '4') + '" fill="#FFFFFF" stroke="#4F46E5" stroke-width="' + (isLast ? '2.5' : '2') + '">' +
          '<title>' + pt.label + ': ' + valStr + '</title>' +
        '</circle>' +
        (pt.amount > 0 ? '<text x="' + pt.x.toFixed(1) + '" y="' + (pt.y - 10).toFixed(1) + '" text-anchor="middle" font-size="9" font-weight="600" fill="#4F46E5" font-family="Outfit,sans-serif">' + valStr + '</text>' : '') +
      '</g>';
    }).join('');

    container.innerHTML = `
      <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%;min-width:480px;height:auto;display:block;" aria-label="Évolution du chiffre d'affaires">
        <defs>
          <linearGradient id="dashRevenueGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#4F46E5" stop-opacity="0.25"/>
            <stop offset="100%" stop-color="#4F46E5" stop-opacity="0.0"/>
          </linearGradient>
        </defs>
        ${gridLines}
        <path class="kivo-chart-area-animated" d="${areaPath}" fill="url(#dashRevenueGrad)" />
        <path class="kivo-chart-curve-animated" d="${curvePath}" fill="none" stroke="#4F46E5" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        ${markers}
      </svg>
    `;
  },

  createDocTableRowHtml: function (doc) {
    if (!doc) return '';
    const biz = this.state.business || {};
    const currencyStr = doc.currency || biz.currency || 'FCFA';

    const isQuote = doc.type === 'quote';
    const rawStatus = (doc.status || 'draft').toLowerCase().trim();

    // Determine semantic status
    const isDraft = rawStatus === 'draft' || rawStatus === 'brouillon';
    const isPaid = rawStatus === 'paid' || rawStatus === 'payée' || rawStatus === 'payee';
    const isRefunded = rawStatus === 'refunded';
    const isArchived = rawStatus === 'archived' || rawStatus === 'archive' || rawStatus === 'cancelled' || rawStatus === 'rejected';
    const isProspect = rawStatus === 'prospect' || (isQuote && (rawStatus === 'sent' || rawStatus === 'viewed' || rawStatus === 'pending'));

    let isPastDue = false;
    if (!isQuote && !isPaid && !isDraft && !isRefunded && doc.dueDate) {
      try {
        const dStr = String(doc.dueDate);
        const dt = new Date(dStr + (dStr.includes('T') ? '' : 'T23:59:59'));
        if (!isNaN(dt.getTime()) && dt < new Date()) {
          isPastDue = true;
        }
      } catch (_) {}
    }
    const isOverdue = rawStatus === 'overdue' || isPastDue;

    let statusBadgeHtml = '';

    if (isDraft) {
      statusBadgeHtml = `
        <span class="badge badge-doc-status badge-status-draft">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 9.5-9.5z"/></svg>
          Brouillon
        </span>
      `;
    } else if (isPaid) {
      statusBadgeHtml = `
        <span class="badge badge-doc-status badge-status-paid">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><polyline points="20 6 9 17 4 12"/></svg>
          Payée
        </span>
      `;
    } else if (isQuote && isArchived) {
      statusBadgeHtml = `
        <span class="badge badge-doc-status badge-status-archived">
          Devis (Archivé)
        </span>
      `;
    } else if (isQuote && isProspect) {
      statusBadgeHtml = `
        <span class="badge badge-doc-status badge-status-prospect">
          Devis (Prospect)
        </span>
      `;
    } else if (isQuote) {
      statusBadgeHtml = `
        <span class="badge badge-doc-status badge-status-quote-blue">
          Devis
        </span>
      `;
    } else if (isOverdue) {
      statusBadgeHtml = `
        <span class="badge badge-doc-status badge-status-overdue">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          En retard
        </span>
      `;
    } else if (isRefunded) {
      statusBadgeHtml = `
        <span class="badge badge-doc-status badge-status-refunded">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
          Remboursée
        </span>
      `;
    } else {
      const label = rawStatus === 'viewed' ? 'Consultée' : 'Envoyée';
      statusBadgeHtml = `
        <span class="badge badge-doc-status badge-status-sent">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
          ${label}
        </span>
      `;
    }

    const typeBadgeHtml = isQuote
      ? `<span class="badge badge-type-quote">Devis</span>`
      : `<span class="badge badge-type-invoice">Facture</span>`;

    const rawClientName = doc.clientName || (doc.client && doc.client.name) || 'Client anonyme';
    const safeClientName = (typeof escapeHtml === 'function') ? escapeHtml(rawClientName) : rawClientName;
    const safeClientType = doc.clientType ? ((typeof escapeHtml === 'function') ? escapeHtml(doc.clientType) : doc.clientType) : '';

    const isOwnerViewer = !this.isTeamMember();
    const rawEmitterName = isOwnerViewer ? (doc.createdByName || '') : '';
    const rawEmitterEmail = isOwnerViewer ? (doc.createdByEmail || '') : '';
    const safeEmitterName = (typeof escapeHtml === 'function') ? escapeHtml(rawEmitterName) : rawEmitterName;
    const safeEmitterEmail = (typeof escapeHtml === 'function') ? escapeHtml(rawEmitterEmail) : rawEmitterEmail;
    const emitterTitle = [rawEmitterName, rawEmitterEmail].filter(Boolean).join(' — ');
    const safeEmitterTitle = (typeof escapeHtml === 'function') ? escapeHtml(emitterTitle) : emitterTitle;
    const emitterCellHtml = (isOwnerViewer && (safeEmitterName || safeEmitterEmail))
      ? `<div style="font-weight: 600; font-size: 0.78rem; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 112px;">${safeEmitterName || safeEmitterEmail}</div>${safeEmitterEmail && safeEmitterName ? `<div style="font-size: 0.68rem; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 112px;">${safeEmitterEmail}</div>` : ''}`
      : `<span style="font-size: 0.78rem; color: var(--text-muted);">—</span>`;

    const isRecentlyUpdated = this._recentlyUpdatedDocId && (this._recentlyUpdatedDocId === doc.id);
    const recentClass = isRecentlyUpdated ? ' doc-row-just-updated' : '';

    const rowClickAction = isDraft
      ? `KivoApp.editDocument('${doc.id}')`
      : `KivoApp.viewPublicDoc('${doc.id}')`;

    return `
      <tr class="doc-table-row${recentClass}" onclick="${rowClickAction}">
        <td class="col-doc-num">
          <strong style="color: var(--text-primary); font-size: 0.82rem; font-weight: 600;">${doc.number || '-'}</strong>
          <div class="mobile-only-doc-status" style="margin-top: 4px; display: none;">${statusBadgeHtml}</div>
        </td>
        <td class="col-doc-client" title="${safeClientName}">
          <div class="client-name-cell" title="${safeClientName}">${safeClientName}</div>
          ${safeClientType ? `<span style="font-size: 0.69rem; color: var(--text-muted); display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${safeClientName}">${safeClientType}</span>` : ''}
          ${(isOwnerViewer && (safeEmitterName || safeEmitterEmail)) ? `<span class="mobile-only-emitter" style="display: none; font-size: 0.69rem; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${safeEmitterTitle}">Émis par : ${safeEmitterName || safeEmitterEmail}${safeEmitterEmail && safeEmitterName ? ` (${safeEmitterEmail})` : ''}</span>` : ''}
        </td>
        ${isOwnerViewer ? `<td class="col-doc-emitter" title="${safeEmitterTitle}">${emitterCellHtml}</td>` : ''}
        <td class="col-doc-type">${typeBadgeHtml}</td>
        <td class="col-doc-issue-date" style="color: var(--text-secondary); font-size: 0.8rem;">${doc.issueDate || '-'}</td>
        <td class="col-doc-due-date" style="color: var(--text-secondary); font-size: 0.8rem;">${doc.dueDate || '-'}</td>
        <td class="col-doc-total"><strong style="color: var(--text-primary); font-size: 0.84rem; white-space: nowrap;">${(doc.total || 0).toLocaleString('fr-FR')} ${currencyStr}</strong></td>
        <td class="col-doc-status">${statusBadgeHtml}</td>
        <td class="col-doc-action" onclick="event.stopPropagation();">
          <button class="btn-row-action btn-row-kebab" onclick="KivoApp.toggleDocRowMenu(event, '${doc.id}')" title="Actions pour le document ${doc.number || ''}" aria-label="Actions">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="19" r="2.2"/></svg>
          </button>
        </td>
      </tr>
    `;
  },

  /**
   * Action menu dropdown anchored to the kebab button
   */
  toggleDocRowMenu: function (e, docId) {
    e.stopPropagation();
    const existing = document.getElementById('kivo-doc-action-menu');
    if (existing) {
      const prevId = existing.dataset.docId;
      existing.remove();
      if (prevId === docId) return;
    }

    const doc = (this.state.documents || []).find(d => d.id === docId);
    if (!doc) return;

    const btn = e.currentTarget;
    const rect = btn.getBoundingClientRect();
    const rawSt = (doc.status || 'draft').toLowerCase().trim();
    const isDocPaid = rawSt === 'paid' || rawSt === 'payée' || rawSt === 'payee';

    const menu = document.createElement('div');
    menu.id = 'kivo-doc-action-menu';
    menu.dataset.docId = docId;
    menu.className = 'doc-action-popup-menu';
    menu.style.position = 'fixed';
    // Clamp so menu never overflows viewport on small mobile screens
    const menuWidth = 200;
    const vw = window.innerWidth || document.documentElement.clientWidth;
    const rawLeft = Math.max(10, rect.right - menuWidth);
    const clampedLeft = Math.min(rawLeft, vw - menuWidth - 8);
    menu.style.top = `${rect.bottom + 4}px`;
    menu.style.left = `${Math.max(8, clampedLeft)}px`;
    menu.style.zIndex = '9999';

    menu.innerHTML = `
      <div class="action-menu-item" onclick="KivoApp.viewPublicDoc('${doc.id}')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
        <span>Aperçu complet</span>
      </div>
      <div class="action-menu-item" onclick="KivoApp.editDocument('${doc.id}')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        <span>${(rawSt === 'draft' || rawSt === 'brouillon') ? 'Continuer le brouillon' : 'Modifier'}</span>
      </div>
      ${(!isDocPaid && doc.type === 'invoice' && doc.status !== 'refunded') ? `
        <div class="action-menu-item" style="color: #059669; font-weight: 600;" onclick="KivoApp.markInvoiceAsPaid('${doc.id}')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <span>Marquer comme payée</span>
        </div>
      ` : ''}
      <div class="action-menu-item" onclick="KivoApp.downloadPdf('${doc.id}')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        <span>Télécharger PDF (A4)</span>
      </div>
      ${(rawSt === 'overdue' || (doc.type !== 'quote' && !isDocPaid && doc.dueDate && new Date(String(doc.dueDate) + (String(doc.dueDate).includes('T') ? '' : 'T23:59:59')) < new Date())) ? `
        <div class="action-menu-item" style="color: #25D366; font-weight: 600;" onclick="KivoApp.shareOnWhatsApp('${doc.id}', true)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
          <span>Relancer WhatsApp</span>
        </div>
      ` : ''}
      <div class="action-menu-item" onclick="KivoApp.shareOnWhatsApp('${doc.id}')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
        <span>Partager WhatsApp</span>
      </div>
      ${isDocPaid ? `
        <div class="action-menu-item" onclick="KivoApp.refundInvoice('${doc.id}')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
          <span>Marquer remboursée</span>
        </div>
      ` : ''}
      ${!this.isTeamMember() ? `
      <div class="action-menu-divider"></div>
      <div class="action-menu-item text-danger" onclick="KivoApp.confirmDeleteDocument('${doc.id}')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        <span>Supprimer</span>
      </div>` : ''}
    `;

    document.body.appendChild(menu);

    const closeMenu = () => {
      menu.remove();
      document.removeEventListener('click', closeHandler);
      window.removeEventListener('scroll', closeHandler, true);
    };

    menu.querySelectorAll('.action-menu-item').forEach(item => {
      item.addEventListener('click', () => {
        setTimeout(closeMenu, 40);
      });
    });

    const closeHandler = (evt) => {
      if (!menu.contains(evt.target) && evt.target !== btn && !btn.contains(evt.target)) {
        closeMenu();
      }
    };
    setTimeout(() => {
      document.addEventListener('click', closeHandler);
      window.addEventListener('scroll', closeHandler, true);
    }, 10);
  },

  /**
   * Renders Master Documents Table
   */
  renderDocumentsTable: function (filter = 'all', searchQuery = '') {
    const tbody = document.getElementById('documents-list-tbody');
    if (!tbody) return;

    let docs = (this.state && this.state.documents) || [];
    // Toujours afficher le montant réel (réparé depuis les lignes si total = 0)
    docs.forEach(d => this._repairDocumentTotals(d));
    if (this.isTeamMember()) {
      const canInv = this.hasPermission('invoices');
      const canQuo = this.hasPermission('quotes');
      docs = docs.filter(d => {
        if (!d) return false;
        const isQuote = (d.type || '').toLowerCase() === 'quote';
        return isQuote ? canQuo : canInv;
      });
    }
    const totalCount = docs.length;

    if (filter !== 'all') {
      if (filter === 'invoice' || filter === 'quote') {
        docs = docs.filter(d => d && d.type === filter);
      } else if (filter === 'draft') {
        docs = docs.filter(d => {
          if (!d) return false;
          const s = (d.status || '').toLowerCase().trim();
          return s === 'draft' || s === 'brouillon';
        });
      } else if (filter === 'overdue') {
        docs = docs.filter(d => {
          if (!d) return false;
          const s = (d.status || '').toLowerCase().trim();
          if (s === 'overdue') return true;
          const isPaid = s === 'paid' || s === 'payée' || s === 'payee';
          const isDraft = s === 'draft' || s === 'brouillon';
          if (d.type !== 'quote' && !isPaid && !isDraft && s !== 'refunded' && d.dueDate) {
            try {
              const dStr = String(d.dueDate);
              const dt = new Date(dStr + (dStr.includes('T') ? '' : 'T23:59:59'));
              return !isNaN(dt.getTime()) && dt < new Date();
            } catch (_) {}
          }
          return false;
        });
      } else if (filter === 'paid') {
        docs = docs.filter(d => {
          if (!d) return false;
          const s = (d.status || '').toLowerCase().trim();
          return s === 'paid' || s === 'payée' || s === 'payee';
        });
      } else {
        docs = docs.filter(d => d && (d.status || '').toLowerCase().trim() === filter.toLowerCase().trim());
      }
    }

    const isOwnerViewer = !this.isTeamMember();
    document.querySelectorAll('#view-documents .col-th-emitter').forEach(th => {
      th.style.display = isOwnerViewer ? '' : 'none';
    });

    if (searchQuery && searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase().trim();
      docs = docs.filter(d => 
        d && (
          (d.number || '').toLowerCase().includes(q) ||
          (d.clientName || '').toLowerCase().includes(q) ||
          (isOwnerViewer && (d.createdByName || '').toLowerCase().includes(q)) ||
          (isOwnerViewer && (d.createdByEmail || '').toLowerCase().includes(q))
        )
      );
    }

    if (docs.length === 0) {
      tbody.innerHTML = this.getDocEmptyStateHtml(filter, searchQuery, totalCount);
      return;
    }

    // Protection par ligne : un document corrompu ne doit JAMAIS vider la liste
    const rowsHtml = [];
    for (const doc of docs) {
      try {
        const rowHtml = this.createDocTableRowHtml(doc);
        if (rowHtml) rowsHtml.push(rowHtml);
      } catch (err) {
        console.error('[KivoApp] Erreur lors du rendu du document:', doc ? (doc.id || doc.number) : 'inconnu', err);
      }
    }

    if (rowsHtml.length === 0) {
      tbody.innerHTML = this.getDocEmptyStateHtml(filter, searchQuery, totalCount);
      return;
    }

    tbody.innerHTML = rowsHtml.join('');

    // Pré-génération asynchrone des tokens publics pour les documents sans token
    setTimeout(() => {
      (this.state.documents || []).forEach(d => {
        const t = d.public_token || d.publicToken;
        if (!t || t.length !== 32 || t.includes('-')) {
          this.ensurePublicToken(d);
        }
      });
    }, 150);
  },

  /**
   * Generates custom, polished empty state HTML tailored to active filter & search
   */
  getDocEmptyStateHtml: function (filter = 'all', searchQuery = '', totalCount = 0) {
    const safeEscape = (typeof this.escapeHtml === 'function')
      ? this.escapeHtml.bind(this)
      : (typeof window.escapeHtml === 'function' ? window.escapeHtml : (s => s));
    const safeQuery = searchQuery ? safeEscape(searchQuery.trim()) : '';

    // 1. Recherche infructueuse
    if (safeQuery) {
      return `
        <tr>
          <td colspan="9" class="doc-empty-state-cell">
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:0.75rem;">
              <div class="empty-icon-wrap" style="width:56px; height:56px; border-radius:16px; background:#F8FAFC; border:1px solid #E2E8F0; display:flex; align-items:center; justify-content:center; color:#64748B;">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              </div>
              <div class="empty-state-title" style="font-weight:700; font-size:1.05rem; color:#0F172A; font-family:var(--font-heading, 'Outfit', sans-serif);">Aucun résultat pour « ${safeQuery} »</div>
              <p class="empty-state-desc" style="color:#64748B; font-size:0.85rem; margin:0; max-width:380px; line-height:1.5;">Aucun document ne correspond à ce critère. Vérifiez l'orthographe du numéro ou du nom du client.</p>
              <div style="margin-top:0.4rem;">
                <button type="button" onclick="KivoApp.clearDocSearch()" class="btn btn-secondary" style="padding:0.5rem 1.15rem; font-size:0.85rem; display:inline-flex; align-items:center; gap:0.45rem;">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                  <span>Effacer la recherche</span>
                </button>
              </div>
            </div>
          </td>
        </tr>
      `;
    }

    // 2. Filtre Devis
    if (filter === 'quote') {
      return `
        <tr>
          <td colspan="9" class="doc-empty-state-cell">
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:0.75rem;">
              <div class="empty-icon-wrap" style="width:56px; height:56px; border-radius:16px; background:#EFF6FF; border:1px solid #BFDBFE; display:flex; align-items:center; justify-content:center; color:#2563EB;">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              </div>
              <div class="empty-state-title" style="font-weight:700; font-size:1.05rem; color:#0F172A; font-family:var(--font-heading, 'Outfit', sans-serif);">Aucun devis pour le moment</div>
              <p class="empty-state-desc" style="color:#64748B; font-size:0.85rem; margin:0; max-width:380px; line-height:1.5;">Créez et envoyez des devis et propositions commerciales professionnelles à vos prospects en quelques clics.</p>
              <div style="margin-top:0.4rem;">
                <button type="button" onclick="KivoApp.openNewDocModal('quote')" class="btn btn-primary" style="padding:0.5rem 1.15rem; font-size:0.85rem; display:inline-flex; align-items:center; gap:0.45rem;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  <span>Créer un devis</span>
                </button>
              </div>
            </div>
          </td>
        </tr>
      `;
    }

    // 3. Filtre Factures
    if (filter === 'invoice') {
      return `
        <tr>
          <td colspan="9" class="doc-empty-state-cell">
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:0.75rem;">
              <div class="empty-icon-wrap" style="width:56px; height:56px; border-radius:16px; background:#ECFDF5; border:1px solid #A7F3D0; display:flex; align-items:center; justify-content:center; color:#059669;">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>
              </div>
              <div class="empty-state-title" style="font-weight:700; font-size:1.05rem; color:#0F172A; font-family:var(--font-heading, 'Outfit', sans-serif);">Aucune facture pour le moment</div>
              <p class="empty-state-desc" style="color:#64748B; font-size:0.85rem; margin:0; max-width:380px; line-height:1.5;">Facturez vos prestations, suivez vos règlements et encaissez vos paiements plus rapidement.</p>
              <div style="margin-top:0.4rem;">
                <button type="button" onclick="KivoApp.openNewDocModal('invoice')" class="btn btn-primary" style="padding:0.5rem 1.15rem; font-size:0.85rem; display:inline-flex; align-items:center; gap:0.45rem;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  <span>Créer une facture</span>
                </button>
              </div>
            </div>
          </td>
        </tr>
      `;
    }

    // 4. Filtre En retard
    if (filter === 'overdue') {
      return `
        <tr>
          <td colspan="9" class="doc-empty-state-cell">
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:0.75rem;">
              <div class="empty-icon-wrap" style="width:56px; height:56px; border-radius:16px; background:#ECFDF5; border:1px solid #A7F3D0; display:flex; align-items:center; justify-content:center; color:#059669;">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
              </div>
              <div class="empty-state-title" style="font-weight:700; font-size:1.05rem; color:#0F172A; font-family:var(--font-heading, 'Outfit', sans-serif);">Aucune facture en retard</div>
              <p class="empty-state-desc" style="color:#64748B; font-size:0.85rem; margin:0; max-width:380px; line-height:1.5;">Excellente nouvelle ! Tous vos paiements sont à jour. Aucun impayé n'est à déplorer.</p>
              <div style="margin-top:0.4rem;">
                <button type="button" onclick="KivoApp.setDocFilter('all')" class="btn btn-secondary" style="padding:0.5rem 1.15rem; font-size:0.85rem; display:inline-flex; align-items:center; gap:0.45rem;">
                  <span>Voir tous les documents</span>
                </button>
              </div>
            </div>
          </td>
        </tr>
      `;
    }

    // 5. Filtre Payées
    if (filter === 'paid') {
      return `
        <tr>
          <td colspan="9" class="doc-empty-state-cell">
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:0.75rem;">
              <div class="empty-icon-wrap" style="width:56px; height:56px; border-radius:16px; background:#F8FAFC; border:1px solid #E2E8F0; display:flex; align-items:center; justify-content:center; color:#64748B;">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect><line x1="1" y1="10" x2="23" y2="10"></line></svg>
              </div>
              <div class="empty-state-title" style="font-weight:700; font-size:1.05rem; color:#0F172A; font-family:var(--font-heading, 'Outfit', sans-serif);">Aucune facture payée pour le moment</div>
              <p class="empty-state-desc" style="color:#64748B; font-size:0.85rem; margin:0; max-width:380px; line-height:1.5;">Dès qu'une facture sera réglée par votre client ou marquée comme payée, elle apparaîtra ici.</p>
              <div style="margin-top:0.4rem; display:flex; gap:0.5rem; justify-content:center; flex-wrap:wrap;">
                <button type="button" onclick="KivoApp.setDocFilter('invoice')" class="btn btn-secondary" style="padding:0.5rem 1.15rem; font-size:0.85rem;">
                  <span>Voir les factures en attente</span>
                </button>
              </div>
            </div>
          </td>
        </tr>
      `;
    }

    // 6. Filtre Brouillons
    if (filter === 'draft') {
      return `
        <tr>
          <td colspan="9" class="doc-empty-state-cell">
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:0.75rem;">
              <div class="empty-icon-wrap" style="width:56px; height:56px; border-radius:16px; background:#F8FAFC; border:1px solid #E2E8F0; display:flex; align-items:center; justify-content:center; color:#64748B;">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 9.5-9.5z"></path></svg>
              </div>
              <div class="empty-state-title" style="font-weight:700; font-size:1.05rem; color:#0F172A; font-family:var(--font-heading, 'Outfit', sans-serif);">Aucun brouillon en cours</div>
              <p class="empty-state-desc" style="color:#64748B; font-size:0.85rem; margin:0; max-width:380px; line-height:1.5;">Tous vos documents sont finalisés. Aucun document n'est en attente de validation.</p>
              <div style="margin-top:0.4rem;">
                <button type="button" onclick="KivoApp.openNewDocModal('invoice')" class="btn btn-primary" style="padding:0.5rem 1.15rem; font-size:0.85rem; display:inline-flex; align-items:center; gap:0.45rem;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  <span>Créer un document</span>
                </button>
              </div>
            </div>
          </td>
        </tr>
      `;
    }

    // 7. Défaut (Tous - Aucun document dans l'app)
    return `
      <tr>
        <td colspan="9" class="doc-empty-state-cell">
          <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:0.75rem;">
            <div class="empty-icon-wrap" style="width:56px; height:56px; border-radius:16px; background:#F8FAFC; border:1px solid #E2E8F0; display:flex; align-items:center; justify-content:center; color:#64748B;">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
                <line x1="10" y1="9" x2="8" y2="9"></line>
              </svg>
            </div>
            <div class="empty-state-title" style="font-weight:700; font-size:1.05rem; color:#0F172A; font-family:var(--font-heading, 'Outfit', sans-serif);">Aucun document pour le moment</div>
            <p class="empty-state-desc" style="color:#64748B; font-size:0.85rem; margin:0; max-width:360px; line-height:1.5;">Vous n'avez pas encore créé de document. Émettez une facture ou un devis en quelques clics.</p>
            <div style="display:flex; gap:0.65rem; margin-top:0.4rem; flex-wrap:wrap; justify-content:center;">
              <button type="button" onclick="KivoApp.openNewDocModal('invoice')" class="btn btn-primary" style="padding:0.5rem 1.15rem; font-size:0.85rem; display:inline-flex; align-items:center; gap:0.45rem;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                <span>Créer une facture</span>
              </button>
              <button type="button" onclick="KivoApp.openNewDocModal('quote')" class="btn btn-secondary" style="padding:0.5rem 1.15rem; font-size:0.85rem; display:inline-flex; align-items:center; gap:0.45rem;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                <span>Créer un devis</span>
              </button>
            </div>
          </div>
        </td>
      </tr>
    `;
  },

  /**
   * Activates a document filter pill programmatically
   */
  setDocFilter: function (filterName = 'all') {
    const filterPills = document.querySelectorAll('#doc-filter-pills button');
    filterPills.forEach(b => {
      if (b.getAttribute('data-filter') === filterName) {
        b.classList.add('active-pill');
      } else {
        b.classList.remove('active-pill');
      }
    });
    const searchVal = document.getElementById('doc-search-input')?.value || '';
    this.renderDocumentsTable(filterName, searchVal);
  },

  /**
   * Clears document search query input and re-renders table
   */
  clearDocSearch: function () {
    const searchInput = document.getElementById('doc-search-input');
    if (searchInput) searchInput.value = '';
    const activeFilter = document.querySelector('#doc-filter-pills button.active-pill')?.getAttribute('data-filter') || 'all';
    this.renderDocumentsTable(activeFilter, '');
  },

  /**
   * Opens New Document Choice Modal
   * Guard: do not open if app state is not ready (user not fully loaded)
   */
  openNewDocModal: function (type = 'invoice') {
    if (!this.state) this.state = {};
    if (!this.state.business) this.state.business = JSON.parse(JSON.stringify(this.BLANK_STATE.business));

    if (this.isTeamMember()) {
      const canInv = this.hasPermission('invoices');
      const canQuo = this.hasPermission('quotes');
      if (!canInv && !canQuo) {
        this.showToast("Vous n'avez pas l'autorisation de créer des factures ou des devis.", 'warning');
        return;
      }
      if (type === 'invoice' && !canInv) type = 'quote';
      if (type === 'quote' && !canQuo) type = 'invoice';
    }

    // Guard : limite de 3 documents par mois pour le forfait Gratuit
    if (!this.canUse('create_doc')) {
      this.showUpgradePrompt('create_doc');
      return;
    }
    const gSelect = document.getElementById('gallery-doc-type');
    if (gSelect) gSelect.value = type;
    const aiSelect = document.getElementById('ai-mode-doc-type');
    if (aiSelect) aiSelect.value = type;
    this.openModal('modal-new-doc-choice');
    this._applyNewDocModalPermissions();
    this.switchDocCreationTab('templates');
    if (typeof this.renderTemplateGallery === 'function') {
      this.renderTemplateGallery();
    }
  },

  /**
   * Called when document type changes between invoice and quote inside the editor
   */
  updateBuilderTypeState: function () {
    const typeSelect = document.getElementById('builder-doc-type');
    const docType = typeSelect ? typeSelect.value : 'invoice';
    const titleEl = document.getElementById('builder-page-title');
    if (titleEl) {
      titleEl.textContent = (docType === 'quote') ? 'Créer un devis' : 'Créer une facture';
    }
    const docIdEl = document.getElementById('builder-doc-id');
    // If creating a fresh document (not editing an existing one), refresh the sequential number
    if (!docIdEl || !docIdEl.value) {
      const numEl = document.getElementById('builder-doc-number');
      if (numEl) {
        numEl.value = this.generateDocumentNumber(docType);
      }
    }
    this.updateLiveInvoicePreview();
  },

  /**
   * Generates auto sequential document number
   * Guard: returns safe fallback if state or business is null
   */
  generateDocumentNumber: function (type = 'invoice') {
    const year = new Date().getFullYear();
    const isQuote = type === 'quote';
    const biz = (this.state && this.state.business) || {};
    const prefix = isQuote 
      ? (biz.quotePrefix || `DEV-${year}-`) 
      : (biz.invoicePrefix || `FAC-${year}-`);

    // Scan all existing documents (both drafts and finalized) to find the maximum existing sequence number
    let maxFound = 0;
    const docs = (this.state && Array.isArray(this.state.documents)) ? this.state.documents : [];
    
    docs.forEach(d => {
      if (!d || d.type !== type || !d.number) return;
      const numStr = String(d.number).trim();
      const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const prefixRegex = new RegExp(`^${escapedPrefix}(\\d+)$`, 'i');
      const match = numStr.match(prefixRegex);
      if (match) {
        const val = parseInt(match[1], 10);
        if (!isNaN(val) && val > maxFound) maxFound = val;
      } else {
        const genericMatch = numStr.match(/(\d+)$/);
        if (genericMatch) {
          const val = parseInt(genericMatch[1], 10);
          if (!isNaN(val) && val > maxFound) maxFound = val;
        }
      }
    });

    const configuredNext = isQuote 
      ? (parseInt(biz.nextQuoteNumber, 10) || 1001) 
      : (parseInt(biz.nextInvoiceNumber, 10) || 1001);

    // Guaranteed strictly unique: strictly greater than the highest allocated number AND >= configuredNext
    const nextSeq = Math.max(maxFound + 1, configuredNext, 1001);
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  },

  /**
   * Starts Document Creation Flow
   * Guard: abort with toast if state or business not loaded yet
   */
  startNewDocument: function (type = 'invoice') {
    this.closeModal('modal-new-doc-choice');

    if (this.isTeamMember()) {
      const permKey = type === 'quote' ? 'quotes' : 'invoices';
      if (!this.hasPermission(permKey)) {
        this.showToast("Accès refusé : ce type de document n'est pas autorisé pour votre rôle.", 'warning');
        return;
      }
    }

    if (!this.state || !this.state.business) {
      this.showToast(this._t('toast_data_not_loaded'), "error");
      return;
    }

    const nextNum = this.generateDocumentNumber(type);
    const today = new Date().toISOString().split('T')[0];
    const dueObj = new Date();
    dueObj.setDate(dueObj.getDate() + 30);
    const dueStr = dueObj.toISOString().split('T')[0];

    // Core fields
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    // Un seul ID UUID stable généré dès le début pour garantir l'upsert par ID
    const singleNewDocId = this.generateUUID();
    setVal('builder-doc-id', singleNewDocId);
    this._currentDraftDocId = singleNewDocId;
    this._cloudDraftId = singleNewDocId;
    setVal('builder-doc-type', type);
    setVal('builder-doc-number', nextNum);
    setVal('builder-issue-date', today);
    setVal('builder-due-date', dueStr);
    setVal('builder-doc-status', 'sent');
    setVal('builder-notes', '');
    setVal('builder-terms', '');
    setVal('builder-terms-select', '');
    const termsCustomInput = document.getElementById('builder-terms');
    if (termsCustomInput) termsCustomInput.style.display = 'none';
    setVal('builder-payment-method', '');
    setVal('builder-doc-currency', this.state.business.currency || 'FCFA');
    const safeTemplate3880 = (this.state.business.visualTemplate && this.canUse('template', this.state.business.visualTemplate)) ? this.state.business.visualTemplate : 'minimalist';
    setVal('builder-visual-template', safeTemplate3880);
    const tplPal = this.getTemplatePalette(safeTemplate3880);
    const rawP = this.state.business.primaryColor;
    const initPrimaryColor = (!rawP || rawP === '#000000' || rawP === '#000') ? tplPal.primary : rawP;
    const rawS = this.state.business.secondaryColor;
    const initSecondaryColor = (!rawS || rawS === '#000000' || rawS === '#000') ? tplPal.secondary : rawS;
    const rawBg = this.state.business.docBgColor;
    const initBgColor = (!rawBg || rawBg === '#000000' || rawBg === '#000') ? tplPal.bg : rawBg;
    setVal('builder-color-primary', initPrimaryColor);
    setVal('builder-color-primary-text', initPrimaryColor);
    setVal('builder-color-secondary', initSecondaryColor);
    setVal('builder-color-secondary-text', initSecondaryColor);
    setVal('builder-color-bg', initBgColor);
    setVal('builder-color-bg-text', initBgColor);
    const titleEl = document.getElementById('builder-page-title');
    if (titleEl) titleEl.textContent = (type === 'quote') ? 'Créer un devis' : 'Créer une facture';

    // Enterprise fields from business settings (defaults never modify profile)
    const biz = this.state.business;
    setVal('builder-biz-name', biz.name || '');
    setVal('builder-biz-address', biz.address || '');
    setVal('builder-biz-phone', biz.phone || '');
    setVal('builder-biz-email', biz.email || '');
    setVal('builder-biz-legal', biz.legal || '');

    // Reset document header and custom fields
    setVal('builder-doc-title-text', '');
    setVal('builder-doc-subject', '');
    const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };
    setChk('builder-toggle-subject', true);
    setChk('builder-toggle-logo', true);

    // Client select
    const clientSelect = document.getElementById('builder-doc-client-select');
    const clients = (this.state && this.state.clients) || [];
    if (clientSelect) {
      if (clients.length === 0) {
        clientSelect.innerHTML = `<option value="">-- Aucun client (Créez un client) --</option>`;
      } else {
        clientSelect.innerHTML = `<option value="">-- Sélectionner un client --</option>` + clients.map(c =>
          `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${escapeHtml(c.company || c.contactName || 'Particulier')})</option>`
        ).join('');
      }
    }

    // Clear client overrides
    setVal('builder-client-name', '');
    setVal('builder-client-email', '');
    setVal('builder-client-address', '');
    setVal('builder-client-phone', '');
    setVal('builder-client-taxid', '');

    // Reset column and totals labels to default values
    setVal('builder-col-desc', 'Description');
    setVal('builder-col-qty', 'Quantité');
    setVal('builder-col-unit', 'Unité');
    setVal('builder-col-price', 'Prix Unitaire');
    setVal('builder-col-tax', 'TVA');
    setVal('builder-col-discount', 'Remise');
    setVal('builder-col-total', 'Total HT');
    setVal('builder-lbl-subtotal', 'Sous-total HT');
    setVal('builder-lbl-tax', 'TVA');
    setVal('builder-lbl-total', 'Total TTC');
    setVal('builder-lbl-deposit', 'Acompte déjà versé');
    setVal('builder-lbl-balance', 'Solde net à payer');

    // Reset invoice logo state for new document session
    this._invoiceLogoRemoved = false;
    this.builderCustomLogoUrl = biz.logoUrl || null;
    if (this.builderCustomLogoUrl) {
      const logoImg = document.getElementById('builder-logo-preview-img');
      const previewBox = document.getElementById('builder-logo-preview-box');
      const uploadPrompt = document.getElementById('builder-logo-upload-prompt');
      if (logoImg) { logoImg.src = this.builderCustomLogoUrl; logoImg.style.display = 'block'; }
      if (previewBox) previewBox.style.display = 'flex';
      if (uploadPrompt) uploadPrompt.style.display = 'none';
    } else {
      const previewBox = document.getElementById('builder-logo-preview-box');
      const uploadPrompt = document.getElementById('builder-logo-upload-prompt');
      if (previewBox) previewBox.style.display = 'none';
      if (uploadPrompt) uploadPrompt.style.display = 'block';
    }

    // Totals options & toggles
    const defaultVat = this.state.business?.defaultVatRate !== undefined ? this.state.business.defaultVatRate : (this.state.business?.taxRate !== undefined ? this.state.business.taxRate : 0);
    setChk('builder-toggle-vat', defaultVat > 0);
    setChk('builder-toggle-discount', false);
    setVal('builder-discount-value', '0');
    setVal('builder-discount-type', 'percent');
    setChk('builder-toggle-deposit', false);
    setVal('builder-deposit-amount', '0');
    this.onBuilderDiscountToggle();
    this.onBuilderDepositToggle();

    // Footer options & toggles
    setChk('builder-toggle-payment-methods', true);
    setVal('builder-payment-details', biz.paymentDetails || '');
    setChk('builder-toggle-notes', true);
    setChk('builder-toggle-thankyou', true);
    setVal('builder-thankyou', biz.thankYouText || 'Merci pour votre confiance !');
    setChk('builder-toggle-legal', true);
    setVal('builder-legal-notices', biz.legalNotices || biz.legal || '');

    // Reset lock & multi-page A4 state (Draft is always unlocked)
    this.setBuilderLockState(false);
    this._confirmedBuilderPages = 1;
    this._builderPreviewPage = 1;
    this._suppressPageOverflowPrompt = false;

    // Items - Clean state: 1 blank row ready for input
    const tbody = document.getElementById('builder-items-tbody');
    if (tbody) tbody.innerHTML = '';
    this.addBuilderLineItem('', 1, 0, defaultVat, '', 0);
    this.populateBuilderCatalogDropdown();
    this.renderBuilderPaymentMethodsSelection([]);

    this.recalculateBuilderTotals();
    this.updateLiveInvoicePreview();
    this.navigate('document-builder');
    this.checkForBuilderDraft(false);
  },

  /**
   * Loads an existing document into the editor for modifying
   */
  editDocument: function (docId) {
    const doc = this.state.documents.find(d => d.id === docId);
    if (!doc) return;

    // Pré-génération immédiate du token public à l'ouverture de la facture
    this.ensurePublicToken(doc);

    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val !== undefined && val !== null ? val : ''; };
    const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };
    const titleEl = document.getElementById('builder-page-title');
    if (titleEl) titleEl.textContent = (doc.type === 'quote') ? 'Modifier le devis' : 'Modifier la facture';
    setVal('builder-doc-id', doc.id);
    this._cloudDraftId = doc.id;
    this._currentDraftDocId = doc.id;
    setVal('builder-doc-type', doc.type || 'invoice');
    setVal('builder-doc-number', doc.number);
    setVal('builder-doc-currency', doc.currency || this.state.business.currency || 'FCFA');
    setVal('builder-issue-date', doc.issueDate || new Date().toISOString().split('T')[0]);
    setVal('builder-due-date', doc.dueDate || new Date().toISOString().split('T')[0]);
    const rawDocStatus = (doc.status || 'sent').toLowerCase().trim();
    const normalizedStatus = (rawDocStatus === 'payée' || rawDocStatus === 'payee') ? 'paid' : (doc.status || 'sent');
    setVal('builder-doc-status', normalizedStatus);

    // Point B: Locking rule — Draft is editable, Sent/Paid/Overdue is locked with reopen banner
    const isDraft = (normalizedStatus === 'draft' || normalizedStatus === 'brouillon');
    this.setBuilderLockState(!isDraft, normalizedStatus);

    const meta = (doc.items && typeof doc.items === 'object' && !Array.isArray(doc.items)) ? doc.items : {};

    // Header & Subject
    setVal('builder-doc-title-text', doc.docTitleText || meta.docTitleText || '');
    setVal('builder-doc-subject', doc.subject || meta.subject || '');
    setChk('builder-toggle-subject', doc.showSubject !== undefined ? !!doc.showSubject : (meta.showSubject !== undefined ? !!meta.showSubject : true));
    setChk('builder-toggle-logo', doc.showLogo !== undefined ? !!doc.showLogo : (meta.showLogo !== undefined ? !!meta.showLogo : true));

    // Enterprise fields (default from doc/meta, never alters profile)
    const biz = this.state.business;
    setVal('builder-biz-name', doc.issuerName || meta.issuerName || doc.bizName || biz.name || '');
    setVal('builder-biz-address', doc.issuerAddress || meta.issuerAddress || biz.address || '');
    setVal('builder-biz-phone', doc.issuerPhone || meta.issuerPhone || biz.phone || '');
    setVal('builder-biz-email', doc.issuerEmail || meta.issuerEmail || biz.email || '');
    setVal('builder-biz-legal', doc.issuerLegal || meta.issuerLegal || biz.legal || '');

    // Client select & fields
    const clientSelect = document.getElementById('builder-doc-client-select');
    if (clientSelect) {
      clientSelect.innerHTML = `<option value="">-- Sélectionner un client --</option>` + (this.state.clients || []).map(c => `
        <option value="${escapeHtml(c.id)}" ${String(c.id) === String(doc.clientId) ? 'selected' : ''}>${escapeHtml(c.name)} (${escapeHtml(c.company || c.contactName || 'Particulier')})</option>
      `).join('');
      if (doc.clientId) clientSelect.value = doc.clientId;
    }

    setVal('builder-client-name', doc.clientName || '');
    setVal('builder-client-email', doc.clientEmail || '');
    setVal('builder-client-address', doc.clientAddress || meta.clientAddress || '');
    setVal('builder-client-phone', doc.clientPhone || '');
    setVal('builder-client-taxid', doc.clientTaxId || meta.clientTaxId || (doc.client && doc.client.taxId) || '');

    // Column labels
    const colLabels = doc.columnLabels || meta.columnLabels || {};
    setVal('builder-col-desc', colLabels.desc || 'Description');
    setVal('builder-col-qty', colLabels.qty || 'Quantité');
    setVal('builder-col-unit', colLabels.unit || 'Unité');
    setVal('builder-col-price', colLabels.price || 'Prix Unitaire');
    setVal('builder-col-tax', colLabels.tax || 'TVA');
    setVal('builder-col-discount', colLabels.discount || 'Remise');
    setVal('builder-col-total', colLabels.total || 'Total HT');

    // Totals labels
    const totLabels = doc.labels || meta.labels || {};
    setVal('builder-lbl-subtotal', totLabels.subtotal || 'Sous-total HT');
    setVal('builder-lbl-tax', totLabels.tax || 'TVA');
    setVal('builder-lbl-total', totLabels.total || 'Total TTC');
    setVal('builder-lbl-deposit', totLabels.deposit || 'Acompte déjà versé');
    setVal('builder-lbl-balance', totLabels.balance || 'Solde net à payer');

    // Totals & options
    const hasVat = doc.showVat !== undefined ? !!doc.showVat : (meta.showVat !== undefined ? !!meta.showVat : ((Number(doc.tax) || Number(doc.tax_amount) || Number(doc.taxRate)) > 0));
    setChk('builder-toggle-vat', hasVat);

    const hasDiscount = doc.showDiscount !== undefined ? !!doc.showDiscount : (meta.showDiscount !== undefined ? !!meta.showDiscount : ((Number(doc.discount) || 0) > 0));
    setChk('builder-toggle-discount', hasDiscount);
    setVal('builder-discount-value', doc.discountVal !== undefined ? doc.discountVal : (meta.discountVal !== undefined ? meta.discountVal : (doc.discount || 0)));
    setVal('builder-discount-type', doc.discountType || meta.discountType || 'percent');
    this.onBuilderDiscountToggle();

    const hasDeposit = doc.showDeposit !== undefined ? !!doc.showDeposit : (meta.showDeposit !== undefined ? !!meta.showDeposit : ((Number(doc.depositAmount) || Number(meta.depositAmount) || 0) > 0));
    setChk('builder-toggle-deposit', hasDeposit);
    setVal('builder-deposit-amount', doc.depositAmount !== undefined ? doc.depositAmount : (meta.depositAmount !== undefined ? meta.depositAmount : 0));
    this.onBuilderDepositToggle();

    // Payment terms & details
    const knownTerms = ['À réception', 'Net 7 jours', 'Net 15 jours', 'Net 30 jours', 'Net 45 jours', 'Net 60 jours'];
    const docTerms = doc.terms || doc.conditions || meta.terms || '';
    const termsSelectEl = document.getElementById('builder-terms-select');
    const termsInputEl = document.getElementById('builder-terms');
    if (termsSelectEl) {
      if (!docTerms) {
        termsSelectEl.value = '';
        if (termsInputEl) { termsInputEl.value = ''; termsInputEl.style.display = 'none'; }
      } else if (knownTerms.includes(docTerms)) {
        termsSelectEl.value = docTerms;
        if (termsInputEl) { termsInputEl.value = docTerms; termsInputEl.style.display = 'none'; }
      } else {
        termsSelectEl.value = 'custom';
        if (termsInputEl) { termsInputEl.value = docTerms; termsInputEl.style.display = 'block'; }
      }
    } else {
      setVal('builder-terms', docTerms);
    }

    setVal('builder-payment-method', doc.paymentMethod || meta.paymentMethod || '');
    setChk('builder-toggle-payment-methods', doc.showPaymentMethods !== undefined ? !!doc.showPaymentMethods : (meta.showPaymentMethods !== undefined ? !!meta.showPaymentMethods : true));
    setVal('builder-payment-details', doc.paymentDetails || meta.paymentDetails || '');

    setVal('builder-notes', doc.notes || meta.notes || '');
    setChk('builder-toggle-notes', doc.showNotes !== undefined ? !!doc.showNotes : (meta.showNotes !== undefined ? !!meta.showNotes : true));

    setChk('builder-toggle-thankyou', doc.showThankYou !== undefined ? !!doc.showThankYou : (meta.showThankYou !== undefined ? !!meta.showThankYou : true));
    setVal('builder-thankyou', doc.thankYouText || meta.thankYouText || 'Merci pour votre confiance !');

    setChk('builder-toggle-legal', doc.showLegalNotices !== undefined ? !!doc.showLegalNotices : (meta.showLegalNotices !== undefined ? !!meta.showLegalNotices : true));
    setVal('builder-legal-notices', doc.legalNoticesText || meta.legalNoticesText || doc.legalNotices || meta.legalNotices || (this.state.business?.legal || ''));

    // Logo restoration
    const restoredLogoUrl = doc.logoUrl !== undefined ? doc.logoUrl : (meta.logoUrl !== undefined ? meta.logoUrl : biz.logoUrl);
    if (restoredLogoUrl === null) {
      this.builderCustomLogoUrl = null;
      this._invoiceLogoRemoved = true;
    } else if (restoredLogoUrl) {
      this.builderCustomLogoUrl = restoredLogoUrl;
      this._invoiceLogoRemoved = false;
    } else {
      this.builderCustomLogoUrl = biz.logoUrl || null;
      this._invoiceLogoRemoved = !biz.logoUrl;
    }
    const logoImg = document.getElementById('builder-logo-preview-img');
    const previewBox = document.getElementById('builder-logo-preview-box');
    const uploadPrompt = document.getElementById('builder-logo-upload-prompt');
    if (this.builderCustomLogoUrl && !this._invoiceLogoRemoved) {
      if (logoImg) { logoImg.src = this.builderCustomLogoUrl; logoImg.style.display = 'block'; }
      if (previewBox) previewBox.style.display = 'flex';
      if (uploadPrompt) uploadPrompt.style.display = 'none';
    } else {
      if (logoImg) { logoImg.src = ''; logoImg.style.display = 'none'; }
      if (previewBox) previewBox.style.display = 'none';
      if (uploadPrompt) uploadPrompt.style.display = 'block';
    }

    // Colors & Template
    const tSelectEl = document.getElementById('builder-visual-template');
    if (tSelectEl && window.KivoTemplates && Array.isArray(window.KivoTemplates.builtIn) && tSelectEl.options.length < window.KivoTemplates.builtIn.length) {
      const selfRef = this;
      tSelectEl.innerHTML = window.KivoTemplates.builtIn.map(function (t) {
        const locked = !selfRef.canUse('template', t.id);
        const reqBadge = selfRef.getTemplateTierRequired(t.id) === 'business' ? 'BUSINESS' : 'PRO';
        return `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}${locked ? ` (${reqBadge})` : ''}</option>`;
      }).join('');
    }
    const rawTemplateVal = doc.templateId || doc.visualTemplate || meta.templateId || biz.visualTemplate || 'minimalist';
    const validTemplates = (window.KivoTemplates && Array.isArray(window.KivoTemplates.builtIn))
      ? window.KivoTemplates.builtIn.map(t => t.id)
      : ['minimalist', 'corporate', 'elegant', 'modern', 'clean', 'editorial', 'premium', 'strategy', 'ribbon', 'ledger', 'prism', 'horizon', 'violet', 'cobalt', 'sage', 'mint', 'amber', 'terracotta', 'olive', 'ocean', 'amberline', 'emeraldframe', 'skyblue', 'noirslant', 'azurearrow', 'tealcurve', 'cobaltarc', 'skysplit', 'indigoedge', 'studiosplit', 'amberdots', 'flamecorner', 'cobaltbanner', 'execnotch', 'monoslate', 'crimsoncard', 'greenwave', 'monoeditorial', 'tealrounded', 'peachblur', 'forestcard', 'geoarchitect', 'royalarch', 'plumsplit', 'bauhausblue', 'embernoir', 'sandcoral', 'vintagesepia', 'aquagrid', 'jadewedge', 'flamecard', 'champagneslate'];
    const templateVal = validTemplates.includes(rawTemplateVal) ? rawTemplateVal : 'minimalist';
    setVal('builder-visual-template', templateVal);
    const docTplPal = this.getTemplatePalette(templateVal);
    const rawPrim = doc.primaryColor || meta.primaryColor || biz.primaryColor;
    const primColor = (!rawPrim || rawPrim === '#000000' || rawPrim === '#000') ? docTplPal.primary : rawPrim;
    const rawSec = doc.secondaryColor || meta.secondaryColor || biz.secondaryColor;
    const secColor = (!rawSec || rawSec === '#000000' || rawSec === '#000') ? docTplPal.secondary : rawSec;
    const rawBg = doc.bgColor || meta.bgColor || biz.docBgColor || docTplPal.bg;
    const bgColor = (!rawBg || rawBg === '#000000' || rawBg === '#000') ? docTplPal.bg : rawBg;
    setVal('builder-color-primary', primColor);
    setVal('builder-color-primary-text', primColor);
    setVal('builder-color-secondary', secColor);
    setVal('builder-color-secondary-text', secColor);
    setVal('builder-color-bg', bgColor);
    setVal('builder-color-bg-text', bgColor);

    // Items table rows
    const tbody = document.getElementById('builder-items-tbody');
    if (tbody) tbody.innerHTML = '';

    let lines = [];
    if (Array.isArray(doc.items)) {
      lines = doc.items;
    } else if (doc.items && Array.isArray(doc.items.lines)) {
      lines = doc.items.lines;
    }
    if (lines.length > 0) {
      lines.forEach(it => {
        this.addBuilderLineItem(it.name, it.quantity, it.price, it.taxRate !== undefined ? it.taxRate : 0, it.unit || '', it.discount || 0);
      });
    } else {
      this.addBuilderLineItem('', 1, 0, 0, '', 0);
    }

    this.populateBuilderCatalogDropdown();
    this.renderBuilderPaymentMethodsSelection(doc.selectedPaymentMethods || (meta && meta.selectedPaymentMethods), doc.paymentConfig || (meta && meta.paymentConfig));
    this._builderPreviewPage = 'all';
    this._suppressPageOverflowPrompt = true;
    this.recalculateBuilderTotals();
    this.updateLiveInvoicePreview();
    this._confirmedBuilderPages = Math.max(1, (this._lastBuilderPages && this._lastBuilderPages.length) || 1);
    this._suppressPageOverflowPrompt = false;
    this.navigate('document-builder');
    this.checkForBuilderDraft(true);
  },

  /**
   * Adds a line item row in builder with multiline designation, unit, discount %, and row reordering
  /**
   * Helper pour obtenir le taux de TVA par défaut du profil (0 si vide)
   */
  getDefaultVatRate: function () {
    const biz = (this.state && this.state.business) || {};
    if (biz.defaultVatRate !== undefined && biz.defaultVatRate !== null && biz.defaultVatRate !== '') {
      const val = parseFloat(String(biz.defaultVatRate).replace(',', '.'));
      return isNaN(val) ? 0 : val;
    }
    if (biz.taxRate !== undefined && biz.taxRate !== null && biz.taxRate !== '') {
      const val = parseFloat(String(biz.taxRate).replace(',', '.'));
      return isNaN(val) ? 0 : val;
    }
    return 0;
  },

  /**
   * Génère les options de TVA dynamiques pour une ligne d'article
   * Supporte 0%, 5%, 10%, 18%, 19.25%, et ajoute tout taux existant absent
   */
  renderTaxOptionsHtml: function (currentTax) {
    let parsedTax = 0;
    if (currentTax !== undefined && currentTax !== null && currentTax !== '') {
      parsedTax = parseFloat(String(currentTax).replace(',', '.').replace('%', '').trim());
      if (isNaN(parsedTax)) parsedTax = 0;
    }

    const standardRates = [
      { val: 0, label: '0 %' },
      { val: 5, label: '5 %' },
      { val: 10, label: '10 %' },
      { val: 18, label: '18 %' },
      { val: 19.25, label: '19,25 %' }
    ];

    let matched = false;
    let optionsHtml = '';

    standardRates.forEach(r => {
      const isSel = Math.abs(r.val - parsedTax) < 0.001;
      if (isSel) matched = true;
      optionsHtml += `<option value="${r.val}" ${isSel ? 'selected' : ''}>${r.label}</option>`;
    });

    // Si le taux du document / profil est absent des taux standards (ex: 20%, 7.5%, etc.)
    if (!matched && parsedTax >= 0) {
      const labelCustom = `${parsedTax.toString().replace('.', ',')} %`;
      optionsHtml = `<option value="${parsedTax}" selected>${labelCustom}</option>` + optionsHtml;
    }

    optionsHtml += `<option value="__custom__">Autre…</option>`;
    return optionsHtml;
  },

  /**
   * Gestion du changement de TVA, y compris saisie d'un taux personnalisé via "Autre…"
   */
  onItemTaxChange: function (select) {
    if (!select) return;
    if (select.value === '__custom__') {
      const userRate = prompt("Entrez le taux de TVA personnalisé (en %) :", "19.25");
      if (userRate !== null && userRate.trim() !== '') {
        const parsed = parseFloat(userRate.replace(',', '.').replace('%', '').trim());
        if (!isNaN(parsed) && parsed >= 0) {
          let opt = Array.from(select.options).find(o => Math.abs(parseFloat(o.value) - parsed) < 0.001);
          if (!opt) {
            opt = document.createElement('option');
            opt.value = parsed;
            opt.textContent = `${parsed.toString().replace('.', ',')} %`;
            select.insertBefore(opt, select.lastElementChild);
          }
          select.value = parsed;
        } else {
          select.value = '0';
        }
      } else {
        select.value = '0';
      }
    }
    this.recalculateBuilderTotals();
    this.updateLiveInvoicePreview();
  },

  /**
   * Auto-agrandissement dynamique du textarea sans ascenseur vertical
   */
  autoResizeTextarea: function (textarea) {
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = Math.max(52, textarea.scrollHeight) + 'px';
  },

  /**
   * Ouvre ou ferme le menu contextuel ⋮ d'une carte d'article
   */
  toggleItemMenu: function (rowId) {
    const menu = document.getElementById('menu_' + rowId);
    if (!menu) return;
    const isVisible = menu.classList.contains('active');
    this.closeAllItemMenus();
    if (!isVisible) {
      menu.classList.add('active');
    }
  },

  /**
   * Ferme tous les menus d'actions ouverts
   */
  closeAllItemMenus: function () {
    document.querySelectorAll('.builder-item-menu-dropdown.active').forEach(m => m.classList.remove('active'));
  },

  /**
   * Ajoute une carte d'article dans le constructeur (PC et mobile identiques)
   */
  addBuilderLineItem: function (name = '', qty = 1, price = '', tax = 0, unit = '', discount = 0) {
    const container = document.getElementById('builder-items-tbody');
    if (!container) return;

    const rowId = 'row_' + Math.random().toString(36).substring(2, 7);
    const card = document.createElement('div');
    card.className = 'builder-item-card';
    card.id = rowId;

    const lockedClass = this._isBuilderLocked ? ' builder-input-locked' : '';
    const lockedDisabled = this._isBuilderLocked ? ' disabled' : '';

    // Résolution TVA par défaut si non spécifié
    const resolvedTax = (tax !== undefined && tax !== null && tax !== '') ? tax : this.getDefaultVatRate();
    const taxOptions = this.renderTaxOptionsHtml(resolvedTax);

    // Résolution remise : uniquement un pourcentage valide entre 0 et 100 %
    let resolvedDiscount = (discount !== undefined && discount !== null && discount !== '') ? Number(discount) : 0;
    if (!isFinite(resolvedDiscount) || resolvedDiscount < 0 || resolvedDiscount > 100) resolvedDiscount = 0;

    card.innerHTML = `
      <!-- Ligne 1 : Description en pleine largeur + Menu ⋮ -->
      <div class="builder-item-row-header">
        <div class="builder-field-group builder-field-desc">
          <label class="builder-field-label">Description</label>
          <textarea class="form-input item-name${lockedClass}" rows="2" placeholder="Désignation du service ou produit..." oninput="KivoApp.autoResizeTextarea(this); KivoApp.updateLiveInvoicePreview();" style="resize: none;"${lockedDisabled}>${name}</textarea>
        </div>
        <div class="builder-item-menu-wrap">
          <button type="button" class="builder-item-menu-btn" onclick="KivoApp.toggleItemMenu('${rowId}')" title="Actions sur l'article" aria-label="Actions sur l'article"${lockedDisabled}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="5" r="2"/>
              <circle cx="12" cy="12" r="2"/>
              <circle cx="12" cy="19" r="2"/>
            </svg>
          </button>
          <div class="builder-item-menu-dropdown" id="menu_${rowId}">
            <button type="button" class="builder-menu-item" onclick="KivoApp.moveBuilderLineItem(this, -1); KivoApp.closeAllItemMenus();">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="18 15 12 9 6 15"/></svg>
              Monter
            </button>
            <button type="button" class="builder-menu-item" onclick="KivoApp.moveBuilderLineItem(this, 1); KivoApp.closeAllItemMenus();">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
              Descendre
            </button>
            <button type="button" class="builder-menu-item builder-menu-item-delete" onclick="KivoApp.removeBuilderLineItem(this); KivoApp.closeAllItemMenus();">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              Supprimer
            </button>
          </div>
        </div>
      </div>

      <!-- Ligne 2 : Grille de 3 colonnes (Quantité, Unité, Prix unitaire) -->
      <div class="builder-item-grid-3">
        <div class="builder-field-group">
          <label class="builder-field-label">Quantité</label>
          <input type="number" class="form-input item-qty${lockedClass}" value="${qty}" min="0.01" step="any" inputmode="decimal" oninput="KivoApp.recalculateBuilderTotals()" placeholder="1"${lockedDisabled}>
        </div>
        <div class="builder-field-group">
          <label class="builder-field-label">Unité</label>
          <input type="text" class="form-input item-unit${lockedClass}" value="${unit || ''}" list="builder-unit-suggestions" placeholder="Ex: j, h, u" oninput="KivoApp.updateLiveInvoicePreview()"${lockedDisabled}>
        </div>
        <div class="builder-field-group">
          <label class="builder-field-label">Prix unitaire</label>
          <input type="number" class="form-input item-price${lockedClass}" value="${price}" min="0" step="any" inputmode="decimal" oninput="KivoApp.recalculateBuilderTotals()" placeholder="0"${lockedDisabled}>
        </div>
      </div>

      <!-- Ligne 3 : Grille de 3 colonnes (TVA, Remise, Total) -->
      <div class="builder-item-grid-3">
        <div class="builder-field-group">
          <label class="builder-field-label">TVA</label>
          <select class="form-select item-tax${lockedClass}" onchange="KivoApp.onItemTaxChange(this)"${lockedDisabled}>
            ${taxOptions}
          </select>
        </div>
        <div class="builder-field-group">
          <label class="builder-field-label">Remise</label>
          <div class="builder-input-suffix-wrap">
            <input type="number" class="form-input item-discount${lockedClass}" value="${resolvedDiscount}" min="0" max="100" step="any" inputmode="decimal" oninput="KivoApp.onBuilderDiscountInput(this)" placeholder="0"${lockedDisabled}>
            <span class="builder-input-suffix">%</span>
          </div>
        </div>
        <div class="builder-field-group">
          <label class="builder-field-label">Total</label>
          <input type="text" class="form-input item-total-input item-total-display" value="0 FCFA" readonly tabindex="-1">
        </div>
      </div>
    `;

    container.appendChild(card);

    // Auto-resize textarea initial si texte multi-lignes présent
    const tx = card.querySelector('textarea.item-name');
    if (tx) this.autoResizeTextarea(tx);

    this.recalculateBuilderTotals();
    this.updateLiveInvoicePreview();
  },

  /**
   * Déplace une carte d'article vers le haut ou le bas
   */
  moveBuilderLineItem: function (btn, direction) {
    if (this._isBuilderLocked) return;
    const card = btn.closest('.builder-item-card, tr');
    if (!card) return;
    if (direction === -1 && card.previousElementSibling) {
      card.parentNode.insertBefore(card, card.previousElementSibling);
    } else if (direction === 1 && card.nextElementSibling) {
      card.parentNode.insertBefore(card.nextElementSibling, card);
    }
    this.recalculateBuilderTotals();
    this.updateLiveInvoicePreview();
  },

  /**
   * Supprime une carte d'article
   */
  removeBuilderLineItem: function (btn) {
    if (this._isBuilderLocked) return;
    const card = btn.closest('.builder-item-card, tr');
    if (card) {
      card.remove();
      this.recalculateBuilderTotals();
      this.updateLiveInvoicePreview();
    }
  },

  /**
   * Toggles custom column and totals labels panel
   */
  toggleColumnLabelsCustomizer: function () {
    const p = document.getElementById('builder-column-labels-panel');
    if (p) p.style.display = (p.style.display === 'none' || !p.style.display) ? 'block' : 'none';
  },

  /**
   * Resets all custom column and totals labels to system defaults
   */
  resetBuilderLabels: function () {
    const setV = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    setV('builder-col-desc', 'Description');
    setV('builder-col-qty', 'Quantité');
    setV('builder-col-unit', 'Unité');
    setV('builder-col-price', 'Prix Unitaire');
    setV('builder-col-tax', 'TVA');
    setV('builder-col-discount', 'Remise');
    setV('builder-col-total', 'Total HT');
    setV('builder-lbl-subtotal', 'Sous-total HT');
    setV('builder-lbl-tax', 'TVA');
    setV('builder-lbl-total', 'Total TTC');
    setV('builder-lbl-deposit', 'Acompte déjà versé');
    setV('builder-lbl-balance', 'Solde net à payer');
    this.updateLiveInvoicePreview();
    this.showToast('Libellés réinitialisés par défaut', 'info');
  },

  /**
   * Controls builder lock state (read-only for Sent/Paid/Overdue, editable for Draft)
   */
  setBuilderLockState: function (locked, status = 'sent') {
    this._isBuilderLocked = !!locked;
    const banner = document.getElementById('builder-locked-banner');
    const statusTextEl = document.getElementById('builder-locked-status-text');
    if (banner) {
      banner.style.display = locked ? 'flex' : 'none';
      if (statusTextEl) {
        const readableStatus = (status === 'paid' || status === 'payée') ? 'Payé' : (status === 'overdue' ? 'En retard' : 'Envoyé');
        statusTextEl.textContent = `Ce document est ${readableStatus}. Les modifications directes sont verrouillées pour préserver l'historique comptable.`;
      }
    }
    const editorCol = document.getElementById('builder-editor-col');
    if (editorCol) {
      const inputs = editorCol.querySelectorAll('input:not(#builder-unlock-btn), select, textarea, button:not(#builder-unlock-btn)');
      inputs.forEach(el => {
        if (el.id === 'builder-unlock-btn') return;
        el.disabled = locked;
        if (locked) {
          el.classList.add('builder-input-locked');
        } else {
          el.classList.remove('builder-input-locked');
        }
      });
    }
    // Garder toujours actifs les boutons d'action rapides : Brouillon, Télécharger, Imprimer, Partager
    const draftBtn = document.getElementById('builder-save-draft-btn');
    if (draftBtn) {
      draftBtn.disabled = false;
      draftBtn.classList.remove('builder-input-locked');
    }
    document.querySelectorAll('.btn-builder-primary, .btn-builder-mobile-save, #btn-save-builder-doc').forEach(saveBtn => {
      saveBtn.disabled = locked;
      saveBtn.style.opacity = locked ? '0.5' : '1';
      saveBtn.style.cursor = locked ? 'not-allowed' : 'pointer';
    });
  },

  /**
   * Reopens document in draft mode and unlocks all fields while keeping the exact document number
   */
  unlockCurrentBuilderDoc: function () {
    const statusSelect = document.getElementById('builder-doc-status');
    if (statusSelect) statusSelect.value = 'draft';
    this.setBuilderLockState(false);
    this.showToast('Document rouvert en mode Brouillon. Vous pouvez le modifier.', 'info');
    this.recalculateBuilderTotals();
  },

  /**
   * Handles toggle discount visibility
   */
  onBuilderDiscountToggle: function () {
    const chk = document.getElementById('builder-toggle-discount');
    const row = document.getElementById('builder-discount-inputs-row');
    if (row && chk) {
      row.style.display = chk.checked ? 'flex' : 'none';
    }
    this.recalculateBuilderTotals();
  },

  /**
   * Handles toggle deposit visibility
   */
  onBuilderDepositToggle: function () {
    const chk = document.getElementById('builder-toggle-deposit');
    const row = document.getElementById('builder-deposit-inputs-row');
    if (row && chk) {
      row.style.display = chk.checked ? 'flex' : 'none';
    }
    this.recalculateBuilderTotals();
  },

  /**
   * Recalculates Subtotal HT, line discounts, global discount, VAT amount, deposit, and Total TTC in builder
   */
  /**
   * Saisie de remise de ligne : bloque toute valeur hors 0–100 % (une remise
   * de 150 % ne doit jamais ramener le montant de la facture à 0).
   */
  onBuilderDiscountInput: function (input) {
    if (input) {
      const raw = parseFloat(input.value);
      if (isFinite(raw) && (raw < 0 || raw > 100)) {
        input.value = '0';
      }
    }
    this.recalculateBuilderTotals();
  },

  recalculateBuilderTotals: function () {
    let subtotal = 0;
    let totalTaxAmount = 0;
    const currency = document.getElementById('builder-doc-currency') ? document.getElementById('builder-doc-currency').value : (this.state.business.currency || 'FCFA');
    const showVat = document.getElementById('builder-toggle-vat') ? document.getElementById('builder-toggle-vat').checked : true;

    document.querySelectorAll('#builder-items-tbody .builder-item-card, #builder-items-tbody tr').forEach(tr => {
      const qty = parseFloat(tr.querySelector('.item-qty')?.value) || 0;
      const price = parseFloat(tr.querySelector('.item-price')?.value) || 0;
      const taxRate = showVat ? (parseFloat(tr.querySelector('.item-tax')?.value) || 0) : 0;
      let rowDiscount = parseFloat(tr.querySelector('.item-discount')?.value) || 0;
      if (!isFinite(rowDiscount) || rowDiscount < 0 || rowDiscount > 100) rowDiscount = 0;
      
      let rowTotalHT = qty * price;
      if (rowDiscount > 0) {
        rowTotalHT = Math.max(0, rowTotalHT - (rowTotalHT * (rowDiscount / 100)));
      }
      const rowTaxAmount = showVat ? rowTotalHT * (taxRate / 100) : 0;
      
      const totDisp = tr.querySelector('.item-total-display');
      if (totDisp) {
        const formattedTotal = rowTotalHT.toLocaleString('fr-FR') + ' ' + currency;
        if (totDisp.tagName === 'INPUT') {
          totDisp.value = formattedTotal;
        } else {
          totDisp.textContent = formattedTotal;
        }
      }
      
      subtotal += rowTotalHT;
      totalTaxAmount += rowTaxAmount;
    });

    // Global discount
    const chkDiscount = document.getElementById('builder-toggle-discount');
    const showDiscount = chkDiscount ? chkDiscount.checked : false;
    const discountVal = parseFloat(document.getElementById('builder-discount-value')?.value) || 0;
    const discountType = document.getElementById('builder-discount-type')?.value || 'percent';
    let globalDiscount = 0;
    if (showDiscount && discountVal > 0) {
      if (discountType === 'percent') {
        globalDiscount = subtotal * (discountVal / 100);
      } else {
        globalDiscount = discountVal;
      }
      globalDiscount = Math.min(globalDiscount, subtotal);
    }

    const taxableAmount = Math.max(0, subtotal - globalDiscount);
    const grandTotal = Math.max(0, taxableAmount + (showVat ? totalTaxAmount : 0));

    // Deposit
    const chkDeposit = document.getElementById('builder-toggle-deposit');
    const showDeposit = chkDeposit ? chkDeposit.checked : false;
    const depositAmt = showDeposit ? (parseFloat(document.getElementById('builder-deposit-amount')?.value) || 0) : 0;
    const balanceDue = Math.max(0, grandTotal - depositAmt);

    // Update UI elements
    const subtotalEl = document.getElementById('builder-calc-subtotal');
    if (subtotalEl) subtotalEl.textContent = subtotal.toLocaleString('fr-FR') + ' ' + currency;

    const discRow = document.getElementById('builder-calc-discount-row');
    const discAmtEl = document.getElementById('builder-calc-discount-amount');
    if (discRow && discAmtEl) {
      if (showDiscount && globalDiscount > 0) {
        discRow.style.display = 'flex';
        discAmtEl.textContent = '-' + globalDiscount.toLocaleString('fr-FR') + ' ' + currency;
      } else {
        discRow.style.display = 'none';
      }
    }

    const taxRow = document.getElementById('builder-calc-tax-row');
    const taxAmtEl = document.getElementById('builder-calc-tax-amount');
    if (taxRow && taxAmtEl) {
      taxRow.style.display = showVat ? 'flex' : 'none';
      taxAmtEl.textContent = totalTaxAmount.toLocaleString('fr-FR') + ' ' + currency;
    }

    const totalEl = document.getElementById('builder-calc-total');
    if (totalEl) totalEl.textContent = grandTotal.toLocaleString('fr-FR') + ' ' + currency;

    const depRow = document.getElementById('builder-calc-deposit-row');
    const depEl = document.getElementById('builder-calc-deposit-display');
    if (depRow && depEl) {
      if (showDeposit && depositAmt > 0) {
        depRow.style.display = 'flex';
        depEl.textContent = '-' + depositAmt.toLocaleString('fr-FR') + ' ' + currency;
      } else {
        depRow.style.display = 'none';
      }
    }

    const balRow = document.getElementById('builder-calc-balance-row');
    const balEl = document.getElementById('builder-calc-balance-display');
    if (balRow && balEl) {
      if (showDeposit && depositAmt > 0) {
        balRow.style.display = 'flex';
        balEl.textContent = balanceDue.toLocaleString('fr-FR') + ' ' + currency;
      } else {
        balRow.style.display = 'none';
      }
    }

    this.updateLiveInvoicePreview();
  },

  /**
   * Découpe fidèlement n'importe quel document en vraies pages A4 (794×1123 px)
   * afin de ne jamais étirer la feuille ni couper/perdre les totaux et le pied de page.
   */
  _paginateRenderedHtml: function (renderedHtml, templateId, bgColor, docData) {
    if (!renderedHtml) return [];
    const A4_W = 794;
    const A4_H = 1123;
    const MAX_SINGLE_H = 1106;
    const MAX_FILL_H = 1094;

    const sandbox = document.createElement('div');
    sandbox.style.cssText = `position:fixed;left:-14000px;top:0;width:${A4_W}px;visibility:hidden;pointer-events:none;z-index:-1;background:${bgColor || '#FFFFFF'};`;
    document.body.appendChild(sandbox);

    try {
      sandbox.innerHTML = renderedHtml;
      const origSheet = sandbox.querySelector('.kivo-invoice-sheet') || sandbox.firstElementChild;
      if (!origSheet) return [{ html: renderedHtml, pageNum: 1, totalPages: 1 }];

      // Réserver la hauteur réelle des images (logo) même si elles ne sont pas encore décodées dans le sandbox
      const fallbackLogoH = Number((docData && docData.biz && docData.biz.logoSize) || 70) || 70;
      origSheet.querySelectorAll('img').forEach(img => {
        if (!img.complete || !img.naturalHeight) {
          const styleH = parseInt(img.style.height || img.style.maxHeight || img.getAttribute('height') || '', 10);
          const reservedH = (styleH && isFinite(styleH)) ? styleH : Math.min(90, Math.max(36, fallbackLogoH));
          if (!img.style.height || img.style.height === 'auto') {
            img.style.minHeight = reservedH + 'px';
          }
        }
      });

      const tbodies = Array.from(origSheet.querySelectorAll('tbody'));
      let mainTbody = null;
      let maxRowsCount = 0;
      tbodies.forEach(tb => {
        const cnt = tb.querySelectorAll(':scope > tr').length;
        if (cnt > maxRowsCount) {
          maxRowsCount = cnt;
          mainTbody = tb;
        }
      });

      const allRowNodes = mainTbody ? Array.from(mainTbody.querySelectorAll(':scope > tr')) : [];
      const mainTable = mainTbody ? mainTbody.closest('table') : null;

      // Mesurer la vraie hauteur naturelle du contenu (sans forcer min-height: 1123px)
      // afin qu'une facture/devis qui tient sur une seule page ne crée jamais une page 2 vide.
      origSheet.style.width = `${A4_W}px`;
      origSheet.style.minWidth = `${A4_W}px`;
      origSheet.style.maxWidth = `${A4_W}px`;
      origSheet.style.height = 'auto';
      origSheet.style.minHeight = '0px';
      origSheet.style.maxHeight = 'none';
      origSheet.style.overflow = 'visible';
      origSheet.style.boxSizing = 'border-box';

      // Descendre dans les conteneurs enveloppants uniques (ex: emeraldframe) pour trouver le vrai conteneur flex colonne (table + footer)
      let layoutRoot = origSheet;
      const savedWrapperStyles = [];
      while (
        layoutRoot.children &&
        layoutRoot.children.length === 1 &&
        mainTbody &&
        layoutRoot.firstElementChild.contains(mainTbody)
      ) {
        layoutRoot = layoutRoot.firstElementChild;
        savedWrapperStyles.push({
          el: layoutRoot,
          height: layoutRoot.style.height,
          minHeight: layoutRoot.style.minHeight
        });
        layoutRoot.style.height = 'auto';
        layoutRoot.style.minHeight = '0px';
        layoutRoot.style.maxHeight = 'none';
        layoutRoot.style.overflow = 'visible';
      }

      const naturalH = origSheet.scrollHeight || 0;
      if (naturalH <= MAX_SINGLE_H) {
        savedWrapperStyles.forEach(s => {
          s.el.style.height = s.height || '';
          s.el.style.minHeight = s.minHeight || '';
        });
        origSheet.style.height = 'auto';
        origSheet.style.minHeight = `${A4_H}px`;
        origSheet.style.maxHeight = 'none';
        origSheet.style.overflow = 'visible';
        return [{ html: origSheet.outerHTML, pageNum: 1, totalPages: 1 }];
      }

      const rootChildren = Array.from(layoutRoot.children || []);
      let footerTemplateEl = null;
      for (let i = rootChildren.length - 1; i >= 0; i--) {
        const ch = rootChildren[i];
        if (!mainTbody || !ch.contains(mainTbody)) {
          footerTemplateEl = ch;
          break;
        }
      }
      if (!footerTemplateEl && mainTable && mainTable.parentElement) {
        let cur = mainTable;
        while (cur && cur !== layoutRoot) {
          if (cur.nextElementSibling) {
            footerTemplateEl = cur.nextElementSibling;
            break;
          }
          cur = cur.parentElement;
        }
      }

      // Fallback propre si aucune ligne de tableau séparable (ex: texte très long)
      if (!mainTbody || allRowNodes.length < 2) {
        const totalSlices = Math.max(2, Math.ceil(naturalH / A4_H));
        const slicedPages = [];
        for (let p = 0; p < totalSlices; p++) {
          const wrap = document.createElement('div');
          wrap.className = 'kivo-invoice-sheet';
          wrap.style.cssText = `width:${A4_W}px;height:${A4_H}px;min-height:${A4_H}px;max-height:${A4_H}px;overflow:hidden;position:relative;background:${bgColor || '#FFFFFF'};box-sizing:border-box;`;
          const inner = origSheet.cloneNode(true);
          inner.style.position = 'absolute';
          inner.style.left = '0';
          inner.style.top = `${-p * A4_H}px`;
          wrap.appendChild(inner);
          slicedPages.push({ html: wrap.outerHTML, pageNum: p + 1, totalPages: totalSlices });
        }
        return slicedPages;
      }

      const sheetBg = (docData && docData.bgColor) || bgColor || (templateId === 'premium' ? '#181A20' : '#FFFFFF');
      const isDarkSheet = window.KivoTemplates && typeof window.KivoTemplates.isHexDark === 'function'
        ? window.KivoTemplates.isHexDark(sheetBg)
        : (templateId === 'premium' || sheetBg === '#181A20');
      const textColor = isDarkSheet ? '#F1F5F9' : '#1E293B';
      const mutedColor = isDarkSheet ? '#CBD5E1' : '#475569';
      const primaryColor = (docData && docData.primaryColor) || '#1E3A5F';
      const docTitleLabel = (docData && docData.docTitleText) || ((docData && docData.docType === 'quote') ? 'DEVIS' : 'FACTURE');
      const docNumberLabel = (docData && (docData.docNum || docData.number)) || '';

      const makePageContinueFooter = () => {
        const note = document.createElement('div');
        note.style.cssText = `padding:10px 40px 18px 40px;display:flex;justify-content:space-between;align-items:center;font-size:12px;color:${isDarkSheet ? '#CBD5E1' : '#475569'};border-top:1px dashed ${isDarkSheet ? '#334155' : '#CBD5E1'};margin-top:auto;`;
        note.innerHTML = `<span>${docTitleLabel}${docNumberLabel ? ' · ' + docNumberLabel : ''}</span><strong style="color:${primaryColor};">Suite sur la page suivante →</strong>`;
        return note;
      };

      // 1. Calculer combien de lignes tiennent proprement sur la Page 1 (sans footer)
      const p1Sheet = origSheet.cloneNode(true);
      p1Sheet.style.height = 'auto';
      p1Sheet.style.minHeight = '0px';
      p1Sheet.style.maxHeight = 'none';
      p1Sheet.style.overflow = 'visible';

      let p1Root = p1Sheet;
      const p1AllTbodies = Array.from(p1Sheet.querySelectorAll('tbody'));
      const p1Tbody = p1AllTbodies.find(tb => tb.querySelectorAll(':scope > tr').length === allRowNodes.length) || p1AllTbodies[0];
      while (
        p1Root.children &&
        p1Root.children.length === 1 &&
        p1Tbody &&
        p1Root.firstElementChild.contains(p1Tbody)
      ) {
        p1Root = p1Root.firstElementChild;
        p1Root.style.height = 'auto';
        p1Root.style.minHeight = '0px';
        p1Root.style.maxHeight = 'none';
      }

      const p1Children = Array.from(p1Root.children || []);
      let p1Footer = null;
      for (let i = p1Children.length - 1; i >= 0; i--) {
        if (!p1Tbody || !p1Children[i].contains(p1Tbody)) {
          p1Footer = p1Children[i];
          break;
        }
      }
      if (!p1Footer && p1Tbody) {
        const p1Table = p1Tbody.closest('table');
        let cur = p1Table;
        while (cur && cur !== p1Root) {
          if (cur.nextElementSibling) {
            p1Footer = cur.nextElementSibling;
            break;
          }
          cur = cur.parentElement;
        }
      }
      if (p1Footer) p1Footer.remove();
      p1Root.appendChild(makePageContinueFooter());

      sandbox.innerHTML = '';
      sandbox.appendChild(p1Sheet);

      const fillRows = (tb, start, end) => {
        tb.innerHTML = '';
        for (let i = start; i < end; i++) {
          tb.appendChild(allRowNodes[i].cloneNode(true));
        }
      };

      let lo = 1;
      let hi = allRowNodes.length;
      let p1End = 1;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        fillRows(p1Tbody, 0, mid);
        if ((p1Sheet.scrollHeight || 0) <= MAX_FILL_H) {
          p1End = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }

      // Toujours garder au moins 1 ligne avec le bloc totaux sur la page suivante
      if (p1End >= allRowNodes.length && allRowNodes.length >= 2) {
        p1End = allRowNodes.length - 1;
      }

      fillRows(p1Tbody, 0, p1End);
      p1Sheet.style.height = `${A4_H}px`;
      p1Sheet.style.minHeight = `${A4_H}px`;
      p1Sheet.style.maxHeight = `${A4_H}px`;
      p1Sheet.style.overflow = 'hidden';

      const pages = [{ html: p1Sheet.outerHTML, pageNum: 1 }];

      // 2. Construire les pages suivantes (Page 2, Page 3...) avec en-tête de tableau + totaux sur la dernière page
      const buildContinuationSheet = (startIdx, endIdx, includeFooter, pageNum) => {
        const cont = document.createElement('div');
        cont.className = 'kivo-invoice-sheet kivo-invoice-sheet-cont';
        cont.style.cssText = `width:${A4_W}px;min-width:${A4_W}px;max-width:${A4_W}px;height:auto;min-height:0px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;background:${sheetBg};color:${textColor};font-family:Inter,Arial,sans-serif;position:relative;`;

        const topWrap = document.createElement('div');
        const contHead = document.createElement('div');
        contHead.style.cssText = `display:flex;justify-content:space-between;align-items:center;padding:18px 40px 12px 40px;border-bottom:2px solid ${primaryColor};margin-bottom:18px;`;
        contHead.innerHTML = `
          <div style="display:flex;align-items:center;gap:10px;">
            <strong style="font-size:14px;color:${primaryColor};letter-spacing:0.03em;">${docTitleLabel}${docNumberLabel ? ' · ' + docNumberLabel : ''}</strong>
            <span style="font-size:12px;color:${mutedColor};">— Suite</span>
          </div>
          <span class="kivo-cont-page-label" style="font-size:12px;font-weight:700;color:${mutedColor};">Page ${pageNum}</span>
        `;
        topWrap.appendChild(contHead);

        const bodyPad = document.createElement('div');
        bodyPad.style.cssText = 'padding:0 40px;';
        const clonedTable = mainTable.cloneNode(true);
        const clonedTbody = clonedTable.querySelector('tbody');
        fillRows(clonedTbody, startIdx, endIdx);
        bodyPad.appendChild(clonedTable);
        topWrap.appendChild(bodyPad);
        cont.appendChild(topWrap);

        if (includeFooter && footerTemplateEl) {
          const footerClone = footerTemplateEl.cloneNode(true);
          footerClone.style.marginTop = 'auto';
          if (!footerClone.style.padding && !footerClone.style.paddingLeft) {
            footerClone.style.padding = '0 40px 28px 40px';
          }
          cont.appendChild(footerClone);
        } else if (!includeFooter) {
          cont.appendChild(makePageContinueFooter());
        }
        return cont;
      };

      let cursor = p1End;
      let pageNum = 2;
      while (cursor < allRowNodes.length && pageNum <= 25) {
        // Tester si toutes les lignes restantes + le footer tiennent sur cette page finale
        const finalCandidate = buildContinuationSheet(cursor, allRowNodes.length, true, pageNum);
        sandbox.innerHTML = '';
        sandbox.appendChild(finalCandidate);

        if ((finalCandidate.scrollHeight || 0) <= MAX_FILL_H) {
          finalCandidate.style.height = `${A4_H}px`;
          finalCandidate.style.minHeight = `${A4_H}px`;
          finalCandidate.style.maxHeight = `${A4_H}px`;
          finalCandidate.style.overflow = 'hidden';
          pages.push({ html: finalCandidate.outerHTML, pageNum });
          cursor = allRowNodes.length;
          break;
        }

        // Sinon, déterminer combien de lignes tiennent sur cette page sans footer
        const interCandidate = buildContinuationSheet(cursor, allRowNodes.length, false, pageNum);
        sandbox.innerHTML = '';
        sandbox.appendChild(interCandidate);
        const interTbody = interCandidate.querySelector('tbody');

        let cLo = 1;
        let cHi = allRowNodes.length - cursor;
        let fitCount = 1;
        while (cLo <= cHi) {
          const mid = Math.floor((cLo + cHi) / 2);
          fillRows(interTbody, cursor, cursor + mid);
          if ((interCandidate.scrollHeight || 0) <= MAX_FILL_H) {
            fitCount = mid;
            cLo = mid + 1;
          } else {
            cHi = mid - 1;
          }
        }
        if (cursor + fitCount >= allRowNodes.length && (allRowNodes.length - cursor) >= 2) {
          fitCount = (allRowNodes.length - cursor) - 1;
        }
        fillRows(interTbody, cursor, cursor + fitCount);
        interCandidate.style.height = `${A4_H}px`;
        interCandidate.style.minHeight = `${A4_H}px`;
        interCandidate.style.maxHeight = `${A4_H}px`;
        interCandidate.style.overflow = 'hidden';
        pages.push({ html: interCandidate.outerHTML, pageNum });
        cursor += fitCount;
        pageNum++;
      }

      const totalPages = pages.length;
      return pages.map((pg, idx) => {
        const tmp = document.createElement('div');
        tmp.innerHTML = pg.html;
        const lbl = tmp.querySelector('.kivo-cont-page-label');
        if (lbl) lbl.textContent = `Page ${idx + 1} / ${totalPages}`;
        return { html: tmp.innerHTML, pageNum: idx + 1, totalPages };
      });
    } finally {
      if (sandbox.parentNode) sandbox.parentNode.removeChild(sandbox);
    }
  },

  _renderBuilderPageControls: function (totalPages) {
    const controls = document.getElementById('builder-page-controls');
    const tabsEl = document.getElementById('builder-page-controls-tabs');
    const statusEl = document.getElementById('builder-page-controls-status');
    if (!controls || !tabsEl || !statusEl) return;

    if (!totalPages || totalPages <= 1) {
      controls.style.display = 'none';
      tabsEl.innerHTML = '';
      statusEl.innerHTML = '';
      return;
    }

    const activePage = this._builderPreviewPage || 1;
    let tabsHtml = '';
    for (let i = 1; i <= totalPages; i++) {
      const isAct = activePage === i;
      tabsHtml += `<button type="button" class="builder-page-tab${isAct ? ' active' : ''}" onclick="KivoApp.selectBuilderPreviewPage(${i})">Page ${i}</button>`;
    }
    tabsHtml += `<button type="button" class="builder-page-tab${activePage === 'all' ? ' active' : ''}" onclick="KivoApp.selectBuilderPreviewPage('all')">Toutes (${totalPages})</button>`;
    tabsEl.innerHTML = tabsHtml;

    if (activePage !== 'all' && activePage < totalPages) {
      statusEl.innerHTML = `<span>Page ${activePage} pleine</span><button type="button" class="builder-page-tab active" onclick="KivoApp.selectBuilderPreviewPage(${activePage + 1})">Aller page ${activePage + 1} →</button>`;
    } else {
      statusEl.innerHTML = `<span>${totalPages} pages A4</span>`;
    }
    controls.style.display = 'flex';
  },

  selectBuilderPreviewPage: function (pageChoice) {
    const pages = this._lastBuilderPages || [];
    if (pages.length === 0) return;
    if (pageChoice === 'all') {
      this._builderPreviewPage = 'all';
    } else {
      const num = Math.max(1, Math.min(pages.length, parseInt(pageChoice, 10) || 1));
      this._builderPreviewPage = num;
      this._confirmedBuilderPages = Math.max(this._confirmedBuilderPages || 1, num);
    }
    this._renderBuilderPaginatedPreview();
    const previewCol = document.querySelector('.builder-preview-column');
    if (previewCol) previewCol.scrollTo({ top: 0, behavior: 'smooth' });
  },

  respondPageOverflow: function (goToNextPage) {
    this.closeModal('modal-page-overflow');
    const pages = this._lastBuilderPages || [];
    const targetPage = Math.max(2, pages.length || 2);
    this._confirmedBuilderPages = Math.max(this._confirmedBuilderPages || 1, targetPage);
    if (goToNextPage) {
      this._builderPreviewPage = targetPage;
      this._renderBuilderPaginatedPreview();
      const previewCol = document.querySelector('.builder-preview-column');
      if (previewCol) previewCol.scrollTo({ top: 0, behavior: 'smooth' });
      this.showToast(`Page ${targetPage} activée dans l'aperçu.`, 'info', 3000);
    } else {
      this._builderPreviewPage = Math.max(1, targetPage - 1);
      this._renderBuilderPaginatedPreview();
    }
  },

  _renderBuilderPaginatedPreview: function () {
    const previewContainer = document.getElementById('live-paper-preview-container');
    const stackWrap = document.getElementById('builder-paper-stack');
    const pages = this._lastBuilderPages || [];
    if (!previewContainer || pages.length === 0) return;

    const isAllMode = pages.length > 1 && this._builderPreviewPage === 'all';
    const bgCol = this._lastPreviewBgColor || '#FFFFFF';
    previewContainer.classList.toggle('is-multipage-all', isAllMode);
    if (stackWrap) stackWrap.classList.toggle('is-multipage-all', isAllMode);
    previewContainer.style.padding = '0';
    previewContainer.style.overflow = isAllMode ? 'visible' : 'hidden';
    previewContainer.style.background = isAllMode ? 'transparent' : bgCol;

    this._renderBuilderPageControls(pages.length);

    if (pages.length === 1) {
      previewContainer.innerHTML = pages[0].html;
    } else if (isAllMode) {
      previewContainer.innerHTML = `<div class="kivo-paginated-pages-stack">${pages.map(pg => `
        <div class="kivo-paginated-page" style="background:${bgCol};">
          <span class="kivo-page-chip no-print">Page ${pg.pageNum} / ${pg.totalPages}</span>
          ${pg.html}
        </div>`).join('')}</div>`;
    } else {
      const idx = Math.max(0, Math.min(pages.length - 1, (parseInt(this._builderPreviewPage, 10) || 1) - 1));
      const pg = pages[idx];
      previewContainer.innerHTML = `
        <div class="kivo-paginated-page" style="box-shadow:none;background:${bgCol};">
          <span class="kivo-page-chip no-print">Page ${pg.pageNum} / ${pg.totalPages}</span>
          ${pg.html}
        </div>`;
    }
    this._resizeLivePreviewSheet(previewContainer);
  },

  _resizeLivePreviewSheet: function (previewContainer) {
    const el = previewContainer || document.getElementById('live-paper-preview-container');
    if (!el) return;
    const stackWrap = document.getElementById('builder-paper-stack') || el.parentElement;
    const previewCol = el.closest ? el.closest('.builder-preview-column') : document.querySelector('.builder-preview-column');
    const stackW = stackWrap ? stackWrap.clientWidth : 0;
    const colW = previewCol ? Math.max(0, previewCol.clientWidth - 48) : 0;
    const availW = (stackW > 0 && colW > 0) ? Math.min(stackW, colW) : (stackW || colW || 0);
    if (!availW || availW <= 0) return;

    const firstChild = el.firstElementChild;
    const isStack = !!(firstChild && firstChild.classList && firstChild.classList.contains('kivo-paginated-pages-stack'));
    const pagesCount = isStack ? firstChild.querySelectorAll('.kivo-paginated-page').length : 1;
    const sheetH = isStack
      ? (pagesCount * 1123 + Math.max(0, pagesCount - 1) * 22)
      : 1123;

    const targetW = Math.max(220, availW - 24);
    const scale = targetW >= 794 ? 1 : Math.max(0.28, targetW / 794);

    const scaledW = Math.round(794 * scale);
    const scaledH = Math.round(sheetH * scale);
    el.style.setProperty('--paper-scale', scale.toFixed(4));
    el.style.width = scaledW + 'px';
    el.style.height = scaledH + 'px';
    if (stackWrap && stackWrap.style) {
      stackWrap.style.setProperty('--paper-w', scaledW + 'px');
      stackWrap.style.setProperty('--paper-h', scaledH + 'px');
    }
  },

  /**
   * Ajuste l'aperçu public (vraies feuilles A4 794×1123 séparées) à la largeur disponible.
   */
  _fitPublicPaper: function () {
    const scaler = document.getElementById('pub-a4-scaler');
    const area = document.getElementById('public-doc-printable-area');
    if (!scaler || !area) return;
    const parent = scaler.parentElement;
    if (!parent || parent.clientWidth <= 0) return;
    const cs = window.getComputedStyle(parent);
    const padL = parseFloat(cs.paddingLeft) || 0;
    const padR = parseFloat(cs.paddingRight) || 0;
    const available = Math.max(240, (parent.clientWidth || 0) - padL - padR);
    const scale = Math.max(0.25, Math.min(1, available / 794));

    const stackEl = area.querySelector('.kivo-paginated-pages-stack');
    let sheetH = 1123;
    if (stackEl) {
      const n = stackEl.querySelectorAll('.kivo-paginated-page').length || 1;
      sheetH = n * 1123 + Math.max(0, n - 1) * 22;
    } else {
      const sheetEl = area.firstElementChild;
      sheetH = Math.max(1123, (sheetEl && sheetEl.scrollHeight) || 0, area.scrollHeight || 0);
    }

    scaler.style.setProperty('--pub-scale', scale.toFixed(4));
    scaler.style.setProperty('--pub-h', sheetH + 'px');
    area.style.height = sheetH + 'px';
  },

  updateLiveInvoicePreview: function () {
    const biz = this.state.business || {};
    const tSelect = document.getElementById('builder-visual-template');
    const templateId = (tSelect && tSelect.value) ? tSelect.value : (biz.visualTemplate || 'minimalist');

    // Dynamic template engine integration
    if (window.KivoTemplates && typeof window.KivoTemplates.render === 'function') {
      const data = window.KivoTemplates.collectData(this.state);
      data.templateId = templateId;
      const renderedHtml = window.KivoTemplates.render(templateId, data);
      if (renderedHtml) {
        const bgCol = data.bgColor || ((templateId === 'premium') ? '#181A20' : '#FFFFFF');
        this._lastPreviewBgColor = bgCol;
        const pages = this._paginateRenderedHtml(renderedHtml, templateId, bgCol, data);
        this._lastBuilderPages = pages;

        if (pages.length <= 1) {
          this._builderPreviewPage = 1;
          this._confirmedBuilderPages = 1;
        } else {
          if (this._builderPreviewPage !== 'all' && this._builderPreviewPage > pages.length) {
            this._builderPreviewPage = pages.length;
          }
          if (!this._suppressPageOverflowPrompt && pages.length > (this._confirmedBuilderPages || 1)) {
            const titleEl = document.getElementById('page-overflow-modal-title');
            const msgEl = document.getElementById('page-overflow-modal-message');
            const stayBtn = document.getElementById('page-overflow-stay-btn');
            const goBtn = document.getElementById('page-overflow-go-btn');
            const prevPage = pages.length - 1;
            const nextPage = pages.length;
            if (titleEl) titleEl.textContent = `Page ${prevPage} pleine`;
            if (msgEl) msgEl.textContent = `Votre page ${prevPage} A4 est entièrement remplie. Voulez-vous aller sur la page ${nextPage} pour continuer ?`;
            if (stayBtn) stayBtn.textContent = `Rester sur la page ${prevPage}`;
            if (goBtn) goBtn.textContent = `Oui, passer à la page ${nextPage}`;
            this._confirmedBuilderPages = nextPage;
            this.openModal('modal-page-overflow');
          }
        }

        const previewContainer = document.getElementById('live-paper-preview-container');
        if (previewContainer) {
          this._renderBuilderPaginatedPreview();
        }
        const pubArea = document.getElementById('public-doc-printable-area');
        if (pubArea) {
          pubArea.innerHTML = pages.length > 1
            ? `<div class="kivo-paginated-pages-stack">${pages.map(pg => `<div class="kivo-paginated-page"><span class="kivo-page-chip no-print">Page ${pg.pageNum} / ${pg.totalPages}</span>${pg.html}</div>`).join('')}</div>`
            : pages[0].html;
          pubArea.style.padding = '0';
          pubArea.style.overflow = 'visible';
          pubArea.style.background = pages.length > 1 ? 'transparent' : bgCol;
        }
        this.triggerBuilderAutoSave();
        return;
      }
    }
    
    const docType = document.getElementById('builder-doc-type') ? document.getElementById('builder-doc-type').value : 'invoice';
    const docNum = document.getElementById('builder-doc-number') ? document.getElementById('builder-doc-number').value : 'FAC-2026-0001';
    const currency = document.getElementById('builder-doc-currency') ? document.getElementById('builder-doc-currency').value : (biz.currency || 'FCFA');
    const issueDate = document.getElementById('builder-issue-date') ? document.getElementById('builder-issue-date').value : '';
    const dueDate = document.getElementById('builder-due-date') ? document.getElementById('builder-due-date').value : '';
    const status = document.getElementById('builder-doc-status') ? document.getElementById('builder-doc-status').value : 'sent';
    const notes = document.getElementById('builder-notes') ? document.getElementById('builder-notes').value : '';
    const terms = document.getElementById('builder-terms') ? document.getElementById('builder-terms').value : '';
    const paymentMethod = document.getElementById('builder-payment-method') ? document.getElementById('builder-payment-method').value : '';
    
    // Enterprise overwrites
    const bizName = document.getElementById('builder-biz-name') ? document.getElementById('builder-biz-name').value : biz.name;
    const bizAddress = document.getElementById('builder-biz-address') ? document.getElementById('builder-biz-address').value : biz.address;
    const bizPhone = document.getElementById('builder-biz-phone') ? document.getElementById('builder-biz-phone').value : biz.phone;
    const bizEmail = document.getElementById('builder-biz-email') ? document.getElementById('builder-biz-email').value : biz.email;

    // Client overwrites
    const clientId = document.getElementById('builder-doc-client-select') ? document.getElementById('builder-doc-client-select').value : '';
    const client = this.state.clients.find(c => c.id === clientId) || { name: 'Client Destinataire' };
    
    const clientAddress = document.getElementById('builder-client-address') && document.getElementById('builder-client-address').value 
      ? document.getElementById('builder-client-address').value 
      : (client.address || '');
    const clientPhone = document.getElementById('builder-client-phone') && document.getElementById('builder-client-phone').value 
      ? document.getElementById('builder-client-phone').value 
      : (client.phone || '');

    // 1. HEADER
    const logoEl = document.getElementById('paper-logo-display');
    const logoText = document.getElementById('paper-logo-text');
    if (biz.logoUrl) {
      if(logoEl) {
        logoEl.src = biz.logoUrl;
        logoEl.style.display = 'block';
        logoEl.style.maxHeight = (biz.logoSize || 100) + 'px';
      }
      if(logoText) logoText.style.display = 'none';
      
      const headerRight = document.querySelector('#live-paper-preview-container div[style*="text-align: right"]');
      if (headerRight) {
        const pos = biz.logoPosition || 'right';
        if (pos === 'left') headerRight.style.textAlign = 'left';
        else if (pos === 'center') headerRight.style.textAlign = 'center';
        else headerRight.style.textAlign = 'right';
      }
    } else {
      if(logoEl) logoEl.style.display = 'none';
      if(logoText) {
        logoText.style.display = 'block';
        logoText.textContent = bizName ? bizName.substring(0, 8) : 'KIVO';
      }
    }

    const bizNameEl = document.getElementById('paper-biz-name');
    if (bizNameEl) bizNameEl.textContent = bizName || this.getBusinessName();

    const bizAddrEl = document.getElementById('paper-biz-address');
    if (bizAddrEl) bizAddrEl.textContent = bizAddress || "";
    
    const bizPhoneEl = document.getElementById('paper-biz-phone');
    if (bizPhoneEl) bizPhoneEl.textContent = bizPhone || "";
    
    const bizEmailEl = document.getElementById('paper-biz-email');
    if (bizEmailEl) bizEmailEl.textContent = bizEmail || "";

    const paperDocTypeEl = document.getElementById('paper-doc-type');
    if (paperDocTypeEl) paperDocTypeEl.textContent = docType === 'quote' ? 'DEVIS' : 'FACTURE';

    const paperDocNumEl = document.getElementById('paper-doc-number');
    if (paperDocNumEl) paperDocNumEl.textContent = docNum;

    const paperIssueEl = document.getElementById('paper-date-issue');
    if (paperIssueEl) paperIssueEl.textContent = issueDate || '--/--/----';

    const paperDueEl = document.getElementById('paper-date-due');
    if (paperDueEl) paperDueEl.textContent = dueDate || '--/--/----';

    // 2. CLIENT
    const clientNameEl = document.getElementById('paper-client-name');
    if (clientNameEl) clientNameEl.textContent = client.name || "Client Destinataire";
    
    const clientAddrEl = document.getElementById('paper-client-address');
    if (clientAddrEl) clientAddrEl.textContent = clientAddress;
    
    const clientPhoneEl = document.getElementById('paper-client-phone');
    if (clientPhoneEl) clientPhoneEl.textContent = clientPhone;

    // 3. TABLE ITEMS
    const paperItemsTbody = document.getElementById('paper-items-tbody');
    if (paperItemsTbody) {
      const rows = [];
      let subtotal = 0;
      let totalTax = 0;

      document.querySelectorAll('#builder-items-tbody .builder-item-card, #builder-items-tbody tr').forEach(tr => {
        const nameInput = tr.querySelector('.item-name');
        const qtyInput = tr.querySelector('.item-qty');
        const priceInput = tr.querySelector('.item-price');
        const taxSelect = tr.querySelector('.item-tax');

        const name = nameInput ? nameInput.value : '';
        const qty = parseFloat(qtyInput ? qtyInput.value : 1) || 1;
        const price = parseFloat(priceInput ? priceInput.value : 0) || 0;
        const taxRate = parseFloat(taxSelect ? taxSelect.value : 0) || 0;
        
        const totalHT = qty * price;
        const taxAmount = totalHT * (taxRate / 100);

        // Always push even if name is blank — so freshly-added rows appear immediately
        subtotal += totalHT;
        totalTax += taxAmount;
        rows.push(`
          <tr>
            <td style="padding: 0.75rem 0; font-size: 0.85rem; color: #475569; border-bottom: 1px solid #E2E8F0;">${name || 'Nouvelle prestation'}</td>
            <td style="text-align: center; padding: 0.75rem 0; font-size: 0.85rem; color: #475569; border-bottom: 1px solid #E2E8F0;">${qty}</td>
            <td style="text-align: right; padding: 0.75rem 0; font-size: 0.85rem; color: #475569; border-bottom: 1px solid #E2E8F0;">${price.toLocaleString('fr-FR')} ${currency}</td>
            <td style="text-align: center; padding: 0.75rem 0; font-size: 0.85rem; color: #475569; border-bottom: 1px solid #E2E8F0;">${taxRate}%</td>
            <td style="text-align: right; padding: 0.75rem 0; font-size: 0.85rem; color: #0F172A; font-weight: 600; border-bottom: 1px solid #E2E8F0;">${totalHT.toLocaleString('fr-FR')} ${currency}</td>
          </tr>
        `);
      });

      if (rows.length === 0) {
        paperItemsTbody.innerHTML = `<tr><td colspan="5" style="color: var(--text-muted); text-align: center; padding: 1rem;">Saisissez au moins un article...</td></tr>`;
      } else {
        paperItemsTbody.innerHTML = rows.join('');
      }

      const grandTotal = Math.max(0, subtotal + totalTax);

      const subtotalEl = document.getElementById('paper-subtotal');
      if (subtotalEl) subtotalEl.textContent = subtotal.toLocaleString('fr-FR') + ' ' + currency;
      
      const taxAmtEl = document.getElementById('paper-tax-amount');
      if (taxAmtEl) taxAmtEl.textContent = totalTax.toLocaleString('fr-FR') + ' ' + currency;
      
      const totalEl = document.getElementById('paper-grand-total');
      if (totalEl) totalEl.textContent = grandTotal.toLocaleString('fr-FR') + ' ' + currency;
    }

    // 4. BOTTOM NOTES & TERMS
    const methodEl = document.getElementById('paper-payment-method');
    if (methodEl) methodEl.textContent = paymentMethod || "";
    
    const termsEl = document.getElementById('paper-terms-text');
    if (termsEl) termsEl.textContent = terms || "";
    
    const notesEl = document.getElementById('paper-notes-text');
    if (notesEl) {
      if (notes) {
        notesEl.style.display = 'block';
        notesEl.textContent = notes;
      } else {
        notesEl.style.display = 'none';
      }
    }

    // Stamp watermark
    const watermarkEl = document.getElementById('paper-watermark-stamp');
    if (watermarkEl) {
      if (status === 'paid') {
        watermarkEl.style.display = 'block';
        watermarkEl.textContent = 'PAYÉE';
        watermarkEl.style.color = '#10B981';
        watermarkEl.style.borderColor = '#10B981';
      } else if (status === 'refunded') {
        watermarkEl.style.display = 'block';
        watermarkEl.textContent = 'REMBOURSÉE';
        watermarkEl.style.color = '#EF4444';
        watermarkEl.style.borderColor = '#EF4444';
      } else {
        watermarkEl.style.display = 'none';
      }
    }

    // Update visuals if template is selected (if functionality exists)
    if (typeof this.updateDocumentPreviewVisuals === 'function') {
      try {
        this.updateDocumentPreviewVisuals();
      } catch(e) {}
    }

    this.triggerBuilderAutoSave();
  },

  /**
   * Retourne la configuration des moyens de paiement saisis ou sélectionnés dans le builder
   */
  getPaymentConfigFromBuilder: function () {
    const selected = this.getSelectedPaymentMethodsFromBuilder();
    const has = (id) => selected.includes(id);

    const getV = (id) => (document.getElementById(id)?.value || '').trim();

    const bankChecked = has('bank');
    const momoChecked = has('momo');
    const cashChecked = has('cash');
    const checkChecked = has('check');
    const cardChecked = has('card');

    const rawBName = getV('builder-pm-bank-name');
    const rawBHolder = getV('builder-pm-bank-holder');
    const biz = (this.state && this.state.business) || {};
    const isFakeName = rawBName && (rawBName === biz.owner || rawBName === biz.name || rawBName === rawBHolder);

    return {
      bank: bankChecked ? {
        bankName: isFakeName ? '' : rawBName,
        accountHolder: isFakeName ? rawBName : rawBHolder,
        accountNumber: getV('builder-pm-bank-iban'),
        iban: getV('builder-pm-bank-iban'),
        swift: getV('builder-pm-bank-bic')
      } : null,
      momo: momoChecked ? {
        accounts: [{
          operator: getV('builder-pm-momo-op') || 'Wave',
          holder: getV('builder-pm-momo-holder'),
          phone: getV('builder-pm-momo-phone')
        }]
      } : null,
      cash: cashChecked ? {
        notice: 'Paiement en espèces à la livraison ou au comptoir'
      } : null,
      check: checkChecked ? {
        payableTo: getV('builder-pm-check-payable'),
        address: getV('builder-pm-check-address')
      } : null,
      card: cardChecked ? {
        provider: getV('builder-pm-card-provider') || 'Stripe',
        paymentUrl: getV('builder-pm-card-link'),
        notice: 'Paiement sécurisé par carte bancaire en ligne'
      } : null
    };
  },

  /**
   * Retourne la configuration complète des moyens de paiement actifs
   */
  getPaymentConfig: function () {
    const container = document.getElementById('builder-pm-checkboxes-container');
    if (container && container.children.length > 0) {
      return this.getPaymentConfigFromBuilder();
    }

    const biz = (this.state && this.state.business) || {};
    const bDetails = biz.bankDetails || {};
    const rawBkName = (bDetails.bankName || '').trim();
    const rawBkHolder = (bDetails.accountName || biz.name || biz.owner || '').trim();
    const isFakeBk = rawBkName && (rawBkName === biz.owner || rawBkName === biz.name || rawBkName === rawBkHolder);

    return {
      bank: (bDetails.active || bDetails.bankName || bDetails.iban || bDetails.accountNumber) ? {
        bankName: isFakeBk ? '' : rawBkName,
        accountHolder: isFakeBk ? rawBkName : rawBkHolder,
        accountNumber: bDetails.accountNumber || '',
        iban: bDetails.iban || '',
        swift: bDetails.bic || ''
      } : null,
      momo: (bDetails.mobileMoney && (bDetails.mobileMoney.active || bDetails.mobileMoney.phone)) ? {
        accounts: [{
          operator: bDetails.mobileMoney.operator || 'Wave',
          phone: bDetails.mobileMoney.phone || bDetails.mobileMoney.wave || bDetails.mobileMoney.orangeMoney || bDetails.mobileMoney.mtn || '',
          holder: bDetails.mobileMoney.holder || biz.owner || ''
        }]
      } : null,
      cash: (bDetails.cash && bDetails.cash.active) ? {
        notice: bDetails.cash.notice || 'Paiement en espèces à la livraison ou au comptoir'
      } : null,
      check: (bDetails.check && (bDetails.check.active || bDetails.check.payable)) ? {
        payableTo: bDetails.check.payable || biz.name || '',
        address: bDetails.check.address || biz.address || ''
      } : null,
      card: (bDetails.card && (bDetails.card.active || bDetails.card.paymentLink)) ? {
        provider: bDetails.card.provider || 'Stripe',
        paymentUrl: bDetails.card.paymentLink || '',
        notice: bDetails.card.notice || ''
      } : null
    };
  },

  /**
   * Retourne la liste des IDs des moyens de paiement cochés dans le builder
   */
  getSelectedPaymentMethodsFromBuilder: function () {
    const checkboxes = document.querySelectorAll('#builder-pm-checkboxes-container input[type="checkbox"][name="builder_pm"]:checked');
    if (!checkboxes || checkboxes.length === 0) return [];
    return Array.from(checkboxes).map(cb => cb.value);
  },

  /**
   * Rendu de la section "Modalités de paiement acceptées" dans le constructeur de facture
   * @param {Array<string>} [initialSelected] - Liste des IDs sélectionnés ou null pour tous par défaut
   * @param {Object} [savedConfig] - Configuration de paiement spécifique au document
   */
  renderBuilderPaymentMethodsSelection: function (initialSelected, savedConfig) {
    const container = document.getElementById('builder-pm-checkboxes-container');
    const alertBox = document.getElementById('builder-pm-no-methods-alert');
    if (!container) return;

    if (alertBox) alertBox.style.display = 'none';

    const biz = (this.state && this.state.business) || {};
    const bDetails = biz.bankDetails || {};
    const cfg = savedConfig || {};

    // Données par défaut pour les sous-champs
    const bankVal = {
      name: cfg.bank?.bankName || bDetails.bankName || '',
      holder: cfg.bank?.accountHolder || bDetails.accountName || biz.name || biz.owner || '',
      iban: cfg.bank?.iban || cfg.bank?.accountNumber || bDetails.iban || bDetails.accountNumber || '',
      bic: cfg.bank?.swift || bDetails.bic || ''
    };

    const momoVal = {
      op: cfg.momo?.accounts?.[0]?.operator || bDetails.mobileMoney?.operator || 'Wave',
      holder: cfg.momo?.accounts?.[0]?.holder || bDetails.mobileMoney?.holder || biz.name || biz.owner || '',
      phone: cfg.momo?.accounts?.[0]?.phone || bDetails.mobileMoney?.phone || bDetails.mobileMoney?.wave || bDetails.mobileMoney?.orangeMoney || '+242 '
    };

    const checkVal = {
      payable: cfg.check?.payableTo || bDetails.check?.payable || biz.name || biz.owner || '',
      address: cfg.check?.address || bDetails.check?.address || biz.address || ''
    };

    const cardVal = {
      provider: cfg.card?.provider || bDetails.card?.provider || 'Stripe',
      link: cfg.card?.paymentUrl || bDetails.card?.paymentLink || ''
    };

    // Déterminer la sélection : si initialSelected est fourni, l'utiliser ; sinon par défaut aucun moyen n'est forcé (A2)
    const isSelected = (id) => {
      if (Array.isArray(initialSelected)) {
        return initialSelected.includes(id);
      }
      if (id === 'bank') return !!(bDetails.active && (bDetails.bankName || bDetails.iban || bDetails.accountNumber));
      if (id === 'momo') return !!(bDetails.mobileMoney && bDetails.mobileMoney.active);
      if (id === 'cash') return !!(bDetails.cash && bDetails.cash.active);
      if (id === 'check') return !!(bDetails.check && bDetails.check.active);
      if (id === 'card') return !!(bDetails.card && bDetails.card.active);
      return false;
    };

    const bankChecked = isSelected('bank');
    const momoChecked = isSelected('momo');
    const cashChecked = isSelected('cash');
    const checkChecked = isSelected('check');
    const cardChecked = isSelected('card');

    const isBankCfg = !!(bDetails.active || bDetails.bankName || bDetails.iban || bDetails.accountNumber);
    const isMomoCfg = !!(bDetails.mobileMoney && (bDetails.mobileMoney.active || bDetails.mobileMoney.phone));
    const isCashCfg = !!(bDetails.cash && bDetails.cash.active);
    const isCheckCfg = !!(bDetails.check && (bDetails.check.active || bDetails.check.payable));
    const isCardCfg = !!(bDetails.card && (bDetails.card.active || bDetails.card.paymentLink));
    const cfgBadge = '<span style="margin-left:auto;font-size:0.7rem;font-weight:600;padding:2px 8px;border-radius:999px;background:#ECFDF5;color:#047857;">Configuré</span>';

    container.innerHTML = `
      <!-- 1. Virement bancaire -->
      <div class="builder-pm-card-item" style="border:1px solid #E2E8F0; border-radius:10px; padding:0.75rem 1rem; background:#FFFFFF; transition:all 0.2s ease;">
        <label style="display:flex; align-items:center; gap:0.65rem; font-weight:700; font-size:0.9rem; cursor:pointer; color:#1E293B; margin:0;">
          <input type="checkbox" name="builder_pm" value="bank" ${bankChecked ? 'checked' : ''} onchange="KivoApp.onBuilderPaymentMethodChange()" style="width:17px; height:17px; accent-color:#2563EB; cursor:pointer;">
          <span>Virement bancaire</span>${isBankCfg ? cfgBadge : ''}
        </label>
        <div id="builder-pm-details-bank" style="margin-top:0.75rem; padding-top:0.75rem; border-top:1px dashed #E2E8F0; display:${bankChecked ? 'block' : 'none'}; transition:all 0.2s ease;">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.65rem;">
            <div>
              <label style="display:block; font-size:0.75rem; font-weight:600; color:#475569; margin-bottom:0.25rem;">Nom de la banque</label>
              <input type="text" id="builder-pm-bank-name" value="${bankVal.name}" placeholder="Ex: Société Générale, BGFI, BCI..." oninput="KivoApp.onBuilderPaymentMethodChange()" style="width:100%; height:38px; padding:0 0.65rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.84rem; outline:none; box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block; font-size:0.75rem; font-weight:600; color:#475569; margin-bottom:0.25rem;">Nom du titulaire / Bénéficiaire</label>
              <input type="text" id="builder-pm-bank-holder" value="${bankVal.holder}" placeholder="Ex: KIVO SAS ou Jean Dupont" oninput="KivoApp.onBuilderPaymentMethodChange()" style="width:100%; height:38px; padding:0 0.65rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.84rem; outline:none; box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block; font-size:0.75rem; font-weight:600; color:#475569; margin-bottom:0.25rem;">Numéro de compte / IBAN</label>
              <input type="text" id="builder-pm-bank-iban" value="${bankVal.iban}" placeholder="FR76 ... ou N° de compte" oninput="KivoApp.onBuilderPaymentMethodChange()" style="width:100%; height:38px; padding:0 0.65rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.84rem; outline:none; box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block; font-size:0.75rem; font-weight:600; color:#475569; margin-bottom:0.25rem;">Code SWIFT / BIC <span style="font-weight:400; color:#94A3B8;">(Optionnel)</span></label>
              <input type="text" id="builder-pm-bank-bic" value="${bankVal.bic}" placeholder="BNPAFRPP" oninput="KivoApp.onBuilderPaymentMethodChange()" style="width:100%; height:38px; padding:0 0.65rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.84rem; outline:none; box-sizing:border-box;">
            </div>
          </div>
        </div>
      </div>

      <!-- 2. Mobile Money -->
      <div class="builder-pm-card-item" style="border:1px solid #E2E8F0; border-radius:10px; padding:0.75rem 1rem; background:#FFFFFF; transition:all 0.2s ease;">
        <label style="display:flex; align-items:center; gap:0.65rem; font-weight:700; font-size:0.9rem; cursor:pointer; color:#1E293B; margin:0;">
          <input type="checkbox" name="builder_pm" value="momo" ${momoChecked ? 'checked' : ''} onchange="KivoApp.onBuilderPaymentMethodChange()" style="width:17px; height:17px; accent-color:#2563EB; cursor:pointer;">
          <span>Mobile Money</span>${isMomoCfg ? cfgBadge : ''}
        </label>
        <div id="builder-pm-details-momo" style="margin-top:0.75rem; padding-top:0.75rem; border-top:1px dashed #E2E8F0; display:${momoChecked ? 'block' : 'none'}; transition:all 0.2s ease;">
          <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:0.65rem;">
            <div>
              <label style="display:block; font-size:0.75rem; font-weight:600; color:#475569; margin-bottom:0.25rem;">Opérateur</label>
              <select id="builder-pm-momo-op" onchange="KivoApp.onBuilderPaymentMethodChange()" style="width:100%; height:38px; padding:0 0.5rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.84rem; outline:none; background:#FFF; box-sizing:border-box;">
                <option value="Airtel Money" ${momoVal.op === 'Airtel Money' ? 'selected' : ''}>Airtel Money</option>
                <option value="MTN MoMo" ${momoVal.op === 'MTN MoMo' ? 'selected' : ''}>MTN MoMo</option>
                <option value="Moov Money" ${momoVal.op === 'Moov Money' ? 'selected' : ''}>Moov Money</option>
                <option value="Orange Money" ${momoVal.op === 'Orange Money' ? 'selected' : ''}>Orange Money</option>
                <option value="Wave" ${momoVal.op === 'Wave' ? 'selected' : ''}>Wave</option>
              </select>
            </div>
            <div>
              <label style="display:block; font-size:0.75rem; font-weight:600; color:#475569; margin-bottom:0.25rem;">Nom du titulaire</label>
              <input type="text" id="builder-pm-momo-holder" value="${momoVal.holder}" placeholder="Nom du titulaire du numéro" oninput="KivoApp.onBuilderPaymentMethodChange()" style="width:100%; height:38px; padding:0 0.65rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.84rem; outline:none; box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block; font-size:0.75rem; font-weight:600; color:#475569; margin-bottom:0.25rem;">Numéro de téléphone</label>
              <input type="text" id="builder-pm-momo-phone" value="${momoVal.phone}" placeholder="+242 06 123 45 67" oninput="KivoApp.onBuilderPaymentMethodChange()" style="width:100%; height:38px; padding:0 0.65rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.84rem; outline:none; box-sizing:border-box;">
            </div>
          </div>
        </div>
      </div>

      <!-- 3. Espèces -->
      <div class="builder-pm-card-item" style="border:1px solid #E2E8F0; border-radius:10px; padding:0.75rem 1rem; background:#FFFFFF; transition:all 0.2s ease;">
        <label style="display:flex; align-items:center; gap:0.65rem; font-weight:700; font-size:0.9rem; cursor:pointer; color:#1E293B; margin:0;">
          <input type="checkbox" name="builder_pm" value="cash" ${cashChecked ? 'checked' : ''} onchange="KivoApp.onBuilderPaymentMethodChange()" style="width:17px; height:17px; accent-color:#2563EB; cursor:pointer;">
          <span>Espèces (Cash)</span>${isCashCfg ? cfgBadge : ''}
        </label>
        <div id="builder-pm-details-cash" style="margin-top:0.5rem; padding-top:0.5rem; border-top:1px dashed #E2E8F0; display:${cashChecked ? 'block' : 'none'}; font-size:0.8rem; color:#64748B; font-style:italic;">
          Ce mode sera mentionné comme « Paiement en espèces à la livraison ou au comptoir » sur vos documents.
        </div>
      </div>

      <!-- 4. Chèque -->
      <div class="builder-pm-card-item" style="border:1px solid #E2E8F0; border-radius:10px; padding:0.75rem 1rem; background:#FFFFFF; transition:all 0.2s ease;">
        <label style="display:flex; align-items:center; gap:0.65rem; font-weight:700; font-size:0.9rem; cursor:pointer; color:#1E293B; margin:0;">
          <input type="checkbox" name="builder_pm" value="check" ${checkChecked ? 'checked' : ''} onchange="KivoApp.onBuilderPaymentMethodChange()" style="width:17px; height:17px; accent-color:#2563EB; cursor:pointer;">
          <span>Chèque</span>${isCheckCfg ? cfgBadge : ''}
        </label>
        <div id="builder-pm-details-check" style="margin-top:0.75rem; padding-top:0.75rem; border-top:1px dashed #E2E8F0; display:${checkChecked ? 'block' : 'none'}; transition:all 0.2s ease;">
          <div style="display:flex; flex-direction:column; gap:0.65rem;">
            <div>
              <label style="display:block; font-size:0.75rem; font-weight:600; color:#475569; margin-bottom:0.25rem;">Nom du bénéficiaire <span style="font-weight:400; color:#94A3B8;">(à l'ordre de qui libeller le chèque)</span></label>
              <input type="text" id="builder-pm-check-payable" value="${checkVal.payable}" placeholder="Ex: KIVO MATIQUE SAS" oninput="KivoApp.onBuilderPaymentMethodChange()" style="width:100%; height:38px; padding:0 0.65rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.84rem; outline:none; box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block; font-size:0.75rem; font-weight:600; color:#475569; margin-bottom:0.25rem;">Adresse d'envoi du chèque <span style="font-weight:400; color:#94A3B8;">(Optionnel)</span></label>
              <textarea id="builder-pm-check-address" rows="2" placeholder="Adresse postale où faire parvenir le règlement..." oninput="KivoApp.onBuilderPaymentMethodChange()" style="width:100%; padding:0.45rem 0.65rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.84rem; outline:none; box-sizing:border-box; resize:vertical; font-family:inherit;">${checkVal.address}</textarea>
            </div>
          </div>
        </div>
      </div>

      <!-- 5. Carte bancaire / En ligne -->
      <div class="builder-pm-card-item" style="border:1px solid #E2E8F0; border-radius:10px; padding:0.75rem 1rem; background:#FFFFFF; transition:all 0.2s ease;">
        <label style="display:flex; align-items:center; gap:0.65rem; font-weight:700; font-size:0.9rem; cursor:pointer; color:#1E293B; margin:0;">
          <input type="checkbox" name="builder_pm" value="card" ${cardChecked ? 'checked' : ''} onchange="KivoApp.onBuilderPaymentMethodChange()" style="width:17px; height:17px; accent-color:#2563EB; cursor:pointer;">
          <span>Carte bancaire / Paiement en ligne</span>${isCardCfg ? cfgBadge : ''}
        </label>
        <div id="builder-pm-details-card" style="margin-top:0.75rem; padding-top:0.75rem; border-top:1px dashed #E2E8F0; display:${cardChecked ? 'block' : 'none'}; transition:all 0.2s ease;">
          <div style="display:grid; grid-template-columns:1fr 2fr; gap:0.65rem;">
            <div>
              <label style="display:block; font-size:0.75rem; font-weight:600; color:#475569; margin-bottom:0.25rem;">Fournisseur</label>
              <select id="builder-pm-card-provider" onchange="KivoApp.onBuilderPaymentMethodChange()" style="width:100%; height:38px; padding:0 0.5rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.84rem; outline:none; background:#FFF; box-sizing:border-box;">
                <option value="Stripe" ${cardVal.provider === 'Stripe' ? 'selected' : ''}>Stripe</option>
                <option value="CinetPay" ${cardVal.provider === 'CinetPay' ? 'selected' : ''}>CinetPay</option>
                <option value="Wave" ${cardVal.provider === 'Wave' ? 'selected' : ''}>Wave</option>
                <option value="Autre" ${cardVal.provider === 'Autre' ? 'selected' : ''}>Autre</option>
              </select>
            </div>
            <div>
              <label style="display:block; font-size:0.75rem; font-weight:600; color:#475569; margin-bottom:0.25rem;">Lien de paiement ou Clé API</label>
              <input type="text" id="builder-pm-card-link" value="${cardVal.link}" placeholder="https://buy.stripe.com/... ou lien de paiement sécurisé" oninput="KivoApp.onBuilderPaymentMethodChange()" style="width:100%; height:38px; padding:0 0.65rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.84rem; outline:none; box-sizing:border-box;">
            </div>
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Déclenché quand une checkbox ou un champ de moyen de paiement change
   */
  onBuilderPaymentMethodChange: function () {
    const methods = ['bank', 'momo', 'cash', 'check', 'card'];
    methods.forEach(id => {
      const cb = document.querySelector(`#builder-pm-checkboxes-container input[name="builder_pm"][value="${id}"]`);
      const details = document.getElementById(`builder-pm-details-${id}`);
      if (details) {
        details.style.display = (cb && cb.checked) ? 'block' : 'none';
      }
    });
    this.updateLiveInvoicePreview();
  },

  /**
   * Ouvre le Bottom Sheet d'actions secondaires Facture sur mobile (< 768px)
   */
  openBuilderMoreActionsSheet: function () {
    const sheet = document.getElementById('builder-more-actions-sheet');
    if (!sheet) return;
    sheet.style.display = 'flex';
    requestAnimationFrame(() => {
      sheet.classList.add('open');
    });
  },

  /**
   * Ferme le Bottom Sheet d'actions secondaires Facture sur mobile
   */
  closeBuilderMoreActionsSheet: function () {
    const sheet = document.getElementById('builder-more-actions-sheet');
    if (!sheet) return;
    sheet.classList.remove('open');
    setTimeout(() => {
      sheet.style.display = 'none';
    }, 250);
  },

  /**
   * Share live document from builder on WhatsApp
   */
  shareCurrentBuilderWhatsApp: function () {
    const existingDocId = document.getElementById('builder-doc-id')?.value;
    const docType = document.getElementById('builder-doc-type')?.value || 'invoice';
    const isQuote = docType === 'quote';
    const warnMsg = isQuote
      ? this._t('toast_doc_cannot_share_draft_quote')
      : this._t('toast_doc_cannot_share_draft');

    // 1. If not saved yet
    if (!existingDocId) {
      this.showToast(warnMsg, "warning");
      return;
    }

    // 2. Check current builder form items & total
    let hasValidItems = false;
    document.querySelectorAll('#builder-items-tbody .builder-item-card, #builder-items-tbody tr').forEach(tr => {
      const name = (tr.querySelector('.item-name')?.value || '').trim();
      const qty = parseFloat(tr.querySelector('.item-qty')?.value) || 0;
      const price = parseFloat(tr.querySelector('.item-price')?.value) || 0;
      if (name && qty > 0 && price > 0) hasValidItems = true;
    });

    const calcTotalEl = document.getElementById('builder-calc-total');
    const totalVal = calcTotalEl ? parseFloat(calcTotalEl.textContent.replace(/[^0-9.-]/g, '')) || 0 : 0;
    const statusVal = document.getElementById('builder-doc-status')?.value || 'draft';

    if (!hasValidItems || totalVal <= 0 || statusVal === 'draft' || statusVal === 'brouillon') {
      this.showToast(warnMsg, "warning");
      return;
    }

    // 3. Check corresponding saved document in state
    const savedDoc = (this.state.documents || []).find(d => String(d.id) === String(existingDocId));
    if (!savedDoc) {
      this.showToast(warnMsg, "warning");
      return;
    }

    const isDocDraft = savedDoc.status === 'draft' || savedDoc.status === 'brouillon';
    const docHasNoItems = !Array.isArray(savedDoc.items) || savedDoc.items.length === 0;
    const docHasZeroTotal = !savedDoc.total || parseFloat(savedDoc.total) <= 0;

    if (isDocDraft || docHasNoItems || docHasZeroTotal) {
      this.showToast(warnMsg, "warning");
      return;
    }

    // 4. Delegate to unified shareOnWhatsApp
    this.shareOnWhatsApp(existingDocId);
  },

  // ─────────────────────────────────────────────────────────────
  // AUTO-SAVE DRAFT SYSTEM (Debounce 6s, reprise et suppression)
  // ─────────────────────────────────────────────────────────────

  _draftTimer: null,
  _isDraftFinalizing: false,
  _currentDraftDocId: null,

  getDraftStorageKey: function () {
    const userId = (window.KivoAuth && window.KivoAuth.user && window.KivoAuth.user.id) || 'guest';
    return `kivo_builder_draft_${userId}`;
  },

  triggerBuilderAutoSave: function () {
    if (this.activeView !== 'document-builder' || this._isDraftFinalizing) return;

    const indicator = document.getElementById('builder-draft-indicator');
    if (!this.canUse('autosave')) {
      if (this._draftTimer) {
        clearTimeout(this._draftTimer);
        this._draftTimer = null;
      }
      if (indicator) indicator.style.display = 'none';
      return;
    }

    // Critère : un client sélectionné/saisi OU au moins un article avec désignation
    const clientSelect = document.getElementById('builder-doc-client-select');
    const clientId = clientSelect ? clientSelect.value : '';
    const customClientName = (document.getElementById('builder-client-name')?.value || '').trim();

    let hasNamedItem = false;
    document.querySelectorAll('#builder-items-tbody .builder-item-card, #builder-items-tbody tr').forEach(tr => {
      const name = (tr.querySelector('.item-name')?.value || '').trim();
      if (name) hasNamedItem = true;
    });

    const isEligible = Boolean(clientId || customClientName || hasNamedItem);
    const dot = document.getElementById('builder-draft-dot');
    const text = document.getElementById('builder-draft-text');

    if (!isEligible) {
      if (indicator) indicator.style.display = 'none';
      return;
    }

    if (indicator) {
      indicator.style.display = 'inline-flex';
      if (dot) dot.style.background = '#F59E0B'; // Ambre : modifications en cours
      if (text) text.textContent = 'Enregistrement automatique...';
    }

    if (this._draftTimer) clearTimeout(this._draftTimer);
    this._draftTimer = setTimeout(() => {
      this.executeBuilderDraftSave();
    }, 1500); // Sauvegarde fluide après 1,5s
  },

  executeBuilderDraftSave: async function (isSync = false, opts = {}) {
    if (this._isDraftFinalizing || !this.canUse('autosave')) return false;
    if (!isSync && this.activeView !== 'document-builder') return false;

    const forceDraft = !!(opts && opts.forceDraft);
    const getVal = id => (document.getElementById(id) ? document.getElementById(id).value : '');
    let docId = getVal('builder-doc-id') || this._currentDraftDocId || ('draft_' + Date.now());
    this._currentDraftDocId = docId;

    const clientId = getVal('builder-doc-client-select');
    const clientObj = this.state.clients.find(c => c.id === clientId) || {
      id: clientId || 'cli_anon',
      name: getVal('builder-client-name') || 'Client sans nom',
      email: getVal('builder-client-email') || '',
      phone: getVal('builder-client-phone') || '',
      address: getVal('builder-client-address') || ''
    };

    let existingDraftDoc = (this.state.documents || []).find(d => d && d.id === docId) || null;
    const isFinalizedInState = !!(existingDraftDoc && existingDraftDoc.status && !['draft', 'brouillon'].includes(String(existingDraftDoc.status).toLowerCase().trim()));
    const isReopenedByUser = !this._isBuilderLocked && (getVal('builder-doc-status') || '').toLowerCase().trim() === 'draft';

    // Si une facture déjà finalisée (Envoyée/Payée/Consultée) est ouverte et que l'utilisateur clique "Brouillon":
    // - s'il ne l'a pas encore rouverte pour écrasement, on crée un nouveau brouillon autonome (pour préserver la facture d'origine) ;
    // - s'il l'a explicitement rouverte ("Rouvrir pour modifier"), on la repasse en Brouillon.
    if (isFinalizedInState) {
      if (!forceDraft) return false;
      if (!isReopenedByUser) {
        const docType = getVal('builder-doc-type') || 'invoice';
        const newDraftId = this.generateUUID();
        const newDraftNum = this.generateDocumentNumber(docType);
        docId = newDraftId;
        this._currentDraftDocId = newDraftId;
        this._cloudDraftId = newDraftId;
        const idInput = document.getElementById('builder-doc-id');
        if (idInput) idInput.value = newDraftId;
        const numInput = document.getElementById('builder-doc-number');
        if (numInput) numInput.value = newDraftNum;
        this.setBuilderLockState(false);
        existingDraftDoc = null;
      }
    }
    const showVatDraft = document.getElementById('builder-toggle-vat') ? document.getElementById('builder-toggle-vat').checked : true;
    const items = [];
    let subtotal = 0;
    let totalTaxAmount = 0;
    document.querySelectorAll('#builder-items-tbody .builder-item-card, #builder-items-tbody tr').forEach(tr => {
      const name = (tr.querySelector('.item-name')?.value || '').trim();
      const qty = parseFloat(tr.querySelector('.item-qty')?.value) || 1;
      const price = parseFloat(tr.querySelector('.item-price')?.value) || 0;
      const unit = (tr.querySelector('.item-unit')?.value || '').trim();
      const taxRate = showVatDraft ? (parseFloat(tr.querySelector('.item-tax')?.value) || 0) : 0;
      let rowDiscount = parseFloat(tr.querySelector('.item-discount')?.value) || 0;
      if (!isFinite(rowDiscount) || rowDiscount < 0 || rowDiscount > 100) rowDiscount = 0;
      let totalHT = qty * price;
      if (rowDiscount > 0) {
        totalHT = Math.max(0, totalHT - (totalHT * (rowDiscount / 100)));
      }
      const taxAmount = showVatDraft ? totalHT * (taxRate / 100) : 0;
      if (name || price > 0) {
        items.push({ name, quantity: qty, unit, price, taxRate, discount: rowDiscount, total: totalHT + taxAmount, totalHT });
        subtotal += totalHT;
        totalTaxAmount += taxAmount;
      }
    });

    const existingDoc = existingDraftDoc;
    // Un brouillon enregistré automatiquement DOIT toujours apparaître avec le statut 'draft' (Brouillon)
    // dans Facturations (et non 'sent'). Il ne passe à 'sent'/'paid' qu'au clic final sur "Enregistrer".
    const resolvedStatus = 'draft';

    // Remise globale (même calcul que recalculateBuilderTotals / saveDocumentFromBuilder)
    const draftShowDiscount = document.getElementById('builder-toggle-discount') ? document.getElementById('builder-toggle-discount').checked : false;
    const draftDiscountVal = parseFloat(getVal('builder-discount-value')) || 0;
    const draftDiscountType = getVal('builder-discount-type') || 'percent';
    let draftGlobalDiscount = 0;
    if (draftShowDiscount && draftDiscountVal > 0) {
      draftGlobalDiscount = (draftDiscountType === 'percent')
        ? subtotal * (draftDiscountVal / 100)
        : draftDiscountVal;
      draftGlobalDiscount = Math.min(Math.max(0, draftGlobalDiscount), subtotal);
    }

    const draftShowDeposit = document.getElementById('builder-toggle-deposit') ? document.getElementById('builder-toggle-deposit').checked : false;
    const draftDepositAmount = draftShowDeposit ? (parseFloat(getVal('builder-deposit-amount')) || 0) : 0;

    const grandDraftTotal = Math.max(0, subtotal - draftGlobalDiscount + (showVatDraft ? totalTaxAmount : 0));
    const resolvedAmountPaid = (resolvedStatus === 'paid')
      ? grandDraftTotal
      : (draftShowDeposit && draftDepositAmount > 0 ? Math.min(draftDepositAmount, grandDraftTotal) : 0);

    // Capture logo URL from the builder preview (in-session custom upload or business profile)
    const _draftLogoEl = document.getElementById('builder-logo-preview-img');
    const _draftLogoBox = document.getElementById('builder-logo-preview-box');
    const _draftLogoUrl = (
      this.builderCustomLogoUrl ||
      (_draftLogoEl && _draftLogoEl.src && _draftLogoBox && _draftLogoBox.style.display !== 'none' && !_draftLogoEl.src.endsWith('/') ? _draftLogoEl.src : '') ||
      (this.state.business && this.state.business.logoUrl) ||
      ''
    );

    const draftData = {
      id: docId,
      number: getVal('builder-doc-number') || 'BROUILLON',
      type: getVal('builder-doc-type') || 'invoice',
      status: resolvedStatus,
      currency: getVal('builder-doc-currency') || 'FCFA',
      visualTemplate: getVal('builder-visual-template') || 'minimalist',
      primaryColor: (document.getElementById('builder-color-primary') || {}).value || (this.state.business && this.state.business.primaryColor) || '#4F46E5',
      secondaryColor: (document.getElementById('builder-color-secondary') || {}).value || (this.state.business && this.state.business.secondaryColor) || '#64748B',
      bgColor: (document.getElementById('builder-color-bg') || {}).value || (this.state.business && this.state.business.docBgColor) || '#FFFFFF',
      logoUrl: _draftLogoUrl,
      clientId: clientId,
      clientName: clientObj.name,
      clientEmail: clientObj.email,
      clientPhone: clientObj.phone,
      clientAddress: clientObj.address,
      issueDate: getVal('builder-issue-date') || '',
      dueDate: getVal('builder-due-date') || '',
      clientType: clientObj.clientType || (existingDoc && existingDoc.clientType) || (existingDoc && existingDoc.client_type) || 'B2C',
      clientTaxId: getVal('builder-client-taxid') || clientObj.taxId || '',
      docTitleText: getVal('builder-doc-title-text') || '',
      subject: getVal('builder-doc-subject') || '',
      showSubject: document.getElementById('builder-toggle-subject') ? document.getElementById('builder-toggle-subject').checked : true,
      showLogo: document.getElementById('builder-toggle-logo') ? document.getElementById('builder-toggle-logo').checked : true,
      logoSize: parseInt(getVal('builder-logo-size'), 10) || 70,
      logoPosition: getVal('builder-logo-position') || 'right',
      issuerName: getVal('builder-biz-name') || '',
      issuerAddress: getVal('builder-biz-address') || '',
      issuerPhone: getVal('builder-biz-phone') || '',
      issuerEmail: getVal('builder-biz-email') || '',
      issuerLegal: getVal('builder-biz-legal') || '',
      columnLabels: {
        desc: (getVal('builder-col-desc') || '').trim() || 'Description',
        qty: (getVal('builder-col-qty') || '').trim() || 'Quantité',
        unit: (getVal('builder-col-unit') || '').trim() || 'Unité',
        price: (getVal('builder-col-price') || '').trim() || 'Prix Unitaire',
        tax: (getVal('builder-col-tax') || '').trim() || 'TVA',
        discount: (getVal('builder-col-discount') || '').trim() || 'Remise',
        total: (getVal('builder-col-total') || '').trim() || 'Total HT'
      },
      labels: {
        subtotal: (getVal('builder-lbl-subtotal') || '').trim() || 'Sous-total HT',
        tax: (getVal('builder-lbl-tax') || '').trim() || 'TVA',
        total: (getVal('builder-lbl-total') || '').trim() || 'Total TTC',
        deposit: (getVal('builder-lbl-deposit') || '').trim() || 'Acompte déjà versé',
        balance: (getVal('builder-lbl-balance') || '').trim() || 'Solde net à payer'
      },
      items: items,
      subtotal: subtotal,
      discount: draftGlobalDiscount,
      showDiscount: draftShowDiscount,
      discountVal: draftDiscountVal,
      discountType: draftDiscountType,
      showVat: showVatDraft,
      taxRate: 0,
      tax: showVatDraft ? totalTaxAmount : 0,
      total: grandDraftTotal,
      showDeposit: draftShowDeposit,
      depositAmount: draftDepositAmount,
      amountPaid: resolvedAmountPaid,
      notes: getVal('builder-notes') || '',
      showNotes: document.getElementById('builder-toggle-notes') ? document.getElementById('builder-toggle-notes').checked : true,
      terms: getVal('builder-terms') || '',
      paymentMethod: getVal('builder-payment-method') || '',
      showPaymentMethods: document.getElementById('builder-toggle-payment-methods') ? document.getElementById('builder-toggle-payment-methods').checked : true,
      paymentDetails: getVal('builder-payment-details') || '',
      selectedPaymentMethods: (typeof this.getSelectedPaymentMethodsFromBuilder === 'function') ? this.getSelectedPaymentMethodsFromBuilder() : [],
      paymentConfig: (typeof this.getPaymentConfig === 'function') ? this.getPaymentConfig() : null,
      thankYouText: getVal('builder-thankyou') || 'Merci pour votre confiance !',
      showThankYou: document.getElementById('builder-toggle-thankyou') ? document.getElementById('builder-toggle-thankyou').checked : true,
      legalNoticesText: getVal('builder-legal-notices') || '',
      showLegalNotices: document.getElementById('builder-toggle-legal') ? document.getElementById('builder-toggle-legal').checked : true,
      toggleNotes: document.getElementById('builder-toggle-notes') ? document.getElementById('builder-toggle-notes').checked : true,
      toggleThankyou: document.getElementById('builder-toggle-thankyou') ? document.getElementById('builder-toggle-thankyou').checked : true,
      toggleLegal: document.getElementById('builder-toggle-legal') ? document.getElementById('builder-toggle-legal').checked : true,
      savedAt: new Date().toISOString()
    };

    // 1. Sauvegarde locale persistante
    try {
      localStorage.setItem(this.getDraftStorageKey(), JSON.stringify(draftData));
    } catch (e) {
      console.warn('[KivoApp] Failed to save local draft:', e);
    }

    // 2. Sauvegarde dans la liste des documents (statut "Brouillon") & Supabase en arrière-plan
    // Dès qu'un client ou au moins une ligne de produit existe, ou sur clic explicite sur "Brouillon"
    const hasValidClientName = !!(draftData.clientName && draftData.clientName.trim() !== '' && draftData.clientName !== 'Client sans nom');
    const hasAnyContent = forceDraft || hasValidClientName || items.length > 0;
    if (hasAnyContent) {
      const actor = this.getCurrentActorInfo();
      if (!this._cloudDraftId) {
        this._cloudDraftId = (docId && !docId.startsWith('draft_')) ? docId : this.generateUUID();
      }
      const cloudDocId = this._cloudDraftId;
      draftData.cloudId = cloudDocId;

      const fullDraftRecord = Object.assign({}, draftData, {
        id: cloudDocId,
        clientId: (clientId && clientId !== 'cli_anon') ? clientId : null,
        currency: draftData.currency || (this.state.business && this.state.business.currency) || 'FCFA',
        templateId: draftData.visualTemplate || 'minimalist',
        terms: draftData.terms || '',
        conditions: draftData.terms || '',
        createdByName: (existingDoc && existingDoc.createdByName) || actor.name,
        createdByEmail: (existingDoc && existingDoc.createdByEmail) || actor.email,
        createdByUserId: (existingDoc && existingDoc.createdByUserId) || actor.userId,
        createdByRole: (existingDoc && existingDoc.createdByRole) || actor.role,
        updatedByName: actor.name,
        updatedByEmail: actor.email,
        updatedAt: new Date().toISOString()
      });

      if (!Array.isArray(this.state.documents)) this.state.documents = [];
      const docIdx = this.state.documents.findIndex(d => d && (d.id === cloudDocId || d.id === docId));
      if (docIdx !== -1) {
        this.state.documents[docIdx] = Object.assign({}, this.state.documents[docIdx], fullDraftRecord);
      } else {
        this.state.documents.unshift(fullDraftRecord);
      }
      try {
        localStorage.setItem(this.getDraftStorageKey(), JSON.stringify(draftData));
        this.saveState();
      } catch (_) {}

      if ((!this._builderLocked || forceDraft) && window.KivoDb && this.supabaseConnected && window.KivoAuth?.user) {
        try {
          const draftPush = window.KivoDb.saveDocument(fullDraftRecord).catch(e => console.warn('[KivoApp] Cloud draft push warning:', e));
          this._pendingDraftCloudPush = { docId: cloudDocId, promise: draftPush };
          if (forceDraft) await draftPush;
        } catch (e) {
          console.warn('[KivoApp] Supabase draft auto-save error:', e);
        }
      }
    }

    // 3. Indicateur visuel temps réel
    const indicator = document.getElementById('builder-draft-indicator');
    const dot = document.getElementById('builder-draft-dot');
    const text = document.getElementById('builder-draft-text');
    if (indicator) {
      indicator.style.display = 'inline-flex';
      if (dot) dot.style.background = '#10B981'; // Vert : sauvegardé avec succès
      const timeStr = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      if (text) text.textContent = `Brouillon enregistré (${timeStr})`;
    }
    if (this.activeView === 'documents') {
      this.renderDocumentsTable();
    }
    return true;
  },

  /**
   * Enregistrement manuel immédiat avec le statut Brouillon (dans Facturations).
   * Fonctionne sur un nouveau document, un brouillon existant ET une facture déjà finalisée.
   * Gratuit : bloqué (0 sauvegarde brouillon). Pro & Business : autorisé.
   */
  saveDraftFromBuilder: async function () {
    if (!this.canUse('autosave')) {
      this.showUpgradePrompt('autosave');
      return;
    }
    const statusSel = document.getElementById('builder-doc-status');
    if (statusSel) statusSel.value = 'draft';
    if (this._draftTimer) {
      clearTimeout(this._draftTimer);
      this._draftTimer = null;
    }
    const ok = await this.executeBuilderDraftSave(true, { forceDraft: true });
    if (ok) {
      this.showToast('Brouillon enregistré dans Facturations (statut Brouillon).', 'success');
    }
  },

  checkForBuilderDraft: function (isExistingDoc = false) {
    const banner = document.getElementById('builder-draft-resume-banner');
    if (!banner) return;

    if (isExistingDoc || !this.canUse('autosave')) {
      banner.style.display = 'none';
      return;
    }

    try {
      const raw = localStorage.getItem(this.getDraftStorageKey());
      if (!raw) {
        banner.style.display = 'none';
        return;
      }
      const draft = JSON.parse(raw);
      if (!draft || (!draft.clientName && (!draft.items || draft.items.length === 0))) {
        banner.style.display = 'none';
        return;
      }

      // Si le builder édite déjà précisément ce document
      const currentDocId = (document.getElementById('builder-doc-id') || {}).value;
      if (currentDocId && currentDocId === draft.id) {
        banner.style.display = 'none';
        return;
      }

      const timeEl = document.getElementById('builder-draft-banner-time');
      if (timeEl && draft.savedAt) {
        const d = new Date(draft.savedAt);
        const dateStr = d.toLocaleDateString('fr-FR') + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        const clientStr = (draft.clientName && draft.clientName !== 'Client sans nom') ? `pour « ${draft.clientName} »` : '';
        const totalStr = draft.total ? `(${draft.total.toLocaleString('fr-FR')} ${draft.currency || 'FCFA'})` : '';
        timeEl.textContent = `Enregistré le ${dateStr} ${clientStr} ${totalStr}`.trim();
      }

      banner.style.display = 'flex';
    } catch (e) {
      console.warn('[KivoApp] checkForBuilderDraft error:', e);
      banner.style.display = 'none';
    }
  },

  restoreBuilderDraft: function () {
    try {
      const raw = localStorage.getItem(this.getDraftStorageKey());
      if (!raw) return;
      const draft = JSON.parse(raw);

      const setVal = (id, val) => { const el = document.getElementById(id); if (el && val !== undefined) el.value = val; };
      setVal('builder-doc-id', draft.cloudId || draft.id || '');
      setVal('builder-doc-type', draft.type || 'invoice');
      setVal('builder-doc-number', draft.number || '');
      setVal('builder-doc-currency', draft.currency || 'FCFA');
      setVal('builder-visual-template', draft.visualTemplate || 'minimalist');
      setVal('builder-doc-title-text', draft.docTitleText || '');
      setVal('builder-doc-subject', draft.subject || '');
      setVal('builder-issue-date', draft.issueDate || '');
      setVal('builder-due-date', draft.dueDate || '');
      setVal('builder-discount-value', draft.discountVal !== undefined ? draft.discountVal : '');
      setVal('builder-discount-type', draft.discountType || 'percent');
      setVal('builder-deposit-amount', draft.depositAmount !== undefined ? draft.depositAmount : '');
      setVal('builder-notes', draft.notes || '');
      setVal('builder-terms', draft.terms || '');
      setVal('builder-payment-method', draft.paymentMethod || '');
      setVal('builder-payment-details', draft.paymentDetails || '');
      setVal('builder-thankyou', draft.thankYouText || 'Merci pour votre confiance !');
      setVal('builder-legal-notices', draft.legalNoticesText || '');
      setVal('builder-logo-size', draft.logoSize || 70);
      setVal('builder-logo-position', draft.logoPosition || 'right');
      if (draft.issuerName !== undefined) setVal('builder-biz-name', draft.issuerName);
      if (draft.issuerAddress !== undefined) setVal('builder-biz-address', draft.issuerAddress);
      if (draft.issuerPhone !== undefined) setVal('builder-biz-phone', draft.issuerPhone);
      if (draft.issuerEmail !== undefined) setVal('builder-biz-email', draft.issuerEmail);
      if (draft.issuerLegal !== undefined) setVal('builder-biz-legal', draft.issuerLegal);

      // Restaurer les toggles
      const setCheck = (id, val, fallback = true) => {
        const el = document.getElementById(id);
        if (el) el.checked = (val === undefined ? fallback : val !== false);
      };
      setCheck('builder-toggle-subject', draft.showSubject, true);
      setCheck('builder-toggle-logo', draft.showLogo, true);
      setCheck('builder-toggle-vat', draft.showVat, true);
      setCheck('builder-toggle-discount', draft.showDiscount, false);
      setCheck('builder-toggle-deposit', draft.showDeposit, false);
      setCheck('builder-toggle-payment-methods', draft.showPaymentMethods, true);
      setCheck('builder-toggle-notes', draft.toggleNotes, true);
      setCheck('builder-toggle-thankyou', draft.toggleThankyou, true);
      setCheck('builder-toggle-legal', draft.toggleLegal, true);

      // Client
      const clientSelect = document.getElementById('builder-doc-client-select');
      if (clientSelect && draft.clientId) {
        clientSelect.value = draft.clientId;
      }
      setVal('builder-client-name', draft.clientName || '');
      setVal('builder-client-email', draft.clientEmail || '');
      setVal('builder-client-phone', draft.clientPhone || '');
      setVal('builder-client-address', draft.clientAddress || '');
      setVal('builder-client-taxid', draft.clientTaxId || '');

      // Articles
      const tbody = document.getElementById('builder-items-tbody');
      if (tbody) {
        tbody.innerHTML = '';
        if (draft.items && draft.items.length > 0) {
          draft.items.forEach(it => {
            this.addBuilderLineItem(it.name || '', it.quantity || 1, it.price || '', it.taxRate !== undefined ? it.taxRate : 0, it.unit || '', it.discount || 0);
          });
        } else {
          this.addBuilderLineItem('', 1, 0);
        }
      }

      if (typeof this.renderBuilderPaymentMethodsSelection === 'function') {
        this.renderBuilderPaymentMethodsSelection(draft.selectedPaymentMethods, draft.paymentConfig);
      }

      this._currentDraftDocId = draft.cloudId || draft.id;
      this._cloudDraftId = draft.cloudId || ((draft.id && !String(draft.id).startsWith('draft_')) ? draft.id : null);
      const banner = document.getElementById('builder-draft-resume-banner');
      if (banner) banner.style.display = 'none';

      // Restaurer couleurs
      if (draft.primaryColor) {
        const pPicker = document.getElementById('builder-color-primary');
        const pText   = document.getElementById('builder-color-primary-text');
        if (pPicker) pPicker.value = draft.primaryColor;
        if (pText)   pText.value   = draft.primaryColor;
      }
      if (draft.secondaryColor) {
        const sPicker = document.getElementById('builder-color-secondary');
        const sText   = document.getElementById('builder-color-secondary-text');
        if (sPicker) sPicker.value = draft.secondaryColor;
        if (sText)   sText.value   = draft.secondaryColor;
      }
      if (draft.bgColor) {
        const bPicker = document.getElementById('builder-color-bg');
        const bText   = document.getElementById('builder-color-bg-text');
        if (bPicker) bPicker.value = draft.bgColor;
        if (bText)   bText.value   = draft.bgColor;
      }

      // Restaurer logo
      if (draft.logoUrl && !this._invoiceLogoRemoved) {
        this.builderCustomLogoUrl = draft.logoUrl;
        const preview    = document.getElementById('builder-logo-preview-img');
        const previewBox = document.getElementById('builder-logo-preview-box');
        const uploadPrompt = document.getElementById('builder-logo-upload-prompt');
        if (preview) { preview.src = draft.logoUrl; preview.style.display = 'block'; }
        if (previewBox) previewBox.style.display = 'flex';
        if (uploadPrompt) uploadPrompt.style.display = 'none';
      }

      this._suppressPageOverflowPrompt = true;
      this.recalculateBuilderTotals();
      this.updateLiveInvoicePreview();
      this._confirmedBuilderPages = Math.max(1, (this._lastBuilderPages && this._lastBuilderPages.length) || 1);
      this._suppressPageOverflowPrompt = false;
      this.showToast(this._t('toast_draft_restored'), 'success');
    } catch (e) {
      console.error('[KivoApp] restoreBuilderDraft error:', e);
      this.showToast(this._t('toast_draft_restore_error'), 'danger');
    }
  },

  discardBuilderDraft: function () {
    // Seul le propriétaire peut supprimer définitivement un brouillon d'équipe ;
    // un collaborateur peut uniquement masquer sa reprise locale sur l'appareil.
    const draftIdToClean = this._cloudDraftId || this._currentDraftDocId;
    try {
      localStorage.removeItem(this.getDraftStorageKey());
    } catch (e) {}
    this._currentDraftDocId = null;
    this._cloudDraftId = null;
    this._pendingDraftCloudPush = null;
    const banner = document.getElementById('builder-draft-resume-banner');
    if (banner) banner.style.display = 'none';
    const indicator = document.getElementById('builder-draft-indicator');
    if (indicator) indicator.style.display = 'none';

    if (this.isTeamMember()) {
      this.showToast("Brouillon local masqué. Seul le propriétaire peut supprimer le brouillon dans Facturations.", 'info');
      return;
    }

    if (draftIdToClean) {
      const targetDraft = (this.state.documents || []).find(d => d && d.id === draftIdToClean && ['draft', 'brouillon'].includes(String(d.status || '').toLowerCase().trim()));
      if (targetDraft) {
        this.state.documents = (this.state.documents || []).filter(d => d.id !== draftIdToClean);
        this.saveState();
        if (window.KivoDb && this.supabaseConnected) {
          window.KivoDb.deleteDocument(draftIdToClean).catch(e => console.warn('[KivoApp] discard cloud draft error:', e));
        }
      }
    }
    this.showToast(this._t('toast_draft_deleted'), 'info');
  },

  clearBuilderDraftOnFinalize: function () {
    this._isDraftFinalizing = true;
    if (this._draftTimer) {
      clearTimeout(this._draftTimer);
      this._draftTimer = null;
    }
    try {
      localStorage.removeItem(this.getDraftStorageKey());
    } catch (e) {}
    this._currentDraftDocId = null;
    this._cloudDraftId = null; // FIX point2: reset cloud draft ID on finalize
    const banner = document.getElementById('builder-draft-resume-banner');
    if (banner) banner.style.display = 'none';
    const indicator = document.getElementById('builder-draft-indicator');
    if (indicator) indicator.style.display = 'none';
    setTimeout(() => {
      this._isDraftFinalizing = false;
    }, 1200);
  },

  // ── TEMPLATES GALLERY LOGIC ──────────────────────────────────────────

  switchDocCreationTab: function (tabId) {
    document.querySelectorAll('.tab-btn').forEach(b => {
      b.classList.remove('active');
      b.style.color = 'var(--text-secondary)';
      b.style.borderBottomColor = 'transparent';
    });
    const activeBtn = document.getElementById('tab-btn-' + tabId);
    if (activeBtn) {
      activeBtn.classList.add('active');
      activeBtn.style.color = 'var(--primary)';
      activeBtn.style.borderBottomColor = 'var(--primary)';
    }

    document.getElementById('tab-content-templates').style.display = 'none';
    document.getElementById('tab-content-free').style.display = 'none';
    document.getElementById('tab-content-ai').style.display = 'none';
    
    document.getElementById('tab-content-' + tabId).style.display = 'block';

    if (tabId === 'templates') {
      this.renderTemplateGallery();
    }
  },

  renderTemplateGallery: function () {
    if (!window.KivoTemplates) return;
    const gallery = document.getElementById('gallery-built-in');
    const docType = document.getElementById('gallery-doc-type').value; // 'invoice' or 'quote'
    
    // Inject all templates in select options (for builder)
    // Always sync the select so new templates (e.g. Emerald) are visible after upgrades
    const selectEl = document.getElementById('builder-visual-template');
    if (selectEl) {
      const self = this;
      const currentVal = selectEl.value;
      selectEl.innerHTML = window.KivoTemplates.builtIn.map(function(t) {
        const locked = !self.canUse('template', t.id);
        const reqBadge = self.getTemplateTierRequired(t.id) === 'business' ? 'BUSINESS' : 'PRO';
        return `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}${locked ? ` (${reqBadge})` : ''}</option>`;
      }).join('');
      // Ne jamais écraser le modèle déjà choisi pour le document en cours.
      // Le verrouillage d'un modèle ne concerne que la création d'un nouveau
      // document, pas l'affichage d'un brouillon existant.
      const curTmpl = currentVal || (this.state.business && this.state.business.visualTemplate) || 'minimalist';
      if (selectEl.querySelector(`option[value="${curTmpl}"]`)) {
        selectEl.value = curTmpl;
      } else {
        selectEl.value = 'minimalist';
      }
    }

    if (!gallery) return;

    gallery.innerHTML = window.KivoTemplates.builtIn.map((t) => {
      const isLocked = !this.canUse('template', t.id);
      const reqTier = this.getTemplateTierRequired(t.id);
      const lockBadgeLabel = reqTier === 'business' ? 'BUSINESS' : 'PRO';
      const lockBadgeBg = reqTier === 'business' ? '#0F172A' : '#4F46E5';
      return `
        <div class="kivo-template-card ${isLocked ? 'template-locked' : ''}" data-template="${t.id}" style="cursor:pointer; position:relative;" onclick="${isLocked ? `KivoApp.showUpgradePrompt('template', '${t.name}')` : `KivoApp.startTemplateDocument('${docType}', '${t.id}')`}">
          ${isLocked ? `
            <div style="position:absolute; top:8px; right:8px; z-index:5; background:${lockBadgeBg}; color:white; font-size:0.68rem; font-weight:700; padding:2px 8px; border-radius:12px; display:inline-flex; align-items:center; gap:3px;">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              ${lockBadgeLabel}
            </div>
          ` : ''}
          <div class="kivo-template-card-preview" style="height: 295px; padding: 1rem; ${isLocked ? 'opacity:0.72; filter:grayscale(25%);' : ''}">
            ${window.KivoTemplates.miniPreview(t.id)}
          </div>
          <div class="kivo-template-card-body" style="padding: 1rem;">
            <h3 class="kivo-template-card-title" style="font-size:0.9rem; margin-bottom:0.25rem;">${t.name}</h3>
            <p class="kivo-template-card-desc" style="font-size:0.75rem; margin-bottom:0;">${t.desc}</p>
          </div>
        </div>
      `;
    }).join('');

    // Custom templates
    const cGallery = document.getElementById('gallery-custom');
    if (cGallery) {
      const customs = this.state.business?.customTemplates || [];
      if (customs.length === 0) {
        cGallery.innerHTML = `<div style="color:var(--text-muted); font-size:0.8rem; padding:1rem; grid-column:1/-1;">Aucun modèle personnalisé sauvegardé.</div>`;
      } else {
        cGallery.innerHTML = customs.map((t, idx) => `
          <div class="kivo-template-card" style="cursor:pointer; position:relative;" onclick="KivoApp.startTemplateDocument('${docType}', '${t.id}', true)">
            <div class="kivo-template-card-preview" style="height: 295px; padding: 1rem;">
              ${window.KivoTemplates.miniPreview(t.baseTemplateId || t.id, t.primaryColor, t.secondaryColor, t.bgColor)}
            </div>
            <div class="kivo-template-card-body" style="padding: 1rem;">
              <h3 class="kivo-template-card-title" style="font-size:0.9rem; margin-bottom:0.25rem;">${t.name}</h3>
              <p class="kivo-template-card-desc" style="font-size:0.75rem; margin-bottom:0;">Modèle personnalisé</p>
            </div>
            <button class="btn btn-sm" style="position:absolute; top:8px; right:8px; padding:4px 8px; background:rgba(0,0,0,0.6); color:white; border:none; border-radius:4px; z-index: 10;" onclick="event.stopPropagation(); KivoApp.deleteCustomTemplate(${idx})">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
            </button>
          </div>
        `).join('');
      }
    }
  },

  openTemplateModal: function () {
    this.openModal('modal-new-doc-choice');
    this.switchDocCreationTab('templates');
  },

  openAIMenu: function () {
    this.closeModal('modal-new-doc-choice');
    this.navigate('ai');
  },

  startTemplateDocument: function (type, templateId, isCustom = false) {
    // Vérifier limite de documents
    if (!this.canUse('create_doc')) {
      this.showUpgradePrompt('create_doc');
      return;
    }
    // Vérifier accès au modèle (sauf modèles custom qui sont toujours accessibles)
    if (!isCustom && !this.canUse('template', templateId)) {
      const tmplObj = window.KivoTemplates?.builtIn?.find(t => t.id === templateId);
      this.showUpgradePrompt('template', tmplObj ? tmplObj.name : templateId);
      return;
    }
    this.closeModal('modal-new-doc-choice');

    // If not in builder yet, start new document
    const builderSection = document.getElementById('view-document-builder');
    const isAlreadyInBuilder = builderSection && builderSection.style.display !== 'none';
    if (!isAlreadyInBuilder) {
      this.startNewDocument(type);
    }

    const selectEl = document.getElementById('builder-visual-template');
    if (selectEl) selectEl.value = templateId;

    if (!this.state.business) this.state.business = {};
    this.state.business.visualTemplate = templateId;

    if (isCustom) {
      const customs = this.state.business?.customTemplates || [];
      const t = customs.find(c => c.id === templateId);
      if (t) {
        const baseId = t.baseTemplateId || 'corporate';
        if (selectEl) selectEl.value = baseId;
        this.state.business.visualTemplate = baseId;
        this.setBuilderPresetColors(
          t.primaryColor || '#4F46E5',
          t.secondaryColor || '#6366F1',
          t.bgColor || '#FFFFFF'
        );
      }
      this.navigate('document-builder');
      this.onBuilderTemplateChange(this.state.business.visualTemplate || 'corporate', true);
      return;
    }

    this.navigate('document-builder');
    this.onBuilderTemplateChange(templateId);
  },

  startFreeDocument: function (type) {
    if (this.isTeamMember()) {
      const permKey = type === 'quote' ? 'quotes' : 'invoices';
      if (!this.hasPermission(permKey)) {
        this.showToast("Accès refusé : ce type de document n'est pas autorisé pour votre rôle.", 'warning');
        return;
      }
    }
    if (!this.canUse('create_doc')) {
      this.showUpgradePrompt('create_doc');
      return;
    }
    this.closeModal('modal-new-doc-choice');
    this.startNewDocument(type);
  },

  startWithAI: async function () {
    const prompt = document.getElementById('ai-mode-prompt').value;
    const type = document.getElementById('ai-mode-doc-type').value;
    if (!prompt.trim()) {
      alert("Veuillez décrire votre document.");
      return;
    }
    
    const btn = document.querySelector('.btn-ai');
    btn.disabled = true;
    btn.innerHTML = `<div class="loading-spinner"></div> Génération en cours...`;

    try {
      this.closeModal('modal-new-doc-choice');
      this.startNewDocument(type);
      
      // Pass the prompt directly to the AI Assistant logic if available
      if (window.KivoAI) {
         // Fake call or redirect to AI processor. KivoAI will handle DOM.
         // KivoAI.generateDocument(prompt, type);
         console.log("AI Generation called with:", prompt);
         // Simulate typing in the actual AI modal for now to use existing system
         setTimeout(() => {
           this.openAIAssistantModal();
           document.getElementById('ai-input-prompt').value = `Générer un ${type} : ${prompt}`;
           if (window.KivoAI.parseTextToInvoice) window.KivoAI.parseTextToInvoice();
         }, 500);
      }
    } finally {
      btn.disabled = false;
      btn.innerHTML = `Générer la structure`;
      document.getElementById('ai-mode-prompt').value = '';
    }
  },

  saveAsTemplate: async function () {
    console.log('[DEBUG-TEMPLATE] 1. Clic sur Sauvegarder modèle...');
    if (this.isTeamMember()) {
      this.showToast("Les modèles de l'entreprise sont gérés par le Directeur.", 'info');
      return;
    }
    if (!this.canUse('customizer')) {
      console.warn('[DEBUG-TEMPLATE] Bloqué par restriction forfait (canUse customizer = false)');
      this.showUpgradePrompt('customizer');
      return;
    }
    const templateId = document.getElementById('builder-visual-template')?.value || 'minimalist';
    const name = prompt("Nom du modèle personnalisé :");
    if (!name || !name.trim()) {
      console.log('[DEBUG-TEMPLATE] Saisie annulée par l\'utilisateur');
      return;
    }

    const custom = {
      id: 'custom-' + Date.now(),
      name: name.trim(),
      baseTemplateId: templateId,
      primaryColor: document.getElementById('builder-color-primary')?.value || '#4F46E5',
      secondaryColor: document.getElementById('builder-color-secondary')?.value || '#7C3AED'
    };

    console.log('[DEBUG-TEMPLATE] 1b. Data du modèle à sauvegarder:', custom);

    if (!this.state.business) this.state.business = {};
    const biz = this.state.business;
    if (!biz.customTemplates) biz.customTemplates = [];
    biz.customTemplates.push(custom);
    this.saveState();

    try {
      console.log('[DEBUG-TEMPLATE] 2. Envoi Supabase business_settings & custom_templates...');
      let updateError = null;
      let saveRes = null;

      // 1. Sauvegarde dans business_settings.custom_templates
      if (window.KivoDb && typeof window.KivoDb.saveSettings === 'function') {
        saveRes = await window.KivoDb.saveSettings({
          custom_templates: biz.customTemplates
        });
      } else if (window.KivoDb && window.KivoDb.supabase) {
        const userId = window.KivoAuth?.user?.id;
        if (userId) {
          const { data, error } = await window.KivoDb.supabase
            .from('business_settings')
            .update({ custom_templates: biz.customTemplates })
            .eq('user_id', userId);
          if (error) updateError = error;
          saveRes = data;
        }
      }

      // 2. Sauvegarde miroir dans la table dédiée public.custom_templates
      const authUser = window.KivoAuth?.user;
      if (authUser && window.KivoDb?.supabase) {
        try {
          await window.KivoDb.supabase.from('custom_templates').upsert({
            id: custom.id,
            user_id: authUser.id,
            name: custom.name,
            base_template_id: custom.baseTemplateId,
            primary_color: custom.primaryColor,
            secondary_color: custom.secondaryColor,
            updated_at: new Date().toISOString()
          });
        } catch (tableErr) {
          console.warn('[DEBUG-TEMPLATE] Mirror custom_templates table warning:', tableErr);
        }
      }

      console.log('[DEBUG-TEMPLATE] 2b. Résultat Supabase:', { saveRes, updateError });
      if (updateError) {
        console.error('[DEBUG-TEMPLATE] ERREUR:', updateError.message, updateError.details, updateError.hint);
        alert('Erreur sauvegarde modèle : ' + updateError.message);
        return false;
      }

      console.log('[DEBUG-TEMPLATE] 3. Sauvegarde réussie avec succès !');
      this.renderTemplateGallery();
      this.showToast(this._t('toast_template_saved') || 'Modèle enregistré avec succès !', "success");
      return true;
    } catch (e) {
      console.error('[DEBUG-TEMPLATE] EXCEPTION:', e);
      alert('Exception lors de la sauvegarde du modèle : ' + (e.message || JSON.stringify(e)));
      this.showToast(this._t('toast_template_save_error') || 'Erreur lors de la sauvegarde du modèle.', "error");
      return false;
    }
  },

  deleteCustomTemplate: async function (idx) {
    if (this.isTeamMember()) {
      this.showToast("Les modèles de l'entreprise sont gérés par le Directeur.", 'info');
      return;
    }
    const biz = this.state.business;
    if (!biz || !biz.customTemplates) return;

    this.confirmAction(
      'Supprimer ce modèle ?',
      'Voulez-vous vraiment supprimer ce modèle personnalisé ?',
      async () => {
        biz.customTemplates.splice(idx, 1);
        this.saveState();

        try {
          if (window.KivoDb && typeof window.KivoDb.saveSettings === 'function') {
            await window.KivoDb.saveSettings({
              custom_templates: biz.customTemplates
            });
          } else if (window.KivoDb && window.KivoDb.supabase) {
            const userId = window.KivoAuth?.user?.id;
            if (userId) {
              await window.KivoDb.supabase.from('business_settings').update({
                custom_templates: biz.customTemplates
              }).eq('user_id', userId);
            }
          }
          this.renderTemplateGallery();
          this.showToast(this._t('toast_template_deleted') || 'Modèle supprimé avec succès.', "success");
        } catch (e) {
          console.error('[KivoApp] Error deleting custom template:', e);
        }
      },
      'Supprimer'
    );
  },

  // ─────────────────────────────────────────────────────────────────────

  /**
   * Triggers KIVO AI Parser inside document builder

   */
  triggerBuilderAiParse: function () {
    const input = document.getElementById('builder-ai-input').value;
    if (!input || input.trim().length === 0) {
      this.showToast(this._t('toast_doc_ai_required'), "error");
      return;
    }

    const defaultCurrency = document.getElementById('builder-doc-currency') ? document.getElementById('builder-doc-currency').value : 'FCFA';
    const defaultTaxRate = parseFloat(document.getElementById('builder-input-tax') ? document.getElementById('builder-input-tax').value : 18) || 18;

    const parsed = window.KivoAI.parseTextToDocument(input, this.state.clients, defaultCurrency, defaultTaxRate);
    if (parsed) {
      const tbody = document.getElementById('builder-items-tbody');
      tbody.innerHTML = '';

      parsed.items.forEach(it => {
        this.addBuilderLineItem(it.name, it.quantity, it.price);
      });

      if (parsed.clientId) {
        document.getElementById('builder-doc-client-select').value = parsed.clientId;
      }

      if (parsed.suggestedDueDate) {
        document.getElementById('builder-due-date').value = parsed.suggestedDueDate;
      }

      if (parsed.taxRate !== undefined) {
        document.getElementById('builder-input-tax').value = parsed.taxRate;
      }

      this.recalculateBuilderTotals();
      this.showToast(this._t('toast_doc_ai_filled'), "success");
    }
  },

  /**
   * Saves Document from Builder into State
   */
  saveDocumentFromBuilder: function () {
    // Anti-double-save lock: ignore rapid consecutive calls (double-click, double event)
    if (this._savingDoc) {
      console.warn('[KivoApp] saveDocumentFromBuilder: already saving, ignoring duplicate call');
      return;
    }
    this._savingDoc = true;
    this._isDraftFinalizing = true;
    if (this._draftTimer) {
      clearTimeout(this._draftTimer);
      this._draftTimer = null;
    }
    // Auto-release lock after 3 seconds in all cases
    setTimeout(() => { this._savingDoc = false; }, 3000);

    const existingDocId = document.getElementById('builder-doc-id').value;
    const type = document.getElementById('builder-doc-type').value;

    // RÈGLE B2 : Contrôle strict du quota mensuel (3 documents/mois pour le forfait Gratuit)
    // Calendaire, fuseau Africa/Brazzaville. Comptabilisé dès l'enregistrement avec un nom de client.
    if (!existingDocId && !this.canUse('create_doc')) {
      this._savingDoc = false;
      this._isDraftFinalizing = false;
      this.showUpgradePrompt('create_doc');
      return;
    }

    let num = (document.getElementById('builder-doc-number')?.value || '').trim();
    if (!num) {
      num = this.generateDocumentNumber(type);
      const numInput = document.getElementById('builder-doc-number');
      if (numInput) numInput.value = num;
    } else {
      // Normalisation séquentielle avec préfixe officiel si uniquement des chiffres
      const year = new Date().getFullYear();
      const biz = (this.state && this.state.business) || {};
      const prefix = (type === 'quote') 
        ? (biz.quotePrefix || `DEV-${year}-`) 
        : (biz.invoicePrefix || `FAC-${year}-`);
      if (/^\d+$/.test(num)) {
        num = `${prefix}${num.padStart(4, '0')}`;
        const numInput = document.getElementById('builder-doc-number');
        if (numInput) numInput.value = num;
      }
    }
    const currency = document.getElementById('builder-doc-currency').value;
    const clientId = document.getElementById('builder-doc-client-select')?.value || '';
    const customClientName = (document.getElementById('builder-client-name')?.value || '').trim();
    const customClientEmail = (document.getElementById('builder-client-email')?.value || '').trim();
    const customClientPhone = (document.getElementById('builder-client-phone')?.value || '').trim();
    const customClientAddress = (document.getElementById('builder-client-address')?.value || '').trim();
    const customClientTaxId = (document.getElementById('builder-client-taxid')?.value || '').trim();

    const clientObj = (this.state.clients || []).find(c => String(c.id) === String(clientId)) || {
      id: clientId || 'cli_anon',
      name: customClientName || 'Client Destinataire',
      email: customClientEmail,
      phone: customClientPhone,
      address: customClientAddress,
      taxId: customClientTaxId,
      clientType: 'B2C'
    };
    const issueDate = document.getElementById('builder-issue-date').value;
    const dueDate = document.getElementById('builder-due-date').value;
    const existingDoc = existingDocId ? (this.state.documents || []).find(d => d && d.id === existingDocId) : null;
    let rawBuilderStatus = (document.getElementById('builder-doc-status')?.value || 'draft').toLowerCase().trim();
    let status = rawBuilderStatus;
    if (existingDoc && existingDoc.status && existingDoc.status !== 'draft' && existingDoc.status !== 'brouillon') {
      status = (rawBuilderStatus && rawBuilderStatus !== 'draft') ? rawBuilderStatus : existingDoc.status;
    }
    if (status === 'payée' || status === 'payee') status = 'paid';
    if (!status) status = 'draft';
    const isStatusPaid = status === 'paid';

    // Point B: Custom header and issuer fields (stored per-document, NEVER modifies state.business profile)
    const docTitleText = (document.getElementById('builder-doc-title-text')?.value || '').trim();
    const subject = (document.getElementById('builder-doc-subject')?.value || '').trim();
    const showSubject = document.getElementById('builder-toggle-subject') ? document.getElementById('builder-toggle-subject').checked : true;
    const showLogo = document.getElementById('builder-toggle-logo') ? document.getElementById('builder-toggle-logo').checked : true;
    const logoSize = parseInt(document.getElementById('builder-logo-size')?.value) || 70;
    const logoPosition = document.getElementById('builder-logo-position')?.value || 'right';
    const issuerName = (document.getElementById('builder-biz-name')?.value || '').trim() || this.getBusinessName();
    const issuerAddress = (document.getElementById('builder-biz-address')?.value || '').trim();
    const issuerPhone = (document.getElementById('builder-biz-phone')?.value || '').trim();
    const issuerEmail = (document.getElementById('builder-biz-email')?.value || '').trim();
    const issuerLegal = (document.getElementById('builder-biz-legal')?.value || '').trim();

    // Column custom labels
    const columnLabels = {
      desc: (document.getElementById('builder-col-desc')?.value || '').trim() || 'Description',
      qty: (document.getElementById('builder-col-qty')?.value || '').trim() || 'Quantité',
      unit: (document.getElementById('builder-col-unit')?.value || '').trim() || 'Unité',
      price: (document.getElementById('builder-col-price')?.value || '').trim() || 'Prix Unitaire',
      tax: (document.getElementById('builder-col-tax')?.value || '').trim() || 'TVA',
      discount: (document.getElementById('builder-col-discount')?.value || '').trim() || 'Remise',
      total: (document.getElementById('builder-col-total')?.value || '').trim() || 'Total HT'
    };

    // Totals custom labels
    const labels = {
      subtotal: (document.getElementById('builder-lbl-subtotal')?.value || '').trim() || 'Sous-total HT',
      tax: (document.getElementById('builder-lbl-tax')?.value || '').trim() || 'TVA',
      total: (document.getElementById('builder-lbl-total')?.value || '').trim() || 'Total TTC',
      deposit: (document.getElementById('builder-lbl-deposit')?.value || '').trim() || 'Acompte déjà versé',
      balance: (document.getElementById('builder-lbl-balance')?.value || '').trim() || 'Solde net à payer'
    };

    // Toggles & options
    const showVat = document.getElementById('builder-toggle-vat') ? document.getElementById('builder-toggle-vat').checked : true;
    const showDiscount = document.getElementById('builder-toggle-discount') ? document.getElementById('builder-toggle-discount').checked : false;
    const discountVal = parseFloat(document.getElementById('builder-discount-value')?.value) || 0;
    const discountType = document.getElementById('builder-discount-type')?.value || 'percent';

    const showDeposit = document.getElementById('builder-toggle-deposit') ? document.getElementById('builder-toggle-deposit').checked : false;
    const depositAmount = showDeposit ? (parseFloat(document.getElementById('builder-deposit-amount')?.value) || 0) : 0;

    const terms = (document.getElementById('builder-terms')?.value || '').trim();
    const paymentMethod = (document.getElementById('builder-payment-method')?.value || '').trim();
    const showPaymentMethods = document.getElementById('builder-toggle-payment-methods') ? document.getElementById('builder-toggle-payment-methods').checked : true;
    const paymentDetails = (document.getElementById('builder-payment-details')?.value || '').trim();

    const notes = (document.getElementById('builder-notes')?.value || '').trim();
    const showNotes = document.getElementById('builder-toggle-notes') ? document.getElementById('builder-toggle-notes').checked : true;

    const thankYouText = (document.getElementById('builder-thankyou')?.value || '').trim() || 'Merci pour votre confiance !';
    const showThankYou = document.getElementById('builder-toggle-thankyou') ? document.getElementById('builder-toggle-thankyou').checked : true;

    const legalNoticesText = (document.getElementById('builder-legal-notices')?.value || '').trim();
    const showLegalNotices = document.getElementById('builder-toggle-legal') ? document.getElementById('builder-toggle-legal').checked : true;

    // Items table read
    const items = [];
    let subtotal = 0;
    let totalTaxAmount = 0;
    document.querySelectorAll('#builder-items-tbody .builder-item-card, #builder-items-tbody tr').forEach(tr => {
      const name = (tr.querySelector('.item-name')?.value || '').trim();
      const qty = parseFloat(tr.querySelector('.item-qty')?.value) || 1;
      const unit = (tr.querySelector('.item-unit')?.value || '').trim();
      const price = parseFloat(tr.querySelector('.item-price')?.value) || 0;
      const taxRate = (showVat && tr.querySelector('.item-tax')) ? (parseFloat(tr.querySelector('.item-tax').value) || 0) : 0;
      let rowDiscount = parseFloat(tr.querySelector('.item-discount')?.value) || 0;
      if (!isFinite(rowDiscount) || rowDiscount < 0 || rowDiscount > 100) rowDiscount = 0;
      let totalHT = qty * price;
      if (rowDiscount > 0) {
        totalHT = Math.max(0, totalHT - (totalHT * (rowDiscount / 100)));
      }
      const taxAmount = showVat ? totalHT * (taxRate / 100) : 0;
      if (name || price > 0) {
        items.push({ name, quantity: qty, unit, price, taxRate, discount: rowDiscount, total: totalHT + taxAmount, totalHT });
        subtotal += totalHT;
        totalTaxAmount += taxAmount;
      }
    });

    const isDraft = (status === 'draft' || status === 'brouillon');
    if (!isDraft) {
      const hasClient = (customClientName && customClientName !== 'Client Destinataire') || (clientId && clientId !== 'cli_anon');
      if (!hasClient) {
        const clientNameInput = document.getElementById('builder-client-name');
        const clientSelect = document.getElementById('builder-doc-client-select');
        if (clientNameInput) {
          clientNameInput.style.borderColor = '#EF4444';
          clientNameInput.focus();
        } else if (clientSelect) {
          clientSelect.style.borderColor = '#EF4444';
          clientSelect.focus();
        }
        this.showToast('Veuillez sélectionner ou renseigner un client destinataire.', 'error');
        this._savingDoc = false;
        this._isDraftFinalizing = false;
        return;
      }

      if (items.length === 0) {
        this.showToast('Veuillez ajouter au moins une prestation ou un produit.', 'error');
        this._savingDoc = false;
        this._isDraftFinalizing = false;
        return;
      }

      if (!issueDate) {
        const issueDateInput = document.getElementById('builder-issue-date');
        if (issueDateInput) {
          issueDateInput.style.borderColor = '#EF4444';
          issueDateInput.focus();
        }
        this.showToast("La date d'émission est requise.", 'error');
        this._savingDoc = false;
        this._isDraftFinalizing = false;
        return;
      }
    }

    let globalDiscount = 0;
    if (showDiscount && discountVal > 0) {
      if (discountType === 'percent') {
        globalDiscount = subtotal * (discountVal / 100);
      } else {
        globalDiscount = discountVal;
      }
      globalDiscount = Math.min(globalDiscount, subtotal);
    }

    const taxableAmount = Math.max(0, subtotal - globalDiscount);
    const grandTotal = Math.max(0, taxableAmount + (showVat ? totalTaxAmount : 0));
    const finalAmountPaid = isStatusPaid ? grandTotal : (showDeposit && depositAmount > 0 ? Math.min(depositAmount, grandTotal) : 0);

    // Use the UUID pre-generated at builder open (startNewDocument / draft restore),
    // falling back to _currentDraftDocId, then _cloudDraftId, then a fresh UUID.
    // This guarantees the same ID is used whether we've auto-saved a draft before,
    // so Supabase upsert by ID will UPDATE and never INSERT a duplicate row.
    const docId = existingDocId || this._currentDraftDocId || this._cloudDraftId || this.generateUUID();

    const docObj = {
      id: docId,
      number: num,
      type: type,
      status: status,
      currency: currency,
      docTitleText: docTitleText,
      subject: subject,
      showSubject: showSubject,
      showLogo: showLogo,
      logoSize: logoSize,
      logoPosition: logoPosition,
      bizName: issuerName,
      issuerName: issuerName,
      issuerAddress: issuerAddress,
      issuerPhone: issuerPhone,
      issuerEmail: issuerEmail,
      issuerLegal: issuerLegal,
      clientId: clientObj.id,
      clientName: customClientName || clientObj.name || 'Client Destinataire',
      clientType: clientObj.clientType || 'B2C',
      clientTaxId: customClientTaxId || clientObj.taxId || '',
      clientLegalFieldName: clientObj.legalFieldName || '',
      clientEmail: customClientEmail || clientObj.email || '',
      clientPhone: customClientPhone || clientObj.phone || '',
      clientAddress: customClientAddress || clientObj.address || '',
      issueDate: issueDate,
      dueDate: dueDate,
      columnLabels: columnLabels,
      labels: labels,
      items: items,
      subtotal: subtotal,
      discount: globalDiscount,
      showDiscount: showDiscount,
      discountVal: discountVal,
      discountType: discountType,
      showVat: showVat,
      taxRate: 0, // Per-line taxes used
      tax: showVat ? totalTaxAmount : 0,
      total: grandTotal,
      showDeposit: showDeposit,
      depositAmount: depositAmount,
      amountPaid: finalAmountPaid,
      notes: notes,
      showNotes: showNotes,
      terms: terms,
      paymentMethod: paymentMethod,
      paymentDetails: paymentDetails,
      showPaymentMethods: showPaymentMethods,
      selectedPaymentMethods: this.getSelectedPaymentMethodsFromBuilder(),
      paymentConfig: this.getPaymentConfig(),
      thankYouText: thankYouText,
      showThankYou: showThankYou,
      legalNoticesText: legalNoticesText,
      showLegalNotices: showLegalNotices,
      visualTemplate: (document.getElementById('builder-visual-template')?.value) || ((this.state.business && this.state.business.visualTemplate && this.state.business.visualTemplate !== 'classic') ? this.state.business.visualTemplate : 'minimalist'),
      templateId: (document.getElementById('builder-visual-template')?.value) || ((this.state.business && this.state.business.visualTemplate && this.state.business.visualTemplate !== 'classic') ? this.state.business.visualTemplate : 'minimalist'),
      logoUrl: this._invoiceLogoRemoved ? null : (this.builderCustomLogoUrl !== undefined && this.builderCustomLogoUrl !== null ? this.builderCustomLogoUrl : ((this.state.business && this.state.business.logoUrl) || null)),
      primaryColor: (() => { const c = document.getElementById('builder-color-primary')?.value || ''; return (!c || c === '#000000' || c === '#000') ? '#4F46E5' : c; })(),
      secondaryColor: (() => { const c = document.getElementById('builder-color-secondary')?.value || ''; return (!c || c === '#000000' || c === '#000') ? '#64748B' : c; })(),
      bgColor: (() => { const c = document.getElementById('builder-color-bg')?.value || ''; return (!c || c === '#000000' || c === '#000') ? '#FFFFFF' : c; })(),
      // Strong token: 32 hex chars from crypto.randomUUID() (no dashes).
      // Only generate for NEW documents; existing docs keep their token so public links don't break.
      publicToken: existingDocId
        ? ((this.state.documents || []).find(d => d.id === existingDocId)?.publicToken || (crypto.randomUUID().replace(/-/g, '')))
        : (crypto.randomUUID().replace(/-/g, '')),
      viewsCount: 1,
      lastViewedAt: new Date().toLocaleString('fr-FR'),
      createdByName: (existingDoc && existingDoc.createdByName) || this.getCurrentActorInfo().name,
      createdByEmail: (existingDoc && existingDoc.createdByEmail) || this.getCurrentActorInfo().email,
      createdByUserId: (existingDoc && existingDoc.createdByUserId) || this.getCurrentActorInfo().userId,
      createdByRole: (existingDoc && existingDoc.createdByRole) || this.getCurrentActorInfo().role,
      updatedByName: this.getCurrentActorInfo().name,
      updatedByEmail: this.getCurrentActorInfo().email
    };

    // Ensure unique number for new document if colliding with an existing document
    if (!existingDocId) {
      const docs = this.state.documents || [];
      const isTaken = docs.some(d => d && d.id !== docId && d.type === type && String(d.number).trim().toUpperCase() === String(num).trim().toUpperCase());
      if (isTaken) {
        num = this.generateDocumentNumber(type);
        docObj.number = num;
      }
    }

    if (existingDocId) {
      const idx = this.state.documents.findIndex(d => d.id === existingDocId);
      if (idx !== -1) {
        this.state.documents[idx] = docObj;
      } else {
        this.state.documents.unshift(docObj);
      }
    } else {
      this.state.documents.unshift(docObj);

      // Increment document numbering counter in business settings based on allocated number
      const currentDigits = parseInt(String(num).replace(/\D+/g, '').slice(-4), 10) || 0;
      if (type === 'quote') {
        this.state.business.nextQuoteNumber = Math.max((this.state.business.nextQuoteNumber || 1001), currentDigits + 1);
      } else {
        this.state.business.nextInvoiceNumber = Math.max((this.state.business.nextInvoiceNumber || 1001), currentDigits + 1);
      }

      // Sync sequence counter to Supabase settings
      if (window.KivoDb && this.supabaseConnected) {
        window.KivoDb.saveSettings({
          next_invoice_number: this.state.business.nextInvoiceNumber,
          next_quote_number: this.state.business.nextQuoteNumber
        }).catch(e => console.warn('[KivoApp] Cloud sequence counter sync warning:', e));
      }

      // RÈGLE B2 : Traçabilité pour conservation du quota même en cas de suppression
      if (clientObj.name && clientObj.name !== 'Client sans nom') {
        this.state.activities.unshift({
          id: this.generateUUID(),
          timestamp: "À l'instant",
          type: 'document_created',
          created_at: new Date().toISOString(),
          icon: 'plus-circle',
          title: `Document #${num} comptabilisé`,
          details: { document_id: docId, number: num, client_name: clientObj.name }
        });
      }
    }

    this.state.activities.unshift({
      id: this.generateUUID(),
      timestamp: "À l'instant",
      type: type === 'quote' ? 'quote_created' : 'invoice_sent',
      icon: 'file-text',
      title: `${type === 'quote' ? 'Devis' : 'Facture'} #${num} ${existingDocId ? 'mis à jour' : 'enregistré(e)'}`,
      details: `${clientObj.name} (${grandTotal.toLocaleString('fr-FR')} ${currency})`
    });

    this.saveState();
    this.updatePlanUsageBadge();

    // Sync to Supabase with full custom payload wrapped in items column.
    // On attend la fin d'un éventuel brouillon cloud en cours pour que sa
    // réponse ne vienne jamais écraser le document finalisé (total à 0).
    if (window.KivoDb && this.supabaseConnected) {
      const finalCloudSave = () => window.KivoDb.saveDocument(docObj).catch(e => {
        console.error('[KivoApp] Supabase saveDocument error:', e);
        this.showToast(this.friendlySupabaseError(e, this._t('toast_doc_cloud_fail')), "warning");
      });
      const pendingDraft = this._pendingDraftCloudPush;
      if (pendingDraft && pendingDraft.docId === docId && pendingDraft.promise && typeof pendingDraft.promise.then === 'function') {
        pendingDraft.promise.then(finalCloudSave, finalCloudSave);
      } else {
        finalCloudSave();
      }
      this._pendingDraftCloudPush = null;
    }

    // Clear auto-saved draft: a finalized document is no longer a draft
    this.clearBuilderDraftOnFinalize();
    // Reset stable draft IDs so next new document gets a fresh UUID
    this._currentDraftDocId = null;
    this._cloudDraftId = null;
    // Release save lock now that document is committed
    this._savingDoc = false;

    // Temporary highlight: automatically removed after max 3s (never permanent)
    this._recentlyUpdatedDocId = docId;
    setTimeout(() => {
      if (this._recentlyUpdatedDocId === docId) {
        this._recentlyUpdatedDocId = null;
        const row = document.querySelector(`tr[onclick*="${docId}"]`);
        if (row) row.classList.remove('doc-row-just-updated');
      }
    }, 3000);

    this.showToast(this._t('toast_doc_saved').replace('{num}', num), "success");
    this.viewPublicDoc(docId);
  },

  /**
   * Marque une facture comme Payée instantanément (1-clic)
   * Met à jour l'état local, l'activité, et synchronise avec Supabase
   */
  markInvoiceAsPaid: async function (docId) {
    const doc = (this.state && Array.isArray(this.state.documents))
      ? this.state.documents.find(d => d.id === docId)
      : null;
    if (!doc) return;

    doc.status = 'paid';
    doc.amountPaid = Number(doc.total) || 0;

    // Activité enregistrée
    const currencyStr = doc.currency || (this.state.business && this.state.business.currency) || 'FCFA';
    this.state.activities = this.state.activities || [];
    this.state.activities.unshift({
      id: this.generateUUID(),
      timestamp: "À l'instant",
      type: 'payment',
      icon: 'check-circle',
      title: `Facture #${doc.number} payée`,
      details: `${(doc.total || 0).toLocaleString('fr-FR')} ${currencyStr} encaissés`
    });

    this.saveState();

    // Temporary highlight: automatically removed after max 3s
    this._recentlyUpdatedDocId = docId;
    setTimeout(() => {
      if (this._recentlyUpdatedDocId === docId) {
        this._recentlyUpdatedDocId = null;
        const row = document.querySelector(`tr[onclick*="${docId}"]`);
        if (row) row.classList.remove('doc-row-just-updated');
      }
    }, 3000);

    this.showToast(`Facture ${doc.number} marquée comme payée !`, "success");

    // Rafraîchir la vue active
    if (this.activeView === 'documents') {
      this.renderDocumentsTable();
    } else if (this.activeView === 'dashboard') {
      this.renderDashboard();
    } else if (this.activeView === 'public-doc') {
      this.renderPublicDocView();
    } else {
      this.renderCurrentView();
    }

    // Synchronisation Supabase en arrière-plan
    if (window.KivoDb && this.supabaseConnected) {
      try {
        const { error } = await window.KivoDb.supabase
          .from('documents')
          .update({
            status: 'paid',
            amount_paid: doc.amountPaid
          })
          .eq('id', doc.id);
        if (error) console.warn('[KivoApp] markInvoiceAsPaid cloud sync warning:', error);
      } catch (err) {
        console.warn('[KivoApp] markInvoiceAsPaid cloud error:', err);
      }
    }
  },

  /**
   * Triggers Refund for a Paid Invoice
   */
  refundInvoice: function (docId) {
    const doc = this.state.documents.find(d => d.id === docId);
    if (!doc) return;

    this.confirmAction(
      'Rembourser la facture ?',
      `Voulez-vous vraiment rembourser la facture ${doc.number} (${doc.total.toLocaleString('fr-FR')} ${doc.currency || 'FCFA'}) ?`,
      () => {
        window.PaymentProvider.processRefund(doc, "Remboursement demandé par le client", () => {
          this.showToast(this._t('toast_doc_refunded').replace('{num}', doc.number), "success");
          this.renderCurrentView();
        });
      },
      'Rembourser'
    );
  },

  /**
   * Confirmation modal trigger for destructive operations
   */
  confirmAction: function (title, message, actionCallback, actionLabel) {
    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-message').textContent = message;
    
    const actionBtn = document.getElementById('confirm-modal-action-btn');
    const newBtn = actionBtn.cloneNode(true);
    actionBtn.parentNode.replaceChild(newBtn, actionBtn);
    newBtn.textContent = actionLabel || 'Supprimer définitivement';

    newBtn.addEventListener('click', () => {
      this.closeModal('modal-confirm-delete');
      if (typeof actionCallback === 'function') {
        actionCallback();
      }
    });

    this.openModal('modal-confirm-delete');
  },

  confirmDeleteDocument: function (docId) {
    // Seul le propriétaire peut supprimer une facture, un devis ou un brouillon
    // de l'entreprise (le contrôle est aussi appliqué côté serveur par RLS).
    if (this.isTeamMember()) {
      this.showToast("Seul le propriétaire de l'entreprise peut supprimer une facture ou un brouillon.", 'warning', 6000);
      return;
    }
    const doc = this.state.documents.find(d => d.id === docId);
    const num = doc ? doc.number : 'ce document';
    
    this.confirmAction(
      this._t('modal_confirm_delete_title'),
      `${this._t('btn_delete')} #${num} ?`,
      () => {
        this.state.documents = this.state.documents.filter(d => d.id !== docId);
        this.saveState();
        if (window.KivoDb && this.supabaseConnected) {
          window.KivoDb.deleteDocument(docId).catch(e => {
            console.error('[KivoApp] deleteDocument error:', e);
            this.showToast(this.friendlySupabaseError(e, this._t('toast_doc_delete_error')), "error");
          });
        }
        this.showToast(this._t('toast_doc_deleted').replace('{num}', num), "info");
        this.renderCurrentView();
      }
    );
  },

  confirmDeleteClient: function (clientId) {
    const cli = this.state.clients.find(c => c.id === clientId);
    const name = cli ? cli.name : 'ce client';

    this.confirmAction(
      this._t('modal_delete_client_title'),
      this._t('modal_delete_client_msg').replace('{name}', name),
      () => {
        this.state.clients = this.state.clients.filter(c => c.id !== clientId);
        this.saveState();
        if (window.KivoDb && this.supabaseConnected) {
          window.KivoDb.deleteClient(clientId).catch(e => {
            console.error('[KivoApp] deleteClient error:', e);
            this.showToast(this.friendlySupabaseError(e, this._t('toast_client_delete_error')), "error");
          });
        }
        this.showToast(this._t('toast_client_deleted').replace('{name}', name), "info");
        this.renderClients();
      }
    );
  },

  /**
   * Navigates to Public Document View
   */
  viewPublicDoc: function (docId) {
    const doc = (this.state && Array.isArray(this.state.documents)) ? this.state.documents.find(d => String(d.id) === String(docId) || d.publicToken === docId || d.public_token === docId) : null;
    if (doc) {
      // Pré-génération immédiate du token public à l'ouverture de la facture
      this.ensurePublicToken(doc);
    }
    const token = (doc && (doc.publicToken || doc.public_token)) ? (doc.publicToken || doc.public_token) : docId;
    this.navigate('public-doc', `token=${token}`);
  },

  /**
   * Renders Public Client View (`/invoice/xxxxx` or `/quote/xxxxx`)
   */
  renderPublicDocView: async function () {
    const urlParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
    const token = urlParams.get('token') || urlParams.get('id');
    
    if (!token) {
      console.warn('[KivoApp] renderPublicDocView: No document ID or token provided.');
      return;
    }

    let doc = (this.state && Array.isArray(this.state.documents)) 
      ? this.state.documents.find(d => d.id === token || d.publicToken === token) 
      : null;
    let biz = (this.state && this.state.business) ? this.state.business : {};

    if (!doc && window.KivoDb && window.KivoDb.supabase) {
      try {
        console.log('[KivoApp] Loading document via secure public RPC (token:', token, ')');
        let cloudDoc = null;

        // 1. Appel sécurisé via fonction Postgres SECURITY DEFINER get_public_document
        const { data: rpcData, error: rpcErr } = await KivoDb.supabase.rpc('get_public_document', { p_token: token });
        if (rpcErr) {
          console.warn('[KivoApp] get_public_document RPC error:', rpcErr);
        }
        if (rpcData && Array.isArray(rpcData) && rpcData.length > 0) {
          cloudDoc = rpcData[0];
        } else if (rpcData && !Array.isArray(rpcData)) {
          cloudDoc = rpcData;
        }

        // 2. Si non trouvé par token et que l'utilisateur est connecté, tentative de lecture propriétaire par UUID
        if (!cloudDoc) {
          const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token);
          if (isUUID) {
            const { data: ownDoc } = await KivoDb.supabase.from('documents').select('*').eq('id', token).maybeSingle();
            if (ownDoc) cloudDoc = ownDoc;
          }
        }

        if (!cloudDoc) {
          this.showToast(this._t('toast_doc_not_found'), "danger");
          return;
        }

        // Parse items — stored as {lines:[], issueDate, dueDate, currency, ...} wrapper
        let pubItems = cloudDoc.items || [];
        let pubMeta = {};
        let pubIssueDate = cloudDoc.date_issued || cloudDoc.issue_date || '';
        let pubDueDate = cloudDoc.date_due || cloudDoc.due_date || '';
        let pubCurrency = cloudDoc.currency || 'FCFA';
        if (typeof pubItems === 'string') {
          try {
            const w = JSON.parse(pubItems);
            if (w && !Array.isArray(w) && Array.isArray(w.lines)) {
              pubMeta = w;
              pubItems = w.lines;
              pubIssueDate = w.issueDate || pubIssueDate;
              pubDueDate = w.dueDate || pubDueDate;
              pubCurrency = w.currency || pubCurrency;
            } else if (Array.isArray(w)) {
              pubItems = w;
            } else {
              pubItems = [];
            }
          } catch (_) { pubItems = []; }
        } else if (pubItems && !Array.isArray(pubItems) && Array.isArray(pubItems.lines)) {
          pubMeta = pubItems;
          pubIssueDate = pubItems.issueDate || pubIssueDate;
          pubDueDate = pubItems.dueDate || pubDueDate;
          pubCurrency = pubItems.currency || pubCurrency;
          pubItems = pubItems.lines;
        }

        const rawSub = parseFloat(cloudDoc.subtotal) || 0;
        const rawDisc = parseFloat(cloudDoc.discount) || 0;
        const rawRate = parseFloat(cloudDoc.tax_rate) || 0;
        let rawTax = parseFloat(cloudDoc.tax_amount) || 0;
        let rawTot = parseFloat(cloudDoc.total) || 0;

        let calcSub = rawSub;
        if (calcSub === 0 && Array.isArray(pubItems) && pubItems.length > 0) {
          calcSub = pubItems.reduce((acc, it) => acc + (parseFloat(it.total) || (parseFloat(it.price) * parseFloat(it.quantity)) || 0), 0);
        }
        if (rawTax === 0 && rawRate > 0 && calcSub > 0) {
          rawTax = Math.round((calcSub - rawDisc) * (rawRate / 100));
        }
        if (rawTot === 0 && calcSub > 0) {
          rawTot = Math.max(0, calcSub - rawDisc + rawTax);
        }

        const resolvedPubTpl = (pubMeta.templateId && pubMeta.templateId !== 'classic') ? pubMeta.templateId : 'minimalist';
        doc = Object.assign({}, pubMeta, {
          id: cloudDoc.id,
          userId: cloudDoc.user_id || '',
          number: cloudDoc.number,
          type: cloudDoc.type,
          status: cloudDoc.status,
          currency: pubCurrency,
          clientId: cloudDoc.client_id,
          clientName: cloudDoc.client_name || 'Client Destinataire',
          clientType: cloudDoc.client_type || 'B2C',
          clientTaxId: cloudDoc.client_tax_id || '',
          clientEmail: cloudDoc.client_email || '',
          clientPhone: cloudDoc.client_phone || '',
          issueDate: pubIssueDate,
          dueDate: pubDueDate,
          items: pubItems,
          subtotal: calcSub,
          discount: rawDisc,
          taxRate: rawRate,
          tax: rawTax,
          total: rawTot,
          amountPaid: parseFloat(cloudDoc.amount_paid) || 0,
          notes: cloudDoc.notes || '',
          terms: cloudDoc.conditions || '',
          viewsCount: cloudDoc.views_count || 0,
          templateId: resolvedPubTpl,
          visualTemplate: resolvedPubTpl
        });
        this._repairDocumentTotals(doc);

        if (cloudDoc.user_id) {
          const { data: cloudBiz, error: bizErr } = await KivoDb.supabase
            .from('business_settings')
            .select('*')
            .eq('user_id', cloudDoc.user_id)
            .maybeSingle();

          if (!bizErr && cloudBiz) {
            biz = {
              name: cloudBiz.company_name || cloudBiz.owner || 'Mon Entreprise',
              owner: cloudBiz.owner || '',
              email: cloudBiz.email || '',
              phone: cloudBiz.phone || '',
              address: cloudBiz.address || '',
              website: cloudBiz.website || '',
              taxId: cloudBiz.fiscal_id || '',
              currency: cloudBiz.currency || 'FCFA',
              logoUrl: cloudBiz.logo_url || '',
              logoText: cloudBiz.company_name ? cloudBiz.company_name.substring(0, 2).toUpperCase() : 'KM',
              visualTemplate: (cloudBiz.visual_template && cloudBiz.visual_template !== 'classic') ? cloudBiz.visual_template : 'minimalist',
              primaryColor: cloudBiz.primary_color || '#0F172A',
              secondaryColor: cloudBiz.secondary_color || '#64748B'
            };
          }
        }
      } catch (e) {
        console.error('[KivoApp] Public load error:', e);
        this.showToast(this._t('toast_doc_load_error'), "danger");
        return;
      }
    }

    if (!doc) {
      this.showToast(this._t('toast_doc_not_found_short'), "danger");
      return;
    }

    // Ensure fallback totals for local docs if missing (et persiste la correction)
    if (doc) {
      const repaired = this._repairDocumentTotals(doc);
      if (repaired) {
        try { this.saveState(); } catch (_) {}
        this._persistDocumentTotalsToCloud(doc);
      }
    }

    this._currentPublicDoc = doc;
    this._currentPublicBiz = biz;

    const isAuth = !!(window.KivoAuth && window.KivoAuth.user);
    const scopeId = (window.KivoDb && typeof window.KivoDb.dataScopeId === 'function') ? window.KivoDb.dataScopeId() : null;
    const isWorkspaceDoc = !!(this.state && Array.isArray(this.state.documents) && this.state.documents.some(d => d && String(d.id) === String(doc.id)));
    const isOwnerDoc = isAuth && (isWorkspaceDoc || (!!doc.userId && !!scopeId && String(doc.userId) === String(scopeId)));

    // Toggle back button visibility (only for authenticated workspace users)
    const pubBackBtn = document.getElementById('pub-back-btn');
    if (pubBackBtn) {
      pubBackBtn.style.display = isOwnerDoc ? 'inline-flex' : 'none';
    }

    // Marketing CTA (propose creating an account at bottom of public invoice — only for anonymous visitors)
    const marketingCta = document.getElementById('pub-kivo-marketing-cta');
    if (marketingCta) {
      marketingCta.style.display = isAuth ? 'none' : 'block';
    }

    // L'émetteur n'est jamais affiché sur la facture ou pour les clients/collaborateurs ;
    // seul le propriétaire voit l'émetteur dans son tableau de bord et Facturations.
    const emitterBanner = document.getElementById('pub-emitter-banner');
    if (emitterBanner) {
      emitterBanner.style.display = 'none';
      emitterBanner.innerHTML = '';
    }

    // ── Simple flèche "←" claire et grande positionnée à gauche du logo KIVO → liste des documents
    const backBtnContainer = document.getElementById('pub-back-btn');
    if (backBtnContainer) {
      backBtnContainer.innerHTML = isAuth ? `
        <button type="button" class="pub-arrow-back-btn" onclick="KivoApp.navigate('documents')"
          title="Retour aux documents" aria-label="Retour aux documents">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
        </button>` : '';
    }

    // Top action bar (right side) — edit, download, WhatsApp, mark as paid
    const topActions = document.getElementById('pub-top-actions');
    const rawPubStatus = (doc.status || '').toLowerCase().trim();
    const isDocPaid = rawPubStatus === 'paid' || rawPubStatus === 'payée' || rawPubStatus === 'payee';

    if (topActions) {
      topActions.innerHTML = `
        ${(isOwnerDoc && doc.type === 'invoice' && !isDocPaid && doc.status !== 'refunded') ? `
          <button class="btn btn-success btn-sm" onclick="KivoApp.markInvoiceAsPaid('${doc.id}')" style="display: inline-flex; align-items: center; gap: 5px; font-weight: 600;" title="Marquer comme payée">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            <span>Marquer payée</span>
          </button>
        ` : ''}
        ${isOwnerDoc ? `
          <button class="btn btn-secondary btn-sm" onclick="KivoApp.editDocument('${doc.id}')" style="display: inline-flex; align-items: center; gap: 5px;" title="Modifier le document">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            <span>Modifier</span>
          </button>
        ` : ''}
        <button class="btn btn-secondary btn-sm" onclick="KivoApp.downloadPdf('${doc.id}')" style="display: inline-flex; align-items: center; gap: 5px;" title="Télécharger le PDF">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          <span>PDF</span>
        </button>
      `;
    }

    const currencyStr = doc.currency || biz.currency || 'FCFA';

    // Increment document view count asynchronously in the cloud (uniquement pour les visiteurs/clients externes)
    // NOTE: Supabase v2 builders are NOT Promises until awaited — must use async IIFE, no .catch() on builder
    if (this.supabaseConnected && !isOwnerDoc) {
      const newViews = (doc.viewsCount || 0) + 1;
      const newStatus = doc.status === 'sent' ? 'viewed' : doc.status;
      
      const localDoc = (this.state && Array.isArray(this.state.documents)) ? this.state.documents.find(d => d.id === doc.id) : null;
      if (localDoc) {
        localDoc.viewsCount = newViews;
        localDoc.status = newStatus;
        this.saveState();
      }
      
      // Async IIFE — fire & forget, does NOT block rendering
      ;(async () => {
        try {
          const { error } = await KivoDb.supabase
            .from('documents')
            .update({ views_count: newViews, status: newStatus })
            .eq('id', doc.id);
          if (error) console.warn('[KivoApp] views_count update warning:', error.message);
        } catch (e) {
          console.warn('[KivoApp] Failed to update views_count:', e.message || e);
        }
      })();
    }

    // Unify rendering with builder and PDF via KivoTemplates.render
    const { renderedHtml, templateId, bgColor, docData } = this._getDocForRender(doc);
    const pubArea = document.getElementById('public-doc-printable-area');
    if (pubArea && renderedHtml) {
      const resolvedBg = bgColor || ((templateId === 'premium') ? '#181A20' : '#FFFFFF');
      const applyPublicPagination = () => {
        const pages = this._paginateRenderedHtml(renderedHtml, templateId, resolvedBg, docData);
        if (pages.length > 1) {
          pubArea.innerHTML = `<div class="kivo-paginated-pages-stack">${pages.map(pg => `
            <div class="kivo-paginated-page">
              <span class="kivo-page-chip no-print">Page ${pg.pageNum} / ${pg.totalPages}</span>
              ${pg.html}
            </div>`).join('')}</div>`;
          pubArea.style.background = 'transparent';
          pubArea.style.border = 'none';
          pubArea.style.boxShadow = 'none';
        } else {
          pubArea.innerHTML = pages.length ? pages[0].html : renderedHtml;
          pubArea.style.background = resolvedBg;
          pubArea.style.border = '';
          pubArea.style.boxShadow = '';
        }
        pubArea.style.padding = '0';
        pubArea.style.overflowX = 'hidden';
        pubArea.style.overflowY = 'visible';
        pubArea.style.height = 'auto';
        this._fitPublicPaper();
      };

      applyPublicPagination();
      pubArea.querySelectorAll('img').forEach(img => {
        if (!img.complete) {
          img.addEventListener('load', () => {
            applyPublicPagination();
          }, { once: true });
        }
      });
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          const singleSheet = pubArea.querySelector('.kivo-invoice-sheet');
          const hasSinglePageOnly = !pubArea.querySelector('.kivo-paginated-pages-stack');
          if (hasSinglePageOnly && singleSheet && singleSheet.scrollHeight > 1120) {
            applyPublicPagination();
          } else {
            this._fitPublicPaper();
          }
        }).catch(() => {});
      }
      requestAnimationFrame(() => this._fitPublicPaper());
      setTimeout(() => {
        const singleSheet = pubArea.querySelector('.kivo-invoice-sheet');
        const hasSinglePageOnly = !pubArea.querySelector('.kivo-paginated-pages-stack');
        if (hasSinglePageOnly && singleSheet && singleSheet.scrollHeight > 1120) {
          applyPublicPagination();
        } else {
          this._fitPublicPaper();
        }
      }, 160);
    }

    const pubBarLabel = document.getElementById('pub-bar-label');
    if (pubBarLabel) {
      if (doc.type === 'quote') {
        pubBarLabel.textContent = 'Montant du devis';
      } else if (isDocPaid) {
        pubBarLabel.textContent = 'Montant payé';
      } else if (rawPubStatus === 'refunded') {
        pubBarLabel.textContent = 'Montant remboursé';
      } else {
        pubBarLabel.textContent = 'Montant à régler';
      }
    }

    const pubBarTotal = document.getElementById('pub-bar-total');
    if (pubBarTotal) {
      pubBarTotal.textContent = (doc.total || 0).toLocaleString('fr-FR') + ' ' + currencyStr;
    }

    const btnContainer = document.getElementById('pub-bar-buttons-container');

    if (isOwnerDoc) {
      btnContainer.innerHTML = `
        ${(doc.type === 'invoice' && !isDocPaid && doc.status !== 'refunded') ? `
          <button class="btn btn-success" onclick="KivoApp.markInvoiceAsPaid('${doc.id}')" style="display:inline-flex; align-items:center; gap:6px; font-weight:600;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            Marquer comme payée
          </button>
        ` : ``}
        <button class="btn btn-secondary" onclick="KivoApp.downloadPdf('${doc.id}')">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display:inline-block; vertical-align:middle; margin-right:5px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Télécharger PDF
        </button>
        <button class="btn btn-secondary" onclick="KivoApp.printPdf()">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display:inline-block; vertical-align:middle; margin-right:5px;"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
          Imprimer
        </button>
        <button class="btn btn-whatsapp" onclick="KivoApp.shareOnWhatsApp('${doc.id}')">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" style="display:inline-block; vertical-align:middle; margin-right:5px;"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
          WhatsApp
        </button>
      `;
    } else {
      btnContainer.innerHTML = `
        <button class="btn btn-secondary" onclick="KivoApp.downloadPdf('${doc.id}')">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display:inline-block; vertical-align:middle; margin-right:5px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Télécharger PDF
        </button>
        <button class="btn btn-secondary" onclick="KivoApp.printPdf()">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display:inline-block; vertical-align:middle; margin-right:5px;"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
          Imprimer
        </button>
      `;
    }

    // Apply the configured template and colors
    this.updateDocumentPreviewVisuals();
    this._fitPublicPaper();
  },

  /**
   * Client accepts quote online
   */
  clientAcceptQuote: function (docId) {
    const doc = this.state.documents.find(d => d.id === docId);
    if (doc) {
      doc.status = 'accepted';
      this.state.activities.unshift({
        id: this.generateUUID(),
        timestamp: "À l'instant",
        type: 'quote_accepted',
        icon: 'check-circle',
        title: `Devis #${doc.number} accepté`,
        details: `Validé par ${doc.clientName}`
      });

      this.saveState();
      this.showToast(this._t('toast_doc_quote_accepted'), "success");
      this.renderPublicDocView();
    }
  },

  /**
   * Payment provider modal checkout trigger
   */
  openPaymentModal: function () {
    this.showToast('Le paiement en ligne des factures est temporairement indisponible.', 'info');
  },

  selectPaymentProvider: function () {},

  confirmOnlinePayment: function () {},

  recordInvoicePayment: function () {},

  recordInvoiceRefund: function (docId, amount, refundId, reason) {
    const doc = this.state.documents.find(d => d.id === docId);
    if (doc) {
      doc.status = 'refunded';

      this.state.activities.unshift({
        id: this.generateUUID(),
        timestamp: "À l'instant",
        type: 'refund',
        icon: 'rotate-ccw',
        title: `Remboursement effectué pour #${doc.number}`,
        details: `${amount.toLocaleString('fr-FR')} ${doc.currency || 'FCFA'} remboursés (ID: ${refundId})`
      });

      this.saveState();
    }
  },

  shareOnWhatsApp: async function (docOrId, isReminder = false) {
    const doc = (typeof docOrId === 'object' && docOrId !== null)
      ? docOrId
      : (this.state.documents || []).find(d => String(d.id) === String(docOrId));
    if (!doc) {
      console.warn('[KivoApp] shareOnWhatsApp: document introuvable pour', docOrId);
      this.showToast(this._t('toast_doc_not_found') || "Document introuvable", "warning");
      return;
    }

    const isQuote = doc.type === 'quote' || doc.type === 'devis';
    const warnMsg = isQuote
      ? this._t('toast_doc_cannot_share_draft_quote')
      : this._t('toast_doc_cannot_share_draft');

    const isDraft = doc.status === 'draft' || doc.status === 'brouillon';
    const hasNoItems = !Array.isArray(doc.items) || doc.items.length === 0;
    const hasZeroTotal = !doc.total || parseFloat(doc.total) <= 0;

    if (isDraft || hasNoItems || hasZeroTotal) {
      this.showToast(warnMsg, "warning");
      return;
    }

    let token = doc.public_token || doc.publicToken;
    const isTokenReady = token && token.length === 32 && !token.includes('-') && !token.startsWith('tok_');

    const openWhatsAppDirect = (finalToken) => {
      const publicUrl = finalToken
        ? `${window.location.origin}/#public-doc?token=${finalToken}`
        : `${window.location.origin}/#public-doc?id=${doc.id}`;
      const bizName = this.getBusinessName();

      let clientPhone = doc.clientPhone || doc.client_phone || '';
      if (!clientPhone && doc.clientId) {
        const cli = (this.state.clients || []).find(c => String(c.id) === String(doc.clientId));
        if (cli) clientPhone = cli.phone || cli.whatsapp || '';
      }

      const msgType = isReminder || doc.status === 'overdue' ? 'reminder' : (isQuote ? 'quote' : 'invoice');
      const msg = window.WhatsAppHelper.buildShareMessage(doc, bizName, publicUrl, msgType);
      const waUrl = window.WhatsAppHelper.getWhatsAppWebUrl(clientPhone, msg);

      console.log('[KivoApp] URL WhatsApp finale :', waUrl);
      window.open(waUrl, '_blank');
      this.showToast(isReminder ? 'Ouverture de WhatsApp (Relance)...' : (this._t('toast_whatsapp_opening') || 'Ouverture de WhatsApp...'), 'success');
    };

    if (isTokenReady) {
      // SYNCHRONE : Token pré-généré à l'ouverture, ouverture directe au clic sans blocage popup navigateur
      openWhatsAppDirect(token);
    } else {
      // Si le token n'est pas encore prêt quand l'utilisateur clique, affiche 'Lien en cours de génération...' pendant 1 seconde max, puis ouvre.
      this.showToast("Lien en cours de génération...", "info", 1000);

      try {
        await Promise.race([
          this.ensurePublicToken(doc),
          new Promise(resolve => setTimeout(resolve, 950))
        ]);
      } catch (err) {
        console.warn('[KivoApp] Erreur lors de la génération du token :', err);
      }

      const readyToken = doc.public_token || doc.publicToken;
      openWhatsAppDirect(readyToken);
    }
  },

  // Legacy — kept as no-op in case called from old HTML; modal-whatsapp-share is no longer used
  confirmWhatsAppShare: function () {
    this.closeModal('modal-whatsapp-share');
  },


  /**
   * Client CRM management
   */
  toggleClientTypeForm: function (type) {
    const taxGroup = document.getElementById('new-cli-taxid-group');
    const labelEl = document.getElementById('new-cli-name-label');
    
    if (type === 'B2B') {
      if (taxGroup) taxGroup.style.display = 'block';
      if (labelEl) labelEl.textContent = 'Nom commercial / Raison Sociale *';
    } else {
      if (taxGroup) taxGroup.style.display = 'none';
      if (labelEl) labelEl.textContent = 'Nom complet du particulier *';
    }
  },

  renderClients: function () {
    const tbody = document.getElementById('clients-list-tbody');
    if (!tbody) return;

    const biz = this.state.business;
    const currency = biz.currency || 'FCFA';

    if (this.state.clients.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="padding: 3.5rem 1.5rem; text-align: center; background: var(--bg-card, #FFFFFF); border-radius: 12px;">
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:0.75rem; max-width:400px; margin:0 auto;">
              <div style="width:60px; height:60px; border-radius:16px; background:var(--primary-lightest, #EFF6FF); border:1px solid var(--primary-border, #BFDBFE); display:flex; align-items:center; justify-content:center; color:var(--primary, #2563EB);">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                  <circle cx="9" cy="7" r="4"></circle>
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                  <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                </svg>
              </div>
              <div style="font-weight:700; font-size:1.05rem; color:var(--text-primary, #0F172A); font-family:var(--font-heading, 'Outfit', sans-serif);">Aucun client enregistré</div>
              <p style="color:var(--text-secondary, #64748B); font-size:0.875rem; margin:0; line-height:1.55; text-align:center;">
                Ajoutez vos clients pour suivre leur historique de facturation, leurs encaissements et leur solde en temps réel.
              </p>
              <button type="button" class="btn btn-primary" onclick="KivoApp.openNewClientModal()" style="margin-top:0.25rem; display:inline-flex; align-items:center; gap:0.45rem; padding:0.55rem 1.25rem; font-size:0.88rem;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                <span>+ Ajouter votre premier client</span>
              </button>
            </div>
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = this.state.clients.map(c => {
      // Compute real totals from documents
      const clientDocs = this.state.documents.filter(d => d.clientId === c.id || d.clientName === c.name);
      const totalInvoiced = clientDocs.reduce((sum, d) => sum + (d.total || 0), 0);
      const totalPaid = clientDocs
        .filter(d => d.status === 'paid' || d.status === 'accepted')
        .reduce((sum, d) => sum + (d.amountPaid || d.total || 0), 0);
      const balanceDue = Math.max(0, totalInvoiced - totalPaid);

      return `
      <tr>
        <td data-label="Client"><strong style="cursor: pointer; color: var(--primary);" onclick="KivoApp.openClientDetails('${c.id}')" title="Voir les détails et factures de ce client">${c.name}</strong> ${c.clientType ? `<span class="badge badge-accepted" style="font-size: 0.65rem;">${c.clientType}</span>` : ''}</td>
        <td data-label="Entreprise">${c.company || c.taxId || '-'}</td>
        <td data-label="Téléphone">${c.phone || '-'}</td>
        <td data-label="Facturé"><strong>${totalInvoiced.toLocaleString('fr-FR')} ${currency}</strong></td>
        <td data-label="Encaissé" style="color: var(--success-text);"><strong>${totalPaid.toLocaleString('fr-FR')} ${currency}</strong></td>
        <td data-label="Solde dû" style="color: ${balanceDue > 0 ? 'var(--danger-text)' : 'var(--success-text)'}"><strong>${balanceDue.toLocaleString('fr-FR')} ${currency}</strong></td>
        <td data-label="Actions" style="text-align: right; display: flex; gap: 0.35rem; justify-content: flex-end;">
          <button class="btn btn-secondary btn-sm" onclick="KivoApp.openClientDetails('${c.id}')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="10" r="3"/></svg> Détails</button>
          <button class="btn btn-secondary btn-sm" onclick="KivoApp.openEditClientModal('${c.id}')" title="Modifier ce client"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> Modifier</button>
          <button class="btn btn-secondary btn-sm" onclick="KivoApp.startNewDocumentForClient('${c.id}')">+ Facturer</button>
          <button class="btn btn-danger btn-sm" onclick="KivoApp.confirmDeleteClient('${c.id}')" title="Supprimer"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
        </td>
      </tr>
    `}).join('');
  },

  /**
   * Point 1 fix: Open the client creation modal pre-filled with existing data for editing.
   */
  openEditClientModal: function (clientId) {
    const c = this.state.clients.find(cl => cl.id === clientId);
    if (!c) return;

    // Reset form first (clear fields)
    const form = document.getElementById('modal-new-client');
    if (!form) return;

    // Set hidden ID so saveNewClient knows it's an edit
    const idEl = document.getElementById('new-cli-id');
    if (idEl) idEl.value = c.id;

    // Modal title
    const titleEl = document.getElementById('modal-new-client-title');
    if (titleEl) titleEl.textContent = 'Modifier le client';

    // Type radio
    const typeRadios = document.getElementsByName('new-cli-type');
    typeRadios.forEach(r => { r.checked = (r.value === (c.clientType || 'B2B')); });
    this.toggleClientTypeForm(c.clientType || 'B2B');

    // Fields
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
    set('new-cli-name', c.name);
    set('new-cli-contact', c.contactName);
    set('new-cli-email', c.email);
    set('new-cli-taxid', c.taxId);
    set('new-cli-address', c.address);
    // Le pays peut être stocké en ISO (« CG ») ou en nom (« Congo ») :
    // on le normalise vers l'ISO attendu par le sélecteur.
    const editCountry = this.getCountryInfo(c.country);
    set('new-cli-country', editCountry ? editCountry.iso : 'SN');

    // Phone: try to split prefix from number
    if (c.phone) {
      const prefixMatch = c.phone.match(/^(\+\d{1,4})\s(.+)$/);
      if (prefixMatch) {
        set('new-cli-phone-prefix', prefixMatch[1]);
        set('new-cli-phone', prefixMatch[2]);
      } else {
        set('new-cli-phone', c.phone);
      }
    } else {
      set('new-cli-phone', '');
    }

    // Trigger country change to update legalname label
    if (typeof this.onClientCountryChange === 'function') this.onClientCountryChange();

    this.openModal('modal-new-client');
  },

  openClientDetails: function (clientId) {
    const client = this.state.clients.find(c => c.id === clientId);
    if (!client) return;

    const biz = this.state.business;
    const currency = biz.currency || 'FCFA';

    // Compute real totals from documents
    const clientDocs = this.state.documents.filter(d => d.clientId === client.id || d.clientName === client.name);
    const totalInvoiced = clientDocs.reduce((sum, d) => sum + (d.total || 0), 0);
    const totalPaid = clientDocs
      .filter(d => d.status === 'paid' || d.status === 'accepted')
      .reduce((sum, d) => sum + (d.amountPaid || d.total || 0), 0);
    const balanceDue = Math.max(0, totalInvoiced - totalPaid);

    // Fill modal header
    const initials = client.name.split(' ').filter(w => w.length > 0).slice(0, 2).map(w => w[0].toUpperCase()).join('');
    const avatarEl = document.getElementById('crm-client-avatar');
    if (avatarEl) avatarEl.textContent = initials;
    const nameEl = document.getElementById('crm-client-name');
    if (nameEl) nameEl.textContent = client.name;
    const metaEl = document.getElementById('crm-client-meta');
    if (metaEl) metaEl.textContent = `${client.clientType || 'Client'} · ${clientDocs.length} document${clientDocs.length !== 1 ? 's' : ''}`;

    // Fill KPIs
    const inv = document.getElementById('crm-total-invoiced');
    const paid = document.getElementById('crm-total-paid');
    const due = document.getElementById('crm-balance-due');
    if (inv) inv.textContent = `${totalInvoiced.toLocaleString('fr-FR')} ${currency}`;
    if (paid) paid.textContent = `${totalPaid.toLocaleString('fr-FR')} ${currency}`;
    if (due) due.textContent = `${balanceDue.toLocaleString('fr-FR')} ${currency}`;

    // Fill contact info
    const contactEl = document.getElementById('crm-contact-info');
    if (contactEl) {
      const parts = [];
      if (client.email) parts.push(`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg> ${client.email}`);
      if (client.phone) parts.push(`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg> ${client.phone}`);
      if (client.address) parts.push(`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg> ${client.address}`);
      if (client.taxId) parts.push(`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg> ${client.legalFieldName || 'NINEA / SIRET'} : ${client.taxId}`);
      if (client.company) parts.push(`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg> ${client.company}`);
      contactEl.innerHTML = parts.map(p => `<span style="display:inline-flex;align-items:center;gap:4px;">${p}</span>`).join('');
    }

    // Fill document history
    const listEl = document.getElementById('crm-doc-list');
    if (listEl) {
      if (clientDocs.length === 0) {
        listEl.innerHTML = `<p style="color: var(--text-muted); text-align: center; padding: 1rem;">Aucun document pour ce client.</p>`;
      } else {
        const statusLabel = { draft: 'Brouillon', sent: 'Envoyée', viewed: 'Consultée', paid: 'Payée', accepted: 'Acceptée', overdue: 'Impayée', refunded: 'Remboursée' };
        const statusClass = { draft: '', sent: 'badge-sent', viewed: 'badge-viewed', paid: 'badge-paid', accepted: 'badge-accepted', overdue: 'badge-overdue', refunded: 'badge-overdue' };
        listEl.innerHTML = clientDocs
          .sort((a, b) => new Date(b.issueDate || 0) - new Date(a.issueDate || 0))
          .map(doc => `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 1rem; background: var(--bg-subtle); border-radius: var(--radius-md); border: 1px solid var(--border-color); cursor: pointer; transition: all 0.15s ease;" onmouseover="this.style.borderColor='var(--primary)';this.style.background='var(--primary-light)'" onmouseout="this.style.borderColor='var(--border-color)';this.style.background='var(--bg-subtle)'" onclick="KivoApp.closeModal('modal-client-details'); KivoApp.viewPublicDoc('${doc.id}');" title="Afficher cette facture">
            <div>
              <strong style="font-size: 0.95rem; color: var(--primary);">${doc.number}</strong>
              <div style="font-size: 0.8rem; color: var(--text-secondary);">${doc.type === 'quote' ? 'Devis' : 'Facture'} · Émis le ${doc.issueDate || '—'}</div>
            </div>
            <div style="text-align: right; display: flex; align-items: center; gap: 0.75rem;">
              <span class="badge ${statusClass[doc.status] || ''}">${statusLabel[doc.status] || doc.status}</span>
              <strong>${(doc.total || 0).toLocaleString('fr-FR')} ${doc.currency || currency}</strong>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
            </div>
          </div>
        `).join('');
      }
    }

    // Store current client ID for "new invoice" button
    this._crmCurrentClientId = clientId;

    this.openModal('modal-client-details');
  },

  filterInvoicesByClient: function (clientName) {
    const name = clientName || (this._crmCurrentClientId ? (this.state.clients.find(c => c.id === this._crmCurrentClientId)?.name) : '');
    this.closeModal('modal-client-details');
    this.navigate('billing');
    const searchInput = document.getElementById('search-docs-input');
    if (searchInput && name) {
      searchInput.value = name;
    }
    this.renderDocumentsTable('all', name || '');
  },

  startNewDocumentForClient: function (clientId) {
    const id = clientId || this._crmCurrentClientId;
    if (id) {
      const client = this.state.clients.find(c => c.id === id);
      if (client) {
        // Pre-set client in builder
        this.state.newDoc = this.state.newDoc || {};
        this.state.newDoc.clientId = client.id;
        this.state.newDoc.clientName = client.name;
      }
    }
    this.startNewDocument('invoice');
  },

  // ── Services & Prestations (Catalogue Articles & Prestations) ───────────

  /**
   * Rend la liste des articles et prestations du catalogue
   */
  renderServices: function () {
    const tbody = document.getElementById('services-list-tbody');
    if (!tbody) return;

    const catalog = (this.state && this.state.catalog) || [];
    const currency = this.state?.business?.currency || 'FCFA';

    if (catalog.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="padding: 3.5rem 1.5rem; text-align: center; border: none; background: transparent;">
            <div style="display: flex; flex-direction: column; align-items: center; gap: 0.75rem; max-width: 320px; margin: 0 auto;">
              <div style="width: 56px; height: 56px; border-radius: 16px; background: linear-gradient(135deg, rgba(99,102,241,0.12), rgba(139,92,246,0.12)); display: flex; align-items: center; justify-content: center; margin-bottom: 0.25rem;">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="url(#svc-grad)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                  <defs><linearGradient id="svc-grad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#6366f1"/><stop offset="100%" stop-color="#8b5cf6"/></linearGradient></defs>
                  <rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><line x1="12" y1="12" x2="12" y2="16"/><line x1="10" y1="14" x2="14" y2="14"/>
                </svg>
              </div>
              <div style="font-size: 1.05rem; font-weight: 700; color: var(--text-primary);">Aucun service ou prestation</div>
              <p style="font-size: 0.85rem; color: var(--text-muted); line-height: 1.5; margin: 0;">Ajoutez vos prestations ou produits pour les insérer directement dans vos factures et devis.</p>
            </div>
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = catalog.map(item => {
      const priceFmt = Number(item.price || 0).toLocaleString('fr-FR') + ' ' + currency;
      const taxLabel = (item.taxRate !== undefined && item.taxRate !== null && item.taxRate !== '') 
        ? `${item.taxRate} %` 
        : '-';
      const unitLabel = item.unit || 'unité';

      return `
        <tr>
          <td data-label="Désignation">
            <strong style="color: var(--text-primary); font-size: 0.95rem;">${item.name || 'Article sans nom'}</strong>
          </td>
          <td data-label="Description" style="color: var(--text-muted); font-size: 0.85rem; max-width: 280px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
            ${item.description || '<span style="opacity: 0.5;">—</span>'}
          </td>
          <td data-label="Prix unitaire" style="text-align: right; font-weight: 700; color: var(--text-primary);">
            ${priceFmt}
          </td>
          <td data-label="Unité" style="text-align: center;">
            <span class="badge" style="background: var(--bg-subtle); color: var(--text-secondary); border: 1px solid var(--border-color); font-size: 0.75rem; text-transform: uppercase;">
              ${unitLabel}
            </span>
          </td>
          <td data-label="TVA" style="text-align: center; font-size: 0.85rem; color: var(--text-secondary);">
            ${taxLabel}
          </td>
          <td data-label="Actions" style="text-align: right;">
            <div style="display: flex; gap: 0.35rem; justify-content: flex-end;">
              <button class="btn btn-secondary btn-sm" onclick="KivoApp.openEditCatalogItemModal('${item.id}')" title="Modifier cet article" style="padding: 4px 8px; font-size: 0.8rem;">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                <span>Modifier</span>
              </button>
              <button class="btn btn-danger btn-sm" onclick="KivoApp.confirmDeleteCatalogItem('${item.id}')" title="Supprimer cet article" style="padding: 4px 8px;">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  /**
   * Ouvre la modale d'ajout d'un nouvel article dans le catalogue
   */
  openNewCatalogItemModal: function () {
    const title = document.getElementById('modal-catalog-title');
    if (title) title.textContent = this._t('modal_catalog_title');

    const idInput = document.getElementById('item-modal-id');
    const nameInput = document.getElementById('item-modal-name');
    const descInput = document.getElementById('item-modal-desc');
    const priceInput = document.getElementById('item-modal-price');
    const unitSelect = document.getElementById('item-modal-unit');
    const taxInput = document.getElementById('item-modal-tax');

    if (idInput) idInput.value = '';
    if (nameInput) nameInput.value = '';
    if (descInput) descInput.value = '';
    if (priceInput) priceInput.value = '';
    if (unitSelect) unitSelect.value = 'unité';

    const defaultVat = this.state.business?.defaultVatRate !== undefined 
      ? this.state.business.defaultVatRate 
      : (this.state.business?.taxRate !== undefined ? this.state.business.taxRate : 0);
    if (taxInput) taxInput.value = defaultVat;

    this.openModal('modal-catalog-item');
    if (nameInput) setTimeout(() => nameInput.focus(), 100);
  },

  /**
   * Ouvre la modale de modification d'un article existant
   */
  openEditCatalogItemModal: function (itemId) {
    const item = (this.state.catalog || []).find(it => String(it.id) === String(itemId));
    if (!item) return;

    const title = document.getElementById('modal-catalog-title');
    if (title) title.textContent = this._t('modal_catalog_edit_title');

    const idInput = document.getElementById('item-modal-id');
    const nameInput = document.getElementById('item-modal-name');
    const descInput = document.getElementById('item-modal-desc');
    const priceInput = document.getElementById('item-modal-price');
    const unitSelect = document.getElementById('item-modal-unit');
    const taxInput = document.getElementById('item-modal-tax');

    if (idInput) idInput.value = item.id;
    if (nameInput) nameInput.value = item.name || '';
    if (descInput) descInput.value = item.description || '';
    if (priceInput) priceInput.value = (item.price !== undefined && item.price !== null) ? item.price : '';
    if (unitSelect) unitSelect.value = item.unit || 'unité';
    if (taxInput) {
      taxInput.value = (item.taxRate !== undefined && item.taxRate !== null && item.taxRate !== '')
        ? item.taxRate
        : (this.state.business?.defaultVatRate !== undefined ? this.state.business.defaultVatRate : 0);
    }

    this.openModal('modal-catalog-item');
    if (nameInput) setTimeout(() => nameInput.focus(), 100);
  },

  /**
   * Enregistre un article (ajout ou modification) dans le state et Supabase
   */
  saveCatalogItemForm: async function () {
    const nameEl = document.getElementById('item-modal-name');
    const priceEl = document.getElementById('item-modal-price');
    const descEl = document.getElementById('item-modal-desc');
    const unitEl = document.getElementById('item-modal-unit');
    const taxEl = document.getElementById('item-modal-tax');
    const idEl = document.getElementById('item-modal-id');

    const name = nameEl ? nameEl.value.trim() : '';
    if (!name) {
      this.showToast(this._t('toast_item_name_required'), "error");
      if (nameEl) nameEl.focus();
      return;
    }

    const priceRaw = priceEl ? priceEl.value : '';
    const price = parseFloat(priceRaw);
    if (isNaN(price) || price < 0) {
      this.showToast(this._t('toast_item_price_required'), "error");
      if (priceEl) priceEl.focus();
      return;
    }

    const desc = descEl ? descEl.value.trim() : '';
    const unit = unitEl ? unitEl.value : 'unité';
    let taxRate = parseFloat(taxEl ? taxEl.value : 0);
    if (isNaN(taxRate)) {
      taxRate = this.state.business?.defaultVatRate !== undefined 
        ? this.state.business.defaultVatRate 
        : (this.state.business?.taxRate !== undefined ? this.state.business.taxRate : 0);
    }

    const existingId = idEl ? idEl.value : '';
    const itemId = existingId || this.generateUUID();

    const itemObj = {
      id: itemId,
      name: name,
      description: desc,
      price: price,
      unit: unit,
      taxRate: taxRate
    };

    this.state.catalog = this.state.catalog || [];
    const existingIdx = this.state.catalog.findIndex(it => String(it.id) === String(itemId));
    if (existingIdx >= 0) {
      this.state.catalog[existingIdx] = itemObj;
    } else {
      this.state.catalog.unshift(itemObj);
    }

    this.saveState();

    // Synchronisation Supabase via saveCatalogItem (table catalog)
    if (window.KivoDb && this.supabaseConnected) {
      window.KivoDb.saveCatalogItem({
        id: itemObj.id,
        name: itemObj.name,
        description: itemObj.description,
        price: itemObj.price,
        unit: itemObj.unit,
        tax_rate: itemObj.taxRate
      }).catch(e => {
        console.error('[KivoApp] Supabase saveCatalogItem error:', e);
        this.showToast(this.friendlySupabaseError(e, this._t('toast_item_save_error')), "warning");
      });
    }

    this.closeModal('modal-catalog-item');
    this.populateBuilderCatalogDropdown();
    this.renderServices();
    this.showToast(this._t('toast_item_saved').replace('{name}', name), "success");
  },

  /**
   * Supprime un article/prestation du catalogue
   */
  confirmDeleteCatalogItem: async function (itemId) {
    const item = (this.state.catalog || []).find(it => String(it.id) === String(itemId));
    const itemName = item ? item.name : 'cette prestation';

    this.confirmAction(
      'Supprimer cet élément ?',
      this._t('modal_delete_item_confirm').replace('{name}', itemName),
      () => {
        this.state.catalog = (this.state.catalog || []).filter(it => String(it.id) !== String(itemId));
        this.saveState();

        if (window.KivoDb && this.supabaseConnected) {
          window.KivoDb.deleteCatalogItem(itemId).catch(e => {
            console.error('[KivoApp] Supabase deleteCatalogItem error:', e);
            this.showToast(this.friendlySupabaseError(e, this._t('toast_item_delete_error')), "error");
          });
        }

        this.populateBuilderCatalogDropdown();
        this.renderServices();
        this.showToast(this._t('toast_item_deleted').replace('{name}', itemName), "info");
      },
      'Supprimer'
    );
  },

  renderCatalog: function () {
    const container = document.getElementById('templates-grid-kivo');
    if (!container) return;

    const currentTmpl = this.state.business?.visualTemplate || 'minimalist';

    if (window.KivoTemplates && KivoTemplates.builtIn) {
      container.innerHTML = KivoTemplates.builtIn.map(tmpl => {
        const isActive  = tmpl.id === currentTmpl;
        const isLocked  = !this.canUse('template', tmpl.id);
        const reqTier   = this.getTemplateTierRequired(tmpl.id);
        const lockLabel = reqTier === 'business' ? 'BUSINESS' : 'PRO';
        const lockBg    = reqTier === 'business' ? '#0F172A' : '#4F46E5';
        const ctaText   = isActive ? 'Modèle actif' : isLocked ? (reqTier === 'business' ? 'Passer à Business' : 'Passer à Pro') : 'Utiliser ce modèle';
        return `
          <div class="kivo-template-card ${isActive ? 'active-card' : ''} ${isLocked ? 'template-locked' : ''}" data-template="${tmpl.id}" style="position:relative;">
            ${isLocked ? `
              <div style="position:absolute;top:8px;right:8px;z-index:5;background:${lockBg};color:white;font-size:0.68rem;font-weight:700;padding:2px 8px;border-radius:12px;display:inline-flex;align-items:center;gap:3px;">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                ${lockLabel}
              </div>` : ''}
            <div class="kivo-template-card-preview" style="${isLocked ? 'opacity:0.72;filter:grayscale(25%);' : ''}" onclick="KivoApp.openTemplateFullPreview('${tmpl.id}')" title="Cliquer pour agrandir la facture complète">
              ${KivoTemplates.miniPreview(tmpl.id)}
              <span class="kivo-template-preview-badge">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                Voir l'exemple complet
              </span>
            </div>
            <div class="kivo-template-card-body">
              <h3 class="kivo-template-card-title">${tmpl.name}</h3>
              <p class="kivo-template-card-desc">${tmpl.desc}</p>
              <button class="kivo-template-card-btn ${isActive ? 'active-template-btn' : ''}" onclick="${isLocked ? `KivoApp.showUpgradePrompt('template', '${tmpl.name}')` : `KivoApp.useTemplate('${tmpl.id}')`}">
                ${ctaText}
              </button>
            </div>
          </div>
        `;
      }).join('');
    }
    
    // Setup tabs logic if not already setup
    if (!this._templatesTabsSetup) {
      document.querySelectorAll('.kivo-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
          document.querySelectorAll('.kivo-tab').forEach(t => t.classList.remove('active'));
          e.currentTarget.classList.add('active');
          
          const tabId = e.currentTarget.getAttribute('data-tab');
          document.querySelectorAll('.kivo-templates-grid').forEach(grid => grid.style.display = 'none');
          
          const activeGrid = document.getElementById(`templates-grid-${tabId}`);
          if (activeGrid) activeGrid.style.display = 'grid';
        });
      });
      this._templatesTabsSetup = true;
    }
  },

  useTemplate: function (templateId) {
    // Vérifier accès au modèle
    if (!this.canUse('template', templateId)) {
      const tmplObj = window.KivoTemplates?.builtIn?.find(t => t.id === templateId);
      this.promptProTemplate(tmplObj ? tmplObj.name : templateId);
      return;
    }
    // Vérifier limite de documents
    if (!this.canUse('create_doc')) {
      this.showUpgradePrompt('create_doc');
      return;
    }
    // 1. Update business template in state
    this.state.business = this.state.business || {};
    this.state.business.visualTemplate = templateId;
    // Note: Ne jamais écraser automatiquement this.state.business.primaryColor
    // Le choix du modèle change uniquement la mise en page.

    // 2. Save implicitly to localStorage (and Supabase if connected)
    this.saveState();

    const tmplObj = window.KivoTemplates?.builtIn?.find(t => t.id === templateId);
    const tmplName = tmplObj ? tmplObj.name : templateId;
    this.showToast(this._t('toast_template_applied').replace('{name}', tmplName), 'success');

    // 3. Re-render catalog so active checkmark updates immediately
    this.renderCatalog();

    // 4. Open invoice document with this template applied
    this.startNewDocument('invoice');
    this.onBuilderTemplateChange(templateId);
  },

  getTemplatePalette: function (templateId) {
    const map = (window.KivoTemplates && window.KivoTemplates.defaultPalettes) || {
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
      mint:         { primary: '#4CB963', secondary: '#16A34A', bg: '#FFFFFF' },
      amber:        { primary: '#B91C1C', secondary: '#F59E0B', bg: '#FFFFFF' },
      terracotta:   { primary: '#B43B0B', secondary: '#E06C3A', bg: '#FFFFFF' },
      olive:        { primary: '#715C3A', secondary: '#E2E2E0', bg: '#FFFFFF' },
      ocean:        { primary: '#3B4CCA', secondary: '#06B6D4', bg: '#EAEEF2' },
      amberline:    { primary: '#E08E26', secondary: '#475569', bg: '#FFFFFF' },
      emeraldframe: { primary: '#2EB872', secondary: '#52585E', bg: '#FFFFFF' },
      skyblue:      { primary: '#2B72C9', secondary: '#1D4ED8', bg: '#FFFFFF' },
      noirslant:    { primary: '#33373B', secondary: '#64748B', bg: '#FFFFFF' },
      azurearrow:   { primary: '#1E73FF', secondary: '#475569', bg: '#FFFFFF' },
      tealcurve:    { primary: '#009E93', secondary: '#171C21', bg: '#FFFFFF' },
      cobaltarc:    { primary: '#1C7EC8', secondary: '#0D2C54', bg: '#F8FAFC' },
      skysplit:     { primary: '#0284C7', secondary: '#B8DCF2', bg: '#FFFFFF' },
      indigoedge:   { primary: '#24288E', secondary: '#374151', bg: '#FFFFFF' },
      studiosplit:  { primary: '#F59E0B', secondary: '#E5E7EB', bg: '#FFFFFF' },
      amberdots:    { primary: '#F59E0B', secondary: '#1F2937', bg: '#FFFFFF' },
      flamecorner:  { primary: '#EA580C', secondary: '#1E293B', bg: '#FFFFFF' },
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
    };
    return map[templateId] || map.minimalist;
  },

  onBuilderTemplateChange: function (templateId, keepColors = false) {
    // Guard PRO : revenir au template précédent et afficher l'invite d'upgrade si template verrouillé
    if (!this.canUse('template', templateId)) {
      const prevTemplate = this.state.business?.visualTemplate || 'minimalist';
      const sel = document.getElementById('builder-visual-template');
      if (sel) sel.value = prevTemplate;
      const tmplObj = window.KivoTemplates?.builtIn?.find(t => t.id === templateId);
      this.showUpgradePrompt('template', tmplObj ? tmplObj.name : templateId);
      return;
    }
    this.state.business = this.state.business || {};
    this.state.business.visualTemplate = templateId;

    if (!keepColors) {
      const palette = this.getTemplatePalette(templateId);
      this.setBuilderPresetColors(palette.primary, palette.secondary, palette.bg);
    } else {
      this.updateLiveInvoicePreview();
    }

    this.saveState();
    const tmplObj = window.KivoTemplates?.builtIn?.find(t => t.id === templateId);
    if (tmplObj) {
      this.showToast(this._t('toast_template_applied_invoice').replace('{name}', tmplObj.name), 'success');
    }
  },

  applyTemplateDefaultColors: function () {
    const tSelect = document.getElementById('builder-visual-template');
    const templateId = (tSelect && tSelect.value) ? tSelect.value : (this.state.business?.visualTemplate || 'minimalist');
    const palette = this.getTemplatePalette(templateId);
    this.setBuilderPresetColors(palette.primary, palette.secondary, palette.bg);
    this.showToast(this._t('toast_template_colors_applied'), 'info');
  },

  openTemplateEditor: function () {
    const modal = document.getElementById('modal-template-editor');
    if (!modal) return;
    const baseSel = document.getElementById('template-editor-base');
    if (baseSel && window.KivoTemplates && Array.isArray(window.KivoTemplates.builtIn)) {
      const prev = baseSel.value || 'corporate';
      baseSel.innerHTML = window.KivoTemplates.builtIn.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
      if (baseSel.querySelector(`option[value="${prev}"]`)) baseSel.value = prev;
    }
    
    const nameInput = document.getElementById('template-editor-name');
    if (nameInput) nameInput.value = '';
    const errEl = document.getElementById('template-editor-name-error');
    if (errEl) errEl.style.display = 'none';

    const pColor = (this.state.business && this.state.business.primaryColor) || '#2563EB';
    const sColor = (this.state.business && this.state.business.secondaryColor) || '#64748B';
    const bgColor = (this.state.business && this.state.business.docBgColor) || '#FFFFFF';

    const pInput = document.getElementById('template-editor-primary');
    const pText = document.getElementById('template-editor-primary-text');
    if (pInput) pInput.value = pColor;
    if (pText) pText.value = pColor;

    const sInput = document.getElementById('template-editor-secondary');
    const sText = document.getElementById('template-editor-secondary-text');
    if (sInput) sInput.value = sColor;
    if (sText) sText.value = sColor;

    const bgInput = document.getElementById('template-editor-bg');
    const bgText = document.getElementById('template-editor-bg-text');
    if (bgInput) bgInput.value = bgColor;
    if (bgText) bgText.value = bgColor;

    this.openModal('modal-template-editor');
    this.updateTemplateEditorMiniPreview();
  },

  openTemplateFullPreview: function (templateId) {
    if (!window.KivoTemplates) return;
    const modal = document.getElementById('modal-template-full-preview');
    const titleEl = document.getElementById('template-full-preview-title');
    const descEl = document.getElementById('template-full-preview-desc');
    const bodyEl = document.getElementById('template-full-preview-body');
    const useBtn = document.getElementById('template-full-preview-use-btn');
    if (!modal || !bodyEl) return;

    const tmplObj = KivoTemplates.builtIn.find(t => t.id === templateId);
    const isLocked = !this.canUse('template', templateId);
    if (titleEl) titleEl.textContent = tmplObj ? `Modèle : ${tmplObj.name}` : 'Aperçu du modèle';
    if (descEl) descEl.textContent = tmplObj ? `${tmplObj.desc} — Exemple complet KIVO MATIQUE` : 'Exemple complet KIVO MATIQUE';

    const sample = KivoTemplates.getPreviewSample(templateId);
    const fullHtml = KivoTemplates.render(templateId, sample);
    bodyEl.innerHTML = `<div style="width:794px;min-height:1123px;background:${sample.bgColor || '#fff'};box-shadow:0 20px 50px rgba(0,0,0,0.22);border-radius:4px;overflow:hidden;flex-shrink:0;">${fullHtml}</div>`;

    if (useBtn) {
      const reqTier = this.getTemplateTierRequired(templateId);
      useBtn.textContent = isLocked ? (reqTier === 'business' ? 'Passer à Business pour utiliser' : 'Passer à Pro pour utiliser') : 'Utiliser ce modèle';
      useBtn.onclick = () => {
        this.closeModal('modal-template-full-preview');
        if (isLocked) {
          this.showUpgradePrompt('template', tmplObj ? tmplObj.name : templateId);
        } else {
          this.useTemplate(templateId);
        }
      };
    }

    this.openModal('modal-template-full-preview');
  },

  updateTemplateEditorMiniPreview: function () {
    const previewContainer = document.getElementById('template-editor-mini-preview');
    if (!previewContainer) return;
    const baseTmpl = document.getElementById('template-editor-base')?.value || 'corporate';
    const primary = document.getElementById('template-editor-primary')?.value || '#2563EB';
    const secondary = document.getElementById('template-editor-secondary')?.value || '#64748B';
    const bg = document.getElementById('template-editor-bg')?.value || '#FFFFFF';

    if (window.KivoTemplates && typeof window.KivoTemplates.miniPreview === 'function') {
      previewContainer.innerHTML = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;">${window.KivoTemplates.miniPreview(baseTmpl, primary, secondary, bg)}</div>`;
    } else {
      previewContainer.innerHTML = `<div style="background:${bg}; width:100%; height:100%; display:flex; align-items:center; justify-content:center; color:${primary}; font-weight:700;">${baseTmpl.toUpperCase()}</div>`;
    }
  },

  saveTemplateFromModal: async function () {
    if (this.isTeamMember()) {
      this.showToast("Les modèles de l'entreprise sont gérés par le Directeur.", 'info');
      return;
    }
    const nameInput = document.getElementById('template-editor-name');
    const errEl = document.getElementById('template-editor-name-error');
    const name = nameInput ? nameInput.value.trim() : '';

    if (!name) {
      if (errEl) errEl.style.display = 'block';
      if (nameInput) nameInput.focus();
      return;
    }
    if (errEl) errEl.style.display = 'none';

    const baseTemplateId = document.getElementById('template-editor-base')?.value || 'corporate';
    const primaryColor = document.getElementById('template-editor-primary')?.value || '#2563EB';
    const secondaryColor = document.getElementById('template-editor-secondary')?.value || '#64748B';
    const bgColor = document.getElementById('template-editor-bg')?.value || '#FFFFFF';

    const custom = {
      id: 'custom-' + Date.now(),
      name: name,
      baseTemplateId: baseTemplateId,
      primaryColor: primaryColor,
      secondaryColor: secondaryColor,
      bgColor: bgColor,
      createdAt: new Date().toISOString()
    };

    if (!this.state.business) this.state.business = {};
    const biz = this.state.business;
    if (!biz.customTemplates) biz.customTemplates = [];
    biz.customTemplates.push(custom);
    this.saveState();

    try {
      if (window.KivoDb && typeof window.KivoDb.saveSettings === 'function') {
        await window.KivoDb.saveSettings({
          custom_templates: biz.customTemplates
        });
      } else if (window.KivoDb && window.KivoDb.supabase) {
        const userId = window.KivoAuth?.user?.id;
        if (userId) {
          await window.KivoDb.supabase.from('business_settings').update({
            custom_templates: biz.customTemplates
          }).eq('user_id', userId);
        }
      }

      const authUser = window.KivoAuth?.user;
      if (authUser && window.KivoDb?.supabase) {
        try {
          await window.KivoDb.supabase.from('custom_templates').upsert({
            id: custom.id,
            user_id: authUser.id,
            name: custom.name,
            base_template_id: custom.baseTemplateId,
            primary_color: custom.primaryColor,
            secondary_color: custom.secondaryColor,
            updated_at: new Date().toISOString()
          });
        } catch (_) {}
      }

      this.closeModal('modal-template-editor');
      this.renderTemplateGallery();
      this.showToast('Modèle « ' + custom.name + ' » créé et enregistré avec succès !', 'success');
    } catch (e) {
      console.error('[KivoApp] saveTemplateFromModal error:', e);
      this.closeModal('modal-template-editor');
      this.renderTemplateGallery();
      this.showToast('Modèle enregistré localement.', 'success');
    }
  },

  renderReminders: function () {
    const listEl = document.getElementById('reminders-doc-list');
    if (!listEl) return;

    const overdueDocs = this.state.documents.filter(d => d.type === 'invoice' && d.status !== 'paid' && d.status !== 'refunded');

    if (overdueDocs.length === 0) {
      listEl.innerHTML = `<p style="color: var(--text-muted); text-align: center; padding: 2rem;">Aucune facture en attente de relance !</p>`;
      return;
    }

    listEl.innerHTML = overdueDocs.map((doc, idx) => `
      <div class="card" style="cursor: pointer; border: ${idx === 0 ? '2px solid var(--primary)' : '1px solid var(--border-color)'}; padding: 1rem;" onclick="KivoApp.selectReminderDoc('${doc.id}')">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div>
            <strong>${doc.number} — ${doc.clientName}</strong>
            <div style="font-size: 0.8rem; color: var(--text-secondary);">Échéance: ${doc.dueDate}</div>
          </div>
          <span class="badge ${doc.status === 'overdue' ? 'badge-overdue' : 'badge-sent'}">${(doc.total).toLocaleString('fr-FR')} ${doc.currency || 'FCFA'}</span>
        </div>
      </div>
    `).join('');

    if (!this.activeReminderDocId && overdueDocs.length > 0) {
      this.selectReminderDoc(overdueDocs[0].id);
    }
  },

  selectReminderDoc: function (docId) {
    this.activeReminderDocId = docId;
    const doc = this.state.documents.find(d => d.id === docId);
    if (!doc) return;

    const reminder = window.KivoAI.generateReminder(doc, this.selectedReminderTone, this.state.business.name);
    document.getElementById('reminder-message-preview').value = reminder.text;
    document.getElementById('reminder-send-whatsapp').href = reminder.whatsappUrl;
  },

  setReminderTone: function (tone) {
    this.selectedReminderTone = tone;
    if (this.activeReminderDocId) {
      this.selectReminderDoc(this.activeReminderDocId);
    }
  },

  copyReminderText: function () {
    const text = document.getElementById('reminder-message-preview').value;
    navigator.clipboard.writeText(text).then(() => {
      this.showToast(this._t('toast_reminder_copied'), "info");
    });
  },

  // ─────────────────────────────────────────────────────────────
  // TEAM MANAGEMENT (Business Plan — 5 sièges, Directeur/Membre)
  // Toutes les opérations passent par KivoDb (Supabase) — AUCUNE écriture directe côté invité.
  // ─────────────────────────────────────────────────────────────────────────────────────────

  // Cache local des membres chargés depuis Supabase
  _teamMembers: [],

  openInviteMemberModal: async function () {
    if (!this.canUse('team')) {
      this.showUpgradePrompt('team');
      return;
    }
    // Charger les membres depuis Supabase pour vérifier le quota réel
    await this.loadTeamMembers();
    
    // 1 Directeur (propriétaire) + membres enregistrés
    const extraSeats = parseInt((this.state.business && this.state.business.extraSeats) || 0, 10);
    const totalSeats = 5 + extraSeats;
    const totalOccupied = 1 + (this._teamMembers ? this._teamMembers.length : 0);
    const isLimitReached = totalOccupied >= totalSeats;

    // Mise à jour du compteur X / N sièges
    const badgeEl = document.getElementById('invite-seats-badge');
    if (badgeEl) {
      badgeEl.textContent = `${totalOccupied} / ${totalSeats} siège${totalSeats > 1 ? 's' : ''}`;
      badgeEl.style.background = isLimitReached ? '#FEE2E2' : '#F1F5F9';
      badgeEl.style.color = isLimitReached ? '#B91C1C' : '#334155';
    }

    // Bannière si les 5 sièges sont occupés
    const limitBanner = document.getElementById('invite-seats-limit-banner');
    if (limitBanner) {
      limitBanner.style.display = isLimitReached ? 'block' : 'none';
    }

    // Bouton d'invitation désactivé si quota atteint
    const sendBtn = document.getElementById('btn-send-member-invite');
    if (sendBtn) {
      sendBtn.disabled = isLimitReached;
      sendBtn.style.opacity = isLimitReached ? '0.5' : '1';
      sendBtn.style.cursor = isLimitReached ? 'not-allowed' : 'pointer';
    }

    // Input email & champs création directe
    const emailInput = document.getElementById('invite-member-email');
    if (emailInput) {
      emailInput.value = '';
      emailInput.disabled = isLimitReached;
    }
    const nameInput = document.getElementById('invite-member-name');
    if (nameInput) {
      nameInput.value = '';
      nameInput.disabled = isLimitReached;
    }
    const pwdInput = document.getElementById('invite-member-password');
    if (pwdInput) {
      pwdInput.value = '';
      pwdInput.disabled = isLimitReached;
    }
    this.switchInviteModalMode('email');

    // Réinitialiser les sections corps et succès
    const formBody = document.getElementById('invite-form-body');
    if (formBody) formBody.style.display = 'block';
    const successBody = document.getElementById('invite-success-body');
    if (successBody) successBody.style.display = 'none';
    const errorEl = document.getElementById('invite-member-error');
    if (errorEl) {
      errorEl.style.display = 'none';
      errorEl.textContent = '';
    }

    this.openModal('modal-invite-member');
  },

  _inviteModalMode: 'email',

  switchInviteModalMode: function (mode) {
    const m = mode === 'direct' ? 'direct' : 'email';
    this._inviteModalMode = m;
    const tabEmail = document.getElementById('invite-mode-email');
    const tabDirect = document.getElementById('invite-mode-direct');
    const nameGrp = document.getElementById('invite-direct-name-group');
    const pwdGrp = document.getElementById('invite-direct-pwd-group');
    const btnText = document.getElementById('btn-send-invite-text');

    if (tabEmail) {
      tabEmail.style.background = m === 'email' ? '#FFFFFF' : 'transparent';
      tabEmail.style.color = m === 'email' ? '#0F172A' : '#64748B';
      tabEmail.style.boxShadow = m === 'email' ? '0 1px 3px rgba(15,23,42,0.08)' : 'none';
    }
    if (tabDirect) {
      tabDirect.style.background = m === 'direct' ? '#FFFFFF' : 'transparent';
      tabDirect.style.color = m === 'direct' ? '#0F172A' : '#64748B';
      tabDirect.style.boxShadow = m === 'direct' ? '0 1px 3px rgba(15,23,42,0.08)' : 'none';
    }
    if (nameGrp) nameGrp.style.display = m === 'direct' ? 'block' : 'none';
    if (pwdGrp) pwdGrp.style.display = m === 'direct' ? 'block' : 'none';
    if (btnText) btnText.textContent = m === 'direct' ? 'Créer le compte membre' : 'Envoyer l\'invitation';
  },

  sendMemberInvite: async function () {
    const errorEl = document.getElementById('invite-member-error');
    const showError = (msg) => {
      if (errorEl) {
        errorEl.textContent = msg;
        errorEl.style.display = 'block';
      }
      this.showToast(msg, 'error');
    };
    if (errorEl) { errorEl.style.display = 'none'; errorEl.textContent = ''; }

    if (this.isTeamMember()) {
      showError("Seul le propriétaire de l'entreprise peut inviter des membres.");
      return;
    }

    const isDirect = this._inviteModalMode === 'direct';
    const emailInput = document.getElementById('invite-member-email');
    const email = (emailInput ? emailInput.value : '').trim();
    const memberName = (document.getElementById('invite-member-name')?.value || '').trim();
    const memberPwd = document.getElementById('invite-member-password')?.value || '';

    if (!email || !email.includes('@') || !email.includes('.')) {
      showError("Veuillez saisir une adresse e-mail valide.");
      return;
    }

    if (isDirect) {
      if (!memberName) {
        showError("Veuillez saisir le nom complet du collaborateur.");
        return;
      }
      if (memberPwd.length < 6) {
        showError("Le mot de passe doit contenir au moins 6 caractères.");
        return;
      }
    }

    // Vérification d'affichage : le serveur reste l'autorité finale.
    const existing = (this._teamMembers || []).find(m => String(m.email || '').toLowerCase() === email.toLowerCase());
    if (existing && existing.status === 'active') {
      showError("Ce collaborateur fait déjà partie de votre équipe.");
      return;
    }

    const user = window.KivoAuth && window.KivoAuth.user;
    if (!user) { showError("Vous devez être connecté pour envoyer une invitation."); return; }

    // Spinner sur le bouton
    const sendBtn = document.getElementById('btn-send-member-invite');
    const btnText = document.getElementById('btn-send-invite-text');
    const btnSpinner = document.getElementById('btn-send-invite-spinner');
    const wasSendBtnDisabled = sendBtn ? sendBtn.disabled : false;
    if (sendBtn) sendBtn.disabled = true;
    if (btnText) btnText.textContent = isDirect ? "Création en cours..." : "Envoi en cours...";
    if (btnSpinner) btnSpinner.style.display = 'inline-block';

    try {
      const token = await this._getAuthAccessToken();
      if (!token) {
        this.handleSessionExpired();
        return;
      }

      const payload = isDirect
        ? { action: 'create_member', name: memberName, email, password: memberPwd, workspace: (this._workspace && this._workspace.workspace) || 'personal' }
        : { email, workspace: (this._workspace && this._workspace.workspace) || 'personal' };

      const res = await fetch('/api/team/invite', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 401 || data.error === 'NOT_AUTHENTICATED') {
        this.handleSessionExpired();
        return;
      }

      if (!res.ok) {
        const messages = {
          NOT_AUTHENTICATED: "Votre session a expiré. Reconnectez-vous puis réessayez.",
          TEAM_MEMBER: "Seul le propriétaire de l'entreprise peut inviter des membres.",
          PLAN_BUSINESS_REQUIRED: "Les invitations d'équipe sont réservées au forfait Business actif.",
          SEATS_FULL: `Tous vos ${data.totalSeats || 5} sièges sont déjà occupés. Ajoutez un siège supplémentaire pour inviter ce collaborateur.`,
          ALREADY_MEMBER: "Ce collaborateur fait déjà partie de votre équipe.",
          ACCOUNT_EXISTS: "Un compte KIVO existe déjà avec cette adresse. Basculez sur « Inviter par e-mail » pour lui envoyer un lien.",
          PASSWORD_TOO_SHORT: "Le mot de passe doit contenir au moins 6 caractères.",
          ACCOUNT_CREATION_FAILED: "Impossible de créer ce compte pour le moment. Réessayez.",
          EMAIL_INVALIDE: "Veuillez saisir une adresse e-mail valide.",
          SERVICE_ROLE_INVALID: "La configuration serveur est incomplète (clé Supabase). Contactez le support KIVO.",
          INVITATION_ECHOUEE: "L'invitation n'a pas pu être enregistrée. Réessayez dans un instant.",
          APP_URL_MISSING: "La configuration du serveur est incomplète. Contactez le support KIVO."
        };
        showError(messages[data.error] || data.message || "L'opération n'a pas pu être enregistrée. Réessayez.");
        return;
      }

      const formBody = document.getElementById('invite-form-body');
      const successBody = document.getElementById('invite-success-body');
      const successTitle = document.getElementById('invite-success-title');
      const linkInput = document.getElementById('invite-success-link');
      const linkWrap = document.getElementById('invite-success-link-wrap');
      const shareRow = document.getElementById('invite-success-share-row');
      const subtitleEl = document.getElementById('invite-success-subtitle');

      if (formBody) formBody.style.display = 'none';
      if (successBody) successBody.style.display = 'block';

      if (data.createdDirect) {
        this._lastInviteUrl = '';
        if (successTitle) successTitle.textContent = 'Compte collaborateur créé !';
        if (subtitleEl) subtitleEl.textContent = `${memberName} (${email}) est maintenant actif dans votre équipe et peut se connecter directement avec son mot de passe.`;
        if (linkWrap) linkWrap.style.display = 'none';
        if (shareRow) shareRow.style.display = 'none';
        this.showToast(`Compte créé et activé pour ${email}.`, 'success');
      } else {
        this._lastInviteUrl = data.inviteUrl;
        if (successTitle) successTitle.textContent = 'Invitation créée avec succès !';
        if (linkWrap) linkWrap.style.display = 'block';
        if (shareRow) shareRow.style.display = 'flex';
        if (linkInput) linkInput.value = data.inviteUrl || '';
        if (subtitleEl) {
          subtitleEl.textContent = data.emailSent
            ? `Un e-mail d'invitation a été envoyé à ${email}. Vous pouvez aussi copier ce lien.`
            : `L'invitation est créée pour ${email}. L'envoi automatique d'e-mail n'est pas encore configuré : partagez ce lien par WhatsApp ou copiez-le.`;
        }
        this.showToast(
          data.emailSent ? `Invitation envoyée à ${email}.` : `Invitation créée pour ${email}.`,
          'success'
        );
      }

      // Rafraîchir la liste et la vue équipe
      await this.loadTeamMembers();
      this.renderTeam();
    } catch (err) {
      console.error('[Team] Erreur invitation:', err);
      showError("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
    } finally {
      if (sendBtn) sendBtn.disabled = wasSendBtnDisabled;
      if (btnText) btnText.textContent = this._inviteModalMode === 'direct' ? 'Créer le compte membre' : "Envoyer l'invitation";
      if (btnSpinner) btnSpinner.style.display = 'none';
    }
  },

  copyInviteLink: function () {
    const linkInput = document.getElementById('invite-success-link');
    const url = (linkInput ? linkInput.value : '') || this._lastInviteUrl || '';
    if (!url) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => {
        const textSpan = document.getElementById('btn-copy-invite-text');
        if (textSpan) {
          const old = textSpan.textContent;
          textSpan.textContent = 'Copié !';
          setTimeout(() => { textSpan.textContent = old; }, 2000);
        }
        this.showToast('Lien d\'invitation copié dans le presse-papier !', 'success');
      }).catch(() => {
        this.fallbackCopyText(url);
      });
    } else {
      this.fallbackCopyText(url);
    }
  },

  shareInviteLinkWhatsApp: function () {
    const linkInput = document.getElementById('invite-success-link');
    const url = (linkInput ? linkInput.value : '') || this._lastInviteUrl || '';
    if (!url) return;
    const msg = encodeURIComponent(`Bonjour ! Voici votre lien d'invitation pour rejoindre notre équipe sur KIVO MATIQUE : ${url}`);
    window.open(`https://wa.me/?text=${msg}`, '_blank');
  },

  loadTeamMembers: async function () {
    const user = window.KivoAuth && window.KivoAuth.user;
    if (!user) { this._teamMembers = []; return; }
    const _kivoClient = window.KivoDb && window.KivoDb.supabase;
    if (!_kivoClient) return;
    const { data, error } = await _kivoClient
      .from('team_members')
      .select('id, email, role, name, status, invited_at, accepted_at, member_user_id, invite_token')
      .eq('user_id', user.id)
      .order('invited_at', { ascending: true });
    this._teamMembers = (error || !data) ? [] : data;
  },

  renderTeam: async function () {
    // Afficher l'écran verrouillé pour les forfaits non-Business
    const lockedScreen  = document.getElementById('team-locked-screen');
    const bizContent    = document.getElementById('team-business-content');

    // Un membre ne gère ni l'équipe ni l'abonnement : espace entreprise réservé
    // au propriétaire (Directeur).
    if (this.isTeamMember()) {
      const company = (this._workspace && this._workspace.companyName) || 'votre entreprise';
      if (lockedScreen) {
        const titleEl = lockedScreen.querySelector('.team-locked-title');
        const descEl  = lockedScreen.querySelector('.team-locked-desc');
        const btnEl   = lockedScreen.querySelector('.team-locked-btn');
        if (titleEl) titleEl.textContent = 'Espace membre';
        if (descEl)  descEl.textContent = `Vous faites partie de l'équipe de ${company}. La gestion des membres, des sièges et de l'abonnement est réservée au propriétaire.`;
        if (btnEl)   btnEl.style.display = 'none';
        lockedScreen.style.display = 'flex';
      }
      if (bizContent) bizContent.style.display = 'none';
      return;
    }

    if (!this.canUse('team')) {
      if (lockedScreen) {
        const titleEl = lockedScreen.querySelector('.team-locked-title');
        const descEl  = lockedScreen.querySelector('.team-locked-desc');
        const btnEl   = lockedScreen.querySelector('.team-locked-btn');
        if (titleEl) titleEl.textContent = "L'équipe est réservée au forfait Business";
        if (descEl)  descEl.textContent = 'Collaborez jusqu\'à 5 personnes sur votre compte, invitez vos associés ou comptables et attribuez des rôles (Directeur / Membre).';
        if (btnEl)   btnEl.style.display = '';
        lockedScreen.style.display = 'flex';
      }
      if (bizContent)   bizContent.style.display   = 'none';
      return;
    }
    if (lockedScreen) {
      const btnEl = lockedScreen.querySelector('.team-locked-btn');
      if (btnEl) btnEl.style.display = '';
      lockedScreen.style.display = 'none';
    }
    if (bizContent)   bizContent.style.display   = 'block';

    const biz = this.state.business || {};
    const owner      = biz.owner || biz.name || 'Propriétaire';
    const ownerEmail = biz.email || (window.KivoAuth && window.KivoAuth.user ? window.KivoAuth.user.email : '');

    // Recharger TOUJOURS depuis Supabase : le cache mémoire peut être périmé
    // (membre retiré dans un autre onglet, invitation supprimée…). On ne
    // s'appuie plus sur un cache éventuellement obsolète.
    await this.loadTeamMembers();
    const members = this._teamMembers;
    const activeCount = members.filter(m => m.status === 'active').length;
    const extraSeatsKpi = parseInt((this.state.business && this.state.business.extraSeats) || 0, 10);
    const maxSeats    = 5 + extraSeatsKpi;
    const totalSeats  = 1 + members.length; // 1 directeur + membres

    // ── KPIs ────────────────────────────────────────────────────────────────
    const seatsEl = document.getElementById('team-kpi-seats');
    if (seatsEl) seatsEl.innerHTML =
      `${totalSeats} <span style="font-size:1rem;color:var(--text-muted);font-weight:normal;">/ ${maxSeats} (Plan Business)</span>`;
    const countEl = document.getElementById('team-active-count');
    if (countEl) countEl.textContent = `${1 + activeCount} actif${(1 + activeCount) > 1 ? 's' : ''}`;

    // ── Ligne propriétaire ───────────────────────────────────────────────────
    const ownerAvatarEl = document.getElementById('team-owner-avatar');
    const ownerNameEl   = document.getElementById('team-owner-name');
    const ownerEmailEl  = document.getElementById('team-owner-email');
    const initOwner = owner.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase() || 'KM';
    if (ownerAvatarEl) ownerAvatarEl.textContent = initOwner;
    if (ownerNameEl)   ownerNameEl.textContent   = owner;
    if (ownerEmailEl)  ownerEmailEl.textContent  = ownerEmail;

    // ── Tableau des membres ──────────────────────────────────────────────────
    const tbody = document.getElementById('team-members-tbody');
    if (tbody) {
      const ownerRow = tbody.querySelector('tr');
      tbody.innerHTML = '';
      if (ownerRow) tbody.appendChild(ownerRow);

      if (members.length === 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td colspan="4" style="text-align:center;color:var(--text-muted);padding:2rem;font-size:0.9rem;">
          Aucun collaborateur invité pour l'instant.
        </td>`;
        tbody.appendChild(tr);
      } else {
        const permMap = (this._workspace && this._workspace.memberPermissionsMap) || {};
        const permShortLabels = {
          invoices: 'Factures',
          quotes: 'Devis',
          clients: 'Clients',
          analytics: 'Rapports',
          services: 'Services',
          catalog: 'Modèles',
          ai: 'IA'
        };
        members.forEach(m => {
          const tr = document.createElement('tr');
          const initials = (m.name || m.email).split(/[ @]/)[0].substring(0, 2).toUpperCase();
          const dateLabel = m.invited_at
            ? new Date(m.invited_at).toLocaleDateString('fr-FR')
            : '—';
          const statusBadge = m.status === 'active'
            ? `<span class="badge badge-paid">Actif</span>`
            : `<span class="badge" style="background:#FFF7ED;color:#C2410C;">En attente</span>`;
          const roleBadge = m.role === 'directeur'
            ? `<span class="badge" style="background:#EEF2FF;color:#4F46E5;">Directeur</span>`
            : `<span class="badge" style="background:#F0FDF4;color:#166534;">Membre</span>`;
          const rawPerms = m.permissions || permMap[m.id] || {
            invoices: true, quotes: true, clients: true, analytics: true,
            services: true, catalog: false, ai: false
          };
          const activePermBadges = Object.keys(permShortLabels)
            .filter(k => rawPerms[k] === true)
            .map(k => `<span style="font-size:0.7rem;padding:2px 6px;border-radius:999px;background:#EEF2FF;color:#4338CA;font-weight:600;">${permShortLabels[k]}</span>`)
            .join('');
          const avatarBg  = m.status === 'active' ? '#F0FDF4' : '#FFF7ED';
          const avatarCol = m.status === 'active' ? '#166534' : '#C2410C';
          tr.innerHTML = `
            <td>
              <div style="display:flex;align-items:center;gap:0.75rem;">
                <div class="avatar" style="width:34px;height:34px;font-size:0.85rem;background:${avatarBg};color:${avatarCol};font-weight:600;">${initials}</div>
                <div>
                  <div style="font-weight:600;color:var(--text-primary);">${escapeHtml(m.name || m.email)}</div>
                  <div style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(m.email)} · Invité le ${dateLabel}</div>
                </div>
              </div>
            </td>
            <td>${roleBadge}</td>
            <td>${statusBadge}</td>
            <td style="color:var(--text-muted);font-size:0.85rem;">
              <div style="display:flex;gap:0.25rem;flex-wrap:wrap;margin-bottom:0.45rem;">${activePermBadges || '<span style="font-size:0.75rem;color:#94A3B8;">Tableau de bord uniquement</span>'}</div>
              <div style="display:flex;align-items:center;gap:0.35rem;flex-wrap:wrap;">
                <button class="btn btn-secondary btn-sm"
                  onclick="KivoApp.openMemberPermissionsModal('${escapeHtml(m.id)}')"
                  style="font-size:0.75rem;padding:0.25rem 0.6rem;">Permissions</button>
                ${m.status === 'pending' && m.invite_token ? `
                <button class="btn btn-secondary btn-sm"
                  onclick="KivoApp.copyPendingInviteLink('${escapeHtml(m.invite_token)}', '${escapeHtml(m.email)}')"
                  style="font-size:0.75rem;padding:0.25rem 0.6rem;">Copier le lien</button>
                <button class="btn btn-secondary btn-sm"
                  onclick="KivoApp.resendTeamInvite('${escapeHtml(m.email)}')"
                  style="font-size:0.75rem;padding:0.25rem 0.6rem;">Renvoyer</button>` : ''}
                <button class="btn btn-danger btn-sm"
                  onclick="KivoApp.confirmRemoveMember('${escapeHtml(m.id)}', '${escapeHtml(m.email)}')"
                  style="font-size:0.75rem;padding:0.25rem 0.6rem;">Retirer</button>
              </div>
            </td>`;
          tbody.appendChild(tr);
        });
      }
    }

    // ── Brouillons membres ───────────────────────────────────────────────────
    const memberEmails = members.filter(m => m.status === 'active').map(m => m.email);
    const drafts = (this.state.documents || []).filter(d =>
      d.status === 'draft' && d.memberEmail && memberEmails.includes(d.memberEmail)
    );
    const draftsCard = document.getElementById('team-drafts-card');
    const draftsList = document.getElementById('team-drafts-list');
    if (draftsCard) draftsCard.style.display = drafts.length > 0 ? 'block' : 'none';
    if (draftsList) {
      draftsList.innerHTML = drafts.length === 0
        ? '<span style="color:var(--text-muted);font-size:0.85rem;">Aucun brouillon en cours.</span>'
        : drafts.map(d => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:0.75rem 0;border-bottom:1px solid var(--border-color);">
            <div>
              <strong>${d.number}</strong> — ${d.clientName || 'Client non défini'}
              <div style="font-size:0.8rem;color:var(--text-muted);">Par ${d.memberEmail}</div>
            </div>
            <span class="badge badge-draft">Brouillon</span>
          </div>`).join('');
    }
  },

  openMemberPermissionsModal: function (memberId) {
    if (this.isTeamMember()) {
      this.showToast("La gestion des permissions est réservée au Directeur.", 'warning');
      return;
    }
    const member = (this._teamMembers || []).find(m => m.id === memberId);
    if (!member) {
      this.showToast('Collaborateur introuvable.', 'error');
      return;
    }
    const permMap = (this._workspace && this._workspace.memberPermissionsMap) || {};
    const current = member.permissions || permMap[memberId] || {
      invoices: true,
      quotes: true,
      clients: true,
      analytics: true,
      services: true,
      catalog: false,
      ai: false
    };
    const idInput = document.getElementById('perm-modal-member-id');
    const labelEl = document.getElementById('perm-modal-member-label');
    if (idInput) idInput.value = memberId;
    if (labelEl) labelEl.textContent = member.name ? `${member.name} (${member.email})` : member.email;

    ['invoices', 'quotes', 'clients', 'analytics', 'services', 'catalog', 'ai', 'caisse'].forEach(k => {
      const chk = document.getElementById(`perm-chk-${k}`);
      if (chk) chk.checked = current[k] === true;
    });
    this.openModal('modal-member-permissions');
  },

  saveMemberPermissions: async function () {
    if (this.isTeamMember()) return;
    const memberId = document.getElementById('perm-modal-member-id')?.value;
    if (!memberId) return;

    const permissions = {};
    ['invoices', 'quotes', 'clients', 'analytics', 'services', 'catalog', 'ai', 'caisse'].forEach(k => {
      const chk = document.getElementById(`perm-chk-${k}`);
      permissions[k] = !!(chk && chk.checked);
    });

    const btn = document.getElementById('btn-save-member-perms');
    if (btn) { btn.disabled = true; btn.textContent = 'Enregistrement...'; }

    try {
      const token = await this._getAuthAccessToken();
      if (!token) {
        this.handleSessionExpired();
        return;
      }
      const res = await fetch('/api/team/invite', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'update_permissions',
          memberId,
          permissions,
          workspace: (this._workspace && this._workspace.workspace) || 'personal'
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 || data.error === 'NOT_AUTHENTICATED') {
        this.handleSessionExpired();
        return;
      }

      if (!res.ok) {
        this.showToast(data.message || 'Impossible de mettre à jour les permissions.', 'error');
        return;
      }
      const savedPerms = data.permissions || permissions;
      if (!this._workspace) this._workspace = { role: 'owner' };
      if (!this._workspace.memberPermissionsMap) this._workspace.memberPermissionsMap = {};
      this._workspace.memberPermissionsMap[memberId] = savedPerms;
      const mObj = (this._teamMembers || []).find(m => m.id === memberId);
      if (mObj) mObj.permissions = savedPerms;

      this.closeModal('modal-member-permissions');
      this.showToast('Permissions du collaborateur mises à jour.', 'success');
      this.renderTeam();
    } catch (e) {
      this.showToast('Erreur réseau lors de la mise à jour.', 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Enregistrer'; }
    }
  },

  _applyNewDocModalPermissions: function () {
    if (!this.isTeamMember()) return;
    const canInv = this.hasPermission('invoices');
    const canQuo = this.hasPermission('quotes');
    const canAi = this.hasPermission('ai');
    const canCat = this.hasPermission('catalog');

    const aiTab = document.getElementById('tab-btn-ai');
    if (aiTab) aiTab.style.display = canAi ? 'inline-flex' : 'none';
    const tplTab = document.getElementById('tab-btn-templates');
    if (tplTab) tplTab.style.display = canCat ? '' : 'none';

    const gSelect = document.getElementById('gallery-doc-type');
    if (gSelect) {
      const invOpt = gSelect.querySelector('option[value="invoice"]');
      const quoOpt = gSelect.querySelector('option[value="quote"]');
      if (invOpt) invOpt.style.display = canInv ? '' : 'none';
      if (quoOpt) quoOpt.style.display = canQuo ? '' : 'none';
      if (!canInv && canQuo) gSelect.value = 'quote';
      if (!canQuo && canInv) gSelect.value = 'invoice';
    }
    const freeCards = document.querySelectorAll('#tab-content-free [onclick*="startFreeDocument"]');
    freeCards.forEach(card => {
      const oc = card.getAttribute('onclick') || '';
      if (oc.includes("'quote'") && !canQuo) card.style.display = 'none';
      if (oc.includes("'invoice'") && !canInv) card.style.display = 'none';
    });
  },

  copyPendingInviteLink: function (token, email) {
    if (!token) return;
    const url = `${window.location.origin}/accept-invite.html?token=${encodeURIComponent(token)}${email ? '&email=' + encodeURIComponent(email) : ''}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => {
        this.showToast(`Lien d'invitation copié pour ${email || 'ce collaborateur'} !`, 'success');
      }).catch(() => {
        this.fallbackCopyText(url);
      });
    } else {
      this.fallbackCopyText(url);
    }
  },

  resendTeamInvite: async function (email) {
    if (!email || this.isTeamMember()) return;
    const token = await this._getAuthAccessToken();
    if (!token) {
      this.handleSessionExpired();
      return;
    }
    try {
      this.showToast(`Renvoi de l'invitation à ${email}…`, 'info');
      const res = await fetch('/api/team/invite', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          email,
          workspace: (this._workspace && this._workspace.workspace) || 'personal'
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 || data.error === 'NOT_AUTHENTICATED') {
        this.handleSessionExpired();
        return;
      }

      if (!res.ok) {
        this.showToast(data.message || data.error || 'Impossible de renvoyer l\'invitation.', 'error');
        return;
      }
      if (data.emailSent) {
        this.showToast(`Invitation renvoyée à ${email} (le lien reste identique).`, 'success');
      } else {
        this.showToast(`Lien prêt pour ${email} (envoi e-mail non configuré).`, 'info');
      }
      await this.loadTeamMembers();
      this.renderTeam();
    } catch (_) {
      this.showToast('Impossible de joindre le serveur.', 'error');
    }
  },

  confirmRemoveMember: function (memberId, memberEmail) {
    this.confirmAction(
      'Retirer ce membre ?',
      `Voulez-vous vraiment retirer ${memberEmail} de l'équipe ? Cette action est irréversible.`,
      () => this.removeMember(memberId),
      'Retirer'
    );
  },

  removeMember: async function (memberId) {
    if (this.isTeamMember()) {
      this.showToast("Seul le propriétaire peut retirer un membre.", 'info');
      return;
    }
    const token = await this._getAuthAccessToken();
    if (!token) {
      this.handleSessionExpired();
      return;
    }

    try {
      const res = await fetch('/api/team/invite', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'remove',
          memberId,
          workspace: (this._workspace && this._workspace.workspace) || 'personal'
        })
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 401 || data.error === 'NOT_AUTHENTICATED') {
        this.handleSessionExpired();
        return;
      }

      if (!res.ok) {
        const messages = {
          OWNER_ONLY: "Seul le propriétaire de l'entreprise peut retirer un membre.",
          MEMBRE_INTROUVABLE: "Ce membre n'existe plus (il a peut-être déjà été retiré).",
          MEMBRE_INVALIDE: 'Membre invalide.',
          SERVICE_ROLE_INVALID: 'La configuration serveur est incomplète. Contactez le support.',
          SUPPRESSION_ECHOUEE: 'La suppression a échoué. Réessayez.'
        };
        this.showToast(messages[data.error] || 'Erreur lors de la suppression.', 'error', 7000);
        return;
      }

      this.showToast("Membre retiré de l'équipe.", 'success');
      this._teamMembers = (this._teamMembers || []).filter(m => m.id !== memberId);
      this.renderTeam();
    } catch (err) {
      console.error('[Team] Erreur suppression membre :', err);
      this.showToast('Impossible de joindre le serveur. Réessayez.', 'error');
    }
  },

  /**
   * Auto-save builder as draft (debounced 1.5s) for collaborative workflows
   * The draft is flagged with status:'draft' and the member's email for Director visibility
   */
  _autoSaveDraftTimer: null,
  scheduleDraftAutoSave: function () {
    clearTimeout(this._autoSaveDraftTimer);
    this._autoSaveDraftTimer = setTimeout(() => {
      const userEmail = window.KivoAuth && window.KivoAuth.user ? window.KivoAuth.user.email : null;
      const role = this.isTeamMember()
        ? 'membre'
        : (this.state.business && this.state.business.teamMembers
          ? (this.state.business.teamMembers.find(m => m.email === userEmail) || {}).role
          : 'directeur');
      // Only auto-save members' work as drafts (Directors save explicitly)
      if (role !== 'membre') return;

      const num = (document.getElementById('builder-doc-number') || {}).value;
      if (!num) return;

      const existingId = (document.getElementById('builder-doc-id') || {}).value;
      // Reuse _currentDraftDocId so we never create duplicate rows across auto-saves
      if (!this._currentDraftDocId && !existingId) {
        this._currentDraftDocId = 'draft_' + Date.now();
      }
      const draftDoc = {
        id: existingId || this._currentDraftDocId,
        number: num,
        type: (document.getElementById('builder-doc-type') || {}).value || 'invoice',
        status: 'draft',
        memberEmail: userEmail,
        clientName: (() => {
          const sel = document.getElementById('builder-doc-client-select');
          if (!sel || !sel.value) return (document.getElementById('builder-client-name') || {}).value || '';
          const client = this.state.clients.find(c => c.id === sel.value);
          return client ? client.name : '';
        })(),
        total: (() => {
          const ttcEl = document.getElementById('builder-calc-total');
          return parseFloat((ttcEl ? ttcEl.textContent : '0').replace(/[^0-9.]/g, '')) || 0;
        })(),
        issueDate: new Date().toISOString().split('T')[0],
        updatedAt: new Date().toISOString()
      };

      const idx = this.state.documents.findIndex(d => d.id === draftDoc.id);
      if (idx !== -1) {
        this.state.documents[idx] = { ...this.state.documents[idx], ...draftDoc };
      } else {
        this.state.documents.unshift(draftDoc);
      }
      this.saveState();
    }, 1500);
  },

  renderAnalytics: function () {

    const container = document.getElementById('analytics-content');
    if (!container) return;

    const docs = (this.state && this.state.documents) || [];

    if (docs.length === 0) {
      container.innerHTML = `
        <div class="card" style="text-align:center;padding:4.5rem 2rem;max-width:640px;margin:2rem auto;border:1px dashed var(--border-color);border-radius:16px;background:var(--bg-card);">
          <div style="width:64px;height:64px;border-radius:16px;background:rgba(79,70,229,0.08);display:flex;align-items:center;justify-content:center;margin:0 auto 1.5rem;color:var(--primary);">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="20" x2="18" y2="10"></line>
              <line x1="12" y1="20" x2="12" y2="4"></line>
              <line x1="6" y1="20" x2="6" y2="14"></line>
            </svg>
          </div>
          <h3 style="font-size:1.3rem;font-weight:700;margin-bottom:0.6rem;color:var(--text-primary);font-family:var(--font-heading);">Aucune donnée statistique pour l'instant</h3>
          <p style="color:var(--text-muted);font-size:0.95rem;line-height:1.6;max-width:480px;margin:0 auto 2rem;">Créez et émettez vos premiers devis et factures. Vos statistiques apparaîtront ici automatiquement.</p>
          <button class="btn btn-primary" onclick="KivoApp.openNewDocModal('invoice')" style="padding:0.75rem 1.75rem;font-size:0.95rem;display:inline-flex;align-items:center;gap:0.5rem;margin:0 auto;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            <span>Créer mon premier document</span>
          </button>
        </div>
      `;
      return;
    }

    // ---- Data calculations ----
    const invoices = docs.filter(function(d) { return d.type === 'invoice'; });
    const quotes   = docs.filter(function(d) { return d.type === 'quote'; });

    var paidTotal = 0, pendingTotal = 0, overdueTotal = 0;
    var paidCount = 0, pendingCount = 0, overdueCount = 0, draftCount = 0;

    invoices.forEach(function(doc) {
      var tot = doc.total || 0;
      var s = (doc.status || '').toLowerCase().trim();
      var isPaid = s === 'paid' || s === 'payée' || s === 'payee';
      if (isPaid)                           { paidTotal    += tot; paidCount++;    }
      else if (s === 'overdue')             { overdueTotal += tot; overdueCount++; }
      else if (s === 'sent' || s === 'viewed') { pendingTotal += tot; pendingCount++; }
      else                                  { draftCount++; }
    });

    var totalInvoiced   = paidTotal + pendingTotal + overdueTotal;
    var recoveryRate    = totalInvoiced > 0 ? Math.round((paidTotal / totalInvoiced) * 100) : 0;
    var acceptedQ       = quotes.filter(function(q) { return q.status === 'accepted' || q.status === 'converted'; }).length;
    var quoteAccRate    = quotes.length > 0 ? Math.round((acceptedQ / quotes.length) * 100) : 0;
    var self = this;

    // ---- Top Clients ----
    var cmap = {};
    docs.forEach(function(d) {
      var n = d.clientName || 'Client divers';
      if (!cmap[n]) cmap[n] = { total: 0, docCount: 0 };
      cmap[n].total    += (d.total || 0);
      cmap[n].docCount += 1;
    });
    var topClients = Object.keys(cmap).map(function(n) {
      return { name: n, total: cmap[n].total, docCount: cmap[n].docCount };
    }).sort(function(a, b) { return b.total - a.total; }).slice(0, 5);
    var maxCT = topClients.length > 0 ? topClients[0].total : 1;

    // ---- Monthly stats (last 6 months) ----
    var mNames = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Août','Sep','Oct','Nov','Déc'];
    var now = new Date();
    var monthlyStats = [];
    for (var i = 5; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      var mIdx = d.getMonth();
      var y    = d.getFullYear();
      var mPaid = 0, mInvoiced = 0;
      invoices.forEach(function(inv) {
        var raw = inv.issueDate || inv.date || inv.createdAt;
        if (!raw) return;
        var dt = new Date(raw);
        if (isNaN(dt.getTime())) return;
        if (dt.getFullYear() === y && dt.getMonth() === mIdx) {
          mInvoiced += (inv.total || 0);
          var s = (inv.status || '').toLowerCase().trim();
          if (s === 'paid' || s === 'payée' || s === 'payee') mPaid += (inv.total || 0);
        }
      });
      monthlyStats.push({ label: mNames[mIdx], paid: mPaid, invoiced: mInvoiced });
    }
    var maxMV = Math.max.apply(null, monthlyStats.map(function(m) { return Math.max(m.invoiced, m.paid); }).concat([1]));

    // ---- SVG Grouped Bar Chart (Largeur sécurisée, zéro troncature) ----
    var cW = 560, aH = 130, padTop = 20, padLeft = 70;
    var nM = monthlyStats.length;
    var chartAreaW = cW - padLeft - 25;
    var gW = chartAreaW / nM;
    var bW = Math.min(22, gW * 0.32);
    var bg = bW * 0.45;

    var gridSvg = [0.25, 0.5, 0.75, 1].map(function(p) {
      var gy = (padTop + aH * (1 - p)).toFixed(1);
      var lbl = self.formatCurrency(maxMV * p);
      return '<line x1="' + padLeft + '" y1="' + gy + '" x2="' + (cW - 20) + '" y2="' + gy + '" stroke="var(--border-color,#E5E7EB)" stroke-width="1" stroke-dasharray="3,5"/>' +
             '<text x="' + (padLeft - 10) + '" y="' + (parseFloat(gy) + 4).toFixed(1) + '" text-anchor="end" font-size="9" fill="var(--text-muted,#9CA3AF)" font-family="Inter,sans-serif">' + lbl + '</text>';
    }).join('');

    var barsSvg = monthlyStats.map(function(m, idx) {
      var cx    = padLeft + gW * idx + gW / 2;
      var invH  = maxMV > 0 ? Math.max(3, (m.invoiced / maxMV) * aH) : 3;
      var paidH = maxMV > 0 ? Math.max(3, (m.paid    / maxMV) * aH) : 3;
      var invY  = padTop + aH - invH;
      var paidY = padTop + aH - paidH;
      var delay = (idx * 0.07).toFixed(2);
      var fInv  = m.invoiced > 0 ? self.formatCurrency(m.invoiced) : '';
      var fPaid = m.paid     > 0 ? self.formatCurrency(m.paid)     : '';
      return '<g>' +
        '<rect x="' + (cx - bg - bW).toFixed(1) + '" y="' + invY.toFixed(1) + '" width="' + bW + '" height="' + invH.toFixed(1) + '" rx="3" fill="#C7D2FE"' +
          ' style="transform-origin:' + (cx - bg - bW/2).toFixed(1) + 'px ' + (padTop + aH) + 'px;animation:kivo-bar-grow 0.55s cubic-bezier(.22,1,.36,1) ' + delay + 's both;">' +
          (fInv ? '<title>' + m.label + ' : Émis ' + fInv + '</title>' : '') + '</rect>' +
        '<rect x="' + (cx + bg).toFixed(1) + '" y="' + paidY.toFixed(1) + '" width="' + bW + '" height="' + paidH.toFixed(1) + '" rx="3" fill="#10B981"' +
          ' style="transform-origin:' + (cx + bg + bW/2).toFixed(1) + 'px ' + (padTop + aH) + 'px;animation:kivo-bar-grow 0.55s cubic-bezier(.22,1,.36,1) ' + delay + 's both;">' +
          (fPaid ? '<title>' + m.label + ' : Encaissé ' + fPaid + '</title>' : '') + '</rect>' +
        '<text x="' + cx.toFixed(1) + '" y="' + (padTop + aH + 16).toFixed(1) + '" text-anchor="middle" font-size="11" fill="var(--text-muted,#9CA3AF)" font-family="Inter,sans-serif">' + m.label + '</text>' +
      '</g>';
    }).join('');

    var svgBarChart = `
      <style>
        @keyframes kivo-bar-grow { from { transform:scaleY(0);opacity:0; } to { transform:scaleY(1);opacity:1; } }
      </style>
      <svg viewBox="0 0 ${cW} ${padTop + aH + 28}" style="width:100%;min-width:480px;display:block;" aria-label="Évolution mensuelle du CA">${gridSvg}${barsSvg}</svg>`;

    // ---- SVG Donut Chart (Garantie 100% visible par stroke circulaire SVG) ----
    var donutData = [
      { label: 'Payées',      val: paidCount,    color: '#10B981' },
      { label: 'En attente',  val: pendingCount, color: '#F59E0B' },
      { label: 'En retard',   val: overdueCount, color: '#EF4444' },
      { label: 'Brouillons',  val: draftCount,   color: '#6B7280' }
    ].filter(function(x) { return x.val > 0; });

    var totalDV = donutData.reduce(function(s, d) { return s + d.val; }, 0) || 1;
    var R = 48, DCX = 75, DCY = 75, strokeW = 16;
    var C = 2 * Math.PI * R; // ~301.59
    var cumOffset = 0;

    var donutSegs = donutData.map(function(d) {
      var frac = d.val / totalDV;
      var dash = (frac * C).toFixed(2);
      var curOffset = cumOffset;
      cumOffset += frac * C;
      return '<circle cx="' + DCX + '" cy="' + DCY + '" r="' + R + '" fill="none"' +
             ' stroke="' + d.color + '" stroke-width="' + strokeW + '"' +
             ' stroke-dasharray="' + dash + ' ' + C.toFixed(2) + '"' +
             ' stroke-dashoffset="' + (-curOffset).toFixed(2) + '"' +
             ' transform="rotate(-90 ' + DCX + ' ' + DCY + ')">' +
             '<title>' + d.label + ' : ' + d.val + '</title></circle>';
    }).join('');

    var donutLegend = donutData.map(function(d) {
      return '<div style="display:flex;align-items:center;gap:0.5rem;font-size:0.82rem;color:var(--text-secondary);">' +
        '<span style="width:10px;height:10px;border-radius:50%;background:' + d.color + ';flex-shrink:0;"></span>' +
        '<span>' + d.label + '</span>' +
        '<span style="margin-left:auto;font-weight:600;color:var(--text-primary);">' + d.val + '</span></div>';
    }).join('');

    var donutSvg = '<svg viewBox="0 0 150 150" style="width:100%;max-width:150px;display:block;margin:0 auto;" aria-label="Répartition des statuts">' +
      '<circle cx="' + DCX + '" cy="' + DCY + '" r="' + R + '" fill="none" stroke="var(--border-color,#E5E7EB)" stroke-width="' + strokeW + '" opacity="0.35"/>' +
      donutSegs +
      '<text x="' + DCX + '" y="' + (DCY - 2) + '" text-anchor="middle" font-size="20" font-weight="700" fill="var(--text-primary,#111827)" font-family="Outfit,sans-serif">' + invoices.length + '</text>' +
      '<text x="' + DCX + '" y="' + (DCY + 14) + '" text-anchor="middle" font-size="9.5" fill="var(--text-muted,#9CA3AF)" font-family="Inter,sans-serif">factures</text>' +
      '</svg>';

    // ---- Top Clients bars ----
    var clientColors = ['#4F46E5','#7C3AED','#2563EB','#059669','#D97706'];
    var clientBarsHtml = topClients.length === 0
      ? '<p style="color:var(--text-muted);font-size:0.9rem;text-align:center;padding:2rem 0;">Aucun client enregistré.</p>'
      : topClients.map(function(c, idx) {
          var pct   = maxCT > 0 ? Math.round((c.total / maxCT) * 100) : 0;
          var col   = clientColors[idx % clientColors.length];
          return '<div style="margin-bottom:1.1rem;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.3rem;">' +
              '<div style="display:flex;align-items:center;gap:0.5rem;">' +
                '<span style="width:22px;height:22px;border-radius:50%;background:' + col + '22;color:' + col + ';font-size:0.72rem;display:flex;align-items:center;justify-content:center;font-weight:700;">' + (idx+1) + '</span>' +
                '<span style="font-weight:600;font-size:0.88rem;color:var(--text-primary);max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + c.name + '">' + c.name + '</span>' +
                '<span style="font-size:0.73rem;color:var(--text-muted);">' + c.docCount + ' doc' + (c.docCount > 1 ? 's' : '') + '</span>' +
              '</div>' +
              '<span style="font-weight:700;font-size:0.88rem;font-family:var(--font-heading);color:var(--text-primary);white-space:nowrap;">' + self.formatCurrency(c.total) + '</span>' +
            '</div>' +
            '<div style="height:6px;background:var(--border-color,#F3F4F6);border-radius:99px;overflow:hidden;">' +
              '<div style="height:100%;width:' + pct + '%;background:' + col + ';border-radius:99px;transition:width 0.6s cubic-bezier(.22,1,.36,1);"></div>' +
            '</div></div>';
        }).join('');

    // ---- Render ----
    container.innerHTML = `
      <style>
        @keyframes kivo-bar-grow { from { transform:scaleY(0);opacity:0; } to { transform:scaleY(1);opacity:1; } }
      </style>

      <!-- KPI Row -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:1rem;margin-bottom:1.75rem;">
        <div class="card kpi-card" style="padding:1.2rem;border-left:3px solid #10B981;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:0.35rem;">
            <span style="color:var(--text-muted);font-size:0.8rem;font-weight:500;">CA Encaissé</span>
            <span style="display:inline-flex;padding:5px;border-radius:8px;background:rgba(16,185,129,0.1);color:#10B981;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            </span>
          </div>
          <div style="font-size:1.5rem;font-weight:700;color:#10B981;font-family:var(--font-heading);margin-bottom:0.15rem;">${this.formatCurrency(paidTotal)}</div>
          <span style="font-size:0.76rem;color:var(--text-muted);">${paidCount} facture${paidCount > 1 ? 's' : ''} réglée${paidCount > 1 ? 's' : ''}</span>
        </div>
        <div class="card kpi-card" style="padding:1.2rem;border-left:3px solid #F59E0B;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:0.35rem;">
            <span style="color:var(--text-muted);font-size:0.8rem;font-weight:500;">En attente</span>
            <span style="display:inline-flex;padding:5px;border-radius:8px;background:rgba(245,158,11,0.1);color:#F59E0B;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            </span>
          </div>
          <div style="font-size:1.5rem;font-weight:700;color:#F59E0B;font-family:var(--font-heading);margin-bottom:0.15rem;">${this.formatCurrency(pendingTotal + overdueTotal)}</div>
          <span style="font-size:0.76rem;color:var(--text-muted);">${overdueTotal > 0 ? self.formatCurrency(overdueTotal) + ' en retard' : 'Aucun retard'}</span>
        </div>
        <div class="card kpi-card" style="padding:1.2rem;border-left:3px solid var(--primary);">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:0.35rem;">
            <span style="color:var(--text-muted);font-size:0.8rem;font-weight:500;">Taux recouvrement</span>
            <span style="display:inline-flex;padding:5px;border-radius:8px;background:rgba(79,70,229,0.1);color:var(--primary);">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            </span>
          </div>
          <div style="font-size:1.5rem;font-weight:700;color:var(--text-primary);font-family:var(--font-heading);margin-bottom:0.15rem;">${recoveryRate}%</div>
          <span style="font-size:0.76rem;color:var(--text-muted);">Sur ${self.formatCurrency(totalInvoiced)} facturés</span>
        </div>
        <div class="card kpi-card" style="padding:1.2rem;border-left:3px solid #6366F1;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:0.35rem;">
            <span style="color:var(--text-muted);font-size:0.8rem;font-weight:500;">Acceptation Devis</span>
            <span style="display:inline-flex;padding:5px;border-radius:8px;background:rgba(99,102,241,0.1);color:#6366F1;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            </span>
          </div>
          <div style="font-size:1.5rem;font-weight:700;color:var(--text-primary);font-family:var(--font-heading);margin-bottom:0.15rem;">${quotes.length > 0 ? quoteAccRate + '%' : '—'}</div>
          <span style="font-size:0.76rem;color:var(--text-muted);">${quotes.length > 0 ? (acceptedQ + ' sur ' + quotes.length + ' devis') : 'Aucun devis émis pour le moment'}</span>
        </div>
      </div>

      <!-- Charts Grid -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:1.4rem;margin-bottom:1.75rem;">

        <!-- Grouped Bar Chart -->
        <div class="card" style="padding:1.5rem;grid-column:1/-1;overflow-x:auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:1.25rem;">
            <div>
              <h3 style="margin:0;font-size:1rem;font-weight:600;">Évolution mensuelle du CA</h3>
              <p style="margin:3px 0 0;font-size:0.78rem;color:var(--text-muted);">Facturation et encaissements — 6 derniers mois</p>
            </div>
            <div style="display:flex;gap:1rem;font-size:0.76rem;flex-shrink:0;">
              <span style="display:flex;align-items:center;gap:0.35rem;color:var(--text-muted);">
                <span style="width:10px;height:10px;border-radius:3px;background:#C7D2FE;display:inline-block;"></span>Émis
              </span>
              <span style="display:flex;align-items:center;gap:0.35rem;color:var(--text-muted);">
                <span style="width:10px;height:10px;border-radius:3px;background:#10B981;display:inline-block;"></span>Encaissé
              </span>
            </div>
          </div>
          ${svgBarChart}
        </div>

        <!-- Donut: Status distribution -->
        <div class="card" style="padding:1.5rem;">
          <div style="margin-bottom:1.25rem;">
            <h3 style="margin:0;font-size:1rem;font-weight:600;">Répartition des statuts</h3>
            <p style="margin:3px 0 0;font-size:0.78rem;color:var(--text-muted);">${invoices.length} facture${invoices.length > 1 ? 's' : ''} au total</p>
          </div>
          <div style="display:flex;align-items:center;gap:1.5rem;flex-wrap:wrap;">
            <div style="flex-shrink:0;width:150px;">${donutSvg}</div>
            <div style="flex:1;min-width:110px;display:flex;flex-direction:column;gap:0.6rem;">${donutLegend}</div>
          </div>
        </div>

        <!-- Top Clients -->
        <div class="card" style="padding:1.5rem;">
          <div style="margin-bottom:1.25rem;">
            <h3 style="margin:0;font-size:1rem;font-weight:600;">Top Clients</h3>
            <p style="margin:3px 0 0;font-size:0.78rem;color:var(--text-muted);">Volume d'affaires par client</p>
          </div>
          ${clientBarsHtml}
        </div>

      </div>
    `;
  },

  /**
   * Formateur centralisé de dates en format JJ/MM/AAAA.
   * Accepte string ISO, Date, timestamp ou falsy.
   * @param {string|Date|number} dateStr
   * @returns {string} Date formatée ou '-' si vide/invalide
   */
  fmtDate: function (dateStr) {
    if (!dateStr) return '-';
    try {
      const d = (dateStr instanceof Date) ? dateStr : new Date(dateStr);
      if (isNaN(d.getTime())) return '-';
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    } catch (_) {
      return '-';
    }
  },

  /**
   * Récupère la liste des documents correspondant au filtre et à la recherche actifs
   * dans la vue documents (#view-documents).
   * @returns {Array} Liste des documents filtrés
   */
  getFilteredDocuments: function () {
    let docs = (this.state && this.state.documents) || [];
    const activePill = document.querySelector('.doc-filter-pill-btn.active-pill');
    const filter = activePill ? (activePill.dataset.filter || 'all') : 'all';
    const searchInput = document.getElementById('doc-search-input');
    const searchQuery = searchInput ? searchInput.value : '';

    if (filter !== 'all') {
      if (filter === 'invoice' || filter === 'quote') {
        docs = docs.filter(d => d && d.type === filter);
      } else if (filter === 'draft') {
        docs = docs.filter(d => {
          if (!d) return false;
          const s = (d.status || '').toLowerCase().trim();
          return s === 'draft' || s === 'brouillon';
        });
      } else if (filter === 'overdue') {
        docs = docs.filter(d => {
          if (!d) return false;
          const s = (d.status || '').toLowerCase().trim();
          if (s === 'overdue') return true;
          const isPaid = s === 'paid' || s === 'payée' || s === 'payee';
          const isDraft = s === 'draft' || s === 'brouillon';
          if (d.type !== 'quote' && !isPaid && !isDraft && s !== 'refunded' && d.dueDate) {
            try {
              const dStr = String(d.dueDate);
              const dt = new Date(dStr + (dStr.includes('T') ? '' : 'T23:59:59'));
              return !isNaN(dt.getTime()) && dt < new Date();
            } catch (_) {}
          }
          return false;
        });
      } else if (filter === 'paid') {
        docs = docs.filter(d => {
          if (!d) return false;
          const s = (d.status || '').toLowerCase().trim();
          return s === 'paid' || s === 'payée' || s === 'payee';
        });
      } else {
        docs = docs.filter(d => d && (d.status || '').toLowerCase().trim() === filter.toLowerCase().trim());
      }
    }

    if (searchQuery && searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase().trim();
      docs = docs.filter(d =>
        d && (
          (d.number || '').toLowerCase().includes(q) ||
          (d.clientName || '').toLowerCase().includes(q)
        )
      );
    }
    return docs;
  },

  /**
   * Bascule l'affichage du menu déroulant d'export (Documents, Clients, Builder ou Statistiques).
   * @param {'docs'|'clients'|'builder'|'analytics'} scope
   */
  toggleExportDropdown: function (scope) {
    const EXPORT_MENUS = {
      docs: 'docs-export-menu',
      clients: 'clients-export-menu',
      builder: 'builder-export-menu',
      analytics: 'analytics-export-menu'
    };
    const menuId = EXPORT_MENUS[scope] || 'docs-export-menu';
    const menu = document.getElementById(menuId);
    if (!menu) return;
    const isVisible = menu.style.display === 'block';
    this.closeExportDropdown();
    if (!isVisible) {
      menu.style.display = 'block';
    }
  },

  /**
   * Ferme les menus déroulants d'exportation.
   * @param {'docs'|'clients'|'builder'|'analytics'} [scope]
   */
  closeExportDropdown: function (scope) {
    const EXPORT_MENUS = {
      docs: 'docs-export-menu',
      clients: 'clients-export-menu',
      builder: 'builder-export-menu',
      analytics: 'analytics-export-menu'
    };
    if (scope) {
      const menuId = EXPORT_MENUS[scope] || 'docs-export-menu';
      const menu = document.getElementById(menuId);
      if (menu) menu.style.display = 'none';
    } else {
      Object.values(EXPORT_MENUS).forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });
    }
  },

  /**
   * Charge ExcelJS 4.4.0 à la demande et exécute le callback
   */
  _ensureExcelJs: function (onReady) {
    if (window.ExcelJS) {
      onReady();
      return;
    }
    this.showToast('Chargement du module Excel...', 'info');
    if (this._loadingExcelJs) {
      this._excelJsCallbacks = this._excelJsCallbacks || [];
      this._excelJsCallbacks.push(onReady);
      return;
    }
    this._loadingExcelJs = true;
    this._excelJsCallbacks = [onReady];
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';
    script.onload = () => {
      this._loadingExcelJs = false;
      const cbs = this._excelJsCallbacks || [];
      this._excelJsCallbacks = [];
      cbs.forEach(fn => { try { fn(); } catch (e) { console.error('[KivoApp] ExcelJS callback error:', e); } });
    };
    script.onerror = () => {
      this._loadingExcelJs = false;
      this._excelJsCallbacks = [];
      this.showToast("Impossible de charger le module d'export Excel. Vérifiez votre connexion.", 'error');
    };
    document.head.appendChild(script);
  },

  /**
   * Parse une date ISO/YYYY-MM-DD en minuit UTC exact pour éviter le décalage d'un jour sous Excel
   */
  _parseExcelDateUtc: function (s) {
    if (!s) return null;
    const isoMatch = String(s).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      const y = parseInt(isoMatch[1], 10);
      const m = parseInt(isoMatch[2], 10);
      const d = parseInt(isoMatch[3], 10);
      if (y > 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return new Date(Date.UTC(y, m - 1, d));
      }
      return null;
    }
    const parsed = new Date(s);
    if (isNaN(parsed.getTime())) return null;
    return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
  },

  _translateDocStatusLabel: function (status, docType) {
    const s = String(status || 'draft').toLowerCase().trim();
    const map = {
      draft: 'Brouillon',
      brouillon: 'Brouillon',
      sent: docType === 'quote' ? 'Envoyé' : 'Envoyée',
      'envoyée': 'Envoyée',
      'envoyé': 'Envoyé',
      viewed: docType === 'quote' ? 'Consulté' : 'Consultée',
      'consultée': 'Consultée',
      paid: 'Payée',
      'payée': 'Payée',
      payee: 'Payée',
      overdue: 'En retard',
      'en retard': 'En retard',
      accepted: 'Accepté',
      'accepté': 'Accepté',
      'acceptée': 'Acceptée',
      cancelled: 'Annulé',
      'annulé': 'Annulé',
      'annulée': 'Annulée',
      rejected: 'Refusé',
      refunded: 'Remboursée',
      'remboursée': 'Remboursée',
      prospect: 'Prospect'
    };
    return map[s] || (status ? String(status) : 'Brouillon');
  },

  _unwrapDocItems: function (rawItems) {
    if (Array.isArray(rawItems)) return rawItems;
    if (rawItems && typeof rawItems === 'object' && Array.isArray(rawItems.lines)) return rawItems.lines;
    if (typeof rawItems === 'string') {
      try {
        const parsed = JSON.parse(rawItems);
        if (Array.isArray(parsed)) return parsed;
        if (parsed && Array.isArray(parsed.lines)) return parsed.lines;
      } catch (_) {}
    }
    return [];
  },

  /**
   * Extrait les données actuelles de la facture/devis ouvert dans le constructeur
   */
  getCurrentBuilderDocumentData: function () {
    const getVal = (id) => (document.getElementById(id)?.value || '').trim();
    const baseBiz = this.state.business || {};
    const num = getVal('builder-doc-number') || 'FAC-XXXX';
    const type = getVal('builder-doc-type') || 'invoice';
    const typeLabel = type === 'quote' ? 'Devis' : 'Facture';
    const currency = getVal('builder-doc-currency') || baseBiz.currency || 'FCFA';
    const clientId = getVal('builder-doc-client-select');
    const customClientName = getVal('builder-client-name');
    const clientObj = (this.state.clients || []).find(c => String(c.id) === String(clientId)) || {};
    const clientName = customClientName || clientObj.name || clientObj.company || 'Client Destinataire';
    const issueDate = getVal('builder-issue-date') || new Date().toISOString().split('T')[0];
    const dueDate = getVal('builder-due-date');
    const status = getVal('builder-doc-status') || 'draft';

    const issuerName = getVal('builder-biz-name') || this.getBusinessName();
    const issuerAddress = getVal('builder-biz-address') || baseBiz.address || '';
    const issuerPhone = getVal('builder-biz-phone') || baseBiz.phone || '';
    const issuerEmail = getVal('builder-biz-email') || baseBiz.email || '';
    const issuerLegal = getVal('builder-biz-legal') || baseBiz.legal || '';

    const items = [];
    let subtotal = 0;
    let totalTax = 0;

    const showVat = document.getElementById('builder-toggle-vat') ? document.getElementById('builder-toggle-vat').checked : true;
    const showDiscount = document.getElementById('builder-toggle-discount') ? document.getElementById('builder-toggle-discount').checked : false;
    const discountVal = parseFloat(document.getElementById('builder-discount-value')?.value) || 0;
    const discountType = getVal('builder-discount-type') || 'percent';
    const showDeposit = document.getElementById('builder-toggle-deposit') ? document.getElementById('builder-toggle-deposit').checked : false;
    const depositAmount = showDeposit ? (parseFloat(document.getElementById('builder-deposit-amount')?.value) || 0) : 0;
    const showPaymentMethods = document.getElementById('builder-toggle-payment-methods') ? document.getElementById('builder-toggle-payment-methods').checked : true;

    document.querySelectorAll('#builder-items-tbody .builder-item-card, #builder-items-tbody tr').forEach((tr, index) => {
      const name = (tr.querySelector('.item-name')?.value || '').trim();
      const qty = parseFloat(tr.querySelector('.item-qty')?.value) || 1;
      const unit = (tr.querySelector('.item-unit')?.value || '').trim();
      const price = parseFloat(tr.querySelector('.item-price')?.value) || 0;
      const taxRate = (showVat && tr.querySelector('.item-tax')) ? (parseFloat(tr.querySelector('.item-tax').value) || 0) : 0;
      let rowDiscount = parseFloat(tr.querySelector('.item-discount')?.value) || 0;
      if (!isFinite(rowDiscount) || rowDiscount < 0 || rowDiscount > 100) rowDiscount = 0;

      let totalHT = qty * price;
      if (rowDiscount > 0) {
        totalHT = Math.max(0, totalHT - (totalHT * (rowDiscount / 100)));
      }
      const taxAmount = showVat ? totalHT * (taxRate / 100) : 0;

      if (name || price > 0) {
        items.push({
          num: index + 1,
          name: name || 'Article',
          description: name || 'Article',
          quantity: qty,
          unit: unit || '',
          price: price,
          discount: rowDiscount,
          taxRate: taxRate,
          totalHT: totalHT,
          totalTTC: totalHT + taxAmount
        });
        subtotal += totalHT;
        totalTax += taxAmount;
      }
    });

    let globalDiscount = 0;
    if (showDiscount && discountVal > 0) {
      if (discountType === 'percent') {
        globalDiscount = subtotal * (discountVal / 100);
      } else {
        globalDiscount = discountVal;
      }
      globalDiscount = Math.min(globalDiscount, subtotal);
    }

    const taxableAmount = Math.max(0, subtotal - globalDiscount);
    const grandTotal = Math.max(0, taxableAmount + (showVat ? totalTax : 0));
    const balanceDue = Math.max(0, grandTotal - (showDeposit ? depositAmount : 0));

    return {
      num,
      docNum: num,
      type,
      docType: type,
      typeLabel,
      currency,
      biz: {
        name: issuerName,
        owner: baseBiz.owner || '',
        address: issuerAddress,
        phone: issuerPhone,
        email: issuerEmail,
        legal: issuerLegal,
        rccm: baseBiz.rccm || '',
        niu: baseBiz.niu || '',
        taxId: baseBiz.taxId || '',
        currency
      },
      client: {
        name: clientName,
        company: clientObj.company || '',
        address: getVal('builder-client-address') || clientObj.address || '',
        phone: getVal('builder-client-phone') || clientObj.phone || '',
        email: getVal('builder-client-email') || clientObj.email || '',
        taxId: getVal('builder-client-taxid') || clientObj.taxId || ''
      },
      clientName,
      issueDate,
      dueDate,
      status,
      issuerName,
      items,
      subtotal,
      discount: globalDiscount,
      globalDiscount,
      taxAmount: showVat ? totalTax : 0,
      totalTax: showVat ? totalTax : 0,
      grandTotal,
      deposit: showDeposit ? depositAmount : 0,
      depositAmount: showDeposit ? depositAmount : 0,
      balanceDue,
      terms: getVal('builder-terms'),
      notes: getVal('builder-notes'),
      paymentMethod: getVal('builder-payment-method'),
      paymentDetails: getVal('builder-payment-details'),
      showPaymentMethods,
      selectedPaymentMethods: typeof this.getSelectedPaymentMethodsFromBuilder === 'function'
        ? this.getSelectedPaymentMethodsFromBuilder()
        : [],
      paymentConfig: typeof this.getPaymentConfig === 'function'
        ? this.getPaymentConfig()
        : (baseBiz.paymentConfig || null)
    };
  },

  /**
   * Exporte la facture/devis courante du constructeur en format CSV (A7 : UTF-8 avec BOM, séparateur ;, règle vide = invisible)
   */
  exportCurrentDocCsv: function () {
    const rawData = this.getCurrentBuilderDocumentData();
    const view = (typeof window.buildDocumentView === 'function')
      ? window.buildDocumentView(rawData, this.state)
      : rawData;

    const escapeCsv = (str) => {
      const s = String(str == null ? '' : str);
      return '"' + s.replace(/"/g, '""') + '"';
    };

    const currency = (view.totals && view.totals.currency) || 'FCFA';
    const lines = [
      [escapeCsv('KIVO MATIQUE - Facturation & Gestion')],
      [escapeCsv('Type de document'), escapeCsv(view.doc ? view.doc.typeLabel : 'Facture')],
      [escapeCsv('Numéro'), escapeCsv(view.doc ? view.doc.num : '')],
      [escapeCsv('Émetteur'), escapeCsv(view.issuer ? view.issuer.name : '')],
      [escapeCsv('Client'), escapeCsv(view.client ? view.client.name : '')],
      [escapeCsv("Date d'émission"), escapeCsv(view.doc ? (view.doc.issueDateFormatted || view.doc.issueDate) : '')]
    ];

    if (view.doc && view.doc.dueDate) {
      lines.push([escapeCsv("Date d'échéance"), escapeCsv(view.doc.dueDateFormatted || view.doc.dueDate)]);
    }

    lines.push([escapeCsv('Statut'), escapeCsv(view.doc ? view.doc.statusLabel : 'Brouillon')]);
    lines.push([escapeCsv('Devise'), escapeCsv(currency)]);
    lines.push([]);

    // En-tête des articles
    lines.push([
      escapeCsv('N°'),
      escapeCsv('Description'),
      escapeCsv('Quantité'),
      escapeCsv('Unité'),
      escapeCsv('Prix unitaire (' + currency + ')'),
      escapeCsv('Remise (%)'),
      escapeCsv('TVA (%)'),
      escapeCsv('Total HT (' + currency + ')'),
      escapeCsv('Total TTC (' + currency + ')')
    ]);

    (view.items || []).forEach(it => {
      lines.push([
        escapeCsv(it.num),
        escapeCsv(it.description || it.name),
        escapeCsv(it.quantity),
        escapeCsv(it.unit || ''),
        escapeCsv(Number(it.price || 0).toFixed(2)),
        escapeCsv(Number(it.discount || 0).toFixed(2)),
        escapeCsv(Number(it.taxRate || 0).toFixed(2)),
        escapeCsv(Number(it.totalHT || 0).toFixed(2)),
        escapeCsv(Number(it.totalTTC || 0).toFixed(2))
      ]);
    });

    lines.push([]);
    lines.push([escapeCsv('Sous-total HT'), escapeCsv(Number(view.totals ? view.totals.subtotal : 0).toFixed(2))]);

    if (view.totals && view.totals.discount !== null && view.totals.discount > 0) {
      lines.push([escapeCsv('Remise globale'), escapeCsv((-Number(view.totals.discount)).toFixed(2))]);
    }
    if (view.totals && view.totals.taxAmount !== null && view.totals.taxAmount > 0) {
      lines.push([escapeCsv('TVA'), escapeCsv(Number(view.totals.taxAmount).toFixed(2))]);
    }
    lines.push([escapeCsv('Total TTC'), escapeCsv(Number(view.totals ? view.totals.grandTotal : 0).toFixed(2))]);

    if (view.totals && view.totals.deposit !== null && view.totals.deposit > 0) {
      lines.push([escapeCsv('Acompte versé'), escapeCsv(Number(view.totals.deposit).toFixed(2))]);
    }
    lines.push([escapeCsv('Solde net à payer'), escapeCsv(Number(view.totals ? view.totals.balanceDue : 0).toFixed(2))]);

    // Section moyens de paiement (uniquement si au moins un moyen avec coordonnées)
    if (view.payment && view.payment.hasPayment && view.payment.methods.length > 0) {
      lines.push([]);
      lines.push([escapeCsv('Moyens de paiement')]);
      view.payment.methods.forEach(m => {
        m.fields.forEach(f => {
          lines.push([escapeCsv(`${m.title} - ${f.label}`), escapeCsv(f.value)]);
        });
      });
    }

    const csvContent = lines.map(row => row.join(';')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const cleanNum = (view.doc && view.doc.num ? view.doc.num : 'DOC').replace(/[^a-zA-Z0-9-_]/g, '_');
    const issueDateStr = view.doc && view.doc.issueDate ? view.doc.issueDate : new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `KIVO_${cleanNum}_${issueDateStr}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.showToast('Export CSV téléchargé avec succès.', 'success');
  },

  /**
   * Exporte la facture/devis courante en Excel (.xlsx) conforme A6 :
   * 2 onglets ("Récapitulatif" + "Articles"), styles complets, cellules numériques formatées, ExcelJS.
   */
  exportCurrentDocExcel: function () {
    const self = this;
    const rawData = this.getCurrentBuilderDocumentData();
    const view = (typeof window.buildDocumentView === 'function')
      ? window.buildDocumentView(rawData, this.state)
      : rawData;

    const runExport = async () => {
      try {
        const ExcelJS = window.ExcelJS;
        const wb = new ExcelJS.Workbook();
        wb.creator = 'KIVO MATIQUE';
        wb.created = new Date();

        const parseExcelDate = (s) => self._parseExcelDateUtc(s);

        const currency = (view.totals && view.totals.currency) || 'FCFA';
        const isInt = ['FCFA', 'XOF', 'XAF'].includes(currency);
        const numFmt = isInt ? `#,##0 "${currency}"` : `#,##0.00 "${currency}"`;
        const primaryArgb = 'FF4F46E5'; // #4f46e5

        const borderThin = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };

        // ══════════════════════════════════════════════════════════════
        // FEUILLE 1 : "Récapitulatif" (A6)
        // ══════════════════════════════════════════════════════════════
        const wsRecap = wb.addWorksheet('Récapitulatif', {
          views: [{ showGridLines: true }]
        });
        // Colonne A >= 28, Colonne B >= 32
        wsRecap.columns = [
          { key: 'prop', width: 30 },
          { key: 'val',  width: 45 }
        ];

        // Ligne 1 : En-tête fond #4f46e5, texte blanc, gras
        const hRow = wsRecap.getRow(1);
        hRow.height = 25;
        const hA = hRow.getCell(1);
        hA.value = 'Propriété';
        hA.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
        hA.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primaryArgb } };
        hA.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
        hA.border = borderThin;

        const hB = hRow.getCell(2);
        hB.value = 'Valeur';
        hB.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
        hB.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primaryArgb } };
        hB.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
        hB.border = borderThin;

        let rIdx = 2;
        function addRow(prop, val, options = {}) {
          const row = wsRecap.getRow(rIdx);
          row.height = 22;
          const cA = row.getCell(1);
          const cB = row.getCell(2);

          cA.value = prop;
          cA.font = { name: 'Calibri', size: 9.5, bold: !!options.bold, color: { argb: 'FF1E293B' } };
          cA.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
          cA.border = borderThin;

          cB.value = val;
          cB.font = { name: 'Calibri', size: 9.5, bold: !!options.bold, color: { argb: options.color || 'FF0F172A' } };
          cB.alignment = { horizontal: options.align || 'left', vertical: 'middle', indent: options.align ? 0 : 1 };
          cB.border = borderThin;

          if (options.numFmt) {
            cB.numFmt = options.numFmt;
          }
          if (options.fill) {
            cA.fill = options.fill;
            cB.fill = options.fill;
          }
          rIdx++;
        }

        // Propriétés du document
        addRow('Document', (view.doc && view.doc.typeLabel) || 'Facture');
        addRow('Numéro', (view.doc && view.doc.num) || '', { bold: true });
        addRow('Émetteur', (view.issuer && view.issuer.name) || '');
        addRow('Client', (view.client && view.client.name) || '');

        const issueDateObj = parseExcelDate(view.doc && view.doc.issueDate);
        addRow("Date d'émission", issueDateObj || (view.doc && view.doc.issueDate) || '', {
          numFmt: issueDateObj ? 'dd/mm/yyyy' : undefined
        });

        if (view.doc && view.doc.dueDate) {
          const dueDateObj = parseExcelDate(view.doc.dueDate);
          addRow("Date d'échéance", dueDateObj || view.doc.dueDate, {
            numFmt: dueDateObj ? 'dd/mm/yyyy' : undefined
          });
        }

        // Statut en français (Brouillon, Envoyée, Payée, etc. - JAMAIS "draft")
        addRow('Statut', (view.doc && view.doc.statusLabel) || 'Brouillon', { bold: true });
        addRow('Devise', currency);

        // Totaux financiers (numériques alignés à droite)
        addRow('Sous-total HT', Number(view.totals ? view.totals.subtotal : 0), { align: 'right', numFmt: numFmt });

        // Lignes sans valeur supprimées (remise 0, acompte 0)
        if (view.totals && view.totals.discount !== null && view.totals.discount > 0) {
          addRow('Remise globale', -Number(view.totals.discount), { align: 'right', numFmt: numFmt, color: 'FFDC2626' });
        }
        if (view.totals && view.totals.taxAmount !== null && view.totals.taxAmount > 0) {
          addRow('TVA', Number(view.totals.taxAmount), { align: 'right', numFmt: numFmt });
        }
        addRow('Total TTC', Number(view.totals ? view.totals.grandTotal : 0), { bold: true, align: 'right', numFmt: numFmt });

        if (view.totals && view.totals.deposit !== null && view.totals.deposit > 0) {
          addRow('Acompte versé', Number(view.totals.deposit), { align: 'right', numFmt: numFmt });
        }
        addRow('Solde net à payer', Number(view.totals ? view.totals.balanceDue : 0), { bold: true, align: 'right', numFmt: numFmt });

        // Section "Moyens de paiement" UNIQUEMENT si au moins un moyen est sélectionné
        if (view.payment && view.payment.hasPayment && view.payment.methods.length > 0) {
          const secRow = wsRecap.getRow(rIdx);
          secRow.height = 24;
          const sA = secRow.getCell(1);
          sA.value = 'Moyens de paiement';
          sA.font = { name: 'Calibri', size: 10, bold: true, color: { argb: primaryArgb } };
          sA.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
          sA.border = borderThin;
          const sB = secRow.getCell(2);
          sB.value = '';
          sB.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
          sB.border = borderThin;
          rIdx++;

          view.payment.methods.forEach(m => {
            m.fields.forEach(f => {
              addRow(`${m.title} - ${f.label}`, f.value);
            });
          });
        }

        // ══════════════════════════════════════════════════════════════
        // FEUILLE 2 : "Articles" (ordre & colonnes complets alignés sur la facture)
        // ══════════════════════════════════════════════════════════════
        const wsArticles = wb.addWorksheet('Articles', {
          views: [{ state: 'frozen', xSplit: 0, ySplit: 1, showGridLines: true }]
        });
        wsArticles.columns = [
          { key: 'num',      width: 7  },
          { key: 'desc',     width: 40 },
          { key: 'qty',      width: 12 },
          { key: 'unit',     width: 13 },
          { key: 'price',    width: 19 },
          { key: 'discount', width: 13 },
          { key: 'taxRate',  width: 11 },
          { key: 'totalHT',  width: 21 },
          { key: 'totalTTC', width: 21 }
        ];

        const artHdr = wsArticles.getRow(1);
        artHdr.height = 25;
        [
          { col: 1, txt: 'N°',             align: 'center' },
          { col: 2, txt: 'Description',    align: 'left'   },
          { col: 3, txt: 'Quantité',       align: 'center' },
          { col: 4, txt: 'Unité',          align: 'center' },
          { col: 5, txt: 'Prix unitaire',  align: 'right'  },
          { col: 6, txt: 'Remise (%)',     align: 'center' },
          { col: 7, txt: 'TVA (%)',        align: 'center' },
          { col: 8, txt: 'Total HT',       align: 'right'  },
          { col: 9, txt: 'Total TTC',      align: 'right'  }
        ].forEach(h => {
          const c = artHdr.getCell(h.col);
          c.value = h.txt;
          c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
          c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primaryArgb } };
          c.alignment = { horizontal: h.align, vertical: 'middle', indent: h.align === 'left' ? 1 : 0 };
          c.border = borderThin;
        });

        let aRowIdx = 2;
        (view.items || []).forEach((it, idx) => {
          const r = wsArticles.getRow(aRowIdx);
          const descStr = String(it.description || it.name || 'Article');
          const lineCount = Math.max(1, descStr.split('\n').length, Math.ceil(descStr.length / 38));
          r.height = Math.max(22, Math.min(90, lineCount * 15 + 6));
          const zebraFill = (idx % 2 === 1) ? { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } } : null;

          const rowQty = Number(it.quantity) || 1;
          const rowPrice = Number(it.price) || 0;
          const rowDiscPct = Number(it.discount) || 0;
          const rowTaxPct = Number(it.taxRate) || 0;
          const rowHT = Number(it.totalHT != null ? it.totalHT : (rowQty * rowPrice * (1 - rowDiscPct / 100))) || 0;
          const rowTTC = Number(it.totalTTC != null ? it.totalTTC : (rowHT * (1 + rowTaxPct / 100))) || 0;

          const cells = [
            { col: 1, val: it.num || (idx + 1), align: 'center', fmt: '0' },
            { col: 2, val: descStr, align: 'left', wrap: true },
            { col: 3, val: rowQty, align: 'center', fmt: '#,##0.##' },
            { col: 4, val: it.unit || '-', align: 'center' },
            { col: 5, val: rowPrice, align: 'right', fmt: numFmt },
            { col: 6, val: rowDiscPct / 100, align: 'center', fmt: '0.## %' },
            { col: 7, val: rowTaxPct / 100, align: 'center', fmt: '0.## %' },
            { col: 8, val: rowHT, align: 'right', fmt: numFmt },
            { col: 9, val: rowTTC, align: 'right', fmt: numFmt, bold: true }
          ];
          cells.forEach(spec => {
            const c = r.getCell(spec.col);
            c.value = spec.val;
            c.font = { name: 'Calibri', size: 9.5, bold: !!spec.bold, color: { argb: 'FF1E293B' } };
            c.alignment = { horizontal: spec.align, vertical: 'middle', wrapText: !!spec.wrap, indent: spec.align === 'left' ? 1 : 0 };
            if (spec.fmt) c.numFmt = spec.fmt;
            if (zebraFill) c.fill = zebraFill;
            c.border = borderThin;
          });
          aRowIdx++;
        });

        const addArticlesSummaryRow = (label, amountVal, options = {}) => {
          const sRow = wsArticles.getRow(aRowIdx);
          sRow.height = 23;
          for (let ci = 1; ci <= 9; ci++) {
            const cell = sRow.getCell(ci);
            cell.border = options.topBorder ? { top: { style: 'thin', color: { argb: 'FF0F172A' } }, bottom: borderThin.bottom } : borderThin;
            if (options.highlightFill) cell.fill = options.highlightFill;
          }
          const lblCell = sRow.getCell(8);
          lblCell.value = label;
          lblCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: options.color || 'FF0F172A' } };
          lblCell.alignment = { horizontal: 'right', vertical: 'middle' };

          const valCell = sRow.getCell(9);
          valCell.value = Number(amountVal) || 0;
          valCell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: options.valColor || 'FF0F172A' } };
          valCell.alignment = { horizontal: 'right', vertical: 'middle' };
          valCell.numFmt = numFmt;
          aRowIdx++;
        };

        aRowIdx++;
        addArticlesSummaryRow('Sous-total HT', view.totals ? view.totals.subtotal : 0, { topBorder: true });
        if (view.totals && view.totals.discount > 0) {
          addArticlesSummaryRow('Remise globale', -Number(view.totals.discount), { color: 'FFDC2626', valColor: 'FFDC2626' });
        }
        if (view.totals && view.totals.taxAmount > 0) {
          addArticlesSummaryRow('TVA', view.totals.taxAmount);
        }
        addArticlesSummaryRow('Total TTC', view.totals ? view.totals.grandTotal : 0, {
          valColor: primaryArgb,
          highlightFill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF2FF' } }
        });
        if (view.totals && view.totals.deposit > 0) {
          addArticlesSummaryRow('Acompte versé', view.totals.deposit);
          addArticlesSummaryRow('Solde net à payer', view.totals.balanceDue, { valColor: primaryArgb });
        }

        // ── Génération du fichier Excel ─────────────────────────────────
        const buffer = await wb.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const cleanNum = ((view.doc && view.doc.num) || 'DOC').replace(/[^a-zA-Z0-9-_]/g, '_');
        const issueDateStr = (view.doc && view.doc.issueDate) ? view.doc.issueDate : new Date().toISOString().slice(0, 10);
        a.href = url;
        // Nom : KIVO_FAC-2026-1004_2026-11-02.xlsx (A6)
        a.download = `KIVO_${cleanNum}_${issueDateStr}.xlsx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        self.showToast('Export Excel généré avec succès.', 'success');
      } catch (err) {
        console.error('[KivoApp] exportCurrentDocExcel error:', err);
        self.showToast("Erreur lors de la génération du fichier Excel.", 'error');
      }
    };

    this._ensureExcelJs(runExport);
  },

  /**
   * Export CSV des documents filtrés.
   * Accessible à tous les forfaits (Gratuit, Pro, Business).
   * Format UTF-8 avec BOM (\uFEFF) et séparateur point-virgule (;).
   */
  exportDocsCsv: function () {
    const docs = this.getFilteredDocuments();
    if (!docs || docs.length === 0) {
      this.showToast('Aucun document à exporter.', 'warning');
      return;
    }

    const defaultCurrency = (this.state && this.state.business && this.state.business.currency) || 'FCFA';
    const isOwner = !this.isTeamMember();
    const headers = [
      'Numéro',
      'Type',
      'Client',
      ...(isOwner ? ['Émis par'] : []),
      "Date d'émission",
      'Échéance',
      'Statut',
      'Devise',
      'Sous-total HT',
      'Remise',
      'TVA',
      'Total TTC',
      'Montant payé',
      'Solde dû'
    ];

    const escapeCsv = (str) => {
      const s = String(str == null ? '' : str);
      return '"' + s.replace(/"/g, '""') + '"';
    };

    const rows = docs.map(d => {
      this._repairDocumentTotals(d);
      const typeLabel = d.type === 'invoice' ? 'Facture' : (d.type === 'quote' ? 'Devis' : d.type || '-');
      const s = (d.status || '').toLowerCase().trim();
      const isPaid = s === 'paid' || s === 'payée' || s === 'payee';
      const total = Number(d.total) || 0;
      const paid = Number(d.amountPaid != null ? d.amountPaid : (isPaid ? total : 0)) || 0;
      const balance = Math.max(0, total - paid);
      const docCurrency = d.currency || defaultCurrency;
      const statusLabel = this._translateDocStatusLabel(d.status, d.type);
      const emitterLabel = [d.createdByName, d.createdByEmail].filter(Boolean).join(' - ') || '-';

      return [
        escapeCsv(d.number || '-'),
        escapeCsv(typeLabel),
        escapeCsv(d.clientName || '-'),
        ...(isOwner ? [escapeCsv(emitterLabel)] : []),
        escapeCsv(this.fmtDate(d.issueDate || d.date || d.createdAt)),
        escapeCsv(this.fmtDate(d.dueDate)),
        escapeCsv(statusLabel),
        escapeCsv(docCurrency),
        escapeCsv((Number(d.subtotal) || 0).toFixed(2)),
        escapeCsv((Number(d.discount) || 0).toFixed(2)),
        escapeCsv((Number(d.taxAmount != null ? d.taxAmount : d.tax) || 0).toFixed(2)),
        escapeCsv(total.toFixed(2)),
        escapeCsv(paid.toFixed(2)),
        escapeCsv(balance.toFixed(2))
      ].join(';');
    });

    const csvContent = [headers.map(escapeCsv).join(';'), ...rows].join('\r\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    a.href = url;
    a.download = `kivo-documents-${today}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.showToast('Export CSV téléchargé avec succès.', 'success');
  },

  /**
   * Export Excel (.xlsx) stylé des documents filtrés avec 2 feuilles : "Documents" et "Lignes d'articles".
   * Réservé aux forfaits Pro et Business.
   */
  exportDocsExcel: function () {
    if (!this.canUse('exportExcel')) {
      this.showUpgradePrompt('exportExcel');
      return;
    }

    const docs = this.getFilteredDocuments();
    if (!docs || docs.length === 0) {
      this.showToast('Aucun document à exporter.', 'warning');
      return;
    }

    const self = this;
    const runExport = async () => {
      try {
        const ExcelJS = window.ExcelJS;
        const wb = new ExcelJS.Workbook();
        wb.creator = 'KIVO MATIQUE';
        wb.created = new Date();

        const defaultCurrency = (self.state && self.state.business && self.state.business.currency) || 'FCFA';
        const isIntDef = ['FCFA', 'XOF', 'XAF'].includes(defaultCurrency);
        const defNumFmt = isIntDef ? `#,##0 "${defaultCurrency}"` : `#,##0.00 "${defaultCurrency}"`;
        const isOwner = !self.isTeamMember();
        const primaryArgb = 'FF4F46E5';
        const borderThin = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };

        const wsDocs = wb.addWorksheet('Documents', {
          views: [{ state: 'frozen', xSplit: 0, ySplit: 1, showGridLines: true }]
        });
        const docCols = [
          { header: 'N° Document',     key: 'num',       width: 18, align: 'left'   },
          { header: 'Type',            key: 'type',      width: 12, align: 'center' },
          { header: 'Client',          key: 'client',    width: 28, align: 'left'   },
          ...(isOwner ? [{ header: 'Émis par', key: 'emitter', width: 26, align: 'left' }] : []),
          { header: "Date d'émission", key: 'issueDate', width: 16, align: 'center' },
          { header: 'Échéance',        key: 'dueDate',   width: 16, align: 'center' },
          { header: 'Statut',          key: 'status',    width: 16, align: 'center' },
          { header: 'Devise',          key: 'currency',  width: 10, align: 'center' },
          { header: 'Sous-total HT',   key: 'subtotal',  width: 18, align: 'right'  },
          { header: 'Remise',          key: 'discount',  width: 16, align: 'right'  },
          { header: 'TVA',             key: 'tax',       width: 16, align: 'right'  },
          { header: 'Total TTC',       key: 'total',     width: 20, align: 'right'  },
          { header: 'Montant payé',    key: 'paid',      width: 18, align: 'right'  },
          { header: 'Solde dû',        key: 'balance',   width: 18, align: 'right'  }
        ];
        wsDocs.columns = docCols.map(c => ({ key: c.key, width: c.width }));

        const hdr1 = wsDocs.getRow(1);
        hdr1.height = 25;
        docCols.forEach((c, idx) => {
          const cell = hdr1.getCell(idx + 1);
          cell.value = c.header;
          cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primaryArgb } };
          cell.alignment = { horizontal: c.align, vertical: 'middle', indent: c.align === 'left' ? 1 : 0 };
          cell.border = borderThin;
        });

        let sumSub = 0, sumDisc = 0, sumTax = 0, sumTot = 0, sumPaid = 0, sumBal = 0;
        const itemRows = [];

        docs.forEach((d, rIdx) => {
          self._repairDocumentTotals(d);
          const typeLabel = d.type === 'invoice' ? 'Facture' : (d.type === 'quote' ? 'Devis' : d.type || '-');
          const s = (d.status || '').toLowerCase().trim();
          const isPaid = s === 'paid' || s === 'payée' || s === 'payee';
          const docCurrency = d.currency || defaultCurrency;
          const isInt = ['FCFA', 'XOF', 'XAF'].includes(docCurrency);
          const docFmt = isInt ? `#,##0 "${docCurrency}"` : `#,##0.00 "${docCurrency}"`;
          const sub = Number(d.subtotal) || 0;
          const disc = Number(d.discount) || 0;
          const tax = Number(d.taxAmount != null ? d.taxAmount : d.tax) || 0;
          const total = Number(d.total) || 0;
          const paid = Number(d.amountPaid != null ? d.amountPaid : (isPaid ? total : 0)) || 0;
          const balance = Math.max(0, total - paid);

          sumSub += sub; sumDisc += disc; sumTax += tax; sumTot += total; sumPaid += paid; sumBal += balance;

          const issueUtc = self._parseExcelDateUtc(d.issueDate || d.date || d.createdAt);
          const dueUtc = self._parseExcelDateUtc(d.dueDate);
          const emitterStr = [d.createdByName, d.createdByEmail].filter(Boolean).join(' — ') || '-';

          const rowVals = {
            num: d.number || '-',
            type: typeLabel,
            client: d.clientName || '-',
            ...(isOwner ? { emitter: emitterStr } : {}),
            issueDate: issueUtc || self.fmtDate(d.issueDate || d.date || d.createdAt) || '-',
            dueDate: dueUtc || (d.dueDate ? self.fmtDate(d.dueDate) : '-'),
            status: self._translateDocStatusLabel(d.status, d.type),
            currency: docCurrency,
            subtotal: sub,
            discount: disc,
            tax: tax,
            total: total,
            paid: paid,
            balance: balance
          };

          const row = wsDocs.getRow(rIdx + 2);
          row.height = 22;
          const zebra = (rIdx % 2 === 1) ? { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } } : null;

          docCols.forEach((colDef, cIdx) => {
            const cell = row.getCell(cIdx + 1);
            const v = rowVals[colDef.key];
            cell.value = v;
            cell.font = { name: 'Calibri', size: 9.5, bold: (colDef.key === 'num' || colDef.key === 'total'), color: { argb: 'FF1E293B' } };
            cell.alignment = { horizontal: colDef.align, vertical: 'middle', indent: colDef.align === 'left' ? 1 : 0 };
            cell.border = borderThin;
            if (zebra) cell.fill = zebra;
            if ((colDef.key === 'issueDate' || colDef.key === 'dueDate') && v instanceof Date) {
              cell.numFmt = 'dd/mm/yyyy';
            } else if (['subtotal', 'discount', 'tax', 'total', 'paid', 'balance'].includes(colDef.key)) {
              cell.numFmt = docFmt;
            }
          });

          const docItems = self._unwrapDocItems(d.items);
          docItems.forEach((it, idx) => {
            const qty = Number(it.quantity != null ? it.quantity : it.qty) || 0;
            const price = Number(it.unitPrice != null ? it.unitPrice : it.price) || 0;
            const rowDisc = Number(it.discount) || 0;
            const taxPct = Number(it.taxRate != null ? it.taxRate : (it.tax_rate != null ? it.tax_rate : (d.taxRate != null ? d.taxRate : 0))) || 0;
            let ht = Number(it.totalHT);
            if (isNaN(ht)) {
              ht = qty * price * (1 - (rowDisc > 0 && rowDisc <= 100 ? rowDisc / 100 : 0));
            }
            const ttc = Number(it.totalTTC != null ? it.totalTTC : (ht * (1 + taxPct / 100))) || 0;
            itemRows.push({
              docNum: d.number || '-',
              type: typeLabel,
              client: d.clientName || '-',
              lineNum: it.num || (idx + 1),
              desc: it.description || it.name || '-',
              qty: qty,
              unit: it.unit || '-',
              price: price,
              discount: rowDisc,
              taxRate: taxPct,
              totalHT: ht,
              totalTTC: ttc,
              fmt: docFmt
            });
          });
        });

        const totRowIdx = docs.length + 2;
        const totRow = wsDocs.getRow(totRowIdx);
        totRow.height = 24;
        const sumMap = { subtotal: sumSub, discount: sumDisc, tax: sumTax, total: sumTot, paid: sumPaid, balance: sumBal };
        docCols.forEach((colDef, cIdx) => {
          const cell = totRow.getCell(cIdx + 1);
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF2FF' } };
          cell.border = {
            top: { style: 'thin', color: { argb: 'FF0F172A' } },
            bottom: { style: 'double', color: { argb: 'FF0F172A' } }
          };
          if (cIdx === 0) {
            cell.value = `Total (${docs.length})`;
            cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
            cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
          } else if (sumMap[colDef.key] !== undefined) {
            cell.value = sumMap[colDef.key];
            cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: colDef.key === 'total' ? primaryArgb : 'FF0F172A' } };
            cell.alignment = { horizontal: 'right', vertical: 'middle' };
            cell.numFmt = defNumFmt;
          }
        });

        const wsItems = wb.addWorksheet("Lignes d'articles", {
          views: [{ state: 'frozen', xSplit: 0, ySplit: 1, showGridLines: true }]
        });
        const itemCols = [
          { header: 'N° Document',   key: 'docNum',   width: 18, align: 'left'   },
          { header: 'Type',          key: 'type',     width: 11, align: 'center' },
          { header: 'Client',        key: 'client',   width: 26, align: 'left'   },
          { header: 'N°',            key: 'lineNum',  width: 6,  align: 'center' },
          { header: 'Description',   key: 'desc',     width: 36, align: 'left'   },
          { header: 'Quantité',      key: 'qty',      width: 11, align: 'center' },
          { header: 'Unité',         key: 'unit',     width: 12, align: 'center' },
          { header: 'Prix unitaire', key: 'price',    width: 18, align: 'right'  },
          { header: 'Remise (%)',    key: 'discount', width: 12, align: 'center' },
          { header: 'TVA (%)',       key: 'taxRate',  width: 11, align: 'center' },
          { header: 'Total HT',      key: 'totalHT',  width: 19, align: 'right'  },
          { header: 'Total TTC',     key: 'totalTTC', width: 19, align: 'right'  }
        ];
        wsItems.columns = itemCols.map(c => ({ key: c.key, width: c.width }));

        const hdr2 = wsItems.getRow(1);
        hdr2.height = 25;
        itemCols.forEach((c, idx) => {
          const cell = hdr2.getCell(idx + 1);
          cell.value = c.header;
          cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primaryArgb } };
          cell.alignment = { horizontal: c.align, vertical: 'middle', indent: c.align === 'left' ? 1 : 0 };
          cell.border = borderThin;
        });

        itemRows.forEach((it, idx) => {
          const r = wsItems.getRow(idx + 2);
          const descStr = String(it.desc || '-');
          const lc = Math.max(1, descStr.split('\n').length, Math.ceil(descStr.length / 34));
          r.height = Math.max(21, Math.min(85, lc * 14 + 6));
          const zebra = (idx % 2 === 1) ? { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } } : null;

          itemCols.forEach((colDef, cIdx) => {
            const cell = r.getCell(cIdx + 1);
            let v = it[colDef.key];
            if (colDef.key === 'discount' || colDef.key === 'taxRate') v = (Number(v) || 0) / 100;
            cell.value = v;
            cell.font = { name: 'Calibri', size: 9.5, bold: colDef.key === 'totalTTC', color: { argb: 'FF1E293B' } };
            cell.alignment = { horizontal: colDef.align, vertical: 'middle', wrapText: colDef.key === 'desc', indent: colDef.align === 'left' ? 1 : 0 };
            cell.border = borderThin;
            if (zebra) cell.fill = zebra;
            if (colDef.key === 'lineNum') cell.numFmt = '0';
            else if (colDef.key === 'qty') cell.numFmt = '#,##0.##';
            else if (colDef.key === 'discount' || colDef.key === 'taxRate') cell.numFmt = '0.## %';
            else if (['price', 'totalHT', 'totalTTC'].includes(colDef.key)) cell.numFmt = it.fmt || defNumFmt;
          });
        });

        const buffer = await wb.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        a.href = url;
        a.download = `kivo-documents-${today}.xlsx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        self.showToast('Export Excel généré avec succès.', 'success');
      } catch (err) {
        console.error('[KivoApp] exportDocsExcel error:', err);
        self.showToast("Erreur lors de la génération de l'export Excel.", 'error');
      }
    };

    this._ensureExcelJs(runExport);
  },

  /**
   * Export CSV des clients avec totaux financiers calculés.
   * Accessible à tous les forfaits (Gratuit, Pro, Business).
   */
  exportClientsCsv: function () {
    const clients = (this.state && this.state.clients) || [];
    if (!clients || clients.length === 0) {
      this.showToast('Aucun client à exporter.', 'warning');
      return;
    }

    const currency = (this.state && this.state.business && this.state.business.currency) || 'FCFA';
    const docs = (this.state && this.state.documents) || [];

    const headers = [
      'Nom',
      'Type',
      'Entreprise / Raison sociale',
      'N° fiscal / SIRET',
      'Email',
      'Téléphone',
      'Adresse',
      'Total Facturé',
      'Total Encaissé',
      'Solde dû',
      'Devise'
    ];

    const escapeCsv = (str) => {
      const s = String(str == null ? '' : str);
      return '"' + s.replace(/"/g, '""') + '"';
    };

    const rows = clients.map(c => {
      const clientDocs = docs.filter(d => d.clientId === c.id || d.clientName === c.name);
      const totalInvoiced = clientDocs.reduce((sum, d) => sum + (Number(d.total) || 0), 0);
      const totalPaid = clientDocs
        .filter(d => {
          const s = (d.status || '').toLowerCase().trim();
          return s === 'paid' || s === 'payée' || s === 'payee' || s === 'accepted';
        })
        .reduce((sum, d) => sum + (Number(d.amountPaid != null ? d.amountPaid : d.total) || 0), 0);
      const balanceDue = Math.max(0, totalInvoiced - totalPaid);

      return [
        escapeCsv(c.name || '-'),
        escapeCsv(c.clientType || 'B2B'),
        escapeCsv(c.company || '-'),
        escapeCsv(c.taxId || '-'),
        escapeCsv(c.email || '-'),
        escapeCsv(c.phone || '-'),
        escapeCsv(c.address || '-'),
        escapeCsv(totalInvoiced.toFixed(2)),
        escapeCsv(totalPaid.toFixed(2)),
        escapeCsv(balanceDue.toFixed(2)),
        escapeCsv(currency)
      ].join(';');
    });

    const csvContent = [headers.map(escapeCsv).join(';'), ...rows].join('\r\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    a.href = url;
    a.download = `kivo-clients-${today}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.showToast('Export clients CSV téléchargé.', 'success');
  },

  /**
   * Export Excel (.xlsx) des clients avec totaux financiers.
   * Réservé aux forfaits Pro et Business.
   */
  exportClientsExcel: function () {
    if (!this.canUse('exportExcel')) {
      this.showUpgradePrompt('exportExcel');
      return;
    }

    const clients = (this.state && this.state.clients) || [];
    if (!clients || clients.length === 0) {
      this.showToast('Aucun client à exporter.', 'warning');
      return;
    }

    const runExport = () => {
      try {
        const currency = (this.state && this.state.business && this.state.business.currency) || 'FCFA';
        const docs = (this.state && this.state.documents) || [];

        const clientsData = clients.map(c => {
          const clientDocs = docs.filter(d => d.clientId === c.id || d.clientName === c.name);
          const totalInvoiced = clientDocs.reduce((sum, d) => sum + (Number(d.total) || 0), 0);
          const totalPaid = clientDocs
            .filter(d => {
              const s = (d.status || '').toLowerCase().trim();
              return s === 'paid' || s === 'payée' || s === 'payee' || s === 'accepted';
            })
            .reduce((sum, d) => sum + (Number(d.amountPaid != null ? d.amountPaid : d.total) || 0), 0);
          const balanceDue = Math.max(0, totalInvoiced - totalPaid);

          return {
            'Nom': c.name || '-',
            'Type': c.clientType || 'B2B',
            'Entreprise / Raison sociale': c.company || '-',
            'N° fiscal / SIRET': c.taxId || '-',
            'Email': c.email || '-',
            'Téléphone': c.phone || '-',
            'Adresse': c.address || '-',
            'Total Facturé': totalInvoiced,
            'Total Encaissé': totalPaid,
            'Solde dû': balanceDue,
            'Devise': currency
          };
        });

        const wb = window.XLSX.utils.book_new();
        const wsClients = window.XLSX.utils.json_to_sheet(clientsData);
        window.XLSX.utils.book_append_sheet(wb, wsClients, 'Clients');

        const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        window.XLSX.writeFile(wb, `kivo-clients-${today}.xlsx`);
        this.showToast('Export clients Excel généré avec succès.', 'success');
      } catch (err) {
        console.error('[KivoApp] exportClientsExcel error:', err);
        this.showToast("Erreur lors de la génération de l'export Excel.", 'error');
      }
    };

    if (window.XLSX) {
      runExport();
    } else {
      this.showToast('Chargement du module Excel...', 'info');
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      script.onload = () => runExport();
      script.onerror = () => {
        this.showToast("Impossible de charger le module d'export Excel.", 'error');
      };
      document.head.appendChild(script);
    }
  },

  /**
   * Génère et télécharge directement un fichier PDF multi-pages à partir d'un contenu HTML.
   */
  _downloadHtmlAsPdf: async function (bodyHtml, filename, opts = {}) {
    const JsPDF = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : window.jsPDF;
    const isLandscape = opts.orientation === 'landscape';
    const captureWidth = isLandscape ? 1123 : 794;
    const pageAspect = isLandscape ? (210 / 297) : (297 / 210);

    if (typeof html2canvas === 'undefined' || !JsPDF) {
      const printWin = window.open('', '_blank');
      if (printWin) {
        printWin.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${filename}</title></head><body style="font-family:Inter,Arial,sans-serif;padding:24px;background:#FFF;color:#0F172A;">${bodyHtml}<script>window.onload=function(){window.print();};</script></body></html>`);
        printWin.document.close();
        this.showToast('Ouverture de la boîte d\'impression PDF...', 'info');
      } else {
        this.showToast('Module PDF indisponible. Vérifiez votre connexion.', 'error');
      }
      return;
    }

    let iframe = null;
    let overlay = null;
    try {
      overlay = document.createElement('div');
      overlay.id = 'kivo-pdf-loading-overlay';
      overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(15,23,42,0.75);z-index:999999;display:flex;align-items:center;justify-content:center;color:#fff;font-family:Inter,sans-serif;backdrop-filter:blur(2px);';
      overlay.innerHTML = `<div style="background:#1E293B;padding:20px 28px;border-radius:12px;display:flex;align-items:center;gap:14px;box-shadow:0 20px 40px rgba(0,0,0,0.4);border:1px solid rgba(255,255,255,0.1);"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" stroke-width="2.5" stroke-linecap="round" style="animation:spin 0.9s linear infinite;"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg><span style="font-size:14px;font-weight:600;">Génération du PDF en cours...</span></div>`;
      document.body.appendChild(overlay);

      iframe = document.createElement('iframe');
      iframe.style.cssText = `position:fixed;left:-12000px;top:0;width:${captureWidth}px;height:1400px;border:0;visibility:hidden;pointer-events:none;background:#FFFFFF;`;
      document.body.appendChild(iframe);

      const doc = iframe.contentDocument || iframe.contentWindow.document;
      doc.open();
      doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
        :root{
          --bg-card:#FFFFFF;--bg-main:#F8FAFC;--bg-subtle:#F1F5F9;
          --text-primary:#0F172A;--text-secondary:#334155;--text-muted:#64748B;
          --border-color:#E2E8F0;--primary:#4F46E5;--font-heading:Inter,Arial,sans-serif;
        }
        *{box-sizing:border-box;}
        html,body{margin:0;padding:0;background:#FFFFFF;color:#0F172A;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Inter,Arial,sans-serif;width:${captureWidth}px;}
        .kivo-pdf-wrap{padding:32px 36px;width:${captureWidth}px;background:#FFFFFF;}
        .kivo-pdf-head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #4F46E5;padding-bottom:14px;margin-bottom:18px;}
        .kivo-pdf-title{margin:0;font-size:20px;font-weight:800;color:#0F172A;}
        .kivo-pdf-sub{margin:4px 0 0;font-size:12px;color:#475569;}
        table{width:100%;border-collapse:collapse;font-size:11.5px;margin-top:8px;}
        th{background:#F1F5F9;text-align:left;padding:9px 8px;border-bottom:2px solid #CBD5E1;font-weight:700;color:#1E293B;text-transform:uppercase;font-size:10px;letter-spacing:0.03em;}
        td{padding:8px;border-bottom:1px solid #E2E8F0;color:#1E293B;vertical-align:middle;}
        tr:nth-child(even) td{background:#FAFAFA;}
        ${opts.extraCss || ''}
      </style></head><body><div class="kivo-pdf-wrap">${bodyHtml}</div></body></html>`);
      doc.close();

      await new Promise(r => setTimeout(r, 180));
      const wrapEl = doc.querySelector('.kivo-pdf-wrap') || doc.body;
      const fullH = Math.max(400, wrapEl.scrollHeight || doc.body.scrollHeight || 900);
      iframe.style.height = fullH + 'px';

      const canvas = await html2canvas(doc.body, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#FFFFFF',
        width: captureWidth,
        height: fullH,
        windowWidth: captureWidth,
        windowHeight: fullH,
        scrollX: 0,
        scrollY: 0
      });

      const pdf = new JsPDF({
        orientation: isLandscape ? 'landscape' : 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true
      });
      const pdfW = isLandscape ? 297 : 210;
      const pdfH = isLandscape ? 210 : 297;
      const pageHeightPx = Math.round(canvas.width * pageAspect);
      const bodyRect = doc.body.getBoundingClientRect();
      const rowBounds = Array.from(doc.querySelectorAll('tr')).map(tr => {
        const r = tr.getBoundingClientRect();
        return { top: (r.top - bodyRect.top) * 2, bottom: (r.bottom - bodyRect.top) * 2 };
      });

      let currentY = 0;
      let pageIdx = 0;
      const totalH = canvas.height;

      while (currentY < totalH) {
        const rem = totalH - currentY;
        if (pageIdx > 0 && rem < 40) break;

        let nextY = currentY + pageHeightPx;
        let sliceH = pageHeightPx;
        if (nextY >= totalH) {
          sliceH = rem;
          nextY = totalH;
        } else {
          for (const rb of rowBounds) {
            if (nextY > rb.top + 4 && nextY < rb.bottom - 4 && rb.top > currentY + pageHeightPx * 0.35) {
              nextY = Math.floor(rb.top);
              sliceH = nextY - currentY;
              break;
            }
          }
        }
        if (sliceH <= 15 && pageIdx > 0) break;

        const pgCanvas = document.createElement('canvas');
        pgCanvas.width = canvas.width;
        pgCanvas.height = pageHeightPx;
        const pgCtx = pgCanvas.getContext('2d');
        pgCtx.fillStyle = '#FFFFFF';
        pgCtx.fillRect(0, 0, pgCanvas.width, pgCanvas.height);
        pgCtx.drawImage(canvas, 0, currentY, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

        if (pageIdx > 0) pdf.addPage('a4', isLandscape ? 'landscape' : 'portrait');
        pdf.addImage(pgCanvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, pdfW, pdfH);
        pageIdx++;
        currentY = nextY;
      }

      pdf.save(filename);
      this.showToast('Export PDF téléchargé avec succès.', 'success');
    } catch (err) {
      console.error('[KivoApp] _downloadHtmlAsPdf error:', err);
      this.showToast("Erreur lors de la génération du fichier PDF.", 'error');
    } finally {
      if (iframe && iframe.parentNode) iframe.parentNode.removeChild(iframe);
      if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }
  },

  /** Export PDF de la liste des factures/devis (téléchargement direct .pdf) */
  exportDocsPdf: function () {
    const docs = this.getFilteredDocuments();
    if (!docs || docs.length === 0) {
      this.showToast('Aucun document à exporter.', 'warning');
      return;
    }
    const defaultCurrency = (this.state && this.state.business && this.state.business.currency) || 'FCFA';
    const dateStr = new Date().toISOString().split('T')[0];
    const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s || ''));
    const isOwner = !this.isTeamMember();
    const bizName = esc(this.getBusinessName());

    let totalAmount = 0;
    const rowsHtml = docs.map(d => {
      this._repairDocumentTotals(d);
      const amt = Number(d.total) || 0;
      totalAmount += amt;
      const docCur = esc(d.currency || defaultCurrency);
      const statusLabel = esc(this._translateDocStatusLabel(d.status, d.type));
      const emitter = esc([d.createdByName, d.createdByEmail].filter(Boolean).join(' — ') || '—');
      return `
        <tr>
          <td style="font-weight:700;white-space:nowrap;">${esc(d.number || '-')}</td>
          <td>${d.type === 'quote' ? 'Devis' : 'Facture'}</td>
          <td>${esc(d.clientName || '-')}</td>
          ${isOwner ? `<td style="font-size:10.5px;color:#475569;">${emitter}</td>` : ''}
          <td style="white-space:nowrap;">${esc(this.fmtDate(d.issueDate || d.date || d.createdAt))}</td>
          <td style="white-space:nowrap;">${esc(this.fmtDate(d.dueDate))}</td>
          <td style="white-space:nowrap;">${statusLabel}</td>
          <td style="text-align:right;font-weight:700;white-space:nowrap;">${amt.toLocaleString('fr-FR')} ${docCur}</td>
        </tr>
      `;
    }).join('');

    const htmlBody = `
      <div class="kivo-pdf-head">
        <div>
          <h1 class="kivo-pdf-title">${bizName} — Liste des Documents</h1>
          <p class="kivo-pdf-sub">Exporté le ${new Date().toLocaleDateString('fr-FR')} • ${docs.length} document(s)</p>
        </div>
        <div style="text-align:right;">
          <div style="font-size:10px;text-transform:uppercase;color:#64748B;font-weight:700;">Total cumulé</div>
          <div style="font-size:17px;font-weight:800;color:#4F46E5;">${totalAmount.toLocaleString('fr-FR')} ${esc(defaultCurrency)}</div>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Numéro</th>
            <th>Type</th>
            <th>Client</th>
            ${isOwner ? '<th>Émis par</th>' : ''}
            <th>Émission</th>
            <th>Échéance</th>
            <th>Statut</th>
            <th style="text-align:right;">Montant TTC</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    this._downloadHtmlAsPdf(htmlBody, `KIVO_Documents_${dateStr}.pdf`, { orientation: 'landscape' });
  },

  /** Export PDF de la liste des clients (téléchargement direct .pdf) */
  exportClientsPdf: function () {
    const clients = (this.state && this.state.clients) || [];
    if (!clients || clients.length === 0) {
      this.showToast('Aucun client à exporter.', 'warning');
      return;
    }
    const currency = (this.state && this.state.business && this.state.business.currency) || 'FCFA';
    const dateStr = new Date().toISOString().split('T')[0];
    const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s || ''));
    const bizName = esc(this.getBusinessName());

    const rowsHtml = clients.map(c => {
      const clientDocs = (this.state.documents || []).filter(d => d.clientId === c.id || d.clientName === c.name);
      const totalInvoiced = clientDocs.reduce((sum, d) => sum + (Number(d.total) || 0), 0);
      const totalPaid = clientDocs
        .filter(d => {
          const st = String(d.status || '').toLowerCase().trim();
          return st === 'paid' || st === 'payée' || st === 'payee' || st === 'accepted';
        })
        .reduce((sum, d) => sum + (Number(d.amountPaid != null ? d.amountPaid : d.total) || 0), 0);
      const balanceDue = Math.max(0, totalInvoiced - totalPaid);

      return `
        <tr>
          <td style="font-weight:700;">${esc(c.name || '-')}</td>
          <td>${esc(c.company || c.taxId || '-')}</td>
          <td>${esc(c.email || '-')}</td>
          <td style="white-space:nowrap;">${esc(c.phone || '-')}</td>
          <td style="text-align:right;white-space:nowrap;">${totalInvoiced.toLocaleString('fr-FR')} ${esc(currency)}</td>
          <td style="text-align:right;white-space:nowrap;color:#16A34A;font-weight:600;">${totalPaid.toLocaleString('fr-FR')} ${esc(currency)}</td>
          <td style="text-align:right;white-space:nowrap;font-weight:700;color:${balanceDue > 0 ? '#DC2626' : '#16A34A'};">${balanceDue.toLocaleString('fr-FR')} ${esc(currency)}</td>
        </tr>
      `;
    }).join('');

    const htmlBody = `
      <div class="kivo-pdf-head">
        <div>
          <h1 class="kivo-pdf-title">${bizName} — Répertoire Clients</h1>
          <p class="kivo-pdf-sub">Exporté le ${new Date().toLocaleDateString('fr-FR')} • ${clients.length} client(s)</p>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Client</th>
            <th>Entreprise</th>
            <th>Email</th>
            <th>Téléphone</th>
            <th style="text-align:right;">Total Facturé</th>
            <th style="text-align:right;">Encaissé</th>
            <th style="text-align:right;">Solde dû</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    this._downloadHtmlAsPdf(htmlBody, `KIVO_Clients_${dateStr}.pdf`, { orientation: 'landscape' });
  },

  /** Export CSV des Rapports & Statistiques */
  exportAnalyticsCsv: function () {
    const docs = (this.state && this.state.documents) || [];
    if (!docs || docs.length === 0) {
      this.showToast('Aucune donnée à exporter dans les rapports.', 'warning');
      return;
    }
    const currency = (this.state && this.state.business && this.state.business.currency) || 'FCFA';
    const dateStr = new Date().toISOString().split('T')[0];

    const headers = ['Type', 'Numéro', 'Client', 'Date émission', 'Échéance', 'Statut', 'Sous-total HT', 'TVA', 'Total TTC', 'Devise'];
    const rows = docs.map(d => {
      const escape = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
      return [
        escape(d.type === 'quote' ? 'Devis' : 'Facture'),
        escape(d.number || ''),
        escape(d.clientName || ''),
        escape(d.issueDate || ''),
        escape(d.dueDate || ''),
        escape(d.status || ''),
        escape(d.subtotal || 0),
        escape(d.taxAmount || 0),
        escape(d.total || 0),
        escape(currency)
      ].join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = `KIVO_Rapport_${dateStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.showToast('Rapport CSV téléchargé.', 'success');
  },

  /** Export Excel (.xlsx) des Rapports & Statistiques */
  exportAnalyticsExcel: function () {
    if (!this.canUse('exportExcel')) {
      this.showUpgradePrompt('exportExcel');
      return;
    }
    const docs = (this.state && this.state.documents) || [];
    if (!docs || docs.length === 0) {
      this.showToast('Aucune donnée à exporter dans les rapports.', 'warning');
      return;
    }
    const currency = (this.state && this.state.business && this.state.business.currency) || 'FCFA';
    const dateStr = new Date().toISOString().split('T')[0];

    const runExport = () => {
      try {
        const rows = docs.map(d => ({
          'Type': d.type === 'quote' ? 'Devis' : 'Facture',
          'Numéro': d.number || '',
          'Client': d.clientName || '',
          'Date émission': d.issueDate || '',
          'Échéance': d.dueDate || '',
          'Statut': d.status || '',
          'Sous-total HT': d.subtotal || 0,
          'TVA': d.taxAmount || 0,
          'Total TTC': d.total || 0,
          'Devise': currency
        }));

        const wb = window.XLSX.utils.book_new();
        const ws = window.XLSX.utils.json_to_sheet(rows);
        window.XLSX.utils.book_append_sheet(wb, ws, 'Rapport KIVO');
        window.XLSX.writeFile(wb, `KIVO_Rapport_${dateStr}.xlsx`);
        this.showToast('Rapport Excel généré avec succès.', 'success');
      } catch (err) {
        console.error('[KivoApp] exportAnalyticsExcel error:', err);
        this.showToast("Erreur lors de l'export Excel des rapports.", 'error');
      }
    };

    if (window.XLSX) {
      runExport();
    } else {
      this.showToast('Chargement du module Excel...', 'info');
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      script.onload = () => runExport();
      script.onerror = () => {
        this.showToast("Impossible de charger le module d'export Excel.", 'error');
      };
      document.head.appendChild(script);
    }
  },

  /** Export PDF des Rapports (téléchargement direct .pdf) */
  exportAnalyticsPdf: function () {
    const analyticsEl = document.getElementById('analytics-content');
    if (!analyticsEl || !analyticsEl.innerHTML.trim()) {
      this.showToast('Aucune donnée de rapport à exporter.', 'warning');
      return;
    }
    const dateStr = new Date().toISOString().split('T')[0];
    const esc = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s => String(s || ''));
    const bizName = esc(this.getBusinessName());
    const htmlBody = `
      <div class="kivo-pdf-head">
        <div>
          <h1 class="kivo-pdf-title">${bizName} — Rapport Financier &amp; Statistiques</h1>
          <p class="kivo-pdf-sub">Exporté le ${new Date().toLocaleDateString('fr-FR')}</p>
        </div>
      </div>
      <div>${analyticsEl.innerHTML}</div>
    `;
    this._downloadHtmlAsPdf(htmlBody, `KIVO_Rapport_${dateStr}.pdf`, {
      orientation: 'portrait',
      extraCss: '.card{border:1px solid #E2E8F0;border-radius:12px;padding:16px;margin-bottom:14px;background:#FFFFFF;}'
    });
  },

  /**
   * Envoi synchrone du résumé financier sur WhatsApp (fuseau Africa/Brazzaville).
   * Réservé aux forfaits Pro et Business.
   */
  sendAnalyticsSummaryWhatsApp: function () {
    const plan = this.getPlan();
    if (plan.isGratuit || (!plan.isPro && !plan.isBusiness)) {
      this.showUpgradePrompt('analyticsWhatsApp');
      return;
    }

    // Fuseau Africa/Brazzaville
    const nowBrazza = new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Brazzaville' }));
    const curYear = nowBrazza.getFullYear();
    const curMonth = nowBrazza.getMonth(); // 0-11
    const mNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
    const monthLabel = `${mNames[curMonth]} ${curYear}`;
    const todayStr = this.fmtDate(nowBrazza);

    const docs = (this.state && this.state.documents) || [];
    const biz = (this.state && this.state.business) || {};
    const bizName = biz.name || biz.companyName || 'Mon Entreprise';
    const currency = biz.currency || 'FCFA';

    // Documents du mois en cours
    const monthDocs = docs.filter(d => {
      const raw = d.createdAt || d.issueDate || d.date;
      if (!raw) return false;
      const dt = new Date(raw);
      if (isNaN(dt.getTime())) return false;
      return dt.getFullYear() === curYear && dt.getMonth() === curMonth;
    });

    const isPaidDoc = (d) => {
      const s = (d.status || '').toLowerCase().trim();
      return s === 'paid' || s === 'payée' || s === 'payee';
    };

    const isOverdueDoc = (d) => {
      const s = (d.status || '').toLowerCase().trim();
      if (s === 'overdue') return true;
      if (d.type !== 'quote' && !isPaidDoc(d) && s !== 'draft' && s !== 'brouillon' && s !== 'refunded' && d.dueDate) {
        try {
          const dt = new Date(d.dueDate);
          return !isNaN(dt.getTime()) && dt < nowBrazza;
        } catch (_) {}
      }
      return false;
    };

    // Priorité au mois courant, sinon statistiques globales si mois vide
    const useAllTime = monthDocs.length === 0 && docs.length > 0;
    const targetDocs = useAllTime ? docs : monthDocs;
    const periodHeader = useAllTime ? `Global (au ${todayStr})` : `${monthLabel} (au ${todayStr})`;

    const invoices = targetDocs.filter(d => d.type === 'invoice');
    const quotes   = targetDocs.filter(d => d.type === 'quote');

    let totalInvoiced = 0;
    let totalPaid = 0;
    let paidCount = 0;
    let overdueCount = 0;

    invoices.forEach(inv => {
      const tot = Number(inv.total) || 0;
      totalInvoiced += tot;
      if (isPaidDoc(inv)) {
        totalPaid += (Number(inv.amountPaid != null ? inv.amountPaid : tot) || tot);
        paidCount++;
      } else {
        totalPaid += (Number(inv.amountPaid) || 0);
        if (isOverdueDoc(inv)) overdueCount++;
      }
    });

    const pendingBalance = Math.max(0, totalInvoiced - totalPaid);
    const recoveryRate = totalInvoiced > 0 ? Math.round((totalPaid / totalInvoiced) * 100) : (paidCount > 0 ? 100 : 0);

    const acceptedQuotes = quotes.filter(q => {
      const s = (q.status || '').toLowerCase().trim();
      return s === 'accepted' || s === 'converted' || s === 'accepté';
    }).length;
    const quoteConvRate = quotes.length > 0 ? Math.round((acceptedQuotes / quotes.length) * 100) : 0;

    const fmtMoney = (val) => {
      return (Number(val) || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
    };

    const msg = [
      `*RÉSUMÉ D'ACTIVITÉ KIVO MATIQUE*`,
      `Entreprise : *${bizName}*`,
      `Période : *${periodHeader}*`,
      ``,
      `*Chiffre d'Affaires & Facturation*`,
      `• Total facturé : *${fmtMoney(totalInvoiced)} ${currency}*`,
      `• Total encaissé : *${fmtMoney(totalPaid)} ${currency}*`,
      `• Reste à recouvrer : *${fmtMoney(pendingBalance)} ${currency}*`,
      `• Taux de recouvrement : *${recoveryRate}%*`,
      ``,
      `*Documents émis*`,
      `• Factures : *${invoices.length}* (${paidCount} payée${paidCount > 1 ? 's' : ''}, ${overdueCount} en retard)`,
      `• Devis : *${quotes.length}* (${acceptedQuotes} accepté${acceptedQuotes > 1 ? 's' : ''} · ${quoteConvRate}% conversion)`,
      ``,
      `_Généré avec KIVO MATIQUE — L'assistant commercial des entreprises_`
    ].join('\n');

    // Ouverture synchrone dans le gestionnaire de clic
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  },

  switchAuthTab: function (tab) {
    const tabLogin = document.getElementById('auth-tab-login');
    const tabRegister = document.getElementById('auth-tab-register');
    const formLogin = document.getElementById('auth-form-login');
    const formRegister = document.getElementById('auth-form-register');
    const formForgot = document.getElementById('auth-form-forgot');
    const tabsBar = document.getElementById('auth-tabs-bar');
    const googleBtn = document.getElementById('auth-google-btn');
    const divider = document.getElementById('auth-divider');
    const msgBox = document.getElementById('auth-status-message');

    // Reset status message
    if (msgBox) {
      msgBox.style.display = 'none';
      msgBox.innerHTML = '';
    }

    if (tab === 'forgot') {
      if (tabLogin) tabLogin.classList.remove('active-pill');
      if (tabRegister) tabRegister.classList.remove('active-pill');
      if (tabsBar) tabsBar.style.display = 'none';
      if (googleBtn) googleBtn.style.display = 'none';
      if (divider) divider.style.display = 'none';
      if (formLogin) formLogin.style.display = 'none';
      if (formRegister) formRegister.style.display = 'none';
      if (formForgot) {
        formForgot.style.display = 'block';
        const loginEmail = document.getElementById('auth-login-email')?.value?.trim();
        const forgotEmail = document.getElementById('auth-forgot-email');
        if (forgotEmail) {
          if (loginEmail) forgotEmail.value = loginEmail;
          setTimeout(() => forgotEmail.focus(), 60);
        }
      }
      return;
    }

    // Regular tabs: login or register
    if (tabsBar) tabsBar.style.display = 'flex';
    if (googleBtn) googleBtn.style.display = 'flex';
    if (divider) divider.style.display = 'flex';
    if (formForgot) formForgot.style.display = 'none';

    if (tab === 'register') {
      if (tabLogin) tabLogin.classList.remove('active-pill');
      if (tabRegister) tabRegister.classList.add('active-pill');
      if (formLogin) formLogin.style.display = 'none';
      if (formRegister) formRegister.style.display = 'block';
    } else {
      if (tabLogin) tabLogin.classList.add('active-pill');
      if (tabRegister) tabRegister.classList.remove('active-pill');
      if (formLogin) formLogin.style.display = 'block';
      if (formRegister) formRegister.style.display = 'none';
    }
  },

  /**
   * Display inline message inside the unified auth card
   */
  showAuthMessage: function (msg, type = 'error') {
    const isError = (type === 'error' || type === 'danger');
    const safeMsg = isError ? this.friendlySupabaseError(msg, typeof msg === 'string' ? msg : "Une erreur est survenue.") : msg;
    const box = document.getElementById('auth-status-message');
    if (box) {
      box.style.display = 'block';
      box.style.padding = '0.85rem 1rem';
      box.style.marginBottom = '1.25rem';
      box.style.borderRadius = 'var(--radius-md)';
      box.style.fontSize = '0.875rem';
      box.style.lineHeight = '1.4';
      box.style.textAlign = 'center';
      if (isError) {
        box.style.background = 'rgba(239, 68, 68, 0.08)';
        box.style.border = '1px solid rgba(239, 68, 68, 0.25)';
        box.style.color = 'var(--danger-text, #DC2626)';
      } else {
        box.style.background = 'rgba(16, 185, 129, 0.08)';
        box.style.border = '1px solid rgba(16, 185, 129, 0.25)';
        box.style.color = '#059669';
      }
      box.textContent = safeMsg;
    }
    this.showToast(safeMsg, type);
  },

  /**
   * Google OAuth via Supabase — initiates real Google sign-in
   */
  signInWithGoogle: async function () {
    if (window.KivoAuth && typeof window.KivoAuth.signInWithGoogle === 'function') {
      const res = await window.KivoAuth.signInWithGoogle();
      if (res && res.error) {
        this.showAuthMessage("Connexion Google impossible. Veuillez réessayer ou utiliser un autre mode de connexion.", "error");
        console.error('[KivoApp] Google sign-in error:', res.error);
      }
    } else {
      this.showAuthMessage("Le service de connexion Google n'est pas disponible.", "error");
    }
  },

  /**
   * Alias for backwards compatibility
   */
  simulateGoogleAuth: function () {
    return this.signInWithGoogle();
  },

  /**
   * Login via unified view-auth form
   */
  submitLogin: async function () {
    const email = document.getElementById('auth-login-email')?.value?.trim();
    const pwd = document.getElementById('auth-login-password')?.value;

    if (!email || !pwd) {
      this.showAuthMessage("Veuillez saisir votre adresse email et votre mot de passe.", "error");
      return;
    }

    const btn = document.querySelector('#auth-form-login button[type=submit]');
    const originalText = btn ? btn.textContent : 'Se connecter';
    if (btn) { btn.disabled = true; btn.textContent = 'Connexion en cours...'; }

    const result = await KivoAuth.signIn(email, pwd);

    if (btn) { btn.disabled = false; btn.textContent = originalText; }

    if (result.error) {
      this.showAuthMessage(this.friendlySupabaseError(result.error, "Email ou mot de passe incorrect."), "error");
    }
    // On success, onAuthStateChange fires and handlePostLogin() runs automatically
  },

  /**
   * Register via unified view-auth form
   */
  submitRegister: async function () {
    const name = document.getElementById('auth-reg-name')?.value?.trim();
    const email = document.getElementById('auth-reg-email')?.value?.trim();
    const pwd = document.getElementById('auth-reg-password')?.value;
    const pwd2 = document.getElementById('auth-reg-password2') ? document.getElementById('auth-reg-password2').value : pwd;

    if (!name || !email || !pwd) {
      this.showAuthMessage("Veuillez remplir tous les champs obligatoires.", "error");
      return;
    }

    if (pwd.length < 6) {
      this.showAuthMessage("Le mot de passe doit comporter au moins 6 caractères.", "error");
      return;
    }

    if (pwd !== pwd2) {
      this.showAuthMessage("Les mots de passe ne correspondent pas.", "error");
      return;
    }

    const btn = document.querySelector('#auth-form-register button[type=submit]');
    const originalText = btn ? btn.textContent : 'Créer mon compte';
    if (btn) { btn.disabled = true; btn.textContent = 'Création en cours...'; }

    const result = await KivoAuth.signUp(email, pwd, name);

    if (btn) { btn.disabled = false; btn.textContent = originalText; }

    if (result.error) {
      this.showAuthMessage(this.friendlySupabaseError(result.error, "Erreur lors de la création du compte."), "error");
    } else {
      this.state.userEmail = email;
      this.state.business.owner = name;
      this.state.business.email = email;
      this.saveState();

      const needsConfirmation = !result.data?.session;
      if (needsConfirmation) {
        this.showAuthMessage("Compte créé avec succès ! Un email de confirmation vous a été envoyé. Cliquez sur le lien pour valider votre inscription, puis connectez-vous.", "success");
      } else {
        this.showAuthMessage("Compte créé avec succès ! Redirection en cours...", "success");
        setTimeout(() => this.navigate('onboarding'), 800);
      }
    }
  },

  /**
   * Submit inline forgot password form (no native prompt)
   */
  submitForgotPassword: async function () {
    const emailInput = document.getElementById('auth-forgot-email');
    const email = emailInput?.value?.trim() || '';

    if (!email) {
      this.showAuthMessage("Veuillez saisir votre adresse email.", "error");
      return;
    }

    if (!window.KivoDb || !window.KivoDb.supabase) {
      this.showAuthMessage("Service d'authentification indisponible. Réessayez plus tard.", "error");
      return;
    }

    const btn = document.getElementById('btn-submit-forgot');
    const originalText = btn ? btn.textContent : 'Envoyer le lien';
    if (btn) { btn.disabled = true; btn.textContent = 'Envoi en cours...'; }

    try {
      const { error } = await KivoDb.supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + window.location.pathname
      });

      if (error) {
        console.error('[KivoApp] resetPasswordForEmail error:', error);
        this.showAuthMessage(this.friendlySupabaseError(error, "Impossible d'envoyer l'email de réinitialisation."), "error");
      } else {
        this.showAuthMessage("Lien de réinitialisation envoyé ! Vérifiez votre boîte de réception (et vos spams).", "success");
        if (emailInput) emailInput.value = '';
      }
    } catch (e) {
      console.error('[KivoApp] submitForgotPassword exception:', e);
      this.showAuthMessage("Une erreur inattendue est survenue. Veuillez réessayer.", "error");
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = originalText; }
    }
  },

  /**
   * Helper switching to forgot password form
   */
  handleForgotPassword: function () {
    this.switchAuthTab('forgot');
  },

  /**
   * Afficher / masquer un mot de passe
   */
  togglePasswordVisibility: function (inputId, btnId) {
    const input = document.getElementById(inputId);
    const btn = document.getElementById(btnId);
    if (!input) return;
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';
    if (btn) {
      btn.innerHTML = isPassword
      if (b2) b2.style.background = colors.green;
      if (b3) b3.style.background = colors.green;
      if (label) { label.textContent = 'Fort & Sécurisé'; label.style.color = colors.green; }
    }

    this.checkResetPasswordMatch();
  },

  /**
   * Vérifie la concordance des deux mots de passe
   */
  checkResetPasswordMatch: function () {
    const p1 = document.getElementById('reset-new-password')?.value || '';
    const p2 = document.getElementById('reset-confirm-password')?.value || '';
    const matchEl = document.getElementById('pwd-match-indicator');
    if (!matchEl) return;

    if (!p2) {
      matchEl.style.display = 'none';
      return;
    }

    matchEl.style.display = 'block';
    if (p1 === p2) {
      matchEl.style.color = '#10B981';
      matchEl.textContent = '✓ Les mots de passe correspondent.';
    } else {
      matchEl.style.color = '#EF4444';
      matchEl.textContent = '✗ Les mots de passe ne correspondent pas.';
    }
  },

  /**
   * Affichage de la vue de saisie du nouveau mot de passe
   */
  showResetPasswordView: function () {
    // Hide all view sections
    document.querySelectorAll('.view-section').forEach(sec => sec.style.display = 'none');

    // Also hide main app layout so the reset form appears standalone
    const sidebar = document.getElementById('sidebar');
    const mainContent = document.getElementById('main-content');
    const mobileHeader = document.getElementById('mobile-header');
    if (sidebar) sidebar.style.display = 'none';
    if (mainContent) mainContent.style.display = 'none';
    if (mobileHeader) mobileHeader.style.display = 'none';

    // Ensure auth wrapper is visible and reset form is shown
    const authWrapper = document.getElementById('view-auth') || document.querySelector('.auth-wrapper');
    if (authWrapper) authWrapper.style.display = 'block';

    const resetSec = document.getElementById('view-reset-password');
    if (resetSec) {
      resetSec.style.display = 'block';
      const newPwdInput = document.getElementById('reset-new-password');
      if (newPwdInput) {
        newPwdInput.value = '';
        newPwdInput.focus();
      }
      const confirmPwdInput = document.getElementById('reset-confirm-password');
      if (confirmPwdInput) confirmPwdInput.value = '';
      const msgEl = document.getElementById('reset-password-msg');
      if (msgEl) msgEl.style.display = 'none';
      this.checkResetPasswordStrength('');
    }
  },


  /**
   * Validation et soumission du nouveau mot de passe
   */
  submitPasswordReset: async function () {
    const p1 = document.getElementById('reset-new-password')?.value || '';
    const p2 = document.getElementById('reset-confirm-password')?.value || '';
    const msgEl = document.getElementById('reset-password-msg');

    if (p1.length < 8) {
      this.showToast(this._t('toast_password_too_short'), "error");
      return;
    }
    if (!/[0-9]/.test(p1)) {
      this.showToast(this._t('toast_password_no_digit'), "error");
      return;
    }
    if (!/[A-Z]/.test(p1)) {
      this.showToast(this._t('toast_password_no_upper'), "error");
      return;
    }
    if (p1 !== p2) {
      this.showToast(this._t('toast_password_mismatch'), "error");
      return;
    }

    const btn = document.getElementById('btn-reset-password-submit');
    if (btn) { btn.disabled = true; btn.textContent = "Enregistrement en cours..."; }

    try {
      if (window.KivoDb && window.KivoDb.supabase) {
        const { error } = await KivoDb.supabase.auth.updateUser({ password: p1 });
        if (error) {
          console.error('[KivoApp] updateUser password error:', error);
          const friendlyMsg = this.friendlySupabaseError(error, "Une erreur est survenue lors de la mise à jour du mot de passe.");
          this.showToast(friendlyMsg, "error");
          if (msgEl) {
            msgEl.style.display = 'block';
            msgEl.style.background = '#FEF2F2';
            msgEl.style.border = '1px solid #FCA5A5';
            msgEl.style.color = '#B91C1C';
            msgEl.textContent = friendlyMsg;
          }
          return;
        }
      }

      this.showToast(this._t('toast_password_updated'), "success");
      if (msgEl) {
        msgEl.style.display = 'block';
        msgEl.style.background = '#ECFDF5';
        msgEl.style.border = '1px solid #6EE7B7';
        msgEl.style.color = '#047857';
        msgEl.textContent = "✓ Mot de passe réinitialisé avec succès ! Redirection vers votre tableau de bord dans 2 secondes...";
      }

      // Redirection automatique vers le dashboard après 2 secondes
      setTimeout(() => {
        const resetSec = document.getElementById('view-reset-password');
        if (resetSec) resetSec.style.display = 'none';
        this.navigate('dashboard');
      }, 2000);

    } catch (err) {
      console.error('[KivoApp] submitPasswordReset exception:', err);
      this.showToast(this._t('toast_password_update_error'), "error");
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "Enregistrer le nouveau mot de passe"; }
    }
  },

  // --- Legacy compat (kept for references elsewhere) ---
  onCountrySelectChange: function () { /* superseded by wizardOnCountryChange */ },
  fillDemoOnboardingData: function () { this.prefillOnboardingWithAuthUser(window.KivoAuth?.user || null); },
  selectedOnboardPlan: 'Gratuit',
  selectOnboardingPlan: function (tier) { this.selectedOnboardPlan = tier; },
  completeOnboarding: async function () {
    await this._wizardCommit();
  },

  /** Quitte l'assistant d'inscription pour revenir à la page d'accueil sans perdre l'avancement */
  exitOnboardingToLanding: function () {
    if (this._wizard) {
      this._wizardSave();
      this._wizardPersistProgress();
    }
    this.navigate('landing');
  },

  /** Déconnecte le compte en cours depuis l'inscription pour utiliser une autre adresse e-mail */
  switchAccountFromOnboarding: async function () {
    this._wizard = null;
    this._wizardOwnerId = null;
    this._cloudWizardProgress = null;
    try {
      localStorage.removeItem('kivo_wizard_progress_latest');
    } catch (_) {}
    await this.logout(true, '#auth?tab=register');
  },

  /** Met à jour les boutons d'action de la page d'accueil selon la session active */
  _updateLandingAuthUI: function () {
    const isAuthenticated = !!(window.KivoAuth && window.KivoAuth.user);
    const isOnboarded = !!(this.state && this.state.isOnboarded === true);
    const navActions = document.getElementById('landing-nav-auth-actions');
    const heroCta = document.getElementById('landing-hero-cta');

    if (navActions) {
      if (!isAuthenticated) {
        navActions.innerHTML = `<a href="#auth" class="btn btn-landing-login">Connexion</a>`;
      } else if (!isOnboarded) {
        navActions.innerHTML = `
          <a href="#onboarding" class="btn btn-landing-login">Reprendre l'inscription</a>
          <button type="button" onclick="KivoApp.switchAccountFromOnboarding()" class="btn btn-secondary btn-sm" style="border-radius:999px;font-size:0.8rem;">Changer de compte</button>
        `;
      } else {
        navActions.innerHTML = `
          <a href="#dashboard" class="btn btn-landing-login">Tableau de bord</a>
          <button type="button" onclick="KivoApp.logout()" class="btn btn-secondary btn-sm" style="border-radius:999px;font-size:0.8rem;">Déconnexion</button>
        `;
      }
    }

    if (heroCta) {
      if (!isAuthenticated) {
        heroCta.setAttribute('href', '#auth?tab=register');
        const sp = heroCta.querySelector('span');
        if (sp) sp.textContent = 'COMMENCER GRATUITEMENT';
      } else if (!isOnboarded) {
        heroCta.setAttribute('href', '#onboarding');
        const sp = heroCta.querySelector('span');
        if (sp) sp.textContent = 'CONTINUER MON INSCRIPTION';
      } else {
        heroCta.setAttribute('href', '#dashboard');
        const sp = heroCta.querySelector('span');
        if (sp) sp.textContent = 'ACCÉDER AU TABLEAU DE BORD';
      }
    }
  },

  // ─── ONBOARDING WIZARD ENGINE ─────────────────────────────────────────────

  /**
   * Initializes wizard state. Called when navigating to onboarding view.
   * Steps 1-11 map to wz-step-1 through wz-step-11.
   * Step 9 (company number) is skipped for Independant profiles.
   */
  _getWizardStorageKey: function () {
    const userId = window.KivoAuth?.user?.id || this.state?.userEmail || 'guest';
    return `kivo_wizard_progress_${userId}`;
  },

  /**
   * Persists the current wizard step and partial answers to localStorage and Supabase.
   * Runs non-blockingly at every step change.
   */
  _wizardPersistProgress: async function () {
    const w = this._wizard;
    if (!w || w.step >= 12) return;
    // Sécurité absolue : ne jamais rétrograder un utilisateur déjà inscrit ou ayant des données
    if (
      this.state?.isOnboarded === true ||
      (Array.isArray(this.state?.documents) && this.state.documents.length > 0) ||
      (Array.isArray(this.state?.clients) && this.state.clients.length > 0)
    ) {
      return;
    }
    const progressData = {
      step: w.step,
      data: JSON.parse(JSON.stringify(w.data)),
      updatedAt: new Date().toISOString()
    };

    // 1. Immediate synchronous localStorage backup
    try {
      localStorage.setItem(this._getWizardStorageKey(), JSON.stringify(progressData));
      localStorage.setItem('kivo_wizard_progress_latest', JSON.stringify(progressData));
    } catch (e) {
      console.warn('[KivoWizard] localStorage save error:', e);
    }

    // 2. Cloud backup in Supabase if user is authenticated
    if (window.KivoDb && this.supabaseConnected && window.KivoAuth?.user) {
      try {
        await window.KivoDb.saveSettings({
          company_name: w.data.bizName || '',
          owner: w.data.owner || '',
          email: w.data.email || '',
          phone: `${w.data.phonePrefix || '+221'} ${w.data.phone || ''}`.trim(),
          industry: w.data.industry || 'Prestations de services & Conseil',
          country: w.data.country || 'Senegal',
          currency: w.data.currency || 'FCFA',
          fiscal_id: w.data.taxId || '',
          onboarding_completed: false,
          onboarding_answers: progressData
        });
        console.log(`[KivoWizard] Cloud progress saved at step ${w.step}.`);
      } catch (cloudErr) {
        console.warn('[KivoWizard] Non-blocking cloud progress save warning:', cloudErr);
      }
    }
  },

  /**
   * Retrieves any existing in-progress wizard state from cloud or localStorage
   */
  _wizardGetSavedProgress: function () {
    // 1. Cloud progress loaded by syncFromSupabase
    if (this._cloudWizardProgress && this._cloudWizardProgress.step && this._cloudWizardProgress.step > 1) {
      return this._cloudWizardProgress;
    }
    // 2. User-scoped localStorage
    try {
      const userScoped = localStorage.getItem(this._getWizardStorageKey());
      if (userScoped) {
        const parsed = JSON.parse(userScoped);
        if (parsed && parsed.step && parsed.step > 1) return parsed;
      }
      const generic = localStorage.getItem('kivo_wizard_progress_latest');
      if (generic) {
        const parsed = JSON.parse(generic);
        if (parsed && parsed.step && parsed.step > 1) return parsed;
      }
    } catch (e) {
      console.warn('[KivoWizard] Error parsing saved progress:', e);
    }
    return null;
  },

  /**
   * Applies restored wizard data to DOM inputs
   */
  _applyWizardDataToForm: function () {
    const w = this._wizard;
    if (!w) return;
    const d = w.data;
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && val !== undefined && val !== null) el.value = val;
    };

    setVal('wz-biz-name', d.bizName);
    setVal('wz-owner', d.owner);
    setVal('wz-email', d.email);
    setVal('wz-taxid', d.taxId);
    setVal('wz-volume', d.volume || '6-20');

    // 1. Secteur
    const indDisplay = document.getElementById('wz-industry-display');
    if (indDisplay && d.industry) {
      indDisplay.textContent = d.industry;
    }
    const indCustomWrap = document.getElementById('wz-industry-custom-wrap');
    const indCustomInput = document.getElementById('wz-industry-custom-input');
    if (indCustomWrap && indCustomInput) {
      const isKnown = this.SECTOR_DATA && this.SECTOR_DATA.some(g => g.items.includes(d.industry));
      if (!isKnown && d.industry && d.industry !== 'Prestations de services & Conseil') {
        indCustomWrap.style.display = 'block';
        indCustomInput.value = d.industry;
      } else {
        indCustomWrap.style.display = 'none';
      }
    }

    // 2. Pays (une seule source : code ISO, ex. 'CG', 'FR', 'SN', 'CD')
    if (d.country) {
      const countryInfo = this.getCountryInfo(d.country);
      if (countryInfo) {
        d.country = countryInfo.iso;
        const countryDisplay = document.getElementById('wz-country-display');
        if (countryDisplay) {
          countryDisplay.innerHTML = `
            <img class="kivo-flag-img" src="https://flagcdn.com/w40/${countryInfo.iso.toLowerCase()}.png" alt="${countryInfo.name}" loading="lazy">
            <span id="wz-country-name">${countryInfo.name}</span>
          `;
        }
        // Indicatif et placeholder
        d.phonePrefix = countryInfo.dialCode;
        this.updatePhonePrefixPicker('wz-phone-prefix', countryInfo.dialCode, countryInfo.iso);
        const phoneInput = document.getElementById('wz-phone');
        if (phoneInput) {
          phoneInput.placeholder = countryInfo.phonePlaceholder || 'Votre numéro';
        }
      }
    }

    // 3. Téléphone
    setVal('wz-phone', d.phone);

    // 4. Devise
    const currDisplay = document.getElementById('wz-currency-display');
    if (currDisplay && d.currency) {
      const currInfo = this.CURRENCY_DATA ? this.CURRENCY_DATA.find(c => c.value === d.currency) : null;
      currDisplay.textContent = currInfo ? currInfo.label : d.currency;
    }

    if (d.profileType) {
      this.wizardSelectType(d.profileType, false); // false = don't persist on populate
    }

    if (d.planTier) {
      this.wizardSelectPlan(d.planTier, false);
    }
    if (d.billingCycle) {
      this.wizardSelectBillingCycle(d.billingCycle);
    }

    if (Array.isArray(d.goals)) {
      ['wz-goal-invoices', 'wz-goal-quotes', 'wz-goal-clients', 'wz-goal-stats', 'wz-goal-other'].forEach(id => {
        const cb = document.getElementById(id);
        if (cb) cb.checked = d.goals.includes(cb.value);
      });
    }
  },

  /**
   * Displays an unobtrusive banner when progress is resumed with a reset link
   */
  _renderResumeBanner: function (visible, step = 1) {
    let banner = document.getElementById('wz-resume-banner');
    if (!banner) {
      const card = document.querySelector('#view-onboarding .wz-step')?.parentElement;
      if (card) {
        banner = document.createElement('div');
        banner.id = 'wz-resume-banner';
        card.insertBefore(banner, card.firstChild);
      }
    }
    if (!banner) return;

    if (!visible || step <= 1 || step >= 12) {
      banner.style.display = 'none';
      return;
    }

    banner.style.display = 'flex';
    banner.style.alignItems = 'center';
    banner.style.justifyContent = 'space-between';
    banner.style.gap = '0.75rem';
    banner.style.padding = '0.65rem 0.95rem';
    banner.style.marginBottom = '1.25rem';
    banner.style.background = 'rgba(37, 99, 235, 0.08)';
    banner.style.border = '1px solid rgba(37, 99, 235, 0.25)';
    banner.style.borderRadius = 'var(--radius-md)';
    banner.style.fontSize = '0.82rem';
    banner.style.color = 'var(--text-primary)';

    banner.innerHTML = `
      <div style="display:flex; align-items:center; gap:0.5rem;">
        <span style="font-size:1.1rem; line-height:1;">&#8635;</span>
        <span>Progression reprise (<strong>Étape ${step} sur 12</strong>)</span>
      </div>
      <button type="button" onclick="KivoApp.wizardInit(true)" style="background:none; border:none; color:var(--primary); font-weight:600; text-decoration:underline; cursor:pointer; font-size:0.8rem; padding:0;">
        Recommencer
      </button>
    `;
  },

  /**
   * Initializes wizard state. Called when navigating to onboarding view.
   * Auto-restores saved progress from cloud or localStorage if present.
   */
  wizardInit: function (forceReset = false) {
    const authUser = window.KivoAuth?.user;
    const currentUserId = authUser?.id || null;
    const metaName = authUser?.user_metadata?.full_name || authUser?.user_metadata?.name || '';
    const defOwner = metaName || (authUser?.email ? authUser.email.split('@')[0] : '') || '';
    const defEmail = authUser?.email || '';

    const acctEl = document.getElementById('wz-current-account-email');
    if (acctEl) acctEl.textContent = defEmail || '';

    // Ne pas écraser la progression en mémoire lors d'un re-rendu pour le même utilisateur
    if (!forceReset && this._wizard && this._wizardOwnerId === currentUserId && this._wizard.step < 12) {
      this._applyWizardDataToForm();
      this._wizardRender();
      return;
    }

    this._wizardOwnerId = currentUserId;

    let pendingPlanTier = 'Gratuit';
    let pendingBillingCycle = 'monthly';
    try {
      const pPlan = (localStorage.getItem('kivo_pending_plan') || '').toLowerCase();
      if (pPlan === 'pro') pendingPlanTier = 'Pro';
      else if (pPlan === 'business') pendingPlanTier = 'Business';
      const pCycle = (localStorage.getItem('kivo_pending_cycle') || '').toLowerCase();
      if (pCycle === 'annual' || pCycle === 'yearly') pendingBillingCycle = 'yearly';
    } catch (_) {}

    this._wizard = {
      step: 1,
      totalSteps: 12,
      data: {
        profileType: null,   // 'Entreprise' | 'Independant'
        bizName: '',
        owner: defOwner,
        industry: 'Prestations de services & Conseil',
        country: 'CG',       // Par défaut Congo (ISO: CG)
        phonePrefix: '+242', // Indicatif Congo (+242)
        phone: '',
        currency: 'FCFA',
        email: defEmail,
        taxId: '',
        goals: [],
        volume: '6-20',
        planTier: pendingPlanTier,
        billingCycle: pendingBillingCycle
      }
    };

    if (forceReset) {
      try {
        localStorage.removeItem(this._getWizardStorageKey());
        localStorage.removeItem('kivo_wizard_progress_latest');
        if (currentUserId) localStorage.removeItem(`kivo_onboarded_${currentUserId}`);
        this._cloudWizardProgress = null;
      } catch (_) {}
      this._applyWizardDataToForm();
      this._wizardRender();
      this._renderResumeBanner(false);
      this.showToast(this._t('toast_wizard_reset'), 'info');
      return;
    }

    // Check for previous progress to restore
    const saved = this._wizardGetSavedProgress();
    if (saved && saved.step && saved.step > 1 && saved.step <= 11) {
      console.log(`[KivoWizard] Restoring saved progress at step ${saved.step}`, saved.data);
      if (saved.data) {
        if (saved.data.country) {
          const cInfo = this.getCountryInfo(saved.data.country);
          if (cInfo) saved.data.country = cInfo.iso;
        }
        this._wizard.data = { ...this._wizard.data, ...saved.data };
      }
      // Le forfait choisi sur la page d'accueil AVANT l'inscription est prioritaire
      // sur une éventuelle ancienne progression (qui pouvait contenir « Gratuit »).
      if (pendingPlanTier !== 'Gratuit') {
        this._wizard.data.planTier = pendingPlanTier;
        this._wizard.data.billingCycle = pendingBillingCycle;
      }
      this._wizard.step = saved.step;
      this._applyWizardDataToForm();
      this._wizardRender();
      this._renderResumeBanner(true, saved.step);
      return;
    }

    this._applyWizardDataToForm();
    this._wizardRender();
    this._renderResumeBanner(false);
  },

  /** Returns the ordered list of visible step numbers based on wizard data */
  _wizardSteps: function () {
    const w = this._wizard;
    const base = [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12];
    if (!w || !w.data.profileType || w.data.profileType === 'Entreprise') {
      return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    }
    return base;
  },

  /** Updates progress bar and labels */
  _wizardRender: function () {
    const w = this._wizard;
    if (!w) return;
    const steps = this._wizardSteps();
    const idx = steps.indexOf(w.step);
    const position = idx + 1;
    const total = steps.length;
    const pct = Math.round(((position - 1) / (total - 1)) * 100) || 0;

    const labelEl = document.getElementById('wizard-step-label');
    const pctEl = document.getElementById('wizard-pct-label');
    const fillEl = document.getElementById('wizard-progress-fill');
    if (labelEl) labelEl.textContent = `Étape ${position} sur ${total}`;
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (fillEl) fillEl.style.width = `${pct}%`;

    // Show/hide step panels (1 to 12)
    for (let i = 1; i <= 12; i++) {
      const el = document.getElementById(`wz-step-${i}`);
      if (el) el.style.display = (i === w.step) ? '' : 'none';
    }

    // Navigation buttons
    const backBtn = document.getElementById('wz-btn-back');
    const nextBtn = document.getElementById('wz-btn-next');
    const skipBtn = document.getElementById('wz-btn-skip');
    const skipAllWrap = document.getElementById('wizard-skip-all-wrap');
    const nextLabel = document.getElementById('wz-btn-next-label');

    if (backBtn) backBtn.style.display = (idx > 0 && w.step !== 12) ? '' : 'none';
    if (nextBtn) nextBtn.style.display = (w.step !== 12) ? 'flex' : 'none';
    // Skip button is ONLY for step 2 (bizName) and step 9 (taxId)
    if (skipBtn) {
      skipBtn.style.display = (w.step === 2 || w.step === 9) ? '' : 'none';
      skipBtn.textContent = 'Passer';
    }
    if (skipAllWrap) skipAllWrap.style.display = 'none';

    if (nextLabel) {
      if (w.step === 11) {
        const plan = w.data.planTier || 'Gratuit';
        if (plan === 'Gratuit') nextLabel.textContent = 'Démarrer avec Gratuit';
        else if (plan === 'Pro') nextLabel.textContent = 'Continuer avec Pro';
        else if (plan === 'Business') nextLabel.textContent = 'Continuer avec Business';
      } else {
        nextLabel.textContent = 'Suivant';
      }
    }

    // Pre-fill email on step 8
    if (w.step === 8) {
      const wzEmail = document.getElementById('wz-email');
      if (wzEmail && !wzEmail.value) {
        const authUser = window.KivoAuth?.user;
        if (authUser) wzEmail.value = authUser.email || '';
      }
    }

    // When on step 4, sync sector trigger display
    if (w.step === 4) {
      const indDisplay = document.getElementById('wz-industry-display');
      if (indDisplay && w.data.industry) {
        indDisplay.textContent = w.data.industry;
      }
    }

    // When on step 5, sync country trigger display (drapeau 24x18 + nom du pays, rien d'autre)
    if (w.step === 5) {
      const countryDisplay = document.getElementById('wz-country-display');
      if (countryDisplay) {
        if (w.data.country) {
          const cInfo = this.getCountryInfo(w.data.country);
          if (cInfo) {
            countryDisplay.innerHTML = `
              <img class="kivo-flag-img" src="https://flagcdn.com/w40/${cInfo.iso.toLowerCase()}.png" alt="${cInfo.name}" loading="lazy">
              <span id="wz-country-name">${cInfo.name}</span>
            `;
          }
        } else {
          countryDisplay.innerHTML = `<span style="color:var(--text-muted);">Choisissez votre pays</span>`;
        }
      }
    }

    // When on step 6, recalculate phone prefix, flag, currency and placeholder from w.data.country (ISO)
    if (w.step === 6) {
      const countryIso = (w.data.country || 'CG').toUpperCase();
      const countryInfo = this.getCountryInfo(countryIso) || this.COUNTRY_DATA[0];
      const derivedPrefix = countryInfo.dialCode;
      w.data.phonePrefix = derivedPrefix;
      if (!w.data.currency) {
        w.data.currency = countryInfo.currency;
      }
      this.updatePhonePrefixPicker('wz-phone-prefix', derivedPrefix, countryInfo.iso);
      const phoneInput = document.getElementById('wz-phone');
      if (phoneInput) {
        phoneInput.placeholder = countryInfo.phonePlaceholder || 'Votre numéro';
      }
    }

    // When on step 7, refresh currency display label from w.data.currency
    if (w.step === 7) {
      const dispEl = document.getElementById('wz-currency-display');
      if (dispEl && w.data.currency) {
        const found = KivoApp.CURRENCY_DATA
          ? KivoApp.CURRENCY_DATA.find(c => c.value === w.data.currency)
          : null;
        if (found) dispEl.textContent = found.label;
      }
    }

    // When on step 11, update plan card visuals
    if (w.step === 11) {
      this.wizardSelectPlan(w.data.planTier || 'Gratuit', false);
      this.wizardSelectBillingCycle(w.data.billingCycle || 'monthly');
    }
  },

  /** Validates the current step; returns true if OK */
  _wizardValidate: function () {
    const w = this._wizard;
    if (!w) return true;
    ['wz-err-1','wz-err-3','wz-err-4','wz-err-5','wz-err-6','wz-err-8'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });
    if (w.step === 1) {
      if (!w.data.profileType) {
        const err = document.getElementById('wz-err-1');
        if (err) err.style.display = '';
        return false;
      }
    }
    // Step 2 is facultatif
    if (w.step === 3) {
      const v = (document.getElementById('wz-owner')?.value || '').trim();
      if (!v) {
        const err = document.getElementById('wz-err-3');
        if (err) err.style.display = '';
        return false;
      }
    }
    if (w.step === 4) {
      let ind = (w.data.industry || '').trim();
      if (ind === 'Autre') {
        const customVal = (document.getElementById('wz-industry-custom-input')?.value || '').trim();
        if (customVal) {
          ind = customVal;
          w.data.industry = customVal;
        }
      }
      if (!ind) {
        const err = document.getElementById('wz-err-4');
        if (err) err.style.display = '';
        return false;
      }
    }
    if (w.step === 5) {
      const cIso = (w.data.country || '').trim();
      if (!cIso) {
        const err = document.getElementById('wz-err-5');
        if (err) {
          err.textContent = 'Choisissez votre pays';
          err.style.display = '';
        }
        return false;
      }
    }
    if (w.step === 6) {
      const v = (document.getElementById('wz-phone')?.value || '').trim();
      if (!v) {
        const err = document.getElementById('wz-err-6');
        if (err) err.style.display = '';
        return false;
      }
    }
    if (w.step === 7) {
      if (!w.data.currency) w.data.currency = 'FCFA';
    }
    if (w.step === 8) {
      const v = (document.getElementById('wz-email')?.value || '').trim();
      if (!v || !v.includes('@')) {
        const err = document.getElementById('wz-err-8');
        if (err) err.style.display = '';
        return false;
      }
    }
    // Step 9 is facultatif
    // Step 10 is goals/volume
    if (w.step === 11) {
      if (!w.data.planTier) {
        w.data.planTier = 'Gratuit';
      }
    }
    return true;
  },

  /** Saves current step fields into wizard data */
  _wizardSave: function () {
    const w = this._wizard;
    if (!w) return;
    const g = (id) => document.getElementById(id);
    if (w.step === 2) w.data.bizName = g('wz-biz-name')?.value.trim() || '';
    if (w.step === 3) w.data.owner = g('wz-owner')?.value.trim() || '';
    if (w.step === 4) {
      if (w.data.industry === 'Autre') {
        const customVal = g('wz-industry-custom-input')?.value.trim();
        if (customVal) w.data.industry = customVal;
      }
    }
    if (w.step === 5) {
      // Lecture directe de la valeur du composant (w.data.country ISO)
      if (w.data.country) {
        const cInfo = this.getCountryInfo(w.data.country);
        if (cInfo) {
          w.data.country = cInfo.iso;
          w.data.phonePrefix = cInfo.dialCode;
          if (!w.data.currency) {
            w.data.currency = cInfo.currency;
          }
        }
      }
    }
    if (w.step === 6) {
      w.data.phonePrefix = g('wz-phone-prefix')?.value || w.data.phonePrefix || '+242';
      w.data.phone = g('wz-phone')?.value.trim() || '';
    }
    if (w.step === 7) {
      w.data.currency = w.data.currency || 'FCFA';
    }
    if (w.step === 8) w.data.email = g('wz-email')?.value.trim() || '';
    if (w.step === 9) w.data.taxId = g('wz-taxid')?.value.trim() || '';
    if (w.step === 10) {
      w.data.goals = ['wz-goal-invoices','wz-goal-quotes','wz-goal-clients','wz-goal-stats','wz-goal-other']
        .filter(id => g(id)?.checked)
        .map(id => g(id).value);
      w.data.volume = g('wz-volume')?.value || '6-20';
    }
    if (w.step === 11) {
      w.data.planTier = w.data.planTier || 'Gratuit';
      w.data.billingCycle = w.data.billingCycle || 'monthly';
    }
  },

  /** Advance to the next step */
  wizardNext: async function () {
    if (!this._wizard) this.wizardInit();
    if (!this._wizardValidate()) return;
    this._wizardSave();
    const steps = this._wizardSteps();
    const idx = steps.indexOf(this._wizard.step);
    if (idx < steps.length - 1) {
      const nextStep = steps[idx + 1];
      if (nextStep === 12) {
        await this._wizardCommit();
        return;
      }
      this._wizard.step = nextStep;
      this._wizardPersistProgress();
      this._wizardRender();
    }
  },

  /** Go back one step */
  wizardBack: function () {
    if (!this._wizard) return;
    const steps = this._wizardSteps();
    const idx = steps.indexOf(this._wizard.step);
    if (idx > 0) {
      this._wizard.step = steps[idx - 1];
      this._wizardPersistProgress();
      this._wizardRender();
    }
  },

  /** Skip current step */
  wizardSkip: async function () {
    if (!this._wizard) return;
    this._wizardSave();
    const steps = this._wizardSteps();
    const idx = steps.indexOf(this._wizard.step);
    if (idx < steps.length - 1) {
      const nextStep = steps[idx + 1];
      if (nextStep === 12) {
        await this._wizardCommit();
        return;
      }
      this._wizard.step = nextStep;
      this._wizardPersistProgress();
      this._wizardRender();
    }
  },

  /** Skip entire onboarding and launch dashboard immediately with clean defaults (fallback only) */
  wizardSkipAll: async function () {
    if (!this._wizard) this.wizardInit();
    const w = this._wizard;
    const authUser = window.KivoAuth?.user;
    const metaName = authUser?.user_metadata?.full_name || authUser?.user_metadata?.name || '';
    const defOwner = metaName || (authUser?.email ? authUser.email.split('@')[0] : '') || 'Utilisateur';

    if (!w.data.profileType) w.data.profileType = 'Independant';
    if (!w.data.owner) w.data.owner = defOwner;
    if (!w.data.bizName) w.data.bizName = w.data.owner ? `${w.data.owner} Studio` : 'Mon Entreprise';
    if (!w.data.email) w.data.email = authUser?.email || '';
    if (!w.data.country) w.data.country = 'CG';
    if (!w.data.currency) w.data.currency = 'FCFA';
    if (!w.data.planTier) w.data.planTier = 'Gratuit';

    await this._wizardCommit();
  },

  /** Handle profile type card selection */
  wizardSelectType: function (type, persist = true) {
    if (!this._wizard) this.wizardInit();
    this._wizard.data.profileType = type;

    // Style cards
    ['wz-type-entreprise', 'wz-type-independant'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.style.borderColor = 'var(--border-color, #E2E8F0)';
        el.style.background = 'var(--bg-card, #FFFFFF)';
        el.style.boxShadow = 'none';
        el.style.transform = 'none';
        const check = el.querySelector('.wz-card-check');
        if (check) check.style.display = 'none';
      }
    });

    const activeId = type === 'Entreprise' ? 'wz-type-entreprise' : 'wz-type-independant';
    const activeEl = document.getElementById(activeId);
    if (activeEl) {
      activeEl.style.borderColor = 'var(--primary, #4F46E5)';
      activeEl.style.background = 'rgba(79, 70, 229, 0.08)';
      activeEl.style.boxShadow = '0 6px 16px rgba(79, 70, 229, 0.16)';
      activeEl.style.transform = 'translateY(-2px)';
      const check = activeEl.querySelector('.wz-card-check');
      if (check) check.style.display = 'flex';
    }

    const err = document.getElementById('wz-err-1');
    if (err) err.style.display = 'none';

    if (persist) {
      this._wizardPersistProgress();
    }
  },

  /** Visual toggle for wizard goal checkboxes */
  toggleGoalCheckboxStyle: function (cb) {
    const parent = cb.closest('.wz-goal-card');
    if (!parent) return;
    if (cb.checked) {
      parent.style.borderColor = 'var(--primary, #4F46E5)';
      parent.style.background = 'rgba(79, 70, 229, 0.06)';
      parent.style.boxShadow = '0 2px 8px rgba(79, 70, 229, 0.12)';
    } else {
      parent.style.borderColor = 'var(--border-color, #E2E8F0)';
      parent.style.background = 'transparent';
      parent.style.boxShadow = 'none';
    }
  },

  /** Update phone prefix and currency when country changes in wizard (now via KivoSelect pick) */
  wizardOnCountryChange: function (countryValue, dialCode, currencyCode) {
    if (!this._wizard) return;
    const w = this._wizard;
    if (dialCode) {
      w.data.phonePrefix = dialCode;
      const prefixSel = document.getElementById('wz-phone-prefix');
      if (prefixSel) {
        prefixSel.value = dialCode;
        if (prefixSel.value !== dialCode) {
          const o = document.createElement('option');
          o.value = dialCode; o.textContent = dialCode;
          prefixSel.appendChild(o);
          prefixSel.value = dialCode;
        }
      }
    }
    if (currencyCode) {
      w.data.currency = currencyCode;
      const currSel = document.getElementById('wz-currency');
      if (currSel) currSel.value = currencyCode;
      const dispEl = document.getElementById('wz-currency-display');
      if (dispEl) {
        const found = KivoApp.CURRENCY_DATA
          ? KivoApp.CURRENCY_DATA.find(c => c.value === currencyCode)
          : null;
        if (found) dispEl.textContent = found.label;
      }
    }
  },

  // ─────────────────────────────────────────────────────────────────
  // KIVO PICKER — Composant unique pour Secteur, Pays et Devise
  // ─────────────────────────────────────────────────────────────────

  /** Table de référence des pays. Clé ISO unique (ex. CG, CD, SN, CI, FR) */
  COUNTRY_DATA: (function () {
    // Couverture mondiale : chaque utilisateur doit pouvoir trouver son pays.
    // Format compact : [ISO, nom français, indicatif, devise, placeholder téléphone]
    const rows = [
      // ── Afrique ──────────────────────────────────────────────────────────
      ['ZA', 'Afrique du Sud', '+27', 'ZAR'], ['DZ', 'Algérie', '+213', 'DZD'],
      ['AO', 'Angola', '+244', 'AOA'], ['BJ', 'Bénin', '+229', 'FCFA'],
      ['BW', 'Botswana', '+267', 'BWP'], ['BF', 'Burkina Faso', '+226', 'FCFA'],
      ['BI', 'Burundi', '+257', 'BIF'], ['CM', 'Cameroun', '+237', 'FCFA'],
      ['CV', 'Cap-Vert', '+238', 'CVE'], ['CF', 'Rép. Centrafricaine', '+236', 'FCFA'],
      ['TD', 'Tchad', '+235', 'FCFA'], ['KM', 'Comores', '+269', 'KMF'],
      ['CG', 'Congo', '+242', 'FCFA', '06 123 4567'], ['CD', 'RD Congo', '+243', 'CDF', '081 234 5678'],
      ['CI', "Côte d'Ivoire", '+225', 'FCFA', '07 12 34 56 78'], ['DJ', 'Djibouti', '+253', 'DJF'],
      ['EG', 'Égypte', '+20', 'EGP'], ['ER', 'Érythrée', '+291', 'ERN'],
      ['SZ', 'Eswatini', '+268', 'SZL'], ['ET', 'Éthiopie', '+251', 'ETB'],
      ['GA', 'Gabon', '+241', 'FCFA'], ['GM', 'Gambie', '+220', 'GMD'],
      ['GH', 'Ghana', '+233', 'GHS'], ['GN', 'Guinée', '+224', 'GNF'],
      ['GQ', 'Guinée équatoriale', '+240', 'FCFA'], ['GW', 'Guinée-Bissau', '+245', 'FCFA'],
      ['KE', 'Kenya', '+254', 'KES'], ['LS', 'Lesotho', '+266', 'LSL'],
      ['LR', 'Liberia', '+231', 'LRD'], ['LY', 'Libye', '+218', 'LYD'],
      ['MG', 'Madagascar', '+261', 'MGA'], ['MW', 'Malawi', '+265', 'MWK'],
      ['ML', 'Mali', '+223', 'FCFA'], ['MR', 'Mauritanie', '+222', 'MRU'],
      ['MU', 'Maurice', '+230', 'MUR'], ['MA', 'Maroc', '+212', 'MAD'],
      ['MZ', 'Mozambique', '+258', 'MZN'], ['NA', 'Namibie', '+264', 'NAD'],
      ['NE', 'Niger', '+227', 'FCFA'], ['NG', 'Nigéria', '+234', 'NGN'],
      ['RW', 'Rwanda', '+250', 'RWF'], ['ST', 'Sao Tomé-et-Principe', '+239', 'STN'],
      ['SN', 'Sénégal', '+221', 'FCFA', '77 123 45 67'], ['SC', 'Seychelles', '+248', 'SCR'],
      ['SL', 'Sierra Leone', '+232', 'SLL'], ['SO', 'Somalie', '+252', 'SOS'],
      ['SD', 'Soudan', '+249', 'SDG'], ['SS', 'Soudan du Sud', '+211', 'SSP'],
      ['TZ', 'Tanzanie', '+255', 'TZS'], ['TG', 'Togo', '+228', 'FCFA'],
      ['TN', 'Tunisie', '+216', 'TND'], ['UG', 'Ouganda', '+256', 'UGX'],
      ['ZM', 'Zambie', '+260', 'ZMW'], ['ZW', 'Zimbabwe', '+263', 'ZWL'],
      // ── Europe ──────────────────────────────────────────────────────────
      ['AL', 'Albanie', '+355', 'ALL'], ['DE', 'Allemagne', '+49', 'EUR'],
      ['AD', 'Andorre', '+376', 'EUR'], ['AT', 'Autriche', '+43', 'EUR'],
      ['BY', 'Biélorussie', '+375', 'BYN'], ['BE', 'Belgique', '+32', 'EUR'],
      ['BA', 'Bosnie-Herzégovine', '+387', 'BAM'], ['BG', 'Bulgarie', '+359', 'BGN'],
      ['CY', 'Chypre', '+357', 'EUR'], ['HR', 'Croatie', '+385', 'EUR'],
      ['DK', 'Danemark', '+45', 'DKK'], ['ES', 'Espagne', '+34', 'EUR'],
      ['EE', 'Estonie', '+372', 'EUR'], ['FI', 'Finlande', '+358', 'EUR'],
      ['FR', 'France', '+33', 'EUR', '06 12 34 56 78'], ['GR', 'Grèce', '+30', 'EUR'],
      ['HU', 'Hongrie', '+36', 'HUF'], ['IE', 'Irlande', '+353', 'EUR'],
      ['IS', 'Islande', '+354', 'ISK'], ['IT', 'Italie', '+39', 'EUR'],
      ['XK', 'Kosovo', '+383', 'EUR'], ['LV', 'Lettonie', '+371', 'EUR'],
      ['LI', 'Liechtenstein', '+423', 'CHF'], ['LT', 'Lituanie', '+370', 'EUR'],
      ['LU', 'Luxembourg', '+352', 'EUR'], ['MK', 'Macédoine du Nord', '+389', 'MKD'],
      ['MT', 'Malte', '+356', 'EUR'], ['MD', 'Moldavie', '+373', 'MDL'],
      ['MC', 'Monaco', '+377', 'EUR'], ['ME', 'Monténégro', '+382', 'EUR'],
      ['NO', 'Norvège', '+47', 'NOK'], ['NL', 'Pays-Bas', '+31', 'EUR'],
      ['PL', 'Pologne', '+48', 'PLN'], ['PT', 'Portugal', '+351', 'EUR'],
      ['RO', 'Roumanie', '+40', 'RON'], ['GB', 'Royaume-Uni', '+44', 'GBP'],
      ['RU', 'Russie', '+7', 'RUB'], ['SM', 'Saint-Marin', '+378', 'EUR'],
      ['RS', 'Serbie', '+381', 'RSD'], ['SK', 'Slovaquie', '+421', 'EUR'],
      ['SI', 'Slovénie', '+386', 'EUR'], ['SE', 'Suède', '+46', 'SEK'],
      ['CH', 'Suisse', '+41', 'CHF'], ['CZ', 'Tchéquie', '+420', 'CZK'],
      ['UA', 'Ukraine', '+380', 'UAH'], ['VA', 'Vatican', '+39', 'EUR'],
      // ── Amériques ───────────────────────────────────────────────────────
      ['AG', 'Antigua-et-Barbuda', '+1', 'XCD'], ['AR', 'Argentine', '+54', 'ARS'],
      ['BS', 'Bahamas', '+1', 'BSD'], ['BB', 'Barbade', '+1', 'BBD'],
      ['BZ', 'Belize', '+501', 'BZD'], ['BO', 'Bolivie', '+591', 'BOB'],
      ['BR', 'Brésil', '+55', 'BRL'], ['CA', 'Canada', '+1', 'CAD'],
      ['CL', 'Chili', '+56', 'CLP'], ['CO', 'Colombie', '+57', 'COP'],
      ['CR', 'Costa Rica', '+506', 'CRC'], ['CU', 'Cuba', '+53', 'CUP'],
      ['DM', 'Dominique', '+1', 'XCD'], ['EC', 'Équateur', '+593', 'USD'],
      ['SV', 'Salvador', '+503', 'USD'], ['US', 'États-Unis', '+1', 'USD'],
      ['GD', 'Grenade', '+1', 'XCD'], ['GT', 'Guatemala', '+502', 'GTQ'],
      ['GY', 'Guyana', '+592', 'GYD'], ['HT', 'Haïti', '+509', 'HTG'],
      ['HN', 'Honduras', '+504', 'HNL'], ['JM', 'Jamaïque', '+1', 'JMD'],
      ['MX', 'Mexique', '+52', 'MXN'], ['NI', 'Nicaragua', '+505', 'NIO'],
      ['PA', 'Panama', '+507', 'PAB'], ['PY', 'Paraguay', '+595', 'PYG'],
      ['PE', 'Pérou', '+51', 'PEN'], ['DO', 'République dominicaine', '+1', 'DOP'],
      ['KN', 'Saint-Christophe-et-Niévès', '+1', 'XCD'], ['LC', 'Sainte-Lucie', '+1', 'XCD'],
      ['VC', 'Saint-Vincent-et-les-Grenadines', '+1', 'XCD'], ['SR', 'Suriname', '+597', 'SRD'],
      ['TT', 'Trinité-et-Tobago', '+1', 'TTD'], ['UY', 'Uruguay', '+598', 'UYU'],
      ['VE', 'Venezuela', '+58', 'VES'],
      // ── Asie / Moyen-Orient ─────────────────────────────────────────────
      ['AF', 'Afghanistan', '+93', 'AFN'], ['SA', 'Arabie saoudite', '+966', 'SAR'],
      ['AM', 'Arménie', '+374', 'AMD'], ['AZ', 'Azerbaïdjan', '+994', 'AZN'],
      ['BH', 'Bahreïn', '+973', 'BHD'], ['BD', 'Bangladesh', '+880', 'BDT'],
      ['BT', 'Bhoutan', '+975', 'BTN'], ['BN', 'Brunei', '+673', 'BND'],
      ['KH', 'Cambodge', '+855', 'KHR'], ['CN', 'Chine', '+86', 'CNY'],
      ['KR', 'Corée du Sud', '+82', 'KRW'], ['KP', 'Corée du Nord', '+850', 'KPW'],
      ['AE', 'Émirats arabes unis', '+971', 'AED'], ['GE', 'Géorgie', '+995', 'GEL'],
      ['IN', 'Inde', '+91', 'INR'], ['ID', 'Indonésie', '+62', 'IDR'],
      ['IQ', 'Irak', '+964', 'IQD'], ['IR', 'Iran', '+98', 'IRR'],
      ['IL', 'Israël', '+972', 'ILS'], ['JP', 'Japon', '+81', 'JPY'],
      ['JO', 'Jordanie', '+962', 'JOD'], ['KZ', 'Kazakhstan', '+7', 'KZT'],
      ['KG', 'Kirghizistan', '+996', 'KGS'], ['KW', 'Koweït', '+965', 'KWD'],
      ['LA', 'Laos', '+856', 'LAK'], ['LB', 'Liban', '+961', 'LBP'],
      ['MY', 'Malaisie', '+60', 'MYR'], ['MV', 'Maldives', '+960', 'MVR'],
      ['MM', 'Myanmar', '+95', 'MMK'], ['MN', 'Mongolie', '+976', 'MNT'],
      ['NP', 'Népal', '+977', 'NPR'], ['OM', 'Oman', '+968', 'OMR'],
      ['UZ', 'Ouzbékistan', '+998', 'UZS'], ['PK', 'Pakistan', '+92', 'PKR'],
      ['PS', 'Palestine', '+970', 'ILS'], ['PH', 'Philippines', '+63', 'PHP'],
      ['QA', 'Qatar', '+974', 'QAR'], ['SG', 'Singapour', '+65', 'SGD'],
      ['LK', 'Sri Lanka', '+94', 'LKR'], ['SY', 'Syrie', '+963', 'SYP'],
      ['TJ', 'Tadjikistan', '+992', 'TJS'], ['TW', 'Taïwan', '+886', 'TWD'],
      ['TH', 'Thaïlande', '+66', 'THB'], ['TL', 'Timor oriental', '+670', 'USD'],
      ['TM', 'Turkménistan', '+993', 'TMT'], ['TR', 'Turquie', '+90', 'TRY'],
      ['VN', 'Viêt Nam', '+84', 'VND'], ['YE', 'Yémen', '+967', 'YER'],
      // ── Océanie ─────────────────────────────────────────────────────────
      ['AU', 'Australie', '+61', 'AUD'], ['FJ', 'Fidji', '+679', 'FJD'],
      ['KI', 'Kiribati', '+686', 'AUD'], ['MH', 'Îles Marshall', '+692', 'USD'],
      ['SB', 'Îles Salomon', '+677', 'SBD'], ['FM', 'Micronésie', '+691', 'USD'],
      ['NR', 'Nauru', '+674', 'AUD'], ['NZ', 'Nouvelle-Zélande', '+64', 'NZD'],
      ['PW', 'Palaos', '+680', 'USD'], ['PG', 'Papouasie-Nouvelle-Guinée', '+675', 'PGK'],
      ['WS', 'Samoa', '+685', 'WST'], ['TO', 'Tonga', '+676', 'TOP'],
      ['TV', 'Tuvalu', '+688', 'AUD'], ['VU', 'Vanuatu', '+678', 'VUV'],
      // ── Compatibilité des anciennes données ─────────────────────────────
      ['XX', 'Autre pays', '+1', 'USD']
    ];
    const unique = [];
    const seen = {};
    rows.forEach(function (r) {
      if (!r[0] || seen[r[0]]) return;
      seen[r[0]] = true;
      unique.push({
        iso: r[0],
        name: r[1],
        dialCode: r[2],
        currency: r[3],
        phonePlaceholder: r[4] || 'Votre numéro'
      });
    });
    return unique;
  })(),

  /**
   * Retrouve l'objet pays par son code ISO ou son nom
   * @param {string} query
   * @returns {Object|null}
   */
  getCountryInfo: function (query) {
    if (!query) return null;
    const q = String(query).trim();
    const qUpper = q.toUpperCase();
    let found = this.COUNTRY_DATA.find(c => c.iso === qUpper);
    if (!found) {
      const qLow = q.toLowerCase();
      found = this.COUNTRY_DATA.find(c => c.name.toLowerCase() === qLow);
    }
    return found || null;
  },

  /** Table de référence des devises (code + nom) */
  CURRENCY_DATA: [
    { value: 'FCFA', label: 'FCFA - Franc CFA (XOF / XAF)' },
    { value: 'CDF',  label: 'CDF - Franc Congolais' },
    { value: 'EUR',  label: 'EUR - Euro (€)' },
    { value: 'USD',  label: 'USD - Dollar US ($)' },
    { value: 'GNF',  label: 'GNF - Franc Guinéen' },
    { value: 'MGA',  label: 'MGA - Ariary Malgache' },
    { value: 'MRU',  label: 'MRU - Ouguiya Mauritanien' },
    { value: 'MAD',  label: 'MAD - Dirham Marocain' },
    { value: 'DZD',  label: 'DZD - Dinar Algérien' },
    { value: 'TND',  label: 'TND - Dinar Tunisien' },
    { value: 'RWF',  label: 'RWF - Franc Rwandais' },
    { value: 'BIF',  label: 'BIF - Franc Burundais' },
    { value: 'KES',  label: 'KES - Shilling Kenyan' },
    { value: 'NGN',  label: 'NGN - Naira Nigérian' },
    { value: 'GHS',  label: 'GHS - Cedi Ghanéen' },
    { value: 'CAD',  label: 'CAD - Dollar Canadien ($)' },
    { value: 'GBP',  label: 'GBP - Livre Sterling (£)' },
    { value: 'CHF',  label: 'CHF - Franc Suisse (CHF)' }
  ],

  /** Table de référence des secteurs d'activité avec catégories et icônes SVG */
  SECTOR_DATA: [
    {
      group: 'Commerce & Vente',
      iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
      items: [
        'Commerce de détail',
        'Commerce de gros',
        'Import-Export',
        'Vente en ligne'
      ]
    },
    {
      group: 'Services aux entreprises',
      iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`,
      items: [
        'Conseil & Cabinet de conseil',
        'Comptabilité & Finance',
        'Juridique',
        'Ressources humaines & Recrutement',
        'Marketing & Communication',
        'Formation & Éducation'
      ]
    },
    {
      group: 'Technologie',
      iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
      items: [
        'Informatique & Développement',
        'Design & Création graphique',
        'Télécommunications'
      ]
    },
    {
      group: 'Artisanat & Production',
      iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`,
      items: [
        'Artisanat',
        'Industrie & Fabrication',
        'Agriculture & Agroalimentaire',
        'Textile & Mode'
      ]
    },
    {
      group: 'Bâtiment & Immobilier',
      iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="9" y1="22" x2="9" y2="12"/><line x1="15" y1="22" x2="15" y2="12"/><line x1="9" y1="12" x2="15" y2="12"/></svg>`,
      items: [
        'BTP & Construction',
        'Immobilier',
        'Architecture & Urbanisme'
      ]
    },
    {
      group: 'Santé & Bien-être',
      iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
      items: [
        'Santé & Médical',
        'Beauté & Bien-être',
        'Sport & Fitness'
      ]
    },
    {
      group: 'Transport & Logistique',
      iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`,
      items: [
        'Transport',
        'Logistique & Entreposage'
      ]
    },
    {
      group: 'Restauration & Hôtellerie',
      iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>`,
      items: [
        'Restauration',
        'Hôtellerie & Tourisme',
        'Événementiel'
      ]
    },
    {
      group: 'Autres',
      iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
      items: [
        'Nettoyage & Entretien',
        'Sécurité',
        'ONG & Associatif',
        'Autre'
      ]
    }
  ],

  /** Instance active du Picker */
  _kivoSelect: null,

  /**
   * Ouvre le panneau du Picker (Secteur, Pays, Devise).
   * @param {'industry'|'country'|'currency'} type
   */
  kivoSelectOpen: function (type) {
    this.kivoSelectClose();

    const isMobile = window.innerWidth <= 768;
    const triggerId = `wz-${type}-trigger`;
    const wrapId   = `wz-${type}-wrap`;
    const trigger  = document.getElementById(triggerId);
    const wrap     = document.getElementById(wrapId);
    if (!trigger || !wrap) return;

    trigger.classList.add('open');
    trigger.setAttribute('aria-expanded', 'true');

    // Valeur courante
    const w = this._wizard;
    let currentVal = '';
    if (w && w.data) {
      if (type === 'industry') currentVal = w.data.industry || '';
      if (type === 'country')  currentVal = w.data.country  || '';
      if (type === 'currency') currentVal = w.data.currency || 'FCFA';
    }

    // Création du panneau
    const panel = document.createElement('div');
    panel.className = 'kivo-select-panel' + (isMobile ? ' mobile-sheet' : '');
    panel.setAttribute('role', 'listbox');

    // Mobile drag handle
    if (isMobile) {
      const handle = document.createElement('span');
      handle.className = 'kivo-sheet-handle';
      handle.addEventListener('click', () => this.kivoSelectClose());
      panel.appendChild(handle);
    }

    let searchInput = null;
    // Recherche en haut du panneau pour Pays et Secteur
    if (type === 'country' || type === 'industry') {
      const searchWrap = document.createElement('div');
      searchWrap.className = 'kivo-select-search';
      const searchIcon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;color:var(--text-secondary)"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
      searchWrap.innerHTML = searchIcon;
      searchInput = document.createElement('input');
      searchInput.type = 'text';
      searchInput.placeholder = (type === 'country') ? 'Rechercher un pays…' : 'Rechercher un secteur…';
      searchInput.setAttribute('autocomplete', 'off');
      searchWrap.appendChild(searchInput);
      panel.appendChild(searchWrap);
    }

    // Conteneur de liste défilable
    const list = document.createElement('div');
    list.className = 'kivo-select-list';
    panel.appendChild(list);

    const CHECK_SVG = `<svg class="kivo-select-option-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>`;

    const renderList = (query) => {
      list.innerHTML = '';
      const q = (query || '').toLowerCase().trim();

      if (type === 'country') {
        const filtered = this.COUNTRY_DATA.filter(c =>
          !q || c.name.toLowerCase().includes(q)
        );
        if (!filtered.length) {
          list.innerHTML = `<div class="kivo-select-no-result">Aucun pays trouvé.</div>`;
        } else {
          filtered.forEach(c => {
            const isSelected = (c.iso === currentVal);
            const opt = document.createElement('div');
            opt.className = 'kivo-select-option' + (isSelected ? ' selected' : '');
            opt.setAttribute('role', 'option');
            opt.setAttribute('aria-selected', isSelected ? 'true' : 'false');
            opt.setAttribute('data-value', c.iso);
            // Pays : drapeau + nom du pays, rien d'autre (ni "CG", ni indicatif)
            opt.innerHTML = `
              <img class="kivo-flag-img" src="https://flagcdn.com/w40/${c.iso.toLowerCase()}.png" alt="${c.name}" loading="lazy">
              <span style="flex:1; font-weight:${isSelected ? '600' : '400'};">${c.name}</span>
              ${CHECK_SVG}
            `;
            opt.addEventListener('click', () => this.kivoSelectPick('country', c));
            list.appendChild(opt);
          });
        }

      } else if (type === 'industry') {
        let anyResult = false;
        this.SECTOR_DATA.forEach(group => {
          const filteredItems = group.items.filter(item =>
            !q || item.toLowerCase().includes(q)
          );
          if (!filteredItems.length) return;
          anyResult = true;

          // En-tête de catégorie collant avec petite icône SVG
          const header = document.createElement('div');
          header.className = 'kivo-select-group-header';
          header.innerHTML = `
            <span style="display:inline-flex; align-items:center; color:var(--primary, #2563EB);">${group.iconSvg}</span>
            <span>${group.group}</span>
          `;
          list.appendChild(header);

          filteredItems.forEach(item => {
            const isSelected = (item === currentVal);
            const opt = document.createElement('div');
            opt.className = 'kivo-select-option' + (isSelected ? ' selected' : '');
            opt.setAttribute('role', 'option');
            opt.setAttribute('aria-selected', isSelected ? 'true' : 'false');
            opt.setAttribute('data-value', item);
            opt.innerHTML = `<span style="flex:1;">${item}</span>${CHECK_SVG}`;
            opt.addEventListener('click', () => this.kivoSelectPick('industry', { value: item, label: item }));
            list.appendChild(opt);
          });
        });
        if (!anyResult) {
          list.innerHTML = `<div class="kivo-select-no-result">Aucun secteur trouvé.</div>`;
        }

      } else if (type === 'currency') {
        // Devise : code + nom
        this.CURRENCY_DATA.forEach(c => {
          const isSelected = (c.value === currentVal);
          const opt = document.createElement('div');
          opt.className = 'kivo-select-option' + (isSelected ? ' selected' : '');
          opt.setAttribute('role', 'option');
          opt.setAttribute('aria-selected', isSelected ? 'true' : 'false');
          opt.setAttribute('data-value', c.value);
          opt.innerHTML = `
            <span style="flex:1;">${c.label}</span>
            ${CHECK_SVG}
          `;
          opt.addEventListener('click', () => this.kivoSelectPick('currency', c));
          list.appendChild(opt);
        });
      }
    };

    renderList('');
    if (searchInput) {
      searchInput.addEventListener('input', () => renderList(searchInput.value));
    }

    // Navigation au clavier
    let focusIdx = -1;
    panel.addEventListener('keydown', (e) => {
      const opts = list.querySelectorAll('.kivo-select-option');
      if (e.key === 'Escape') {
        this.kivoSelectClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        opts.forEach(o => o.classList.remove('focused'));
        focusIdx = Math.min(focusIdx + 1, opts.length - 1);
        if (opts[focusIdx]) {
          opts[focusIdx].classList.add('focused');
          opts[focusIdx].scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        opts.forEach(o => o.classList.remove('focused'));
        focusIdx = Math.max(focusIdx - 1, 0);
        if (opts[focusIdx]) {
          opts[focusIdx].classList.add('focused');
          opts[focusIdx].scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (opts[focusIdx]) opts[focusIdx].click();
      }
    });

    // Positionnement desktop DIRECTEMENT sous le champ (ou vers le haut si pas de place)
    if (!isMobile) {
      const rect = trigger.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      if (spaceBelow < 320 && rect.top > 320) {
        panel.classList.add('opens-up');
      } else {
        panel.classList.remove('opens-up');
      }
    }

    wrap.appendChild(panel);

    // Backdrop transparent sur desktop (fermeture au clic extérieur) ou assombri sur mobile
    const backdrop = document.createElement('div');
    backdrop.className = 'kivo-select-backdrop' + (isMobile ? ' mobile-sheet-backdrop' : '');
    backdrop.addEventListener('click', () => this.kivoSelectClose());
    backdrop.addEventListener('touchstart', () => this.kivoSelectClose(), { passive: true });
    document.body.appendChild(backdrop);

    this._kivoSelect = { type, panel, backdrop, trigger };

    if (searchInput) {
      requestAnimationFrame(() => searchInput.focus());
    }
  },

  /**
   * Sélectionne un élément du Picker et ferme le panneau
   */
  kivoSelectPick: function (type, item) {
    const w = this._wizard;
    if (!w) return;

    if (type === 'country') {
      // Une seule source : code ISO
      w.data.country = item.iso;
      w.data.phonePrefix = item.dialCode;
      w.data.currency = item.currency;

      const dispEl = document.getElementById('wz-country-display');
      if (dispEl) {
        // Pays : drapeau + nom du pays, rien d'autre (ni "CG", ni indicatif)
        dispEl.innerHTML = `
          <img class="kivo-flag-img" src="https://flagcdn.com/w40/${item.iso.toLowerCase()}.png" alt="${item.name}" loading="lazy">
          <span id="wz-country-name">${item.name}</span>
        `;
      }

      // Mise à jour de l'indicatif et de l'exemple de téléphone
      this.updatePhonePrefixPicker('wz-phone-prefix', item.dialCode, item.iso);
      const phoneInput = document.getElementById('wz-phone');
      if (phoneInput) {
        phoneInput.placeholder = item.phonePlaceholder || 'Votre numéro';
      }

      // Devise par défaut mise à jour
      const currDisp = document.getElementById('wz-currency-display');
      if (currDisp) {
        const foundCurr = this.CURRENCY_DATA.find(c => c.value === item.currency);
        if (foundCurr) currDisp.textContent = foundCurr.label;
      }

      const err = document.getElementById('wz-err-5');
      if (err) err.style.display = 'none';

    } else if (type === 'industry') {
      w.data.industry = item.value;
      const dispEl = document.getElementById('wz-industry-display');
      if (dispEl) dispEl.textContent = item.label;

      const customWrap = document.getElementById('wz-industry-custom-wrap');
      const customInput = document.getElementById('wz-industry-custom-input');
      if (customWrap) {
        if (item.value === 'Autre') {
          customWrap.style.display = 'block';
          if (customInput) customInput.focus();
        } else {
          customWrap.style.display = 'none';
        }
      }

      const err = document.getElementById('wz-err-4');
      if (err) err.style.display = 'none';

    } else if (type === 'currency') {
      w.data.currency = item.value;
      const dispEl = document.getElementById('wz-currency-display');
      if (dispEl) dispEl.textContent = item.label;
    }

    this.kivoSelectClose();
  },

  /**
   * Ferme le panneau du Picker actif
   */
  kivoSelectClose: function () {
    if (!this._kivoSelect) return;
    const { panel, backdrop, trigger } = this._kivoSelect;
    if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
    if (backdrop && backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    if (trigger) {
      trigger.classList.remove('open');
      trigger.setAttribute('aria-expanded', 'false');
    }
    this._kivoSelect = null;
  },

  /** Handle wizard plan card selection */
  wizardSelectPlan: function (plan, persist = true) {
    if (!this._wizard) this.wizardInit();
    this._wizard.data.planTier = plan;

    ['wz-plan-gratuit', 'wz-plan-pro', 'wz-plan-business'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.style.borderColor = 'var(--border-color, #E2E8F0)';
        el.style.background = 'var(--bg-card, #FFFFFF)';
        el.style.boxShadow = 'none';
        el.style.transform = 'none';
      }
    });

    const activeId = plan === 'Business' ? 'wz-plan-business' : (plan === 'Pro' ? 'wz-plan-pro' : 'wz-plan-gratuit');
    const activeEl = document.getElementById(activeId);
    if (activeEl) {
      activeEl.style.borderColor = 'var(--primary, #4F46E5)';
      activeEl.style.background = 'rgba(79, 70, 229, 0.06)';
      activeEl.style.boxShadow = '0 4px 14px rgba(79, 70, 229, 0.15)';
      activeEl.style.transform = 'translateY(-2px)';
    }

    const nextLabel = document.getElementById('wz-btn-next-label');
    if (nextLabel && this._wizard.step === 11) {
      if (plan === 'Gratuit') nextLabel.textContent = 'Démarrer avec Gratuit';
      else if (plan === 'Pro') nextLabel.textContent = 'Continuer avec Pro';
      else if (plan === 'Business') nextLabel.textContent = 'Continuer avec Business';
    }

    if (persist) {
      this._wizardPersistProgress();
    }
  },

  /** Switch between monthly and yearly billing in wizard step 11 */
  wizardSelectBillingCycle: function (cycle) {
    if (!this._wizard) return;
    this._wizard.data.billingCycle = cycle;
    const btnM = document.getElementById('wz-billing-monthly');
    const btnY = document.getElementById('wz-billing-yearly');
    const isYearly = cycle === 'yearly';

    if (btnM) {
      btnM.style.background = isYearly ? 'transparent' : 'var(--primary, #4F46E5)';
      btnM.style.color = isYearly ? 'var(--text-secondary)' : '#fff';
    }
    if (btnY) {
      btnY.style.background = isYearly ? 'var(--primary, #4F46E5)' : 'transparent';
      btnY.style.color = isYearly ? '#fff' : 'var(--text-secondary)';
    }

    const pricePro = document.getElementById('wz-price-pro');
    const periodPro = document.getElementById('wz-period-pro');
    const priceBiz = document.getElementById('wz-price-biz');
    const periodBiz = document.getElementById('wz-period-biz');

    if (isYearly) {
      if (pricePro) pricePro.textContent = '38 380 FCFA';
      if (periodPro) periodPro.textContent = '/ an (3 190/mois)';
      if (priceBiz) priceBiz.textContent = '95 880 FCFA';
      if (periodBiz) periodBiz.textContent = '/ an (7 990/mois)';
    } else {
      if (pricePro) pricePro.textContent = '3 990 FCFA';
      if (periodPro) periodPro.textContent = '/ mois';
      if (priceBiz) priceBiz.textContent = '9 990 FCFA';
      if (periodBiz) periodBiz.textContent = '/ mois';
    }
  },

  /**
   * Commits wizard data to Supabase + state.
   * - Si Gratuit : finalise et envoie directement au tableau de bord.
   * - Si Pro ou Business : enregistre le profil puis lance obligatoirement le paiement SasPay.
   */
  _wizardCommit: async function () {
    const w = this._wizard;
    if (!w || this._wizardCommitting) return;
    this._wizardCommitting = true;

    const d = w.data;
    const rawPlan = String(d.planTier || '').trim().toLowerCase();
    const chosenPlan = rawPlan === 'pro' ? 'Pro' : (rawPlan === 'business' ? 'Business' : 'Gratuit');
    const isPaidPlan = (chosenPlan === 'Pro' || chosenPlan === 'Business');
    const normalizedCycle = (d.billingCycle === 'yearly' || d.billingCycle === 'annual') ? 'annual' : 'monthly';

    const nextBtn = document.getElementById('wz-btn-next');
    const nextLabel = document.getElementById('wz-btn-next-label');
    const prevBtnText = nextLabel ? nextLabel.textContent : '';
    if (nextBtn) nextBtn.disabled = true;
    if (nextLabel) nextLabel.textContent = isPaidPlan ? 'Préparation du paiement…' : 'Finalisation…';

    try {
      const bizName = d.bizName || '';
      const bizOwner = d.owner || '';
      const fullPhone = /\d/.test(d.phone || '') ? `${d.phonePrefix}${d.phone.trim()}` : '';

      if (!this.state) this.state = JSON.parse(JSON.stringify(this.BLANK_STATE));
      if (!this.state.business) this.state.business = JSON.parse(JSON.stringify(this.BLANK_STATE.business));

      const biz = this.state.business;
      biz.name = bizName || bizOwner || 'Mon Entreprise';
      biz.owner = bizOwner;
      biz.industry = d.industry;
      biz.country = d.country;
      biz.currency = d.currency;
      biz.phone = fullPhone;
      biz.email = d.email;
      biz.taxId = d.taxId;
      biz.subscriptionCycle = normalizedCycle;
      biz.billingCycle = d.billingCycle || 'monthly';
      biz.subscriptionStatus = 'active';
      // Ne jamais attribuer Pro/Business sans paiement confirmé par SasPay
      if (!biz.subscriptionTier || biz.subscriptionTier === 'Pro' || biz.subscriptionTier === 'Business') {
        biz.subscriptionTier = biz.subscriptionTier || 'Gratuit';
      }

      if (bizName) {
        const words = bizName.split(' ').filter(w => w.length > 0);
        biz.logoText = words.length > 1 ? (words[0][0] + words[1][0]).toUpperCase() : bizName.substring(0, 2).toUpperCase();
      } else if (bizOwner) {
        biz.logoText = bizOwner.substring(0, 2).toUpperCase();
      }

      this.state.isOnboarded = true;
      this.saveState();
      this.updateUserBrandingUI();
    if (typeof this.updateSubscriptionExpiryBanner === 'function') {
      this.updateSubscriptionExpiryBanner();
    }

      const authUser = window.KivoAuth?.user;
      if (authUser?.id) {
        try { localStorage.setItem(`kivo_onboarded_${authUser.id}`, 'true'); } catch (_) {}
      }

      if (window.KivoDb && authUser) {
        const settingsPayload = {
          company_name: bizName,
          owner: bizOwner,
          email: d.email,
          phone: fullPhone,
          industry: d.industry,
          country: d.country,
          currency: d.currency,
          fiscal_id: d.taxId,
          onboarding_completed: true,
          onboarding_answers: { step: 12, data: d, completedAt: new Date().toISOString() },
          invoice_prefix: biz.invoicePrefix || 'FAC-2026-',
          quote_prefix: biz.quotePrefix || 'DEV-2026-',
          default_vat_rate: biz.defaultVatRate !== undefined ? biz.defaultVatRate : 0,
          logo_url: biz.logoUrl || '',
          visual_template: (biz.visualTemplate && biz.visualTemplate !== 'classic') ? biz.visualTemplate : 'minimalist',
          primary_color: biz.primaryColor || '#4F46E5',
          secondary_color: biz.secondaryColor || '#7C3AED'
        };
        try {
          await window.KivoDb.saveSettings(settingsPayload);
          console.log('[KivoWizard] Completed onboarding settings saved to Supabase.');
        } catch (e) {
          console.error('[KivoWizard] Supabase save error, retrying minimal payload:', e);
          try {
            await window.KivoDb.saveSettings({
              company_name: bizName,
              owner: bizOwner,
              email: d.email,
              country: d.country,
              currency: d.currency,
              onboarding_completed: true,
              onboarding_answers: { step: 12, completedAt: new Date().toISOString() }
            });
          } catch (e2) {
            console.error('[KivoWizard] Minimal Supabase save also failed:', e2);
          }
        }
      }

      // Clean up in-progress cache & pending landing choice
      try {
        localStorage.removeItem(this._getWizardStorageKey());
        localStorage.removeItem('kivo_wizard_progress_latest');
        localStorage.removeItem('kivo_pending_plan');
        localStorage.removeItem('kivo_pending_cycle');
        this._cloudWizardProgress = null;
      } catch (_) {}

      if (isPaidPlan) {
        this._currentPricingCycle = normalizedCycle;
        const redirected = await this.switchSubscriptionTier(chosenPlan, {
          cycleOverride: normalizedCycle,
          fromOnboarding: true
        });
        if (redirected) {
          return;
        }
        // Si le paiement SasPay n'a pas pu démarrer (ex: pays non supporté ou erreur réseau),
        // on affiche l'étape 12 avec des options claires plutôt que d'activer Gratuit silencieusement.
        w.step = 12;
        this._renderResumeBanner(false);
        const readyTitle = document.getElementById('wz-ready-title');
        const readyMsg = document.getElementById('wz-ready-msg');
        const payActions = document.getElementById('wz-step12-payment-actions');
        const dashBtn = document.getElementById('wz-step12-dashboard-btn');
        if (readyTitle) readyTitle.textContent = `Finaliser votre forfait ${chosenPlan}`;
        if (readyMsg) readyMsg.textContent = `Votre profil est enregistré, mais le paiement pour ${chosenPlan} n'a pas pu s'ouvrir. Réessayez ou continuez en Gratuit pour le moment.`;
        if (payActions) {
          payActions.style.display = 'flex';
          payActions.innerHTML = `
            <button type="button" onclick="KivoApp.retryOnboardingPlanPayment('${chosenPlan}', '${normalizedCycle}')" class="btn btn-primary btn-lg" style="width:100%;justify-content:center;">
              Réessayer le paiement ${chosenPlan}
            </button>
            <button type="button" onclick="KivoApp.navigate('pricing')" class="btn btn-secondary" style="width:100%;justify-content:center;">
              Voir les tarifs &amp; moyens de paiement
            </button>
          `;
        }
        if (dashBtn) {
          dashBtn.className = 'btn btn-secondary';
          dashBtn.textContent = 'Continuer avec le forfait Gratuit';
        }
        this._wizardRender();
        return;
      }

      // Forfait Gratuit : redirection directe vers le tableau de bord
      this.wizardFinish();
    } finally {
      this._wizardCommitting = false;
      if (nextBtn) nextBtn.disabled = false;
      if (nextLabel && prevBtnText) nextLabel.textContent = prevBtnText;
    }
  },

  retryOnboardingPlanPayment: async function (planTier, cycle) {
    this._currentPricingCycle = (cycle === 'annual' || cycle === 'yearly') ? 'annual' : 'monthly';
    await this.switchSubscriptionTier(planTier, { cycleOverride: this._currentPricingCycle, fromOnboarding: true });
  },

  /** Final button on step 12: navigate to dashboard */
  wizardFinish: function () {
    this.showToast(this._t('toast_workspace_ready'), 'success');
    this.navigate('dashboard');
  },

  renderSettings: function (subTab) {
    const biz = this.state.business || {};

    // 1. Informations personnelles
    if (document.getElementById('setting-biz-owner')) document.getElementById('setting-biz-owner').value = biz.owner || '';
    if (document.getElementById('setting-biz-email')) document.getElementById('setting-biz-email').value = biz.email || '';

    // 2. Préférences & Langue
    if (document.getElementById('setting-biz-currency')) document.getElementById('setting-biz-currency').value = biz.currency || 'FCFA';
    if (document.getElementById('setting-biz-language')) document.getElementById('setting-biz-language').value = this.state.language || "fr";
    if (document.getElementById('profile-doc-preference')) document.getElementById('profile-doc-preference').value = biz.docPreference || 'standard';

    // 3. Entreprise & Marque
    if (document.getElementById('setting-biz-name')) document.getElementById('setting-biz-name').value = biz.name || '';
    if (document.getElementById('setting-biz-address')) document.getElementById('setting-biz-address').value = biz.address || '';
    if (document.getElementById('setting-biz-pro-email')) document.getElementById('setting-biz-pro-email').value = biz.proEmail || biz.email || '';
    
    // Téléphone avec indicatif
    const phoneInput = document.getElementById('setting-biz-phone');
    const prefixSel = document.getElementById('setting-biz-phone-prefix');
    if (phoneInput) {
      if (prefixSel) {
        const parsed = this.parsePhoneAndPrefix(biz.phone || '');
        prefixSel.value = parsed.prefix;
        phoneInput.value = this.formatPhoneNumber(parsed.number, parsed.prefix);
      } else {
        phoneInput.value = biz.phone || '';
      }
    }
    this.setupPhoneInputs();

    // Couleurs de marque
    const rawSettingP = biz.primaryColor;
    const primCol = (!rawSettingP || rawSettingP === '#000000' || rawSettingP === '#000') ? '#4F46E5' : rawSettingP;
    const rawSettingS = biz.secondaryColor;
    const secCol = (!rawSettingS || rawSettingS === '#000000' || rawSettingS === '#000') ? '#64748B' : rawSettingS;
    if (document.getElementById('setting-biz-primary-color')) document.getElementById('setting-biz-primary-color').value = primCol;
    if (document.getElementById('setting-biz-primary-color-text')) document.getElementById('setting-biz-primary-color-text').value = primCol;
    if (document.getElementById('setting-biz-secondary-color')) document.getElementById('setting-biz-secondary-color').value = secCol;
    if (document.getElementById('setting-biz-secondary-color-text')) document.getElementById('setting-biz-secondary-color-text').value = secCol;

    // 4. Fiscalité & Facturation & Légal (rendu dynamique selon pays & statut juridique)
    try {
      this.renderProfileLegalCard(biz);
    } catch (legalCardErr) {
      console.error('[KivoApp] Erreur renderProfileLegalCard non bloquante :', legalCardErr);
    }

    if (document.getElementById('setting-biz-vat')) document.getElementById('setting-biz-vat').value = biz.defaultVatRate !== undefined ? biz.defaultVatRate : (biz.currency === 'FCFA' ? 18 : 20);
    if (document.getElementById('setting-biz-website')) document.getElementById('setting-biz-website').value = biz.website || '';
    if (document.getElementById('setting-biz-prefix')) document.getElementById('setting-biz-prefix').value = biz.invoicePrefix || "FAC-2026-";
    if (document.getElementById('setting-biz-quote-prefix')) document.getElementById('setting-biz-quote-prefix').value = biz.quotePrefix || "DEV-2026-";

    // 5. Coordonnées bancaires & Moyens de Paiement
    const bDetails = biz.bankDetails || {};
    const pmBankActive = document.getElementById('setting-pm-bank-active');
    const pmMomoActive = document.getElementById('setting-pm-momo-active');
    const pmCheckActive = document.getElementById('setting-pm-check-active');
    const pmCardActive = document.getElementById('setting-pm-card-active');

    const bankIsActive = !!(bDetails.bankName || bDetails.accountName || bDetails.iban || bDetails.active);
    if (pmBankActive) pmBankActive.checked = bankIsActive;
    const cardPmBank = document.getElementById('card-pm-bank');
    if (cardPmBank) cardPmBank.classList.toggle('active', bankIsActive);

    if (document.getElementById('setting-bank-name')) document.getElementById('setting-bank-name').value = bDetails.bankName || '';
    if (document.getElementById('setting-bank-account-name')) document.getElementById('setting-bank-account-name').value = bDetails.accountName || biz.name || '';
    if (document.getElementById('setting-bank-number')) document.getElementById('setting-bank-number').value = bDetails.accountNumber || '';
    if (document.getElementById('setting-bank-iban')) document.getElementById('setting-bank-iban').value = bDetails.iban || '';
    if (document.getElementById('setting-bank-bic')) document.getElementById('setting-bank-bic').value = bDetails.bic || '';

    // Mobile Money
    const momoDetails = (bDetails && bDetails.mobileMoney) || {};
    const momoIsActive = !!(momoDetails.phone || momoDetails.wave || momoDetails.orangeMoney || momoDetails.mtn || momoDetails.active);
    if (pmMomoActive) pmMomoActive.checked = momoIsActive;
    const cardPmMomo = document.getElementById('card-pm-momo');
    if (cardPmMomo) cardPmMomo.classList.toggle('active', momoIsActive);
    if (document.getElementById('setting-pm-momo-operator')) document.getElementById('setting-pm-momo-operator').value = momoDetails.operator || 'Wave';
    if (document.getElementById('setting-pm-momo-phone')) document.getElementById('setting-pm-momo-phone').value = momoDetails.phone || momoDetails.wave || momoDetails.orangeMoney || momoDetails.mtn || '';
    if (document.getElementById('setting-pm-momo-holder')) document.getElementById('setting-pm-momo-holder').value = momoDetails.holder || biz.owner || '';

    // Espèces (Cash)
    const cashDetails = (bDetails && bDetails.cash) || {};
    const cashIsActive = !!(cashDetails.active);
    const pmCashActive = document.getElementById('setting-pm-cash-active');
    if (pmCashActive) pmCashActive.checked = cashIsActive;
    const cardPmCash = document.getElementById('card-pm-cash');
    if (cardPmCash) cardPmCash.classList.toggle('active', cashIsActive);
    if (document.getElementById('setting-pm-cash-notice')) {
      document.getElementById('setting-pm-cash-notice').value = cashDetails.notice || 'Paiement en espèces à la livraison ou au comptoir';
    }

    // Chèque
    const checkDetails = (bDetails && bDetails.check) || {};
    const checkIsActive = !!(checkDetails.payable || checkDetails.active);
    if (pmCheckActive) pmCheckActive.checked = checkIsActive;
    const cardPmCheck = document.getElementById('card-pm-check');
    if (cardPmCheck) cardPmCheck.classList.toggle('active', checkIsActive);
    if (document.getElementById('setting-pm-check-payable')) document.getElementById('setting-pm-check-payable').value = checkDetails.payable || biz.name || '';
    if (document.getElementById('setting-pm-check-address')) document.getElementById('setting-pm-check-address').value = checkDetails.address || biz.address || '';

    // Carte bancaire / Paiement en ligne
    const cardDetails = (bDetails && bDetails.card) || {};
    const cardIsActive = !!(cardDetails.paymentLink || cardDetails.apiKey || cardDetails.active);
    if (pmCardActive) pmCardActive.checked = cardIsActive;
    const cardPmCard = document.getElementById('card-pm-card');
    if (cardPmCard) cardPmCard.classList.toggle('active', cardIsActive);
    if (document.getElementById('setting-pm-card-provider')) document.getElementById('setting-pm-card-provider').value = cardDetails.provider || 'Stripe';
    if (document.getElementById('setting-pm-card-link')) document.getElementById('setting-pm-card-link').value = cardDetails.paymentLink || '';
    if (document.getElementById('setting-pm-card-api-key')) document.getElementById('setting-pm-card-api-key').value = cardDetails.apiKey || '';
    if (document.getElementById('setting-pm-card-notice')) document.getElementById('setting-pm-card-notice').value = cardDetails.notice || '';

    // 2FA state
    const tfaInput = document.getElementById('setting-security-2fa');
    const tfaBadge = document.getElementById('setting-2fa-status-badge');
    if (tfaInput) {
      tfaInput.checked = !!biz.twoFactorEnabled;
      if (tfaBadge) {
        tfaBadge.textContent = biz.twoFactorEnabled ? 'Activée' : 'Désactivée';
        tfaBadge.style.background = biz.twoFactorEnabled ? '#DCFCE7' : '#F1F5F9';
        tfaBadge.style.color = biz.twoFactorEnabled ? '#15803D' : '#64748B';
      }
    }
    
    // Moyens de paiement dynamiques (payment_methods)
    try {
      this.renderPaymentMethods();
    } catch (pmErr) {
      console.error('[KivoApp] Erreur renderPaymentMethods non bloquante :', pmErr);
    }

    // 6. Notifications (Désactivées avec badge Business & Bientôt — ne s'activent plus)
    if (document.getElementById('setting-notify-doc-sent')) document.getElementById('setting-notify-doc-sent').checked = false;
    if (document.getElementById('setting-notify-reminder')) document.getElementById('setting-notify-reminder').checked = false;
    if (document.getElementById('setting-notify-payment')) document.getElementById('setting-notify-payment').checked = false;

    // 7. Identity Card
    const displayName = biz.owner || biz.name || 'Mon Compte';
    const displayEmail = biz.email || 'contact@entreprise.com';
    const nameDisplay = document.getElementById('profile-id-name-display');
    const emailDisplay = document.getElementById('profile-id-email-display');
    if (nameDisplay) nameDisplay.textContent = displayName;
    if (emailDisplay) emailDisplay.textContent = displayEmail;

    // Logo Avatar / Initiales unifiées avec la sidebar basse
    const avatarInitials = document.getElementById('profile-avatar-initials');
    const avatarImg = document.getElementById('profile-avatar-img');
    const ownerName = biz.owner || biz.name || '';
    const initials = ownerName.split(' ').filter(w => w.length > 0).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'KM';
    if (avatarInitials) avatarInitials.textContent = initials;
    if (avatarImg) {
      if (biz.logoUrl) {
        if (avatarInitials) avatarInitials.style.display = 'none';
        avatarImg.src = biz.logoUrl;
        avatarImg.style.display = 'block';
      } else {
        if (avatarInitials) avatarInitials.style.display = '';
        avatarImg.style.display = 'none';
      }
    }

    // Logo Upload box
    const previewArea = document.getElementById('profile-logo-preview');
    const profileSizeControls = document.getElementById('profile-logo-size-controls');
    const profileSizeDisplay = document.getElementById('profile-logo-size-display');
    if (previewArea && biz.logoUrl) {
      previewArea.innerHTML = `<img src="${biz.logoUrl}" style="width:100%;height:100%;object-fit:contain;border-radius:8px;" alt="Logo">`;
      if (profileSizeControls) profileSizeControls.style.display = 'flex';
      if (profileSizeDisplay) profileSizeDisplay.textContent = (biz.logoSize || 70) + 'px';
    } else if (profileSizeControls) {
      profileSizeControls.style.display = 'none';
    }

    // Status pill & plan badges
    const plan = this.getPlan();
    const statusBadge = document.getElementById('profile-status-badge');
    if (statusBadge) statusBadge.textContent = 'Compte Actif';

    const planBadge = document.getElementById('settings-current-plan-badge');
    if (planBadge) {
      planBadge.textContent = `FORFAIT ${plan.name.toUpperCase()}`;
      planBadge.classList.remove('plan-business', 'plan-pro');
      if (plan.isBusiness) {
        planBadge.classList.add('plan-business');
      } else if (plan.isPro) {
        planBadge.classList.add('plan-pro');
      }
    }

    // Initialiser les aperçus des préfixes et l'aperçu apparence
    this.updatePrefixPreviews();
    this.updateAppearancePreview();

    const planStatusName = document.getElementById('profile-plan-status-name');
    if (planStatusName) planStatusName.textContent = `Forfait ${plan.name.toUpperCase()}`;

    const headerPlanText = document.getElementById('profile-header-plan-text');
    if (headerPlanText) headerPlanText.textContent = `Forfait ${plan.name.toUpperCase()}`;

    // Adapter l'onglet Notifications au forfait actif (jamais demander Business à un compte Business)
    this._updateNotificationsCardForPlan(plan);

    // Multi-entreprises : liste + sélecteur sidebar
    this.renderCompaniesSettings();
    this.renderCompanySwitcher();

    // Sauvegarder l'état initial des champs pour le dirty state et l'annulation
    this._snapshotSettingsState();

    // Attacher le dirty watcher aux cartes de paramètres
    this.initProfileDirtyWatcher();

    // Activer l'onglet demandé ou "identity" par défaut
    this.switchProfileTab(subTab || 'identity', false);
  },

  /**
   * Capture les valeurs actuelles des formulaires pour comparer et annuler
   */
  _snapshotSettingsState: function () {
    this._settingsSnapshot = {};
    const inputs = document.querySelectorAll('.profile-cards-stack input, .profile-cards-stack select, .profile-cards-stack textarea');
    inputs.forEach(el => {
      if (!el.id) return;
      if (el.type === 'checkbox') {
        this._settingsSnapshot[el.id] = el.checked;
      } else {
        this._settingsSnapshot[el.id] = el.value;
      }
    });
  },

  /**
   * Met à jour l'aperçu dynamique des préfixes de numérotation
   */
  updatePrefixPreviews: function () {
    const invInput = document.getElementById('setting-biz-prefix');
    const quoteInput = document.getElementById('setting-biz-quote-prefix');
    const invPrev = document.getElementById('preview-invoice-prefix');
    const quotePrev = document.getElementById('preview-quote-prefix');

    const invPrefix = (invInput && invInput.value.trim()) || 'FAC-2026-';
    const quotePrefix = (quoteInput && quoteInput.value.trim()) || 'DEV-2026-';

    if (invPrev) invPrev.textContent = `Prochaine facture : ${invPrefix}0001`;
    if (quotePrev) quotePrev.textContent = `Prochain devis : ${quotePrefix}0001`;
  },

  /**
   * Met à jour en direct le mini-aperçu PDF dans l'onglet Apparence
   */
  updateAppearancePreview: function () {
    const primInput = document.getElementById('setting-biz-primary-color');
    const secInput = document.getElementById('setting-biz-secondary-color');
    const primColor = (primInput && primInput.value) || '#4F46E5';
    const secColor = (secInput && secInput.value) || '#64748B';

    const headerEl = document.getElementById('appearance-preview-header');
    const titleEl = document.getElementById('appearance-preview-title');
    const logoEl = document.getElementById('appearance-preview-logo');
    const thEl = document.getElementById('appearance-preview-table-th');

    if (headerEl) headerEl.style.borderColor = secColor;
    if (titleEl) titleEl.style.color = primColor;
    if (logoEl) {
      logoEl.style.color = primColor;
      logoEl.style.background = `${primColor}15`;
    }
    if (thEl) thEl.style.background = primColor;
  },

  /**
   * Ouvre ou ferme le tiroir accordéon d'un moyen de paiement
   */
  togglePaymentMethodCard: function (type) {
    // Cliquer sur l'en-tête de la carte bascule réellement l'activation :
    // l'interrupteur et la carte restent ainsi toujours synchronisés.
    const toggle = document.getElementById(`setting-pm-${type}-active`);
    if (!toggle) return;
    toggle.checked = !toggle.checked;
    this.onPaymentToggleChange(type);
  },

  /**
   * Déclenche l'accordéon automatique quand le toggle change
   */
  onPaymentToggleChange: function (type) {
    const toggle = document.getElementById(`setting-pm-${type}-active`);
    const card = document.getElementById(`card-pm-${type}`);
    if (toggle && card) {
      if (toggle.checked) {
        card.classList.add('active');
      } else {
        card.classList.remove('active');
      }
    }
    this.markSettingsDirty();
  },

  /**
   * Bascule l'activation du 2FA
   */
  toggle2FA: function (enabled) {
    const badge = document.getElementById('setting-2fa-status-badge');
    if (badge) {
      badge.textContent = enabled ? 'Activée' : 'Désactivée';
      badge.style.background = enabled ? '#DCFCE7' : '#F1F5F9';
      badge.style.color = enabled ? '#15803D' : '#64748B';
    }
    this.markSettingsDirty();
  },

  /**
   * Réinitialise les champs d'un onglet à leur valeur d'origine
   */
  resetSettingsFields: function (tabKey) {
    if (!this._settingsSnapshot) return;
    const tabMap = {
      'identity': 'card-profile-identity',
      'contact': 'card-profile-contact',
      'legal': 'card-profile-legal',
      'billing': 'card-profile-billing',
      'payments': 'card-profile-payments',
      'appearance': 'card-profile-appearance',
      'notifications': 'card-profile-notifications'
    };
    const cardId = tabMap[tabKey];
    const card = cardId ? document.getElementById(cardId) : null;
    if (!card) return;

    // Retirer les erreurs
    card.querySelectorAll('.has-error').forEach(el => el.classList.remove('has-error'));
    card.querySelectorAll('.profile-field-error-msg').forEach(el => el.classList.remove('visible'));

    const inputs = card.querySelectorAll('input, select, textarea');
    inputs.forEach(el => {
      if (!el.id || this._settingsSnapshot[el.id] === undefined) return;
      if (el.type === 'checkbox') {
        el.checked = this._settingsSnapshot[el.id];
      } else {
        el.value = this._settingsSnapshot[el.id];
      }
    });

    // Mettre à jour les aperçus associés
    this.updatePrefixPreviews();
    this.updateAppearancePreview();

    // Vérifier l'état dirty
    this.checkSettingsDirtyState();
    this.showToast('Modifications annulées.', 'info');
  },

  /**
   * Active ou désactive les boutons Enregistrer / Annuler selon les modifications
   */
  checkSettingsDirtyState: function () {
    if (!this._settingsSnapshot) return;
    let isDirty = false;
    const inputs = document.querySelectorAll('.profile-cards-stack input, .profile-cards-stack select, .profile-cards-stack textarea');
    for (let el of inputs) {
      if (!el.id || this._settingsSnapshot[el.id] === undefined) continue;
      const currentVal = (el.type === 'checkbox') ? el.checked : el.value;
      if (currentVal !== this._settingsSnapshot[el.id]) {
        isDirty = true;
        break;
      }
    }

    // Activer / désactiver les boutons
    document.querySelectorAll('.profile-btn-save, .profile-btn-cancel').forEach(btn => {
      btn.disabled = !isDirty;
    });

    // Sticky save bar
    const stickyBar = document.getElementById('profile-sticky-bar');
    const statusText = document.getElementById('profile-save-status-text');
    const statusDot = document.getElementById('profile-status-dot');
    if (stickyBar) stickyBar.classList.toggle('visible', isDirty);
    if (statusDot) statusDot.classList.toggle('dirty', isDirty);
    if (statusText) {
      statusText.textContent = isDirty ? 'Modifications non enregistrées' : 'Tous les changements sont synchronisés';
    }
  },

  markSettingsDirty: function () {
    this.checkSettingsDirtyState();
  },

  /**
   * Rendu dynamique de la carte Mentions Légales selon le pays et le statut (Particulier / Entreprise)
   */
  renderProfileLegalCard: function (biz) {
    biz = biz || (this.state && this.state.business) || {};
    const safeEscape = (typeof this.escapeHtml === 'function')
      ? this.escapeHtml.bind(this)
      : (typeof window.escapeHtml === 'function')
        ? window.escapeHtml
        : (str) => (str === null || str === undefined) ? '' : String(str).replace(/[&<>"']/g, (c) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
          }[c] || c));

    const container = document.getElementById('profile-legal-fields-container');
    const descEl = document.getElementById('profile-legal-desc');
    const nameLabel = document.getElementById('setting-biz-name-label');
    
    // Détection du type de compte (Particulier / Indépendant vs Entreprise)
    const isIndependant = biz.profileType === 'Independant' || 
                          biz.profileType === 'Particulier' || 
                          biz.type === 'particulier' || 
                          biz.type === 'independant';

    if (nameLabel) {
      nameLabel.textContent = isIndependant ? "Nom commercial (facultatif)" : "Raison sociale / Nom commercial *";
    }

    if (!container) return;

    if (isIndependant) {
      if (descEl) descEl.textContent = "Identifiant fiscal ou numéro d'enregistrement (facultatif pour les particuliers & indépendants).";
      container.innerHTML = `
        <div class="profile-form-group" style="grid-column: 1 / -1;">
          <label class="profile-label" for="setting-biz-taxid">Numéro d'identification (facultatif)</label>
          <input type="text" id="setting-biz-taxid" class="profile-input" placeholder="Ex: NIF, NINA ou identifiant personnel" value="${safeEscape(biz.taxId || '')}">
        </div>
      `;
      return;
    }

    // Compte entreprise : adapter selon le pays
    const country = (biz.country || '').toLowerCase();
    
    if (country.includes('congo') && !country.includes('rdc') && !country.includes('kinshasa') && !country.includes('démocratique')) {
      // République du Congo (Brazzaville) : RCCM + NIU (pas de mention générique OHADA)
      if (descEl) descEl.textContent = "Identifiants officiels d'immatriculation en République du Congo.";
      container.innerHTML = `
        <div class="profile-form-group">
          <label class="profile-label" for="setting-biz-rccm">Numéro RCCM *</label>
          <input type="text" id="setting-biz-rccm" class="profile-input" placeholder="Ex: CG-BZV-01-2024-B12-00000" value="${safeEscape(biz.rccm || '')}">
        </div>
        <div class="profile-form-group">
          <label class="profile-label" for="setting-biz-niu">Numéro NIU (Numéro d'Identification Unique) *</label>
          <input type="text" id="setting-biz-niu" class="profile-input" placeholder="Ex: M000000000000" value="${safeEscape(biz.niu || '')}">
        </div>
      `;
    } else if (country.includes('rdc') || country.includes('kinshasa') || country.includes('démocratique')) {
      // RDC : RCCM + Id. Nat. + NIF
      if (descEl) descEl.textContent = "Identifiants d'immatriculation en République Démocratique du Congo.";
      container.innerHTML = `
        <div class="profile-form-group">
          <label class="profile-label" for="setting-biz-rccm">Numéro RCCM *</label>
          <input type="text" id="setting-biz-rccm" class="profile-input" placeholder="Ex: CD/KNG/RCCM/..." value="${safeEscape(biz.rccm || '')}">
        </div>
        <div class="profile-form-group">
          <label class="profile-label" for="setting-biz-taxid">Identification Nationale (Id. Nat.) *</label>
          <input type="text" id="setting-biz-taxid" class="profile-input" placeholder="Ex: 01-83-N00000" value="${safeEscape(biz.taxId || '')}">
        </div>
        <div class="profile-form-group">
          <label class="profile-label" for="setting-biz-niu">Numéro Impôt (NIF) *</label>
          <input type="text" id="setting-biz-niu" class="profile-input" placeholder="Ex: A0000000X" value="${safeEscape(biz.niu || '')}">
        </div>
      `;
    } else if (country.includes('sénégal') || country.includes('senegal')) {
      // Sénégal : NINEA + RCCM
      if (descEl) descEl.textContent = "Identifiants officiels d'immatriculation au Sénégal.";
      container.innerHTML = `
        <div class="profile-form-group">
          <label class="profile-label" for="setting-biz-niu">NINEA *</label>
          <input type="text" id="setting-biz-niu" class="profile-input" placeholder="Ex: 000000000 2V2" value="${safeEscape(biz.niu || '')}">
        </div>
        <div class="profile-form-group">
          <label class="profile-label" for="setting-biz-rccm">Numéro RCCM *</label>
          <input type="text" id="setting-biz-rccm" class="profile-input" placeholder="Ex: SN-DKR-2024-B-0000" value="${safeEscape(biz.rccm || '')}">
        </div>
      `;
    } else if (country.includes('côte') || country.includes('cote') || country.includes("d'ivoire") || country.includes('ivoire')) {
      // Côte d'Ivoire : RCCM + CC (Compte Contribuable)
      if (descEl) descEl.textContent = "Identifiants d'immatriculation en Côte d'Ivoire.";
      container.innerHTML = `
        <div class="profile-form-group">
          <label class="profile-label" for="setting-biz-rccm">Numéro RCCM *</label>
          <input type="text" id="setting-biz-rccm" class="profile-input" placeholder="Ex: CI-ABJ-03-2024-B12-00000" value="${safeEscape(biz.rccm || '')}">
        </div>
        <div class="profile-form-group">
          <label class="profile-label" for="setting-biz-niu">Compte Contribuable (CC) *</label>
          <input type="text" id="setting-biz-niu" class="profile-input" placeholder="Ex: 0000000 X" value="${safeEscape(biz.niu || '')}">
        </div>
      `;
    } else if (country.includes('france')) {
      // France : SIRET + TVA intracommunautaire
      if (descEl) descEl.textContent = "Identifiants légaux et fiscaux en France.";
      container.innerHTML = `
        <div class="profile-form-group">
          <label class="profile-label" for="setting-biz-taxid">Numéro SIRET (14 chiffres) *</label>
          <input type="text" id="setting-biz-taxid" class="profile-input" placeholder="Ex: 123 456 789 00012" value="${safeEscape(biz.taxId || '')}">
        </div>
        <div class="profile-form-group">
          <label class="profile-label" for="setting-biz-vat-num">N° TVA Intracommunautaire</label>
          <input type="text" id="setting-biz-vat-num" class="profile-input" placeholder="Ex: FR 00 123456789" value="${safeEscape(biz.vatNumber || '')}">
        </div>
      `;
    } else {
      // Autres pays : Numéro fiscal / Tax ID générique
      if (descEl) descEl.textContent = "Identifiants légaux et fiscaux officiels de votre entreprise.";
      container.innerHTML = `
        <div class="profile-form-group">
          <label class="profile-label" for="setting-biz-taxid">Numéro fiscal / Tax ID</label>
          <input type="text" id="setting-biz-taxid" class="profile-input" placeholder="Ex: Tax ID / N° d'immatriculation" value="${safeEscape(biz.taxId || '')}">
        </div>
        <div class="profile-form-group">
          <label class="profile-label" for="setting-biz-vat-num">Numéro de TVA / Taxe locale</label>
          <input type="text" id="setting-biz-vat-num" class="profile-input" placeholder="Ex: N° TVA locale (facultatif)" value="${safeEscape(biz.vatNumber || '')}">
        </div>
      `;
    }
  },

  /**
   * Navigation exclusive entre les 9 onglets de la page Profil
   * @param {string} tabKey - Clé ou slug de l'onglet
   * @param {boolean} pushHash - Mettre à jour l'URL hash ou non
   */
  switchProfileTab: function (tabKey, pushHash = true) {
    const tabMap = {
      'identity': { id: 'card-profile-identity', slug: 'identite', key: 'identity' },
      'identite': { id: 'card-profile-identity', slug: 'identite', key: 'identity' },
      'contact': { id: 'card-profile-contact', slug: 'coordonnees', key: 'contact' },
      'coordonnees': { id: 'card-profile-contact', slug: 'coordonnees', key: 'contact' },
      'legal': { id: 'card-profile-legal', slug: 'legal', key: 'legal' },
      'billing': { id: 'card-profile-billing', slug: 'facturation', key: 'billing' },
      'facturation': { id: 'card-profile-billing', slug: 'facturation', key: 'billing' },
      'payments': { id: 'card-profile-payments', slug: 'paiements', key: 'payments' },
      'paiements': { id: 'card-profile-payments', slug: 'paiements', key: 'payments' },
      'appearance': { id: 'card-profile-appearance', slug: 'apparence', key: 'appearance' },
      'apparence': { id: 'card-profile-appearance', slug: 'apparence', key: 'appearance' },
      'notifications': { id: 'card-profile-notifications', slug: 'notifications', key: 'notifications' },
      'security': { id: 'card-profile-security', slug: 'securite', key: 'security' },
      'securite': { id: 'card-profile-security', slug: 'securite', key: 'security' },
      'plan': { id: 'card-profile-plan', slug: 'forfait', key: 'plan' },
      'forfait': { id: 'card-profile-plan', slug: 'forfait', key: 'plan' },
      'companies': { id: 'card-profile-companies', slug: 'entreprises', key: 'companies' },
      'entreprises': { id: 'card-profile-companies', slug: 'entreprises', key: 'companies' },
      'support': { id: 'card-profile-support', slug: 'support', key: 'support' }
    };

    const target = (tabKey && tabMap[tabKey.toLowerCase()]) || tabMap['identity'];

    // Un membre d'équipe ne gère pas la facturation, les moyens de paiement,
    // l'apparence de l'entreprise ni le forfait : on le renvoie vers son profil.
    const companyOnlyTabs = ['billing', 'payments', 'appearance', 'plan', 'companies'];
    if (this.isTeamMember() && companyOnlyTabs.includes(target.key)) {
      if (pushHash && window.history && window.history.replaceState) {
        window.history.replaceState(null, '', '#settings/identite');
      }
      this.showToast("Cette section est gérée par le propriétaire de l'entreprise.", 'info', 6000);
      return this.switchProfileTab('identity', false);
    }

    // Cacher toutes les cartes du profil
    const allCards = document.querySelectorAll('.profile-card');
    allCards.forEach(card => {
      card.style.display = 'none';
      card.style.opacity = '0';
    });

    // Afficher la carte sélectionnée avec fondu 150ms
    const activeCard = document.getElementById(target.id);
    if (activeCard) {
      activeCard.style.display = 'block';
      setTimeout(() => {
        activeCard.style.opacity = '1';
      }, 20);
      if (target.key === 'plan') {
        this.renderProfilePlanSection();
      } else if (target.key === 'notifications') {
        this._updateNotificationsCardForPlan(this.getPlan());
      } else if (target.key === 'companies') {
        this.renderCompaniesSettings();
      }
    }

    // Mettre à jour la pastille active dans le menu de gauche
    document.querySelectorAll('.profile-nav-link').forEach(link => {
      const linkTab = link.getAttribute('data-tab');
      link.classList.toggle('active', linkTab === target.key);
    });

    // Mettre à jour l'URL hash sans rechargement de page
    if (pushHash) {
      const newHash = `#settings/${target.slug}`;
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', newHash);
      } else {
        window.location.hash = newHash;
      }
    }
  },

  initProfileDirtyWatcher: function () {
    const profileView = document.getElementById('view-settings');
    if (!profileView || profileView._dirtyWatcherAttached) return;
    profileView._dirtyWatcherAttached = true;

    const onInputChange = () => {
      this.checkSettingsDirtyState();
    };

    profileView.addEventListener('input', onInputChange);
    profileView.addEventListener('change', onInputChange);
  },

  scrollProfileSection: function (e, targetId) {
    if (e && e.preventDefault) e.preventDefault();
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      document.querySelectorAll('.profile-nav-link').forEach(link => {
        link.classList.toggle('active', link.getAttribute('href') === `#${targetId}`);
      });
    }
  },

  renderPaymentMethods: function () {
    const container = document.getElementById('profile-payment-methods-list');
    if (!container) return;
    const safeEscape = (typeof this.escapeHtml === 'function')
      ? this.escapeHtml.bind(this)
      : (typeof window.escapeHtml === 'function')
        ? window.escapeHtml
        : (str) => (str === null || str === undefined) ? '' : String(str).replace(/[&<>"']/g, (c) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
          }[c] || c));

    const biz = this.state.business || {};
    let methods = biz.paymentMethods;
    if (!Array.isArray(methods)) {
      methods = [];
      const moMo = (biz.bankDetails && biz.bankDetails.mobileMoney) || {};
      if (moMo.wave) {
        methods.push({ type: 'Wave', name: 'Wave Principal', value: moMo.wave });
      }
      if (moMo.orangeMoney || moMo.mtn) {
        methods.push({ type: 'Orange Money', name: 'Orange / MTN MoMo', value: moMo.orangeMoney || moMo.mtn });
      }
      biz.paymentMethods = methods;
    }

    if (methods.length === 0) {
      container.innerHTML = `<div style="text-align:center; padding:1rem; color:var(--text-muted); font-size:0.85rem; border:1px dashed var(--border-color); border-radius:8px;">Aucun moyen de paiement supplémentaire enregistré. Cliquez sur "+ Ajouter".</div>`;
      return;
    }

    container.innerHTML = methods.map((m, idx) => `
      <div class="payment-method-row" data-idx="${idx}">
        <select class="profile-select pm-type" style="height:44px; min-height:44px; font-size:0.85rem;">
          <option value="Wave" ${m.type === 'Wave' ? 'selected' : ''}>Wave</option>
          <option value="Orange Money" ${m.type === 'Orange Money' ? 'selected' : ''}>Orange Money</option>
          <option value="MTN MoMo" ${m.type === 'MTN MoMo' ? 'selected' : ''}>MTN MoMo</option>
          <option value="Airtel Money" ${m.type === 'Airtel Money' ? 'selected' : ''}>Airtel Money</option>
          <option value="Virement" ${m.type === 'Virement' ? 'selected' : ''}>Virement</option>
          <option value="Chèque" ${m.type === 'Chèque' ? 'selected' : ''}>Chèque</option>
          <option value="Espèces" ${m.type === 'Espèces' ? 'selected' : ''}>Espèces</option>
          <option value="Autre" ${m.type === 'Autre' ? 'selected' : ''}>Autre</option>
        </select>
        <input type="text" class="profile-input pm-name" placeholder="Libellé (ex: Caisse principale)" value="${safeEscape(m.name || '')}" style="height:44px; min-height:44px; font-size:0.85rem;">
        <input type="text" class="profile-input pm-val" placeholder="Numéro ou détails" value="${safeEscape(m.value || '')}" style="height:44px; min-height:44px; font-size:0.85rem;">
        <button type="button" class="btn btn-secondary btn-sm" onclick="KivoApp.removePaymentMethodRow(${idx})" title="Supprimer" style="height:44px; width:44px; padding:0; display:flex; align-items:center; justify-content:center; color:var(--danger-text); border-color:rgba(239,68,68,0.25);">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    `).join('');
  },

  addPaymentMethodRow: function () {
    const biz = this.state.business = this.state.business || {};
    biz.paymentMethods = biz.paymentMethods || [];
    biz.paymentMethods.push({ type: 'Wave', name: '', value: '' });
    this.renderPaymentMethods();
  },

  removePaymentMethodRow: function (idx) {
    const biz = this.state.business || {};
    if (Array.isArray(biz.paymentMethods)) {
      biz.paymentMethods.splice(idx, 1);
      this.renderPaymentMethods();
    }
  },

  openChangePasswordModal: function () {
    const errEl = document.getElementById('profile-password-error');
    if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
    const p1 = document.getElementById('profile-new-password');
    const p2 = document.getElementById('profile-confirm-password');
    if (p1) p1.value = '';
    if (p2) p2.value = '';
    this.openModal('modal-change-password');
  },

  submitPasswordChange: async function () {
    const p1 = document.getElementById('profile-new-password')?.value || '';
    const p2 = document.getElementById('profile-confirm-password')?.value || '';
    const errEl = document.getElementById('profile-password-error');
    const btn = document.getElementById('btn-submit-pwd-change');

    if (p1.length < 8) {
      if (errEl) {
        errEl.style.display = 'block';
        errEl.textContent = 'Le mot de passe doit comporter au moins 8 caractères.';
      }
      return;
    }
    if (p1 !== p2) {
      if (errEl) {
        errEl.style.display = 'block';
        errEl.textContent = 'Les deux mots de passe ne correspondent pas.';
      }
      return;
    }

    if (btn) { btn.disabled = true; btn.textContent = 'Mise à jour...'; }

    try {
      if (window.KivoDb && window.KivoDb.supabase) {
        const { error } = await KivoDb.supabase.auth.updateUser({ password: p1 });
        if (error) {
          if (errEl) {
            errEl.style.display = 'block';
            errEl.textContent = error.message || 'Erreur lors du changement de mot de passe.';
          }
          return;
        }
      }
      this.showToast('Mot de passe mis à jour avec succès.', 'success');
      this.closeModal('modal-change-password');
    } catch (e) {
      console.error(e);
      if (errEl) { errEl.style.display = 'block'; errEl.textContent = 'Erreur inattendue.'; }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Mettre à jour'; }
    }
  },

  openConnectedAccountsModal: function () {
    this.openModal('modal-connected-accounts');
  },

  saveSettings: function (sourceTab) {
    // Un membre d'équipe ne modifie pas les paramètres de l'entreprise.
    if (this.isTeamMember()) {
      this.showToast("Les paramètres de l'entreprise sont gérés par son propriétaire.", 'info', 6000);
      return;
    }
    const biz = this.state.business = this.state.business || {};

    // Validation des champs obligatoires
    let hasError = false;
    const validateRequired = (id, errId) => {
      const el = document.getElementById(id);
      const errEl = document.getElementById(errId);
      if (el) {
        if (!el.value || !el.value.trim()) {
          el.classList.add('has-error');
          if (errEl) errEl.classList.add('visible');
          hasError = true;
        } else {
          el.classList.remove('has-error');
          if (errEl) errEl.classList.remove('visible');
        }
      }
    };

    validateRequired('setting-biz-name', 'err-setting-biz-name');
    validateRequired('setting-biz-owner', 'err-setting-biz-owner');
    validateRequired('setting-biz-email', 'err-setting-biz-email');

    if (hasError) {
      this.showToast('Veuillez renseigner tous les champs obligatoires (*)', 'error');
      // Rediriger vers l'onglet identité si nécessaire
      this.switchProfileTab('identity', false);
      return;
    }

    // 1. Informations personnelles
    if (document.getElementById('setting-biz-owner')) biz.owner = document.getElementById('setting-biz-owner').value.trim();
    if (document.getElementById('setting-biz-email')) biz.email = document.getElementById('setting-biz-email').value.trim();

    // 2. Préférences & Langue
    if (document.getElementById('setting-biz-currency')) biz.currency = document.getElementById('setting-biz-currency').value;
    if (document.getElementById('profile-doc-preference')) biz.docPreference = document.getElementById('profile-doc-preference').value;
    const langSelect = document.getElementById('setting-biz-language');
    if (langSelect) {
      this.state.language = langSelect.value;
      if (window.KivoI18n) KivoI18n.setLang(this.state.language);
      this.applyLanguage(this.state.language);
    }

    // 3. Entreprise & Marque
    if (document.getElementById('setting-biz-name')) biz.name = document.getElementById('setting-biz-name').value.trim();
    if (document.getElementById('setting-biz-address')) biz.address = document.getElementById('setting-biz-address').value.trim();
    if (document.getElementById('setting-biz-pro-email')) biz.proEmail = document.getElementById('setting-biz-pro-email').value.trim();

    const settingPhoneInput = document.getElementById('setting-biz-phone');
    const settingPrefixSel = document.getElementById('setting-biz-phone-prefix');
    if (settingPhoneInput) {
      const rawVal = settingPhoneInput.value.trim();
      if (!rawVal) {
        biz.phone = '';
      } else if (rawVal.startsWith('+')) {
        biz.phone = rawVal;
      } else if (settingPrefixSel && settingPrefixSel.value) {
        biz.phone = `${settingPrefixSel.value} ${rawVal}`.trim();
      } else {
        biz.phone = rawVal;
      }
    }

    const primSetting = document.getElementById('setting-biz-primary-color');
    const secSetting = document.getElementById('setting-biz-secondary-color');
    if (primSetting) biz.primaryColor = primSetting.value;
    if (secSetting) biz.secondaryColor = secSetting.value;

    // 4. Mentions Légales & Fiscalité
    if (document.getElementById('setting-biz-rccm')) biz.rccm = document.getElementById('setting-biz-rccm').value.trim();
    if (document.getElementById('setting-biz-niu')) biz.niu = document.getElementById('setting-biz-niu').value.trim();
    if (document.getElementById('setting-biz-taxid')) biz.taxId = document.getElementById('setting-biz-taxid').value.trim();
    if (document.getElementById('setting-biz-vat-num')) biz.vatNumber = document.getElementById('setting-biz-vat-num').value.trim();
    if (document.getElementById('setting-biz-vat')) biz.defaultVatRate = parseFloat(document.getElementById('setting-biz-vat').value) || 0;
    if (document.getElementById('setting-biz-website')) biz.website = document.getElementById('setting-biz-website').value.trim();
    if (document.getElementById('setting-biz-prefix')) biz.invoicePrefix = document.getElementById('setting-biz-prefix').value.trim();
    if (document.getElementById('setting-biz-quote-prefix')) biz.quotePrefix = document.getElementById('setting-biz-quote-prefix').value.trim();

    // 5. Coordonnées bancaires & Moyens de paiement
    biz.bankDetails = biz.bankDetails || {};
    const bankActive = document.getElementById('setting-pm-bank-active')?.checked;
    biz.bankDetails.active = !!bankActive;
    if (document.getElementById('setting-bank-name')) biz.bankDetails.bankName = document.getElementById('setting-bank-name').value.trim();
    if (document.getElementById('setting-bank-account-name')) biz.bankDetails.accountName = document.getElementById('setting-bank-account-name').value.trim();
    if (document.getElementById('setting-bank-number')) biz.bankDetails.accountNumber = document.getElementById('setting-bank-number').value.trim();
    if (document.getElementById('setting-bank-iban')) biz.bankDetails.iban = document.getElementById('setting-bank-iban').value.trim();
    if (document.getElementById('setting-bank-bic')) biz.bankDetails.bic = document.getElementById('setting-bank-bic').value.trim();

    // Mobile Money
    const momoActive = document.getElementById('setting-pm-momo-active')?.checked;
    biz.bankDetails.mobileMoney = biz.bankDetails.mobileMoney || {};
    biz.bankDetails.mobileMoney.active = !!momoActive;
    if (document.getElementById('setting-pm-momo-operator')) biz.bankDetails.mobileMoney.operator = document.getElementById('setting-pm-momo-operator').value;
    if (document.getElementById('setting-pm-momo-phone')) {
      const mPhone = document.getElementById('setting-pm-momo-phone').value.trim();
      biz.bankDetails.mobileMoney.phone = mPhone;
      const op = biz.bankDetails.mobileMoney.operator;
      if (op === 'Wave') biz.bankDetails.mobileMoney.wave = mPhone;
      else if (op === 'Orange Money') biz.bankDetails.mobileMoney.orangeMoney = mPhone;
      else if (op === 'MTN MoMo') biz.bankDetails.mobileMoney.mtn = mPhone;
    }
    if (document.getElementById('setting-pm-momo-holder')) biz.bankDetails.mobileMoney.holder = document.getElementById('setting-pm-momo-holder').value.trim();

    // Espèces (Cash)
    const cashActive = document.getElementById('setting-pm-cash-active')?.checked;
    biz.bankDetails.cash = biz.bankDetails.cash || {};
    biz.bankDetails.cash.active = !!cashActive;
    biz.bankDetails.cash.notice = document.getElementById('setting-pm-cash-notice')?.value || 'Paiement en espèces à la livraison ou au comptoir';

    // Chèque
    const checkActive = document.getElementById('setting-pm-check-active')?.checked;
    biz.bankDetails.check = biz.bankDetails.check || {};
    biz.bankDetails.check.active = !!checkActive;
    if (document.getElementById('setting-pm-check-payable')) biz.bankDetails.check.payable = document.getElementById('setting-pm-check-payable').value.trim();
    if (document.getElementById('setting-pm-check-address')) biz.bankDetails.check.address = document.getElementById('setting-pm-check-address').value.trim();

    // Carte bancaire / En ligne
    const cardActive = document.getElementById('setting-pm-card-active')?.checked;
    biz.bankDetails.card = biz.bankDetails.card || {};
    biz.bankDetails.card.active = !!cardActive;
    if (document.getElementById('setting-pm-card-provider')) biz.bankDetails.card.provider = document.getElementById('setting-pm-card-provider').value;
    if (document.getElementById('setting-pm-card-link')) biz.bankDetails.card.paymentLink = document.getElementById('setting-pm-card-link').value.trim();
    if (document.getElementById('setting-pm-card-api-key')) biz.bankDetails.card.apiKey = document.getElementById('setting-pm-card-api-key').value.trim();
    if (document.getElementById('setting-pm-card-notice')) biz.bankDetails.card.notice = document.getElementById('setting-pm-card-notice').value.trim();

    // 2FA
    biz.twoFactorEnabled = !!document.getElementById('setting-security-2fa')?.checked;

    // 6. Notifications (Désactivées avec badge Business & Bientôt)
    biz.notifications = biz.notifications || {};
    biz.notifications.notifyDocSent = false;
    biz.notifications.notifyReminder = false;
    biz.notifications.notifyPayment = false;

    this.saveState();
    if (typeof this._publishCaisseBizSnapshot === 'function') this._publishCaisseBizSnapshot();
    this.updatePlanUsageBadge();
    this.updateUserBrandingUI();
    if (typeof this.updateSubscriptionExpiryBanner === 'function') {
      this.updateSubscriptionExpiryBanner();
    }

    // Actualiser le snapshot initial pour refléter l'état sauvegardé (désactiver les boutons)
    this._snapshotSettingsState();
    this.checkSettingsDirtyState();

    this.saveState();
    this.updatePlanUsageBadge();

    // Feedback sticky bar
    const statusText = document.getElementById('profile-save-status-text');
    const statusDot = document.getElementById('profile-status-dot');
    const stickyBar = document.getElementById('profile-sticky-bar');
    if (statusText) statusText.textContent = 'Enregistré avec succès !';
    if (statusDot) {
      statusDot.classList.remove('dirty');
      statusDot.style.background = '#10B981';
    }
    if (stickyBar) {
      stickyBar.classList.add('visible');
      setTimeout(() => {
        if (statusDot && !statusDot.classList.contains('dirty')) {
          stickyBar.classList.remove('visible');
        }
      }, 2000);
    }

    // Synchronisation Supabase (entreprise active : primaire ou secondaire)
    if (window.KivoDb && this.supabaseConnected) {
      this.saveSettingsToCloud({
        rccm: biz.rccm || '',
        niu: biz.niu || ''
      }).then(() => {
        console.log('[KivoApp] Settings saved to Supabase');
      }).catch(err => {
        console.warn('[KivoApp] Supabase settings sync error:', err);
        this.showToast('Une erreur est survenue, veuillez réessayer', 'error');
      });
    }

    this.showToast('Modifications enregistrées avec succès', 'success');
  },

  handleProfileLogoUpload: function (files) {
    if (this.isTeamMember()) {
      this.showToast("Le logo de l'entreprise est géré par le Directeur.", 'info');
      return;
    }
    if (!files || !files[0]) return;
    const file = files[0];
    if (!file.type.startsWith('image/')) {
      this.showToast(this._t('toast_logo_select_file'), 'warning');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;

      // Store in state
      this.state.business.logoUrl = dataUrl;
      this.saveState();

      // Update the logo upload box preview
      const previewArea = document.getElementById('profile-logo-preview');
      const profileSizeControls = document.getElementById('profile-logo-size-controls');
      const profileSizeDisplay = document.getElementById('profile-logo-size-display');
      if (previewArea) {
        previewArea.innerHTML = `<img src="${dataUrl}" style="width:100%;height:100%;object-fit:contain;border-radius:8px;" alt="Logo">`;
      }
      if (profileSizeControls) {
        profileSizeControls.style.display = 'flex';
      }
      if (profileSizeDisplay) {
        profileSizeDisplay.textContent = (this.state.business?.logoSize || 70) + 'px';
      }

      // Update the avatar circle in the identity card
      const avatarSvg = document.getElementById('profile-avatar-svg');
      const avatarImg = document.getElementById('profile-avatar-img');
      if (avatarSvg) avatarSvg.style.display = 'none';
      if (avatarImg) { avatarImg.src = dataUrl; avatarImg.style.display = 'block'; }

      // Update sidebar branding
      this.updateUserBrandingUI();
    if (typeof this.updateSubscriptionExpiryBanner === 'function') {
      this.updateSubscriptionExpiryBanner();
    }

      // Sync to Supabase if connected
      if (window.KivoDb && this.supabaseConnected) {
        this.saveSettings();
      }

      this.showToast(this._t('toast_logo_imported'), 'success');
    };
    reader.readAsDataURL(file);
  },

  // handleLogoUpload is defined below (FileReader + extractColors version)

  openModal: function (modalId) {
    console.log('[DEBUG-MODAL] Ouverture demandée pour:', modalId);
    const el = document.getElementById(modalId);
    if (!el) {
      console.error('[DEBUG-MODAL] ERREUR: élément introuvable pour id=', modalId);
      return;
    }
    // ── FORÇAGE DIRECT EN JS avec !important (contourne TOUT conflit CSS/style inline résiduel) ──
    el.classList.add('active');
    el.style.setProperty('display', 'flex', 'important');
    el.style.setProperty('visibility', 'visible', 'important');
    el.style.setProperty('opacity', '1', 'important');
    el.style.setProperty('pointer-events', 'auto', 'important');
    el.style.setProperty('z-index', '99999', 'important');
    // Garde anti-fermeture accidentelle pendant les 350ms suivant l'ouverture
    el.dataset.openedAt = Date.now().toString();
    try {
      const cs = window.getComputedStyle(el);
      console.log('[DEBUG-MODAL] Modale affichée. display computed:', cs.display, 'opacity:', cs.opacity, 'z-index:', cs.zIndex, 'pointerEvents:', cs.pointerEvents);
    } catch (_) {}
  },

  closeModal: function (modalId, force = false) {
    console.log('[DEBUG-MODAL] Fermeture demandée pour:', modalId, 'trace:', new Error().stack);
    const el = document.getElementById(modalId);
    if (!el) {
      console.warn('[DEBUG-MODAL] WARN: élément introuvable pour closeModal id=', modalId);
      // Toujours déverrouiller le scroll même si la modale est introuvable
      document.body.style.overflow = '';
      document.body.classList.remove('modal-open', 'no-scroll');
      return;
    }
    if (!force) {
      const openedAt = parseInt(el.dataset.openedAt || '0', 10);
      const delta = Date.now() - openedAt;
      if (delta < 350) {
        console.warn('[DEBUG-MODAL] Fermeture ignorée (trop proche de l\'ouverture, delta: ' + delta + 'ms).');
        return;
      }
    }
    el.classList.remove('active');
    // Nettoyer les styles inline forcés par openModal
    el.style.removeProperty('display');
    el.style.removeProperty('visibility');
    el.style.removeProperty('opacity');
    el.style.removeProperty('pointer-events');
    el.style.removeProperty('z-index');
    // ── SÉCURITÉ : toujours déverrouiller le scroll du body à la fermeture ──
    document.body.style.overflow = '';
    document.body.classList.remove('modal-open', 'no-scroll');
    try {
      const cs = window.getComputedStyle(el);
      console.log('[DEBUG-MODAL] Modale fermée. display computed:', cs.display, 'opacity:', cs.opacity);
    } catch (_) {}
  },


  // ===========================
  // PAGE « CRÉATION AVEC L'IA »
  // ===========================

  /** Holds the last document generated via the AI page */
  _aiGeneratedDoc: null,

  /**
   * Called by renderCurrentView when activeView === 'ai'.
   * Initialises the live preview tablet with placeholder invoice data.
   */
  renderAiPage: function () {
    this._renderAiTabletPreview(this._aiGeneratedDoc || null);
  },

  /**
   * Renders the glass-tablet invoice preview inside the AI page.
   * @param {Object|null} doc  - Parsed invoice doc or null for default demo.
   */
  _renderAiTabletPreview: function (doc) {
    const paper = document.getElementById('ai-tablet-paper');
    if (!paper) return;

    const biz = (this.state && this.state.business) || {};
    const logoUrl = biz.logoUrl || null;
    const bizName = this.getBusinessName();
    const bizAddress = biz.address || 'Plateau, Abidjan';
    const bizPhone = biz.phone || '+225 07 48 12 34 56';
    const bizEmail = biz.email || 'contact@kivo.com';
    const bizOwner = biz.owner || '';
    const primaryColor = biz.primaryColor || '#0B132B';
    const currency = (doc && doc.currency) || biz.currency || 'FCFA';

    const todayObj = new Date();
    const defaultDueObj = new Date(Date.now() + 14 * 86400000);
    const dateOptions = { day: 'numeric', month: 'long', year: 'numeric' };

    let docNum = `FAC-${todayObj.getFullYear()}-0042`;
    let clientName = 'Cabinet Martin & Associés';
    let clientAddress = '200 Boulevard de la République\nPlateau, Abidjan';
    let clientPhone = '+225 05 12 34 56 78';
    let issuedDate = todayObj.toLocaleDateString('fr-FR', dateOptions);
    let dueDate = defaultDueObj.toLocaleDateString('fr-FR', dateOptions);
    let taxRate = typeof (biz.taxRate) === 'number' ? biz.taxRate : 18;

    const isEuro = /€|eur/i.test(currency);
    const isUsd = /\$|usd/i.test(currency);
    const mult = (isEuro || isUsd) ? 1 : 450;

    let lineItems = [
      { desc: 'Développement & Intégration Web', qty: 1, price: 650 * mult },
      { desc: 'Direction Artistique & Design UI/UX', qty: 1, price: 350 * mult },
      { desc: 'Hébergement & Maintenance Serveur', qty: 1, price: 180 * mult }
    ];

    if (doc) {
      docNum = doc.docNumber || docNum;
      if (doc.clientName) clientName = doc.clientName;
      else if (doc.client && doc.client.name) clientName = doc.client.name;

      if (doc.clientAddress) clientAddress = doc.clientAddress;
      else if (doc.client && doc.client.address) clientAddress = doc.client.address;

      if (doc.clientPhone) clientPhone = doc.clientPhone;
      else if (doc.client && doc.client.phone) clientPhone = doc.client.phone;

      if (doc.issueDate) {
        try { issuedDate = new Date(doc.issueDate).toLocaleDateString('fr-FR', dateOptions); } catch (e) {}
      }
      if (doc.dueDate || doc.suggestedDueDate) {
        try { dueDate = new Date(doc.dueDate || doc.suggestedDueDate).toLocaleDateString('fr-FR', dateOptions); } catch (e) {}
      }
      if (typeof doc.taxRate === 'number') taxRate = doc.taxRate;

      if (doc.items && doc.items.length) {
        lineItems = doc.items.map(it => ({
          desc: it.name || it.description || 'Prestation de service',
          qty: it.quantity || it.qty || 1,
          price: it.price || it.unitPrice || 0
        }));
      }
    }

    const subtotal = lineItems.reduce((s, it) => s + (it.qty * it.price), 0);
    const taxAmt = subtotal * taxRate / 100;
    const total = subtotal + taxAmt;
    const fmt = (n) => this.formatCurrency(n, currency);

    const logoHtml = logoUrl
      ? `<img src="${logoUrl}" style="height:32px; max-width:110px; object-fit:contain;" alt="${bizName}">`
      : `<span style="font-family:'Outfit',sans-serif;font-size:1.15rem;font-weight:900;color:${primaryColor};letter-spacing:-0.02em;">${bizName}</span>`;

    const badgeLetter = bizName.charAt(0).toUpperCase();

    paper.innerHTML = `
      <!-- Invoice header -->
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1.1rem;">
        <div>${logoHtml}</div>
        <div style="width:34px;height:34px;border-radius:50%;background:${primaryColor};display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.15);">
          <span style="color:#FFF;font-weight:800;font-size:0.9rem;font-family:'Outfit',sans-serif;">${badgeLetter}</span>
        </div>
      </div>

      <!-- Sender + Invoice meta -->
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:1.2rem;gap:1rem;">
        <div style="font-size:0.68rem;color:#475569;line-height:1.55;max-width:55%;">
          <div style="font-size:0.58rem;text-transform:uppercase;letter-spacing:0.06em;color:#94A3B8;font-weight:700;margin-bottom:0.2rem;">Destinataire</div>
          <div style="font-weight:700;color:#0F172A;font-size:0.8rem;margin-bottom:0.15rem;">${clientName}</div>
          <div>${clientAddress.replace(/\n/g,'<br>')}</div>
          ${clientPhone ? `<div>${clientPhone}</div>` : ''}
        </div>
        <div style="text-align:right;font-size:0.68rem;color:#475569;line-height:1.6;">
          <div style="font-weight:800;color:#0F172A;font-size:0.92rem;margin-bottom:0.25rem;">${docNum}</div>
          <div><span style="color:#94A3B8;">Date d'émission :</span> <strong>${issuedDate}</strong></div>
          <div><span style="color:#94A3B8;">Échéance :</span> <strong>${dueDate}</strong></div>
          <div style="margin-top:0.3rem;"><span style="display:inline-block;padding:2px 8px;border-radius:9999px;background:#ECFDF5;color:#047857;font-size:0.62rem;font-weight:700;">En attente de paiement</span></div>
        </div>
      </div>

      <!-- Line items table -->
      <table style="width:100%;border-collapse:collapse;font-size:0.68rem;margin-bottom:1rem;">
        <thead>
          <tr style="background:${primaryColor};color:#FFF;">
            <th style="padding:0.45rem 0.55rem;text-align:center;font-weight:600;border-radius:4px 0 0 4px;width:30px;">N°</th>
            <th style="padding:0.45rem 0.55rem;text-align:left;font-weight:600;">Description</th>
            <th style="padding:0.45rem 0.55rem;text-align:center;font-weight:600;width:40px;">Qté</th>
            <th style="padding:0.45rem 0.55rem;text-align:right;font-weight:600;width:95px;">Prix Unit.</th>
            <th style="padding:0.45rem 0.55rem;text-align:right;font-weight:600;border-radius:0 4px 4px 0;width:100px;">Total HT</th>
          </tr>
        </thead>
        <tbody>
          ${lineItems.map((it, i) => `
            <tr style="border-bottom:1px solid #F1F5F9;">
              <td style="padding:0.4rem 0.55rem;color:#64748B;text-align:center;font-weight:500;">${i + 1}</td>
              <td style="padding:0.4rem 0.55rem;color:#0F172A;font-weight:500;">${it.desc}</td>
              <td style="padding:0.4rem 0.55rem;text-align:center;color:#64748B;">${it.qty}</td>
              <td style="padding:0.4rem 0.55rem;text-align:right;color:#64748B;">${fmt(it.price)}</td>
              <td style="padding:0.4rem 0.55rem;text-align:right;font-weight:600;color:#0F172A;">${fmt(it.qty * it.price)}</td>
            </tr>`).join('')}
        </tbody>
      </table>

      <!-- Totals -->
      <div style="display:flex;justify-content:flex-end;margin-bottom:1rem;">
        <div style="min-width:210px;font-size:0.68rem;">
          <div style="display:flex;justify-content:space-between;padding:0.25rem 0;border-bottom:1px solid #F1F5F9;">
            <span style="color:#64748B;">Total Hors Taxe (HT)</span>
            <span style="font-weight:600;color:#0F172A;">${fmt(subtotal)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;padding:0.25rem 0;border-bottom:1px solid #F1F5F9;">
            <span style="color:#64748B;">TVA (${taxRate}%)</span>
            <span style="font-weight:600;color:#0F172A;">${taxRate > 0 ? fmt(taxAmt) : 'Exonéré (0%)'}</span>
          </div>
          <div style="display:flex;justify-content:space-between;padding:0.45rem 0.65rem;background:${primaryColor};color:#FFF;border-radius:6px;margin-top:0.35rem;box-shadow:0 3px 10px rgba(0,0,0,0.12);">
            <span style="font-weight:700;">TOTAL TTC</span>
            <span style="font-weight:800;font-size:0.78rem;">${fmt(total)}</span>
          </div>
        </div>
      </div>

      <!-- Signature & Certification -->
      <div style="margin-bottom:0.25rem;font-size:0.6rem;color:#94A3B8;font-weight:500;">Bon pour accord</div>
      <div style="font-family:'Dancing Script',cursive,Georgia,serif;font-size:1.35rem;color:#0F172A;line-height:1;margin-bottom:0.85rem;">${bizOwner}</div>

      <!-- Footer -->
      <div style="border-top:1px solid #E2E8F0;padding-top:0.6rem;display:flex;justify-content:space-between;align-items:center;">
        <div style="font-size:0.6rem;color:#64748B;">${bizName} · ${bizPhone} · ${bizEmail}</div>
        <div style="width:20px;height:20px;border-radius:50%;background:${primaryColor};display:flex;align-items:center;justify-content:center;">
          <span style="color:#FFF;font-weight:800;font-size:0.55rem;">${badgeLetter}</span>
        </div>
      </div>
    `;
  },

  /**
   * Triggered when user clicks "Générer ma facture".
   * Parses the prompt and updates the tablet preview.
   */
  generateWithAiPage: function () {
    const promptEl = document.getElementById('ai-custom-prompt');
    if (!promptEl) return;
    const promptText = promptEl.value.trim();
    if (!promptText) {
      this.showToast(this._t('toast_ai_describe_first'), 'info');
      return;
    }

    const btn = document.getElementById('ai-generate-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:6px;opacity:0.7;"><path d="M12 2l2.4 7.2L21.6 12l-7.2 2.4L12 21.6l-2.4-7.2L2.4 12l7.2-2.4z"/></svg> Génération en cours…';
    }

    setTimeout(() => {
      const clients = (this.state && this.state.clients) || [];
      const currency = (this.state && this.state.business && this.state.business.currency) || 'FCFA';
      const taxRate = (this.state && this.state.business && this.state.business.taxRate) || 18;

      const doc = window.KivoAI ? window.KivoAI.parseTextToDocument(promptText, clients, currency, taxRate) : null;
      this._aiGeneratedDoc = doc;
      this._renderAiTabletPreview(doc);

      // Show action toolbar
      const toolbar = document.getElementById('ai-action-toolbar');
      if (toolbar) toolbar.style.display = 'flex';

      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:6px;"><path d="M12 2l2.4 7.2L21.6 12l-7.2 2.4L12 21.6l-2.4-7.2L2.4 12l7.2-2.4z"/></svg> Générer ma facture';
      }
      this.showToast(this._t('toast_ai_structured'), 'success');
    }, 600);
  },

  /**
   * Applies a preset style/prompt and regenerates the preview.
   * @param {string} type - 'minimalist' | 'premium' | 'corporate' | 'my-colors' | 'my-template'
   */
  applyAiPreset: function (type) {
    const promptEl = document.getElementById('ai-custom-prompt');
    if (!promptEl) return;

    const currency = (this.state && this.state.business && this.state.business.currency) || 'FCFA';
    const isEur = /€|eur/i.test(currency);
    const p1 = isEur ? '450 €' : '450 000 FCFA';
    const p2 = isEur ? '250 €' : '250 000 FCFA';
    const p3 = isEur ? '1 200 €' : '1 200 000 FCFA';
    const p4 = isEur ? '850 €' : '850 000 FCFA';

    const presets = {
      minimalist: `Facture minimaliste pour Cabinet Alpha : Audit de conformité ${p1}, Rédaction des actes ${p2}. TVA 18%.`,
      premium: `Facture premium pour Studio Luxe : Identité de marque complète ${p3}, Pack supports digitaux & print ${p4}. TVA 18%.`,
      corporate: `Facture corporate pour Entreprise Global Tech : Mission de conseil stratégique ${p3}, Formation des équipes ${p4}. TVA 18%.`,
      'my-colors': `Facture pour Boutique Éléganza avec mes couleurs de marque : Développement boutique e-commerce ${p4}, Maintenance annuelle ${p2}. TVA 18%.`,
      'my-template': `Facture pour Médias Plus : Campagne digitale réseaux sociaux ${p2}, Production vidéo publicitaire ${p1}. TVA 18%.`
    };

    const promptText = presets[type] || '';
    promptEl.value = promptText;

    // Auto-generate after 150ms so user sees the text appear first
    setTimeout(() => {
      this.generateWithAiPage();
    }, 150);

    // Highlight the selected preset card
    document.querySelectorAll('.ai-preset-card').forEach(card => {
      card.classList.remove('active');
    });
    const activeCard = document.querySelector(`.ai-preset-card[data-preset="${type}"]`);
    if (activeCard) activeCard.classList.add('active');
  },

  /**
   * Switches the carousel dot indicator.
   * @param {number} index
   */
  setAiSlide: function (index) {
    document.querySelectorAll('.ai-carousel-dot').forEach((dot, i) => {
      dot.classList.toggle('active', i === index);
    });
  },

  /**
   * Transfers the AI-generated invoice to the builder view for editing.
   */
  transferAiInvoiceToBuilder: function () {
    if (!this._aiGeneratedDoc) {
      this.showToast(this._t('toast_ai_generate_first'), 'info');
      return;
    }
    const doc = this._aiGeneratedDoc;

    // Navigate to builder with a new document
    this.startNewDocument('invoice');
    this.navigate('document-builder');

    setTimeout(() => {
      // Pre-fill items
      if (doc.items && doc.items.length) {
        const lineBody = document.getElementById('line-items-body');
        if (lineBody) {
          lineBody.innerHTML = '';
          doc.items.forEach((item) => {
            const desc = item.name || item.description || 'Prestation';
            const qty = item.quantity || item.qty || 1;
            const price = item.price || item.unitPrice || 0;
            this.addLineItem(desc, qty, price);
          });
        }
      }
      // Pre-fill client
      const clientName = doc.clientName || (doc.client && doc.client.name) || '';
      if (clientName) {
        const clientInput = document.getElementById('builder-client-name');
        if (clientInput) clientInput.value = clientName;
      }
      this.updateLiveInvoicePreview();
      this.showToast(this._t('toast_ai_loaded_in_editor'), 'success');
    }, 300);
  },

  /**
   * Saves the AI-generated invoice directly to Supabase / Local storage.
   */
  saveAiInvoiceDirectly: async function () {
    if (!this._aiGeneratedDoc) {
      this.showToast(this._t('toast_ai_generate_first'), 'info');
      return;
    }

    const doc = this._aiGeneratedDoc;
    const biz = (this.state && this.state.business) || {};
    const taxRate = typeof doc.taxRate === 'number' ? doc.taxRate : (biz.taxRate || 18);
    const currency = doc.currency || biz.currency || 'FCFA';
    const items = (doc.items || []).map(it => {
      const q = it.quantity || it.qty || 1;
      const p = it.price || it.unitPrice || 0;
      return {
        description: it.name || it.description || 'Prestation',
        qty: q,
        unit_price: p,
        total: q * p
      };
    });
    const subtotal = items.reduce((s, i) => s + i.total, 0);
    const taxAmt = subtotal * taxRate / 100;
    const total = subtotal + taxAmt;

    const clientName = doc.clientName || (doc.client && doc.client.name) || 'Client Entreprise';
    const clientAddress = doc.clientAddress || (doc.client && doc.client.address) || '';

    const newDoc = {
      id: this.generateUUID(),
      type: 'invoice',
      status: 'draft',
      docNumber: doc.docNumber || this._generateDocNumber('invoice'),
      client: clientName,
      clientAddress: clientAddress,
      items: items,
      subtotal: subtotal,
      taxRate: taxRate,
      tax: taxAmt,
      total: total,
      currency: currency,
      dueDate: doc.dueDate || doc.suggestedDueDate || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      notes: '[Créé par IA]',
      issuedAt: new Date().toISOString().split('T')[0]
    };

    // Save to local state
    if (!this.state.documents) this.state.documents = [];
    this.state.documents.unshift(newDoc);
    this.saveState();

    // Save to Supabase if connected
    if (window.KivoDb && this.supabaseConnected) {
      try {
        await window.KivoDb.saveDocument(newDoc);
        this.showToast(this._t('toast_doc_supabase_saved'), 'success');
      } catch (e) {
        console.error('Supabase save error:', e);
        this.showToast(this._t('toast_doc_local_saved'), 'success');
      }
    } else {
      this.showToast(this._t('toast_doc_local_only'), 'success');
    }
  },

  openAiModal: function () {
    // Legacy alias: now navigates to the dedicated AI page
    this.navigate('ai');
  },

  executeStandaloneAiParse: function () {
    const promptText = document.getElementById('modal-ai-textarea').value;
    if (!promptText) return;

    this.closeModal('modal-ai-prompt');
    this.startNewDocument('invoice');
    document.getElementById('builder-ai-input').value = promptText;
    this.triggerBuilderAiParse();
  },

  openNewClientModal: function () {
    this.openModal('modal-new-client');
    this.setupPhoneInputs();
    const phoneInput = document.getElementById('new-cli-phone');
    if (phoneInput) phoneInput.value = '';
    const countryEl = document.getElementById('new-cli-country');
    const prefixSel = document.getElementById('new-cli-phone-prefix');
    if (countryEl && prefixSel) {
      const code = countryEl.value || 'SN';
      const cInfo = this.getCountryInfo(code);
      this.updatePhonePrefixPicker('new-cli-phone-prefix', (cInfo && cInfo.dialCode) || '+221', code);
    }
  },

  /**
   * Country-to-legal-field mapping for client registration
   */
  _countryLegalMap: {
    SN:    { label: 'NINEA',        full: 'NINEA (Numéro d\'Identification Nationale des Entreprises)', placeholder: 'Ex: SN-NINEA-8849201' },
    CG:    { label: 'RCCM / NIU',   full: 'RCCM + NIU (Congo-Brazzaville)',                             placeholder: 'Ex: RCCM CG/BZV-2024-B-00123 / NIU 0012345' },
    CD:    { label: 'RCCM',         full: 'RCCM (RD Congo)',                                             placeholder: 'Ex: CD/KIN-2024-M-12345' },
    CM:    { label: 'RCCM / NIU',   full: 'RCCM + NIU (Cameroun)',                                      placeholder: 'Ex: RC 2023/B/00456 / NIU P012T0000012345' },
    CI:    { label: 'RCCM',         full: 'RCCM (Côte d\'Ivoire)',                                    placeholder: 'Ex: CI-ABJ-2023-B-12345' },
    ML:    { label: 'RCCM',         full: 'RCCM (Mali)',                                                 placeholder: 'Ex: ML/BAM-2023-B-00789' },
    BF:    { label: 'RCCM',         full: 'RCCM (Burkina Faso)',                                         placeholder: 'Ex: BF/OUA-2023-B-01234' },
    TG:    { label: 'RCCM',         full: 'RCCM (Togo)',                                                 placeholder: 'Ex: TG/LOM-2023-B-00567' },
    BJ:    { label: 'RCCM',         full: 'RCCM (Bénin)',                                              placeholder: 'Ex: BJ/COT-2023-B-01111' },
    GN:    { label: 'RCCM / NIF',   full: 'RCCM + NIF (Guinée)',                                       placeholder: 'Ex: RCCM GN-CON-2023-B-0001' },
    FR:    { label: 'SIRET',        full: 'SIRET (France)',                                              placeholder: 'Ex: 123 456 789 00012' },
    BE:    { label: 'BCE',          full: 'Numéro BCE (Belgique)',                                     placeholder: 'Ex: BE 0123.456.789' },
    CH:    { label: 'IDE',          full: 'Numéro IDE / CHE (Suisse)',                                  placeholder: 'Ex: CHE-123.456.789' },
    CA:    { label: 'NE',           full: 'Numéro d\'entreprise (Canada)',                              placeholder: 'Ex: 123456789' },
    MA:    { label: 'RC / IF',      full: 'RC + Identifiant Fiscal (Maroc)',                              placeholder: 'Ex: RC 12345 / IF 12345678' },
    TN:    { label: 'MF',           full: 'Matricule Fiscal (Tunisie)',                                  placeholder: 'Ex: 1234567/A/P/000' },
    DZ:    { label: 'NIF',          full: 'NIF (Algérie)',                                             placeholder: 'Ex: 001234567890123' },
    OTHER: { label: 'N° Registre', full: 'Numéro de registre / identification légale',              placeholder: 'Numéro d\'enregistrement officiel' }
  },

  /**
   * Update legal ID label/placeholder when country changes in client modal
   */
  onClientCountryChange: function () {
    const countryEl = document.getElementById('new-cli-country');
    const labelEl   = document.getElementById('new-cli-taxid-label');
    const inputEl   = document.getElementById('new-cli-taxid');
    const hiddenEl  = document.getElementById('new-cli-country-legalname');
    if (!countryEl) return;

    const code = countryEl.value || 'SN';
    const info = this._countryLegalMap[code] || this._countryLegalMap['OTHER'];

    if (labelEl) labelEl.textContent = info.full;
    if (inputEl) inputEl.placeholder = info.placeholder;
    if (hiddenEl) hiddenEl.value = info.label;

    const cInfo = this.getCountryInfo(code);
    const prefix = cInfo && cInfo.dialCode;
    if (prefix) {
      this.updatePhonePrefixPicker('new-cli-phone-prefix', prefix, code);
      const phoneInput = document.getElementById('new-cli-phone');
      if (phoneInput && phoneInput.value) {
        this.formatPhoneInput(phoneInput, prefix);
      }
    }
  },

  saveNewClient: function () {
    const name = document.getElementById('new-cli-name').value.trim();
    const contact = document.getElementById('new-cli-contact').value.trim();
    const rawPhone = document.getElementById('new-cli-phone').value.trim();
    const phonePrefix = document.getElementById('new-cli-phone-prefix')?.value || '';
    let phone = rawPhone;
    if (rawPhone && !rawPhone.startsWith('+') && phonePrefix) {
      phone = `${phonePrefix} ${rawPhone}`.trim();
    }
    const email = document.getElementById('new-cli-email').value.trim();
    const taxId = document.getElementById('new-cli-taxid') ? document.getElementById('new-cli-taxid').value.trim() : '';
    const address = document.getElementById('new-cli-address') ? document.getElementById('new-cli-address').value.trim() : '';
    const country = document.getElementById('new-cli-country') ? document.getElementById('new-cli-country').value : 'SN';
    const legalFieldName = document.getElementById('new-cli-country-legalname') ? document.getElementById('new-cli-country-legalname').value : 'NINEA';
    
    let type = 'B2B';
    const typeRadios = document.getElementsByName('new-cli-type');
    typeRadios.forEach(r => { if (r.checked) type = r.value; });

    if (!name) {
      this.showToast(this._t('toast_client_name_required'), "error");
      return;
    }

    // Point 1 fix: if editing an existing client, reuse its id
    const existingId = (document.getElementById('new-cli-id') || {}).value || '';
    const isEdit = !!existingId;

    // RÈGLE B1 & B2 : Vérification du quota de clients pour le Forfait Gratuit (3 clients max)
    if (!isEdit && !this.canUse('create_client')) {
      this.closeModal('modal-new-client');
      this.showUpgradePrompt('create_client');
      return;
    }

    const newClient = {
      id: isEdit ? existingId : this.generateUUID(),
      name: name,
      clientType: type,
      company: type === 'B2B' ? name : '',
      contactName: contact,
      taxId: taxId,
      legalFieldName: legalFieldName,
      country: country,
      email: email,
      phone: phone,
      address: address,
      totalInvoiced: 0,
      totalPaid: 0,
      balanceDue: 0,
      createdAt: new Date().toISOString().split('T')[0]
    };

    if (isEdit) {
      // Replace existing client in state
      const idx = this.state.clients.findIndex(c => c.id === existingId);
      if (idx !== -1) {
        // Preserve fields not in the form (e.g. createdAt)
        newClient.createdAt = this.state.clients[idx].createdAt || newClient.createdAt;
        this.state.clients[idx] = newClient;
      }
    } else {
      this.state.clients.unshift(newClient);
    }

    // Reset hidden id field for next "new client" opening
    const idEl = document.getElementById('new-cli-id');
    if (idEl) idEl.value = '';
    const titleEl = document.getElementById('modal-new-client-title');
    if (titleEl) titleEl.textContent = 'Nouveau Client';

    this.saveState();
    
    if (window.KivoDb && this.supabaseConnected) {
      window.KivoDb.saveClient({
        id: newClient.id,
        name: newClient.name,
        type: newClient.clientType,
        company: newClient.company,
        contact_name: newClient.contactName,
        email: newClient.email,
        phone: newClient.phone,
        address: newClient.address
        // NOTE: tax_id / total_invoiced / total_paid / balance_due
        // ne sont pas des colonnes Supabase valides → exclus volontairement
      }).catch(e => {
        console.error('[KivoApp] saveClient error:', e);
        this.showToast(this.friendlySupabaseError(e, this._t('toast_client_save_error')), 'error');
      });
    }

    this.closeModal('modal-new-client');
    this.showToast(this._t('toast_client_saved').replace('{name}', name).replace('{type}', type), "success");

    if (this.activeView === 'document-builder') {
      const clientSelect = document.getElementById('builder-doc-client-select');
      if (clientSelect) {
        let opt = clientSelect.querySelector(`option[value="${newClient.id}"]`);
        if (!opt) {
          opt = document.createElement('option');
          opt.value = newClient.id;
          clientSelect.appendChild(opt);
        }
        opt.textContent = `${newClient.name} (${newClient.company || newClient.contactName || 'Particulier'})`;
        clientSelect.value = newClient.id;
      }
      this.onBuilderClientSelect(newClient.id);
    } else {
      this.renderClients();
    }
  },

  /**
   * Centralized mapping of any Supabase / PostgreSQL / Network error into a French user-friendly message.
   * Prevents raw technical messages (RLS, constraint names, SQL codes) from ever reaching the user.
   */
  friendlySupabaseError: function (err, fallback) {
    if (!err) return fallback || "Une erreur est survenue. Veuillez réessayer.";

    let raw = '';
    let code = '';
    if (typeof err === 'string') {
      raw = err.trim();
    } else if (typeof err === 'object') {
      code = (err.code || err.statusCode || err.status || '').toString();
      raw = (err.message || err.error_description || err.details || err.hint || (err.error && err.error.message) || '').toString().trim();
      if (!raw && typeof err.toString === 'function') {
        const s = err.toString();
        if (s !== '[object Object]') raw = s.trim();
      }
    }

    if (!raw || raw === 'undefined' || raw === 'null' || raw === '[object Object]' || raw === '{}') {
      return fallback || "Une erreur est survenue. Veuillez réessayer.";
    }

    const lower = (raw + ' ' + code).toLowerCase();

    // 1. RLS / Permissions
    if (lower.includes('row-level security') || lower.includes('42501') || lower.includes('permission denied') || lower.includes('not authorized')) {
      return "Accès refusé par les règles de sécurité. Reconnectez-vous pour actualiser vos autorisations.";
    }

    // 2. Constraints: Check constraint
    if (lower.includes('check constraint') || lower.includes('23514')) {
      return "Certaines informations ne respectent pas le format attendu. Vérifiez vos saisies.";
    }

    // 3. Constraints: Unique constraint / duplicates
    if (lower.includes('duplicate key') || lower.includes('unique constraint') || lower.includes('23505') || lower.includes('already exists')) {
      return "Cet élément existe déjà dans votre compte.";
    }

    // 4. Constraints: Foreign key
    if (lower.includes('foreign key') || lower.includes('23503')) {
      return "Action impossible : cet élément est lié à d'autres données existantes.";
    }

    // 5. Constraints: Not null
    if (lower.includes('not-null') || lower.includes('null value') || lower.includes('23502')) {
      return "Veuillez renseigner tous les champs obligatoires.";
    }

    // 6. Auth errors
    if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
      return "Adresse email ou mot de passe incorrect.";
    }
    if (lower.includes('email not confirmed') || lower.includes('email_not_confirmed')) {
      return "Votre compte n'est pas encore confirmé. Vérifiez vos emails pour valider votre compte.";
    }
    if (lower.includes('user already registered') || lower.includes('user_already_exists') || lower.includes('already registered')) {
      return "Un compte existe déjà avec cette adresse email. Veuillez vous connecter.";
    }
    if (lower.includes('auth session missing') || lower.includes('jwt expired') || lower.includes('token is expired') || lower.includes('session_not_found') || lower.includes('pgrst301')) {
      setTimeout(() => {
        if (window.KivoApp && typeof window.KivoApp.handleSessionExpired === 'function') {
          window.KivoApp.handleSessionExpired();
        }
      }, 250);
      return "Votre session a expiré. Déconnexion et redirection vers la connexion...";
    }
    if (lower.includes('password should be at least') || lower.includes('password is too short')) {
      return "Le mot de passe doit comporter au moins 6 caractères.";
    }
    if (lower.includes('user not found')) {
      return "Aucun compte trouvé avec ces identifiants.";
    }
    if (lower.includes('invalid email') || lower.includes('invalid_email')) {
      return "Veuillez entrer une adresse email valide.";
    }

    // 7. Rate limits
    if (lower.includes('too many requests') || lower.includes('rate limit') || lower.includes('429')) {
      return "Trop de requêtes. Veuillez patienter un instant avant de réessayer.";
    }

    // 8. Network errors
    if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('network request failed') || lower.includes('err_connection')) {
      return "Erreur de connexion. Vérifiez votre connexion internet.";
    }

    // 9. Database / Query syntax or internal errors
    if (
      lower.includes('pgrst') ||
      lower.includes('relation') ||
      lower.includes('column') ||
      lower.includes('syntax error') ||
      lower.includes('schema cache') ||
      lower.includes('internal server error') ||
      lower.includes('500') ||
      lower.includes('[object object]')
    ) {
      return fallback || "Une erreur est survenue lors de l'opération sur le serveur. Veuillez réessayer.";
    }

    // If message is already a clean French string without code artifacts, keep it
    if (/^[A-ZÀ-Ÿ0-9][a-zà-ÿA-Z0-9\s'’.,!?:;()\-éèêëàâäôöîïùûüçÉÈÊËÀÂÄÔÖÎÏÙÛÜÇ]+$/.test(raw.trim()) && !/[{}_=<>$\\/]/.test(raw)) {
      return raw.trim();
    }

    return fallback || "Une erreur est survenue. Veuillez réessayer.";
  },

  showToast: function (message, type = 'info', duration = 4000) {
    if (message === undefined || message === null) return;
    let cleanMsg = '';
    const isErrorType = type === 'error' || type === 'danger' || type === 'warning';
    if (typeof message === 'object') {
      cleanMsg = this.friendlySupabaseError(message, isErrorType ? "Une erreur est survenue lors de l'opération." : "Opération effectuée.");
    } else {
      const str = String(message).trim();
      if (!str || str === 'undefined' || str === 'null' || str === '[object Object]') return;
      if (
        str.includes('violates') ||
        str.includes('constraint') ||
        str.includes('row-level security') ||
        str.includes('permission denied') ||
        str.includes('JWT') ||
        str.includes('PGRST') ||
        str.includes('Failed to fetch') ||
        str.includes('[object Object]') ||
        (isErrorType && (str.includes('{') || str.includes('Error') || str.includes('column') || str.includes('relation')))
      ) {
        cleanMsg = this.friendlySupabaseError(str, "Une erreur est survenue lors de l'opération.");
      } else {
        cleanMsg = str;
      }
    }
    if (!cleanMsg || cleanMsg === 'undefined' || cleanMsg === 'null' || cleanMsg === '[object Object]' || cleanMsg.trim() === '') return;

    const container = document.getElementById('toast-container');
    if (!container) return;

    const iconSvg = type === 'success'
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="9 12 11 14 15 10"/></svg>`
      : (type === 'error' || type === 'danger')
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-body">
        <span class="toast-icon">${iconSvg}</span>
        <span class="toast-message">${cleanMsg}</span>
      </div>
      <div class="toast-progress-bar" style="animation-duration: ${duration}ms;"></div>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-leaving');
      setTimeout(() => {
        toast.remove();
      }, 250);
    }, duration);
  },

  // --- VISUAL IDENTITY & PERSONALIZATION ---
  
  updateDocumentPreviewVisuals: function () {
    const biz = this.state.business || {};
    const tInput = document.getElementById('builder-visual-template');
    const template = (tInput && tInput.value) ? tInput.value : ((biz.visualTemplate && biz.visualTemplate !== 'classic') ? biz.visualTemplate : 'minimalist');
    
    const pInput = document.getElementById('builder-color-primary');
    const primary = pInput ? pInput.value : (biz.primaryColor || '#0F172A');
    
    const sInput = document.getElementById('builder-color-secondary');
    const secondary = sInput ? sInput.value : (biz.secondaryColor || '#64748B');

    const bgInput = document.getElementById('builder-color-bg');
    const docBg = bgInput ? bgInput.value : (biz.docBgColor || '#FFFFFF');

    // Apply classes to both the builder preview and the public view
    const containers = [
      document.getElementById('live-paper-preview-container'),
      document.getElementById('public-doc-printable-area')
    ];

    containers.forEach(container => {
      if (!container) return;
      
      // Remove existing template classes
      container.className = container.className.replace(/\bdoc-template-\S+/g, '');
      
      // Add new template class
      container.classList.add(`doc-template-${template}`);
      
      // Apply CSS variables
      container.style.setProperty('--doc-primary', primary);
      container.style.setProperty('--doc-secondary', secondary);
      container.style.setProperty('--doc-bg', docBg);
      
      // Auto-calculate text color for primary background
      const hex = primary.replace('#', '');
      const r = parseInt(hex.substring(0,2), 16) || 0;
      const g = parseInt(hex.substring(2,4), 16) || 0;
      const b = parseInt(hex.substring(4,6), 16) || 0;
      const luminance = (0.299*r + 0.587*g + 0.114*b) / 255;
      container.style.setProperty('--doc-text', luminance > 0.5 ? '#000000' : '#FFFFFF');

      // Auto-calculate text color for doc background
      const bgHex = docBg.replace('#', '');
      const bgR = parseInt(bgHex.substring(0,2), 16) || 255;
      const bgG = parseInt(bgHex.substring(2,4), 16) || 255;
      const bgB = parseInt(bgHex.substring(4,6), 16) || 255;
      const bgLum = (0.299*bgR + 0.587*bgG + 0.114*bgB) / 255;
      container.style.setProperty('--doc-text-on-bg', bgLum > 0.5 ? '#1E293B' : '#F1F5F9');
    });

    // Ne pas écraser le modèle par défaut du profil lors de la simple prévisualisation d'une facture existante
    if (this.state.business && this.activeView !== 'public-doc' && !(document.getElementById('builder-doc-id')?.value)) {
      this.state.business.visualTemplate = template;
      this.state.business.primaryColor = primary;
      this.state.business.secondaryColor = secondary;
    }
  },

  applyPalette: function (primary, secondary) {
    const primaryInput = document.getElementById('builder-color-primary');
    const secondaryInput = document.getElementById('builder-color-secondary');
    if (primaryInput) primaryInput.value = primary;
    if (secondaryInput) secondaryInput.value = secondary;
    this.updateDocumentPreviewVisuals();
    this.showToast(this._t('toast_palette_applied'), 'success');
  },

  /**
   * Invoice-specific logo upload: updates only this builder session and document,
   * without mutating the company profile logo in Mon profil or Supabase.
   */
  handleLogoUpload: function (inputOrFiles) {
    let file = null;
    if (inputOrFiles instanceof FileList && inputOrFiles.length > 0) {
      file = inputOrFiles[0];
    } else if (inputOrFiles && inputOrFiles.files && inputOrFiles.files.length > 0) {
      file = inputOrFiles.files[0];
    } else if (inputOrFiles && inputOrFiles instanceof File) {
      file = inputOrFiles;
    }
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.showToast(this._t('toast_logo_file_invalid'), 'warning');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      
      // Store strictly for this builder document session
      this.builderCustomLogoUrl = dataUrl;
      this._invoiceLogoRemoved = false;

      // Update builder preview elements
      const preview = document.getElementById('builder-logo-preview-img');
      const previewBox = document.getElementById('builder-logo-preview-box');
      const uploadPrompt = document.getElementById('builder-logo-upload-prompt');
      if (preview) {
        preview.src = dataUrl;
        preview.style.display = 'block';
      }
      if (previewBox) previewBox.style.display = 'flex';
      if (uploadPrompt) uploadPrompt.style.display = 'none';

      // Automatically extract logo color and update live invoice preview
      setTimeout(() => {
        this.extractColorsFromLogo();
        this.updateLiveInvoicePreview();
      }, 60);

      this.showToast(this._t('toast_logo_applied'), 'success');
    };
    reader.readAsDataURL(file);
  },

  /**
   * Payment terms dropdown selector handler
   */
  onBuilderTermsChange: function (val) {
    const customInput = document.getElementById('builder-terms');
    if (!customInput) return;
    if (val === 'custom') {
      customInput.style.display = 'block';
      customInput.focus();
    } else {
      customInput.style.display = 'none';
      customInput.value = val;
    }
    this.updateLiveInvoicePreview();
  },

  /**
   * Color picker change handler
   */
  onBuilderColorChange: function () {
    const pPicker = document.getElementById('builder-color-primary');
    const sPicker = document.getElementById('builder-color-secondary');
    const bgPicker = document.getElementById('builder-color-bg');
    const pText = document.getElementById('builder-color-primary-text');
    const sText = document.getElementById('builder-color-secondary-text');
    const bgText = document.getElementById('builder-color-bg-text');

    if (pPicker && pText) pText.value = pPicker.value;
    if (sPicker && sText) sText.value = sPicker.value;
    if (bgPicker && bgText) bgText.value = bgPicker.value;

    this.updateLiveInvoicePreview();
  },

  /**
   * Color text input change handler
   */
  onBuilderColorTextInput: function (type, hex) {
    if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return;
    if (type === 'primary') {
      const pPicker = document.getElementById('builder-color-primary');
      if (pPicker) pPicker.value = hex;
    } else if (type === 'bg') {
      const bgPicker = document.getElementById('builder-color-bg');
      if (bgPicker) bgPicker.value = hex;
    } else {
      const sPicker = document.getElementById('builder-color-secondary');
      if (sPicker) sPicker.value = hex;
    }
    this.updateLiveInvoicePreview();
  },

  /**
   * Set builder colors from preset swatches
   */
  setBuilderPresetColors: function (primary, secondary, bg) {
    const pPicker = document.getElementById('builder-color-primary');
    const sPicker = document.getElementById('builder-color-secondary');
    const pText = document.getElementById('builder-color-primary-text');
    const sText = document.getElementById('builder-color-secondary-text');

    if (pPicker) pPicker.value = primary;
    if (pText) pText.value = primary;
    if (sPicker) sPicker.value = secondary;
    if (sText) sText.value = secondary;

    if (bg) {
      const bgPicker = document.getElementById('builder-color-bg');
      const bgText = document.getElementById('builder-color-bg-text');
      if (bgPicker) bgPicker.value = bg;
      if (bgText) bgText.value = bg;
    }

    this.updateLiveInvoicePreview();
  },

  /**
   * Real currency exchange rates reference matrix
   */
  currencyRates: {
    FCFA: 1,
    XOF: 1,
    XAF: 1,
    EUR: 655.957,
    USD: 605,
    GBP: 770,
    CAD: 445
  },

  /**
   * Real currency conversion: converts unit prices, subtotal, and tax
   */
  onBuilderCurrencyChange: function (newCurrency) {
    const oldCurrency = this.builderCurrentCurrency || (this.state.business && this.state.business.currency) || 'FCFA';
    this.builderCurrentCurrency = newCurrency;

    if (oldCurrency !== newCurrency) {
      const rateOld = this.currencyRates[oldCurrency] || 1;
      const rateNew = this.currencyRates[newCurrency] || 1;
      const factor = rateOld / rateNew;

      document.querySelectorAll('#builder-items-tbody .builder-item-card, #builder-items-tbody tr').forEach(tr => {
        const priceInput = tr.querySelector('.item-price');
        if (priceInput) {
          const currentPrice = parseFloat(priceInput.value) || 0;
          if (currentPrice > 0) {
            const isFcfa = (newCurrency === 'FCFA' || newCurrency === 'XOF' || newCurrency === 'XAF');
            const converted = isFcfa
              ? Math.round(currentPrice * factor)
              : Math.round((currentPrice * factor) * 100) / 100;
            priceInput.value = converted;
          }
        }
      });

      this.showToast(this._t('toast_currency_changed').replace('{old}', oldCurrency).replace('{rate}', (1 * factor).toFixed(4)).replace('{new}', newCurrency), 'info');
    }

    this.recalculateBuilderTotals();
    this.updateLiveInvoicePreview();
  },

  extractColorsFromLogo: function () {
    const img = document.getElementById('builder-logo-preview-img');
    const logoSrc = (img && img.src) || (this.state.business && this.state.business.logoUrl);
    if (!logoSrc) return;

    const tempImg = new Image();
    tempImg.crossOrigin = "Anonymous";
    tempImg.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        canvas.width = Math.min(tempImg.naturalWidth || 100, 200);
        canvas.height = Math.min(tempImg.naturalHeight || 100, 200);
        ctx.drawImage(tempImg, 0, 0, canvas.width, canvas.height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let r = 0, g = 0, b = 0, count = 0;
        for (let i = 0; i < imageData.length; i += 4) {
          const a = imageData[i+3];
          const pr = imageData[i];
          const pg = imageData[i+1];
          const pb = imageData[i+2];
          // Filter out transparent and pure white/black background pixels
          if (a > 120 && !(pr > 235 && pg > 235 && pb > 235) && !(pr < 25 && pg < 25 && pb < 25)) {
            r += pr; g += pg; b += pb; count++;
          }
        }
        if (count > 0) {
          r = Math.floor(r / count);
          g = Math.floor(g / count);
          b = Math.floor(b / count);
          const toHex = (c) => { const h = c.toString(16); return h.length === 1 ? '0' + h : h; };
          const primaryHex = '#' + toHex(r) + toHex(g) + toHex(b);
          this.state.business = this.state.business || {};
          this.state.business.primaryColor = primaryHex;
          const pInput = document.getElementById('builder-color-primary');
          if (pInput) pInput.value = primaryHex;
          this.saveState();
          this.updateLiveInvoicePreview();
          this.showToast(this._t('toast_logo_color_applied').replace('{color}', primaryHex), 'success');
        }
      } catch (e) {
        console.warn('Auto color extraction warning:', e);
      }
    };
    tempImg.src = logoSrc;
  },

  /**
   * Selection d'un client dans le constructeur
   */
  onBuilderClientSelect: function (clientId) {
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    };

    if (!clientId) {
      setVal('builder-client-name', '');
      setVal('builder-client-address', '');
      setVal('builder-client-phone', '');
      setVal('builder-client-email', '');
      this.updateLiveInvoicePreview();
      return;
    }

    const client = (this.state && this.state.clients ? this.state.clients : []).find(c => String(c.id) === String(clientId));
    if (!client) return;

    setVal('builder-client-name', client.name || client.company || client.contactName || '');
    setVal('builder-client-address', client.address || '');
    setVal('builder-client-phone', client.phone || '');
    setVal('builder-client-email', client.email || '');

    this.updateLiveInvoicePreview();
  },

  /**
   * Peuple le menu déroulant du catalogue dans le constructeur de facture
   */
  populateBuilderCatalogDropdown: function () {
    const select = document.getElementById('builder-catalog-select');
    if (!select) return;
    const catalog = (this.state && this.state.catalog) || [];
    const currency = this.state?.business?.currency || 'FCFA';
    if (catalog.length === 0) {
      select.innerHTML = '<option value="">+ Aucun article au catalogue</option>';
      select.disabled = true;
    } else {
      select.disabled = false;
      select.innerHTML = `<option value="">+ Ajouter depuis le catalogue (${catalog.length})...</option>` +
        catalog.map(it => `<option value="${it.id}">${it.name} — ${Number(it.price || 0).toLocaleString('fr-FR')} ${currency}</option>`).join('');
    }
  },

  /**
   * Ouvre la modale de sélection depuis le catalogue avec recherche
   */
  openBuilderCatalogModal: function () {
    const modal = document.getElementById('modal-builder-catalog');
    if (!modal) return;
    modal.classList.add('active');
    modal.style.display = 'flex';
    const searchInput = document.getElementById('builder-catalog-search-input');
    if (searchInput) {
      searchInput.value = '';
      setTimeout(() => searchInput.focus(), 60);
    }
    this.filterBuilderCatalog('');
  },

  closeBuilderCatalogModal: function () {
    const modal = document.getElementById('modal-builder-catalog');
    if (modal) {
      modal.classList.remove('active');
      modal.style.display = 'none';
    }
  },

  /**
   * Filtre en direct la liste des articles du catalogue dans la modale
   */
  filterBuilderCatalog: function (query = '') {
    const listEl = document.getElementById('builder-catalog-modal-list');
    if (!listEl) return;
    const catalog = (this.state && this.state.catalog) || [];
    const currency = this.state?.business?.currency || 'FCFA';
    const q = (query || '').toLowerCase().trim();

    const filtered = catalog.filter(it => {
      if (!q) return true;
      const nameMatch = (it.name || '').toLowerCase().includes(q);
      const descMatch = (it.description || '').toLowerCase().includes(q);
      const priceMatch = String(it.price || '').includes(q);
      return nameMatch || descMatch || priceMatch;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div style="text-align: center; padding: 2rem 1rem; color: #64748B;">
          <p style="margin: 0; font-size: 0.9rem;">${q ? 'Aucun article correspondant à votre recherche.' : 'Votre catalogue est actuellement vide.'}</p>
          <button type="button" class="btn btn-secondary btn-sm" onclick="KivoApp.closeBuilderCatalogModal(); KivoApp.openCatalogItemModal();" style="margin-top: 0.75rem;">+ Créer un service dans le catalogue</button>
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered.map(it => `
      <div class="builder-catalog-item-card" onclick="KivoApp.selectCatalogItemForBuilder('${it.id}')">
        <div>
          <strong style="display: block; font-size: 0.95rem; color: #0F172A;">${it.name}</strong>
          ${it.description ? `<span style="font-size: 0.78rem; color: #64748B;">${it.description}</span>` : ''}
          ${it.unit ? `<span style="font-size: 0.75rem; color: #2563EB; background: #EFF6FF; padding: 1px 6px; border-radius: 4px; margin-left: ${it.description ? '6px' : '0'};">Par ${it.unit}</span>` : ''}
        </div>
        <div style="text-align: right; flex-shrink: 0; margin-left: 10px;">
          <span style="font-size: 1rem; font-weight: 700; color: #2563EB;">${Number(it.price || 0).toLocaleString('fr-FR')} ${currency}</span>
          <div style="font-size: 0.75rem; color: #10B981; font-weight: 600;">+ Insérer</div>
        </div>
      </div>
    `).join('');
  },

  /**
   * Sélectionne un article du catalogue pour l'insérer dans le builder
   */
  selectCatalogItemForBuilder: function (itemId) {
    this.closeBuilderCatalogModal();
    this.onBuilderCatalogSelect(itemId);
  },

  /**
   * Ajout direct d'un article du catalogue dans les lignes du constructeur
   */
  onBuilderCatalogSelect: function (itemId) {
    if (!itemId) return;
    const item = (this.state.catalog || []).find(it => String(it.id) === String(itemId));
    if (!item) return;

    // Si la seule ligne existante est vide (placeholder initial), la remplacer
    const tbody = document.getElementById('builder-items-tbody');
    if (tbody) {
      const rows = tbody.querySelectorAll('.builder-item-card, tr');
      if (rows.length === 1) {
        const nameInput = rows[0].querySelector('.item-name');
        const priceInput = rows[0].querySelector('.item-price');
        if (nameInput && !nameInput.value.trim() && priceInput && parseFloat(priceInput.value) === 0) {
          rows[0].remove();
        }
      }
    }

    const defaultVat = this.state.business?.defaultVatRate !== undefined ? this.state.business.defaultVatRate : (this.state.business?.taxRate !== undefined ? this.state.business.taxRate : 0);
    const tax = (item.taxRate !== undefined && item.taxRate !== null) ? Number(item.taxRate) : defaultVat;
    this.addBuilderLineItem(item.name || 'Article', 1, Number(item.price) || 0, tax, item.unit || '', 0);
    this.showToast(this._t('toast_item_added_to_doc').replace('{name}', item.name), 'success');
  },

  /**
   * Ajuste la taille du logo par pas de +/- delta (ex: +10 ou -10)
   */
  adjustLogoSize: function (delta) {
    const currentSize = (this.state.business && this.state.business.logoSize) ? parseInt(this.state.business.logoSize) : 70;
    const newSize = currentSize + delta;
    this.onLogoSizeChange(newSize);
  },

  /**
   * Slider / Boutons taille du logo (40px - 200px)
   */
  onLogoSizeChange: function (val) {
    let size = parseInt(val) || 70;
    if (size < 40) size = 40;
    if (size > 200) size = 200;

    const displayEl = document.getElementById('logo-size-display');
    if (displayEl) displayEl.textContent = size + 'px';
    const badgeEl = document.getElementById('builder-logo-size-badge');
    if (badgeEl) badgeEl.textContent = size + 'px';
    const profileDisplay = document.getElementById('profile-logo-size-display');
    if (profileDisplay) profileDisplay.textContent = size + 'px';
    const rangeInput = document.getElementById('builder-logo-size');
    if (rangeInput) rangeInput.value = size;

    if (!this.state.business) this.state.business = {};
    this.state.business.logoSize = size;
    this.saveState();

    // Persist to Supabase business_settings.logo_size (Propriétaire uniquement)
    if (!this.isTeamMember() && window.KivoDb && window.KivoAuth && window.KivoAuth.user) {
      window.KivoDb.saveSettings({ logo_size: size }).catch(err => {
        console.error('[KivoApp] Erreur sauvegarde logo_size cloud:', err);
      });
    }

    this.updateLiveInvoicePreview();
  },

  /**
   * Selecteur position du logo (left, center, right)
   */
  onLogoPositionChange: function (pos) {
    if (!this.state.business) this.state.business = {};
    this.state.business.logoPosition = pos;
    this.saveState();
    this.updateLiveInvoicePreview();
  },

  /**
   * Telechargement PDF reel via html2pdf.js — generation directe depuis KivoTemplates
   * Fonctionne meme sur mobile ou quand l'apercu est cache (offsetParent===null)
   * Pas de zIndex negatif, pas de canvas blanc, garantit 1 page A4 exacte
   */
  /**
   * Telechargement PDF reel via html2pdf.js — generation directe depuis KivoTemplates
   * Fonctionne pour le builder et pour tout document existant (vue publique ou liste)
   * Pas de canvas blanc, capture fidèlement 1 page A4 complète
   */
  /**
   * Résout les données et le HTML de rendu pour un document
   * Sans argument : état courant du builder (y compris avant sauvegarde ou généré par l'IA)
   * Avec un id / doc : le document correspondant dans le state
   */
  _getDocForRender: function (targetDocOrId) {
    const biz = this._currentPublicBiz || this.state.business || {};
    let targetDoc = null;
    let templateId = (document.getElementById('builder-visual-template') || {}).value || biz.visualTemplate || 'minimalist';

    if (targetDocOrId && typeof targetDocOrId === 'object') {
      targetDoc = targetDocOrId;
    } else if (typeof targetDocOrId === 'string' && targetDocOrId.trim()) {
      targetDoc = (this.state.documents || []).find(d => d.id === targetDocOrId || d.number === targetDocOrId);
      if (!targetDoc && this._currentPublicDoc && (this._currentPublicDoc.id === targetDocOrId || this._currentPublicDoc.number === targetDocOrId)) {
        targetDoc = this._currentPublicDoc;
      }
    }

    if (targetDoc) {
      templateId = targetDoc.templateId || targetDoc.visualTemplate || templateId;
      const currencyStr = targetDoc.currency || biz.currency || 'FCFA';

      let rawDocItems = targetDoc.items;
      let meta = {};
      if (rawDocItems && typeof rawDocItems === 'object' && !Array.isArray(rawDocItems) && Array.isArray(rawDocItems.lines)) {
        meta = rawDocItems;
        rawDocItems = rawDocItems.lines;
      } else if (typeof rawDocItems === 'string') {
        try {
          const parsed = JSON.parse(rawDocItems);
          if (Array.isArray(parsed)) {
            rawDocItems = parsed;
          } else if (parsed && Array.isArray(parsed.lines)) {
            meta = parsed;
            rawDocItems = parsed.lines;
          } else {
            rawDocItems = [];
          }
        } catch (_) {
          rawDocItems = [];
        }
      }
      if (!Array.isArray(rawDocItems)) rawDocItems = [];

      const defaultBizName = targetDoc.issuerName || meta.issuerName || targetDoc.bizName || biz.name || biz.owner || (window.KivoAuth?.user?.user_metadata?.full_name) || 'Mon Entreprise';
      const docBiz = Object.assign({}, biz, {
        name: defaultBizName,
        address: targetDoc.issuerAddress || meta.issuerAddress || biz.address || '',
        phone: targetDoc.issuerPhone || meta.issuerPhone || biz.phone || '',
        email: targetDoc.issuerEmail || meta.issuerEmail || biz.email || '',
        legal: targetDoc.issuerLegal || meta.issuerLegal || biz.legal || '',
        logoUrl: (targetDoc.logoUrl !== undefined && targetDoc.logoUrl !== null) ? targetDoc.logoUrl : (meta.logoUrl !== undefined ? meta.logoUrl : biz.logoUrl),
        logoSize: targetDoc.logoSize || meta.logoSize || biz.logoSize || 70,
        logoPosition: targetDoc.logoPosition || meta.logoPosition || biz.logoPosition || 'right',
        primaryColor: targetDoc.primaryColor || meta.primaryColor || biz.primaryColor || '#0F172A',
        secondaryColor: targetDoc.secondaryColor || meta.secondaryColor || biz.secondaryColor || '#64748B'
      });

      const colLabels = targetDoc.columnLabels || meta.columnLabels || {};
      const totLabels = targetDoc.labels || meta.labels || {};

      const subtotal = Number(targetDoc.subtotal) || Number(targetDoc.total) || 0;
      const discount = Number(targetDoc.discount) || 0;
      const showDiscount = targetDoc.showDiscount !== undefined ? !!targetDoc.showDiscount : (meta.showDiscount !== undefined ? !!meta.showDiscount : (discount > 0));
      const showVat = targetDoc.showVat !== undefined ? !!targetDoc.showVat : (meta.showVat !== undefined ? !!meta.showVat : true);
      const taxAmount = Number(targetDoc.tax) || Number(targetDoc.taxAmount) || Number(targetDoc.tax_amount) || 0;
      const grandTotal = Number(targetDoc.total) || 0;
      const deposit = targetDoc.depositAmount !== undefined ? Number(targetDoc.depositAmount) : (Number(meta.depositAmount) || 0);
      const showDeposit = targetDoc.showDeposit !== undefined ? !!targetDoc.showDeposit : (meta.showDeposit !== undefined ? !!meta.showDeposit : (deposit > 0));
      const balanceDue = Math.max(0, grandTotal - deposit);

      const docData = {
        biz: docBiz,
        docTitleText: targetDoc.docTitleText || meta.docTitleText || '',
        docType: targetDoc.type || 'invoice',
        docNum: targetDoc.number || 'FAC-2026-0001',
        issueDate: targetDoc.issueDate || meta.issueDate || new Date().toISOString().split('T')[0],
        dueDate: targetDoc.dueDate || meta.dueDate || '',
        status: targetDoc.status || 'draft',
        subject: targetDoc.subject || meta.subject || '',
        showSubject: targetDoc.showSubject !== undefined ? !!targetDoc.showSubject : (meta.showSubject !== undefined ? !!meta.showSubject : true),
        showLogo: targetDoc.showLogo !== undefined ? !!targetDoc.showLogo : (meta.showLogo !== undefined ? !!meta.showLogo : true),
        paymentMethod: targetDoc.paymentMethod || meta.paymentMethod || '',
        paymentDetails: targetDoc.paymentDetails || meta.paymentDetails || '',
        showPaymentMethods: targetDoc.showPaymentMethods !== undefined ? !!targetDoc.showPaymentMethods : (meta.showPaymentMethods !== undefined ? !!meta.showPaymentMethods : true),
        terms: targetDoc.terms || targetDoc.conditions || meta.terms || '',
        notes: targetDoc.notes || meta.notes || '',
        showNotes: targetDoc.showNotes !== undefined ? !!targetDoc.showNotes : (meta.showNotes !== undefined ? !!meta.showNotes : true),
        thankYouText: targetDoc.thankYouText || meta.thankYouText || 'Merci pour votre confiance !',
        showThankYou: targetDoc.showThankYou !== undefined ? !!targetDoc.showThankYou : (meta.showThankYou !== undefined ? !!meta.showThankYou : true),
        legalNotices: targetDoc.legalNoticesText || meta.legalNoticesText || targetDoc.legalNotices || meta.legalNotices || (biz.legal || ''),
        showLegalNotices: targetDoc.showLegalNotices !== undefined ? !!targetDoc.showLegalNotices : (meta.showLegalNotices !== undefined ? !!meta.showLegalNotices : true),
        client: {
          name: targetDoc.clientName || 'Client Destinataire',
          company: targetDoc.clientCompany || '',
          phone: targetDoc.clientPhone || '',
          email: targetDoc.clientEmail || '',
          address: targetDoc.clientAddress || meta.clientAddress || '',
          taxId: targetDoc.clientTaxId || meta.clientTaxId || (targetDoc.client && targetDoc.client.taxId) || '',
          legalFieldName: targetDoc.clientLegalFieldName || meta.clientLegalFieldName || (targetDoc.client && targetDoc.client.legalFieldName) || ''
        },
        colDesc: colLabels.desc || 'Description',
        colQty: colLabels.qty || 'Quantité',
        colUnit: colLabels.unit || 'Unité',
        colPrice: colLabels.price || 'Prix Unitaire',
        colTax: colLabels.tax || 'TVA',
        colDiscount: colLabels.discount || 'Remise',
        colTotal: colLabels.total || 'Total HT',
        lblSubtotal: totLabels.subtotal || 'Sous-total HT',
        lblTax: totLabels.tax || 'TVA',
        lblTotal: totLabels.total || 'Total TTC',
        lblDeposit: totLabels.deposit || 'Acompte déjà versé',
        lblBalance: totLabels.balance || 'Solde net à payer',
        items: rawDocItems.map(it => ({
          name: it.name || 'Article',
          quantity: Number(it.quantity) || 1,
          unit: it.unit || '',
          price: Number(it.price) || 0,
          taxRate: (it.taxRate !== undefined && it.taxRate !== null) ? Number(it.taxRate) : (biz.defaultVatRate !== undefined ? biz.defaultVatRate : 0),
          discount: Number(it.discount) || 0,
          totalHT: Number(it.totalHT) || (Number(it.quantity || 1) * Number(it.price || 0)),
          total: Number(it.total) || (Number(it.quantity || 1) * Number(it.price || 0))
        })),
        subtotal: subtotal,
        discount: discount,
        showDiscount: showDiscount,
        showVat: showVat,
        taxAmount: taxAmount,
        grandTotal: grandTotal,
        deposit: deposit,
        showDeposit: showDeposit,
        balanceDue: balanceDue,
        currency: currencyStr,
        primaryColor: targetDoc.primaryColor || meta.primaryColor || biz.primaryColor || '#0F172A',
        secondaryColor: targetDoc.secondaryColor || meta.secondaryColor || biz.secondaryColor || '#64748B',
        bgColor: targetDoc.bgColor || meta.bgColor || biz.docBgColor || (templateId === 'premium' ? '#181A20' : '#FFFFFF')
      };

      const docBg = docData.bgColor;
      const filename = ((targetDoc.number || 'facture_KIVO').trim().replace(/[^a-zA-Z0-9-_]/g, '_')) + '.pdf';
      const renderedHtml = window.KivoTemplates ? window.KivoTemplates.render(templateId, docData) : '';
      return { renderedHtml, filename, templateId, docData, bgColor: docBg };
    }

    // Sans argument : état courant du builder (y compris avant d'enregistrer)
    let builderData = null;
    if (window.KivoTemplates && typeof window.KivoTemplates.collectData === 'function') {
      builderData = window.KivoTemplates.collectData(this.state);
    }
    const docBg = (builderData && builderData.bgColor) || (document.getElementById('builder-color-bg')?.value) || biz.docBgColor || (templateId === 'premium' ? '#181A20' : '#FFFFFF');
    const builderNum = (builderData && builderData.docNum) || (document.getElementById('builder-doc-number') || {}).value || 'facture_KIVO';
    const filename = (builderNum.trim().replace(/[^a-zA-Z0-9-_]/g, '_')) + '.pdf';
    let renderedHtml = '';
    if (window.KivoTemplates && typeof window.KivoTemplates.render === 'function') {
      renderedHtml = window.KivoTemplates.render(templateId, builderData) || '';
    }
    if (!renderedHtml) {
      const sourceEl = document.getElementById('live-paper-preview-container') || document.getElementById('public-doc-printable-area');
      if (sourceEl) renderedHtml = sourceEl.innerHTML;
    }
    return { renderedHtml, filename, templateId, docData: builderData, bgColor: docBg };
  },

  /**
   * Crée et prépare l'iframe hors écran pour html2canvas / impression
   */
  _preparePdfIframe: async function (renderedHtml, templateId, customBgColor) {
    const isDark = (templateId === 'premium');
    const bgColor = customBgColor || (isDark ? '#181A20' : '#FFFFFF');

    const iframe = document.createElement('iframe');
    iframe.id = 'kivo-pdf-render-frame';
    iframe.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;margin:0;padding:0;overflow:visible;';
    document.body.appendChild(iframe);

    const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
    iframeDoc.open();
    iframeDoc.write('<!DOCTYPE html><html><head></head><body></body></html>');
    iframeDoc.close();

    // Copier les feuilles de style et polices du document principal
    const headElements = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'));
    const linkPromises = [];
    headElements.forEach(el => {
      if (el.tagName.toLowerCase() === 'link') {
        const link = iframeDoc.createElement('link');
        link.rel = 'stylesheet';
        link.href = el.href;
        linkPromises.push(new Promise(res => { link.onload = res; link.onerror = res; }));
        iframeDoc.head.appendChild(link);
      } else if (el.tagName.toLowerCase() === 'style') {
        const style = iframeDoc.createElement('style');
        style.textContent = el.textContent;
        iframeDoc.head.appendChild(style);
      }
    });

    const resetStyle = iframeDoc.createElement('style');
    resetStyle.textContent = `
      * { box-sizing: border-box; }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        height: auto !important;
        min-height: 1123px !important;
        overflow: visible !important;
        background: ${bgColor} !important;
        color: ${bgColor === '#181A20' ? '#F1F5F9' : '#0F172A'};
        font-family: Inter, sans-serif;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      body {
        width: 794px !important;
        min-width: 794px !important;
      }
      .kivo-invoice-sheet {
        width: 794px !important;
        min-width: 794px !important;
        max-width: 794px !important;
        height: auto !important;
        min-height: 1123px !important;
        max-height: none !important;
        overflow: visible !important;
        box-sizing: border-box !important;
      }
      .kivo-a4-page-guide, .no-print, .kivo-page-chip {
        display: none !important;
      }
      .kivo-paginated-pages-stack {
        width: 794px !important;
        gap: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      .kivo-paginated-page {
        width: 794px !important;
        height: 1123px !important;
        min-height: 1123px !important;
        max-height: 1123px !important;
        margin: 0 !important;
        padding: 0 !important;
        border: none !important;
        box-shadow: none !important;
        overflow: hidden !important;
        page-break-after: always !important;
        break-after: page !important;
      }
      .kivo-paginated-page:last-child {
        page-break-after: auto !important;
        break-after: auto !important;
      }
      .kivo-paginated-page > .kivo-invoice-sheet {
        width: 794px !important;
        height: 1123px !important;
        min-height: 1123px !important;
        max-height: 1123px !important;
        overflow: hidden !important;
      }
      @page {
        size: A4 portrait;
        margin: 0;
      }
      table {
        page-break-inside: auto !important;
      }
      thead {
        display: table-header-group !important;
      }
      tr, tfoot {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
    `;
    iframeDoc.head.appendChild(resetStyle);

    iframeDoc.body.innerHTML = renderedHtml;
    if (iframeDoc.body.firstElementChild) {
      iframeDoc.body.firstElementChild.style.width = '794px';
      iframeDoc.body.firstElementChild.style.height = 'auto';
      iframeDoc.body.firstElementChild.style.minHeight = '1123px';
      iframeDoc.body.firstElementChild.style.maxHeight = 'none';
      iframeDoc.body.firstElementChild.style.overflow = 'visible';
      iframeDoc.body.firstElementChild.style.boxSizing = 'border-box';
    }

    // Attendre le chargement des feuilles avec timeout max 1.5s
    await Promise.race([Promise.all(linkPromises), new Promise(r => setTimeout(r, 1500))]);

    // Attendre les polices
    if (iframeDoc.fonts && iframeDoc.fonts.ready) {
      try { await iframeDoc.fonts.ready; } catch (_) {}
    }

    // Attendre le décodage de toutes les images (logo compris)
    const imgs = Array.from(iframeDoc.images || []);
    const imgPromises = imgs.map(img => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      if (typeof img.decode === 'function') return img.decode().catch(() => {});
      return new Promise(res => { img.onload = res; img.onerror = res; });
    });
    await Promise.race([Promise.all(imgPromises), new Promise(r => setTimeout(r, 2000))]);

    // Délai pour s'assurer que le rendu CSS et le layout multi-pages sont calculés
    await new Promise(r => setTimeout(r, 100));

    const fullHeight = Math.max(
      1123,
      iframeDoc.body.scrollHeight || 0,
      (iframeDoc.body.firstElementChild && iframeDoc.body.firstElementChild.scrollHeight) || 0
    );
    iframe.style.height = fullHeight + 'px';

    return { iframe, iframeDoc, bgColor, fullHeight };
  },

  /**
   * Téléchargement PDF haute fidélité via html2canvas 1.4.1 + jsPDF 2.5.1
   */
  downloadPdf: async function (targetDocOrId) {
    let iframe = null;
    let overlay = null;

    try {
      if (typeof html2canvas === 'undefined') {
        this.showToast(this._t('toast_doc_html2canvas_missing'), "error");
        return;
      }
      const JsPDF = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : window.jsPDF;
      if (!JsPDF) {
        this.showToast(this._t('toast_doc_jspdf_missing'), "error");
        return;
      }

      // 1. Overlay de chargement
      overlay = document.createElement('div');
      overlay.id = 'kivo-pdf-loading-overlay';
      overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(15,23,42,0.8);z-index:999999;display:flex;align-items:center;justify-content:center;color:#fff;font-family:Inter,sans-serif;backdrop-filter:blur(2px);';
      overlay.innerHTML = `
        <div style="background:#1E293B;padding:22px 30px;border-radius:12px;display:flex;align-items:center;gap:14px;box-shadow:0 20px 40px rgba(0,0,0,0.4);border:1px solid rgba(255,255,255,0.1);">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" stroke-width="2.5" stroke-linecap="round" style="animation:spin 0.9s linear infinite;"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
          <span style="font-size:14px;font-weight:600;">Génération du PDF haute résolution...</span>
        </div>
      `;
      document.body.appendChild(overlay);

      // 2. Extraire données, paginer en vraies feuilles A4 (794×1123) et monter dans l'iframe
      const { renderedHtml, filename, templateId, docData, bgColor: extractedBg } = this._getDocForRender(targetDocOrId);
      if (!renderedHtml) {
        this.showToast(this._t('toast_doc_no_download'), "error");
        return;
      }

      const resolvedBg = extractedBg || (templateId === 'premium' ? '#181A20' : '#FFFFFF');
      const pages = this._paginateRenderedHtml(renderedHtml, templateId, resolvedBg, docData);
      const paginatedHtml = pages.length >= 1
        ? `<div class="kivo-paginated-pages-stack" style="gap:0;">${pages.map(pg => `<div class="kivo-paginated-page" style="box-shadow:none;">${pg.html}</div>`).join('')}</div>`
        : renderedHtml;

      const prep = await this._preparePdfIframe(paginatedHtml, templateId, resolvedBg);
      iframe = prep.iframe;
      const iframeDoc = prep.iframeDoc;
      const bgColor = prep.bgColor;

      const pdf = new JsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      const pageElements = Array.from(iframeDoc.querySelectorAll('.kivo-paginated-page'));
      if (pageElements.length > 0) {
        for (let i = 0; i < pageElements.length; i++) {
          const pageEl = pageElements[i];
          const pageCanvas = await html2canvas(pageEl, {
            scale: 2,
            useCORS: true,
            allowTaint: true,
            backgroundColor: bgColor,
            width: 794,
            height: 1123,
            windowWidth: 794,
            windowHeight: 1123,
            scrollX: 0,
            scrollY: 0
          });
          if (i > 0) pdf.addPage('a4', 'portrait');
          pdf.addImage(pageCanvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 210, 297);
        }
        pdf.save(filename);
        this.showToast(this._t('toast_doc_pdf_success'), "success");
        return;
      }

      const captureHeight = prep.fullHeight || 1123;

      // Fallback capture sur feuille unique
      const canvas = await html2canvas(iframeDoc.body, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: bgColor,
        width: 794,
        height: captureHeight,
        windowWidth: 794,
        windowHeight: captureHeight,
        scrollX: 0,
        scrollY: 0
      });

      // Découpe en pages A4 si fallback
      const pageHeightPx = Math.round(canvas.width * (297 / 210));
      const bodyRect = iframeDoc.body.getBoundingClientRect();
      const rows = Array.from(iframeDoc.querySelectorAll('tr')).map(tr => {
        const r = tr.getBoundingClientRect();
        return {
          top: (r.top - bodyRect.top) * 2,
          bottom: (r.bottom - bodyRect.top) * 2
        };
      });

      let currentY = 0;
      let pageIndex = 0;
      const totalHeight = canvas.height;

      while (currentY < totalHeight) {
        const remainingHeight = totalHeight - currentY;

        // Éviter une page vide finale (artefact ou marge résiduelle < 45px)
        if (pageIndex > 0 && remainingHeight < 45) {
          break;
        }

        let nextCutY = currentY + pageHeightPx;
        let sliceHeight = pageHeightPx;

        if (nextCutY >= totalHeight) {
          sliceHeight = remainingHeight;
          nextCutY = totalHeight;
        } else {
          // Coupe intelligente : chercher si la coupe traverse une ligne <tr>
          for (const row of rows) {
            if (nextCutY > row.top + 4 && nextCutY < row.bottom - 4) {
              if (row.top > currentY + (pageHeightPx * 0.35)) {
                nextCutY = Math.floor(row.top);
                sliceHeight = nextCutY - currentY;
                break;
              }
            }
          }
        }

        // Éviter une page vide finale
        if (sliceHeight <= 15 && pageIndex > 0) {
          break;
        }

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = pageHeightPx;
        const tempCtx = tempCanvas.getContext('2d');

        // Remplir le fond avec la couleur du template
        tempCtx.fillStyle = bgColor;
        tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);

        tempCtx.drawImage(
          canvas,
          0, currentY, canvas.width, sliceHeight,
          0, 0, canvas.width, sliceHeight
        );

        const pageData = tempCanvas.toDataURL('image/jpeg', 0.95);
        if (pageIndex > 0) {
          pdf.addPage('a4', 'portrait');
        }
        pdf.addImage(pageData, 'JPEG', 0, 0, 210, 297);

        pageIndex++;
        currentY = nextCutY;
      }

      pdf.save(filename);
      this.showToast(this._t('toast_doc_pdf_success'), "success");

    } catch (err) {
      console.error('[KivoApp] Erreur downloadPdf:', err);
      console.error('[KivoApp] downloadPdf error:', err);
      this.showToast(this._t('toast_doc_pdf_error'), "error");
    } finally {
      if (iframe && iframe.parentNode) iframe.parentNode.removeChild(iframe);
      if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }
  },

  /**
   * Impression via iframe dédié A4 (seule la facture apparaît)
   */
  printPdf: async function (targetDocOrId) {
    let iframe = null;
    let overlay = null;

    try {
      if (!window.KivoTemplates) {
        this.showToast(this._t('toast_template_engine_unavail'), "error");
        return;
      }

      overlay = document.createElement('div');
      overlay.id = 'kivo-pdf-loading-overlay';
      overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(15,23,42,0.8);z-index:999999;display:flex;align-items:center;justify-content:center;color:#fff;font-family:Inter,sans-serif;';
      overlay.innerHTML = `
        <div style="background:#1E293B;padding:22px 30px;border-radius:12px;display:flex;align-items:center;gap:14px;box-shadow:0 20px 40px rgba(0,0,0,0.4);border:1px solid rgba(255,255,255,0.1);">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" stroke-width="2.5" stroke-linecap="round" style="animation:spin 0.9s linear infinite;"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
          <span style="font-size:14px;font-weight:600;">Préparation de l'impression...</span>
        </div>
      `;
      document.body.appendChild(overlay);

      const { renderedHtml, templateId, docData, bgColor: extractedBg } = this._getDocForRender(targetDocOrId);
      if (!renderedHtml) {
        this.showToast(this._t('toast_doc_no_print'), "error");
        return;
      }

      const resolvedBg = extractedBg || (templateId === 'premium' ? '#181A20' : '#FFFFFF');
      const pages = this._paginateRenderedHtml(renderedHtml, templateId, resolvedBg, docData);
      const paginatedHtml = pages.length >= 1
        ? `<div class="kivo-paginated-pages-stack" style="gap:0;">${pages.map(pg => `<div class="kivo-paginated-page" style="box-shadow:none;">${pg.html}</div>`).join('')}</div>`
        : renderedHtml;

      const prep = await this._preparePdfIframe(paginatedHtml, templateId, resolvedBg);
      iframe = prep.iframe;

      if (overlay && overlay.parentNode) {
        overlay.parentNode.removeChild(overlay);
        overlay = null;
      }

      iframe.contentWindow.focus();
      iframe.contentWindow.print();

    } catch (err) {
      console.error('[KivoApp] Erreur printPdf:', err);
      console.error('[KivoApp] printPdf error:', err);
      this.showToast(this._t('toast_doc_print_error'), "error");
    } finally {
      if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
      setTimeout(() => {
        if (iframe && iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 4000);
    }
  },

  /**
   * Renders / refreshes the Pricing & Subscriptions page
   */
  renderPricingPage: function () {
    // Update user avatar/name from state
    const biz = (this.state && this.state.business) || {};
    const ownerName = biz.owner || 'Mon Compte';
    const nameEl = document.getElementById('pricing-user-name');
    if (nameEl) nameEl.textContent = ownerName;

    const photoEl = document.getElementById('pricing-user-photo');
    const avatarEl = document.getElementById('pricing-user-avatar');
    if (biz.logoUrl && avatarEl) {
      avatarEl.innerHTML = `<img src="${biz.logoUrl}" style="width:100%;height:100%;object-fit:contain;border-radius:50%;" alt="Logo">`;
    } else if (photoEl) {
      // Keep default placeholder photo
    }

    this._initPricingButtonsAndConfig();
  },

  /** Espace de travail résolu côté serveur (propriétaire ou membre). */
  _workspace: null,
  _memberInactive: false,

  /**
   * Interroge /api/team/me pour savoir si l'utilisateur connecté est
   * propriétaire de son espace ou membre d'une équipe Business.
   * En cas de membre actif, KivoDb lit/écrit dans l'espace du propriétaire.
   */
  resolveWorkspaceRole: async function () {
    this._workspace = null;
    this._memberInactive = false;
    this._company = null;
    if (window.KivoDb) window.KivoDb.workspaceOwnerId = null;

    const token = await this._getAuthAccessToken();
    if (!token) return null;

    const prefKey = this._getWorkspacePrefKey();
    let preferred = '';
    try {
      const stored = localStorage.getItem(prefKey);
      if (stored === 'company' || stored === 'personal') preferred = stored;
    } catch (_) {}
    const qs = preferred ? `?workspace=${encodeURIComponent(preferred)}` : '';

    try {
      const res = await fetch(`/api/team/me${qs}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.status === 404 && preferred === 'company') {
        try { localStorage.setItem(prefKey, 'personal'); } catch (_) {}
        return this.resolveWorkspaceRole();
      }
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      if (!data || !data.role) return null;

      if (data.workspace) {
        try { localStorage.setItem(prefKey, data.workspace); } catch (_) {}
      }

      this._workspace = data;
      this._company = data.company || null;

      if (data.role === 'member') {
        this._memberInactive = data.active === false;
        // Membre actif : accès aux données de l'entreprise. Membre inactif
        // (Business expiré) : on ne scope PAS sur le propriétaire, la coupure
        // est donc immédiate sans attendre le passage du cron.
        if (!this._memberInactive && data.ownerId && window.KivoDb) {
          window.KivoDb.workspaceOwnerId = data.ownerId;
        }
      }
      console.log('[KivoApp] Espace de travail :', data.role, data.workspace || '', data.companyName || '');
      return data;
    } catch (err) {
      console.warn('[KivoApp] resolveWorkspaceRole injoignable :', err && err.message);
      return null;
    }
  },

  /**
   * Recharge discrètement les permissions du collaborateur (espace entreprise)
   * et met l'interface à jour si le Directeur a coché/décoché un accès.
   */
  _refreshMemberWorkspace: async function () {
    if (!this.isTeamMember()) return;
    if (!this._workspace || this._workspace.workspace !== 'company') return;
    if (this._memberRefreshInFlight) return;
    this._memberRefreshInFlight = true;
    try {
      const token = await this._getAuthAccessToken();
      if (!token) return;
      const res = await fetch('/api/team/me?workspace=company', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (!data || data.role !== 'member') return;

      const prev = this._workspace || {};
      const prevPerms = JSON.stringify(prev.permissions || null);
      const nextPerms = JSON.stringify(data.permissions || null);
      const prevActive = prev.active !== false;
      const nextActive = data.active !== false;
      if (prevPerms === nextPerms && prevActive === nextActive) return;

      this._workspace = data;
      this._company = data.company || this._company;
      this._memberInactive = !nextActive;
      if (window.KivoDb) {
        window.KivoDb.workspaceOwnerId = (!this._memberInactive && data.ownerId) ? data.ownerId : null;
      }
      this.applyWorkspaceUi();
      this.handleRoute();
    } catch (_) {
      // Réseau indisponible : on conserve les permissions affichées.
    } finally {
      this._memberRefreshInFlight = false;
    }
  },

  /**
   * Bascule entre l'espace personnel et l'espace entreprise.
   * Un rechargement complet est volontaire : il remet les données, les
   * permissions et l'interface dans un état propre, sans risque de mélange.
   */
  switchWorkspace: function (type) {
    const target = type === 'company' ? 'company' : 'personal';
    if (this._workspace && this._workspace.workspace === target) return;

    if (target === 'company' && this._company && this._company.active === false) {
      this.showToast(
        "L'abonnement Business de l'entreprise a expiré. Contactez le propriétaire pour le renouveler.",
        'warning',
        7000
      );
      return;
    }
    if (target === 'company' && !this._company) {
      this.showToast("Aucun espace entreprise n'est associé à ce compte.", 'info');
      return;
    }

    try {
      localStorage.setItem(this._getWorkspacePrefKey(), target);
      localStorage.removeItem('kivo_workspace');
    } catch (_) {}
    window.location.reload();
  },

  /** Met à jour le sélecteur d'espace dans la barre latérale. */
  renderWorkspaceSwitcher: function () {
    const box = document.getElementById('workspace-switcher');
    if (!box) return;
    const company = this._company;
    const hasCompany = !!(company && company.available);
    const hasPersonalSpace = !!(
      !this.isTeamMember()
      || (this._workspace && (this._workspace.personalOnboarded || (this._workspace.personalPlan && this._workspace.personalPlan !== 'gratuit')))
    );
    const show = hasCompany && hasPersonalSpace;
    box.style.display = show ? 'block' : 'none';
    if (!show) return;

    const active = (this._workspace && this._workspace.workspace) || 'personal';
    const companyLabel = (company && company.name) ? company.name : 'Entreprise';
    const personalLabel = 'Mon espace';

    box.innerHTML = `
      <div class="ws-switcher-title">Espace de travail</div>
      <div class="ws-switcher-list">
        <button type="button" onclick="KivoApp.switchWorkspace('personal')" class="ws-switcher-btn ${active === 'personal' ? 'active' : ''}" data-tooltip="${escapeHtml(personalLabel)}" title="${escapeHtml(personalLabel)}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          <span class="ws-switcher-label">${escapeHtml(personalLabel)}</span>
        </button>
        ${hasCompany ? `
        <button type="button" onclick="KivoApp.switchWorkspace('company')" class="ws-switcher-btn ${active === 'company' ? 'active' : ''}" data-tooltip="${escapeHtml(companyLabel)}" title="${escapeHtml(companyLabel)}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/></svg>
          <span class="ws-switcher-label">${escapeHtml(companyLabel)}</span>
        </button>` : ''}
      </div>
    `;
  },

  /** Vrai si l'utilisateur est un membre d'équipe (non propriétaire). */
  isTeamMember: function () {
    return !!(this._workspace && this._workspace.role === 'member');
  },

  _COLLABORATOR_ADMIN_VIEWS: ['settings', 'team', 'pricing', 'integrations', 'subscription-return', 'reminders'],

  /** Retourne les permissions effectives de l'utilisateur courant. */
  getMemberPermissions: function () {
    const defaults = {
      invoices: true,
      quotes: true,
      clients: true,
      analytics: true,
      services: true,
      catalog: false,
      ai: false,
      caisse: false
    };
    if (!this.isTeamMember()) {
      return { invoices: true, quotes: true, clients: true, analytics: true, services: true, catalog: true, ai: true, caisse: true };
    }
    const raw = (this._workspace && this._workspace.permissions) || (this._company && this._company.permissions) || null;
    if (!raw || typeof raw !== 'object') return defaults;
    const out = {};
    Object.keys(defaults).forEach(k => {
      out[k] = raw[k] === undefined ? defaults[k] : raw[k] === true;
    });
    return out;
  },

  /** Vérifie si une vue ou fonctionnalité est autorisée pour le rôle courant. */
  hasPermission: function (key) {
    if (!this.isTeamMember()) return true;
    const k = String(key || '').trim().toLowerCase();
    if (k === 'dashboard' || k === 'support') return true;
    if (['settings', 'team', 'pricing', 'integrations', 'subscription-return', 'reminders', 'billing', 'owner', 'company_settings'].includes(k)) {
      return false;
    }
    const p = this.getMemberPermissions();
    if (k === 'documents' || k === 'document-builder') return !!(p.invoices || p.quotes);
    if (k === 'products-services') return !!p.services;
    if (k === 'caisse') return !!p.caisse;
    if (Object.prototype.hasOwnProperty.call(p, k)) return !!p[k];
    return false;
  },

  /** Construit la barre latérale du Collaborateur uniquement avec ses outils autorisés. */
  _buildCollaboratorSidebarNav: function () {
    const nav = document.getElementById('sidebar-nav');
    if (!nav) return;

    const perms = this.getMemberPermissions();
    const canDocs = !!(perms.invoices || perms.quotes);
    const docsLabel = (perms.invoices && perms.quotes)
      ? 'Facturation'
      : (perms.invoices ? 'Factures' : 'Devis');

    const items = [
      {
        show: true,
        view: 'dashboard',
        label: 'Tableau de bord',
        icon: '<rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" />'
      },
      {
        show: canDocs,
        view: 'documents',
        label: docsLabel,
        icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" />'
      },
      {
        show: !!perms.clients,
        view: 'clients',
        label: 'Clients',
        icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />'
      },
      {
        show: !!perms.services,
        view: 'services',
        label: 'Services / Prestations',
        icon: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><line x1="7" y1="7" x2="7.01" y2="7" />'
      },
      {
        show: !!perms.catalog,
        view: 'catalog',
        label: 'Modèles',
        icon: '<rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="5" rx="1" /><rect x="14" y="14" width="7" height="5" rx="1" />'
      },
      {
        show: !!perms.ai,
        view: 'ai',
        label: 'Création avec IA',
        badge: '<span class="nav-badge-soon" style="margin-left:auto;font-size:0.65rem;font-weight:700;padding:2px 8px;border-radius:9999px;background:#FEF3C7;color:#92400E;border:1px solid rgba(217,119,6,0.25);text-transform:uppercase;letter-spacing:0.03em;">Bientôt</span>',
        icon: '<path d="M12 2a7 7 0 0 1 7 7c0 3.5-2.5 6.5-6 7v2h-2v-2c-3.5-.5-6-3.5-6-7a7 7 0 0 1 7-7z" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />'
      },
      {
        show: !!perms.analytics,
        view: 'analytics',
        label: 'Statistiques',
        icon: '<line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />'
      },
      {
        show: !!perms.caisse,
        view: 'caisse',
        label: 'KIVO Caisse',
        icon: '<path d="M3 3h18v4H3z" /><path d="M4 7h16v14H4z" /><path d="M8 11h8" /><path d="M8 15h4" />'
      },
      {
        show: true,
        view: 'support',
        label: 'Support & Aide',
        icon: '<circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" />'
      }
    ];

    nav.innerHTML = items
      .filter(it => it.show)
      .map(it => `
        <a href="#${it.view}" class="nav-item" data-view="${it.view}" data-tooltip="${escapeHtml(it.label)}" title="${escapeHtml(it.label)}">
          <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">${it.icon}</svg>
          <span class="nav-label">${escapeHtml(it.label)}</span>
          ${it.badge || ''}
        </a>`)
      .join('');
  },

  /**
   * Construit l'interface conditionnelle selon le rôle :
   * le Collaborateur ne reçoit dans son DOM ni Paramètres, ni Équipe, ni Abonnement,
   * ni Intégrations, ni aucun outil non autorisé par le Directeur.
   */
  applyWorkspaceUi: function () {
    const member = this.isTeamMember();
    document.body.classList.toggle('kivo-team-member', member);

    if (member) {
      const perms = this.getMemberPermissions();
      const companyName = (this._workspace && this._workspace.companyName) || 'votre entreprise';
      const roleLabel = (this._workspace && this._workspace.memberRole) === 'directeur' ? 'Directeur' : 'Collaborateur';

      // 1) Reconstruction complète de la barre latérale avec uniquement les outils autorisés
      this._buildCollaboratorSidebarNav();

      // 2) Suppression physique des vues et modales d'administration du DOM
      [
        'view-settings', 'view-team', 'view-pricing', 'view-integrations',
        'kivo-sub-expiry-banner',
        'modal-invite-member', 'modal-member-permissions', 'modal-add-seat',
        'modal-upgrade-prompt', 'modal-subscription-checkout'
      ].forEach(id => {
        const el = document.getElementById(id);
        if (el && el.parentNode) el.parentNode.removeChild(el);
      });

      // 3) Carte utilisateur et header mobile : pas de navigation vers les paramètres
      const userCard = document.querySelector('.sidebar-user-card');
      if (userCard) {
        userCard.removeAttribute('onclick');
        userCard.style.cursor = 'default';
        userCard.setAttribute('title', `${roleLabel} · ${companyName}`);
        userCard.setAttribute('data-tooltip', `${roleLabel} · ${companyName}`);
      }
      const mobileAvatar = document.querySelector('.mobile-user-avatar');
      if (mobileAvatar) {
        mobileAvatar.removeAttribute('onclick');
        mobileAvatar.style.cursor = 'default';
        mobileAvatar.setAttribute('title', `${roleLabel} · ${companyName}`);
      }
      const mobileAddBtn = document.querySelector('.mobile-quick-add-btn');
      if (mobileAddBtn && !(perms.invoices || perms.quotes)) {
        mobileAddBtn.remove();
      }

      // 4) Tableau de bord collaborateur : rôle affiché + raccourcis filtrés par permissions
      const dashSub = document.querySelector('#view-dashboard .kivo-dash-greeting-p');
      if (dashSub) {
        dashSub.textContent = `${roleLabel} · ${companyName}`;
      }
      const invDashBtn = document.querySelector('#view-dashboard .btn-dash-create-primary');
      if (invDashBtn && !perms.invoices) invDashBtn.remove();
      const quoDashBtn = document.querySelector('#view-dashboard .btn-dash-create-secondary');
      if (quoDashBtn && !perms.quotes) quoDashBtn.remove();
      if (!perms.analytics) {
        const kpiGrid = document.querySelector('#view-dashboard .kivo-dash-kpi-grid');
        if (kpiGrid && kpiGrid.parentElement) kpiGrid.parentElement.remove();
        const chartBlock = document.querySelector('#view-dashboard .kivo-dash-chart-block');
        if (chartBlock) chartBlock.remove();
      }
      if (!perms.invoices) {
        const recentBlock = document.querySelector('#view-dashboard .kivo-dash-recent-block');
        if (recentBlock) recentBlock.remove();
      }

      // 5) Documents : filtres & éditeur verrouillés (nom / logo entreprise protégés)
      if (!perms.invoices) {
        ['invoice', 'overdue', 'paid'].forEach(f => {
          const pill = document.querySelector(`#doc-filter-pills [data-filter="${f}"]`);
          if (pill) pill.remove();
        });
      }
      if (!perms.quotes) {
        const qPill = document.querySelector('#doc-filter-pills [data-filter="quote"]');
        if (qPill) qPill.remove();
      }

      ['builder-biz-name', 'builder-biz-address', 'builder-biz-phone', 'builder-biz-email', 'builder-biz-legal'].forEach(id => {
        const input = document.getElementById(id);
        if (input) {
          input.readOnly = true;
          input.style.background = '#F8FAFC';
          input.style.color = '#64748B';
          input.title = "Les informations de l'entreprise sont gérées par le Directeur";
        }
      });
      document.querySelectorAll('#view-document-builder [onclick*="saveAsTemplate"]').forEach(el => el.remove());
      const managePmLink = document.getElementById('builder-manage-pm-link');
      if (managePmLink) managePmLink.remove();

      const builderTypeSelect = document.getElementById('builder-doc-type');
      if (builderTypeSelect) {
        const invOpt = builderTypeSelect.querySelector('option[value="invoice"]');
        const quoOpt = builderTypeSelect.querySelector('option[value="quote"]');
        if (invOpt && !perms.invoices) invOpt.remove();
        if (quoOpt && !perms.quotes) quoOpt.remove();
      }
    }

    this.renderWorkspaceSwitcher();
    this.updateUserBrandingUI();
    if (typeof this.updateSubscriptionExpiryBanner === 'function') {
      this.updateSubscriptionExpiryBanner();
    }
    if (member) this.updatePlanUsageBadge();
  },

  _getAuthAccessToken: async function () {
    const cachedSession = window.KivoAuth && window.KivoAuth.session;
    if (cachedSession && cachedSession.access_token) {
      const expMs = cachedSession.expires_at ? Number(cachedSession.expires_at) * 1000 : 0;
      if (!expMs || (expMs - Date.now() > 30000)) {
        return cachedSession.access_token;
      }
    }
    if (window.KivoDb && window.KivoDb.supabase && window.KivoDb.supabase.auth) {
      try {
        const { data } = await window.KivoDb.supabase.auth.getSession();
        let activeSession = data && data.session;
        if (activeSession && activeSession.expires_at && (Number(activeSession.expires_at) * 1000 - Date.now() <= 30000)) {
          const { data: refData } = await window.KivoDb.supabase.auth.refreshSession();
          activeSession = (refData && refData.session) || null;
        }
        const freshToken = (activeSession && activeSession.access_token) || '';
        if (freshToken && window.KivoAuth) {
          window.KivoAuth.session = activeSession;
        }
        if (!freshToken && window.KivoAuth && window.KivoAuth.user) {
          // L'utilisateur était connecté mais la session a expiré : vraie déconnexion.
          this.handleSessionExpired();
        }
        return freshToken;
      } catch (_) {}
    }
    return '';
  },

  _refreshSasPayConfig: async function () {
    this._saspayEnabled = false;
    this._saspayReason = '';
    try {
      const token = await this._getAuthAccessToken();
      if (!token) {
        this._saspayReason = 'NOT_AUTHENTICATED';
        return false;
      }
      const res = await fetch('/api/payments/config', {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        this._saspayEnabled = !!data.enabled;
        this._saspayReason = data.reason || (data.enabled ? 'OK' : 'UNKNOWN');
        if (!data.enabled) {
          console.warn('[SasPay] Paiement désactivé — motif :', this._saspayReason);
        }
      } else {
        this._saspayReason = `API_ERROR_${res.status}`;
        console.warn('[SasPay] /api/payments/config a répondu', res.status);
      }
    } catch (err) {
      this._saspayReason = 'NETWORK_ERROR';
      console.warn('[SasPay] /api/payments/config injoignable :', err && err.message);
    }
    this._updatePricingActionButtons();
    return this._saspayEnabled;
  },

  _updatePricingActionButtons: function () {
    const planInfo = this.getPlan();
    const currentTier = String((planInfo.planDef && planInfo.planDef.id) || planInfo.name || 'gratuit').toLowerCase();
    const saspayOn = !!this._saspayEnabled;
    const isMember = this.isTeamMember();

    document.querySelectorAll('.pricing-btn[data-tier]').forEach(btn => {
      btn.classList.remove('pricing-btn-current');
      btn.disabled = false;
      btn.style.opacity = '';
      btn.style.cursor = '';
      btn.title = '';
      const tier = btn.getAttribute('data-tier');
      const tLow = (tier || '').toLowerCase();

      // Retirer une éventuelle mention précédente
      const cardBottom = btn.parentElement;
      const oldNote = cardBottom ? cardBottom.querySelector('.pricing-saspay-note') : null;
      if (oldNote) oldNote.remove();

      // Un membre ne peut pas souscrire : le forfait est géré par l'entreprise.
      if (isMember && tLow !== 'gratuit') {
        btn.textContent = 'Géré par votre entreprise';
        btn.disabled = true;
        btn.style.opacity = '0.7';
        btn.style.cursor = 'not-allowed';
        btn.title = 'Seul le propriétaire de l\'entreprise peut gérer l\'abonnement.';
        return;
      }

      // Business actif : le forfait Pro est déjà inclus, on évite une tentative
      // de paiement inutile (la rétrogradation n'est possible qu'à l'échéance).
      if (currentTier === 'business' && tLow === 'pro') {
        btn.textContent = 'Inclus dans Business';
        btn.disabled = true;
        btn.style.opacity = '0.75';
        btn.style.cursor = 'not-allowed';
        btn.title = 'Votre forfait Business couvre déjà toutes les fonctions Pro.';
        return;
      }

      if (tLow === currentTier) {
        if (tLow === 'gratuit') {
          btn.textContent = 'Votre forfait actuel';
          btn.classList.add('pricing-btn-current');
          btn.disabled = true;
          btn.style.opacity = '0.85';
          btn.style.cursor = 'default';
        } else {
          // Même forfait = renouvellement, pas un blocage.
          btn.textContent = 'Renouveler mon forfait';
          btn.classList.add('pricing-btn-current');
          btn.disabled = false;
          btn.style.opacity = '1';
          btn.style.cursor = 'pointer';
        }
      } else if (tLow === 'gratuit') {
        btn.textContent = 'Commencer gratuitement';
      } else if (tLow === 'pro' || tLow === 'business') {
        // Toujours proposer SasPay : plus de repli silencieux vers WhatsApp.
        btn.textContent = 'Payer maintenant';
        // On n'affiche la mention de paiement sécurisé que lorsque le paiement
        // est réellement disponible. Aucun message technique (« en cours de
        // vérification ») n'est montré aux visiteurs.
        if (cardBottom && saspayOn) {
          const note = document.createElement('p');
          note.className = 'pricing-saspay-note';
          note.style.cssText = 'font-size:0.75rem;color:var(--text-secondary,#64748B);text-align:center;margin-top:0.5rem;margin-bottom:0;';
          note.textContent = 'Paiement sécurisé par MTN Mobile Money, Airtel Money ou carte';
          cardBottom.appendChild(note);
        }
      }
    });
  },

  // Highlight current subscription tier button & load SasPay config
  _initPricingButtonsAndConfig: function () {
    this._updatePricingActionButtons();
    this._refreshSasPayConfig();

    // Default monthly toggle
    this.togglePricingBilling(this._currentPricingCycle || 'monthly');
  },

  /**
   * Toggles monthly / annual billing display on the pricing page
   */
  togglePricingBilling: function (billingType) {
    this._currentPricingCycle = (billingType === 'annual') ? 'annual' : 'monthly';
    const monthlyBtn = document.getElementById('toggle-billing-monthly');
    const annualBtn = document.getElementById('toggle-billing-annual');
    const priceValFree = document.getElementById('price-val-free');
    const pricePeriodFree = document.getElementById('price-period-free');
    const priceValPro = document.getElementById('price-val-pro');
    const pricePeriodPro = document.getElementById('price-period-pro');
    const priceConvPro = document.getElementById('price-conv-pro');
    const priceValBiz = document.getElementById('price-val-biz');
    const pricePeriodBiz = document.getElementById('price-period-biz');
    const priceConvBiz = document.getElementById('price-conv-biz');

    if (!monthlyBtn || !annualBtn) return;

    const plansMod = window.KivoPlans;
    const proPlan = plansMod ? plansMod.getPlan('pro') : { pricing: { monthly: 3990, annual: 38280, monthlyEquivalentAnnual: 3190 } };
    const bizPlan = plansMod ? plansMod.getPlan('business') : { pricing: { monthly: 9990, annual: 95880, monthlyEquivalentAnnual: 7990 } };
    const fmt = (n) => Number(n || 0).toLocaleString('fr-FR') + ' FCFA';

    if (billingType === 'monthly') {
      monthlyBtn.classList.add('active');
      annualBtn.classList.remove('active');
      if (priceValFree) priceValFree.textContent = '0 FCFA';
      if (pricePeriodFree) pricePeriodFree.textContent = '/ mois';
      if (priceValPro) priceValPro.textContent = fmt(proPlan.pricing.monthly);
      if (pricePeriodPro) pricePeriodPro.textContent = '/ mois';
      if (priceConvPro) priceConvPro.textContent = '≈ 6 € / mois';
      if (priceValBiz) priceValBiz.textContent = fmt(bizPlan.pricing.monthly);
      if (pricePeriodBiz) pricePeriodBiz.textContent = '/ mois';
      if (priceConvBiz) priceConvBiz.textContent = '5 sièges inclus · +1 500 FCFA/membre sup.';
    } else {
      annualBtn.classList.add('active');
      monthlyBtn.classList.remove('active');
      if (priceValFree) priceValFree.textContent = '0 FCFA';
      if (pricePeriodFree) pricePeriodFree.textContent = '/ an';
      if (priceValPro) priceValPro.textContent = fmt(proPlan.pricing.annual);
      if (pricePeriodPro) pricePeriodPro.textContent = '/ an';
      if (priceConvPro) priceConvPro.textContent = `soit ${fmt(proPlan.pricing.monthlyEquivalentAnnual)} / mois (-20%)`;
      if (priceValBiz) priceValBiz.textContent = fmt(bizPlan.pricing.annual);
      if (pricePeriodBiz) pricePeriodBiz.textContent = '/ an';
      if (priceConvBiz) priceConvBiz.textContent = `soit ${fmt(bizPlan.pricing.monthlyEquivalentAnnual)} / mois (-20%) · +1 500 FCFA/membre sup.`;
    }
  },

  /**
   * Switch subscription tier : lance SasPay si activé, sinon WhatsApp
   */
  switchSubscriptionTier: async function (tier, options = {}) {
    if (this.isTeamMember()) {
      const company = (this._workspace && this._workspace.companyName) || 'votre entreprise';
      this.showToast(`L'abonnement est géré par ${company}. Contactez votre directeur pour modifier le forfait.`, 'info', 7000);
      return false;
    }

    const targetPlan = String(tier || '').toLowerCase().trim();
    const biz = (this.state && this.state.business) || {};
    const currentTier = (biz.subscriptionTier || 'Gratuit').toLowerCase().trim();

    if (targetPlan === 'gratuit' || targetPlan === 'free') {
      if (currentTier === 'pro' || currentTier === 'business') {
        this.downgradeToFreePlan();
      } else {
        this.showToast('Vous utilisez déjà le forfait Gratuit.', 'info');
      }
      return false;
    }

    // Même forfait : on autorise le renouvellement (prolongation de la période).
    const isRenewal = targetPlan === currentTier;

    const rawCycle = options.cycleOverride || this._currentPricingCycle || (biz && biz.subscriptionCycle) || 'monthly';
    const cycle = (rawCycle === 'annual' || rawCycle === 'yearly') ? 'annual' : 'monthly';
    const capPlan = targetPlan === 'business' ? 'Business' : 'Pro';
    const extraSeats = Math.max(0, parseInt((biz && biz.extraSeats) || 0, 10) || 0);

    const token = await this._getAuthAccessToken();
    if (!token) {
      this.showToast('Veuillez vous connecter pour souscrire à un forfait.', 'warning');
      this.navigate('auth');
      return false;
    }

    const btn = document.querySelector(`.pricing-btn[data-tier="${capPlan}"]`);
    const originalText = btn ? btn.textContent : '';

    // Toujours rafraîchir si SasPay n'est pas encore marqué actif (le pays ou la session vient peut-être de changer).
    if (!this._saspayEnabled) {
      await this._refreshSasPayConfig();
    }

    if (!this._saspayEnabled) {
      const disabledMessages = {
        SASPAY_API_KEY_MISSING: 'Le paiement en ligne n\'est pas encore configuré sur le serveur. Contactez le support KIVO.',
        SUPABASE_SERVICE_ROLE_KEY_MISSING: 'Le paiement en ligne n\'est pas encore configuré sur le serveur. Contactez le support KIVO.',
        SASPAY_KEY_INVALID: 'Le paiement en ligne est momentanément indisponible. Contactez le support KIVO.',
        EMAIL_NOT_ALLOWED: 'Le paiement en ligne n\'est pas encore activé pour votre compte. Contactez le support KIVO.',
        COUNTRY_NOT_SUPPORTED: 'Le paiement en ligne n\'est pas disponible dans votre pays. Contactez le support KIVO.'
      };
      const msg = disabledMessages[this._saspayReason] || 'Le paiement en ligne est momentanément indisponible. Réessayez dans un instant.';
      console.error('[SasPay] Paiement indisponible — motif :', this._saspayReason);
      this.showToast(msg, 'error', 8000);
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Paiement indisponible';
        btn.title = msg;
        setTimeout(() => {
          if (btn) { btn.textContent = originalText; btn.title = ''; }
        }, 8000);
      }
      return false;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = isRenewal ? 'Renouvellement…' : 'Préparation du paiement…';
    }

    let isRedirecting = false;
    let errorText = '';
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000);

    try {
      this.showToast(
        (isRenewal && targetPlan === 'business' && extraSeats > 0)
          ? `Renouvellement Business incluant ${extraSeats} siège${extraSeats > 1 ? 's' : ''} supplémentaire${extraSeats > 1 ? 's' : ''}…`
          : 'Préparation de votre session de paiement sécurisée…',
        'info'
      );

      const activePromo = (this._pendingPromoCode && (!this._pendingPromoCode.planId || this._pendingPromoCode.planId === targetPlan))
        ? this._pendingPromoCode.code
        : undefined;

      const res = await fetch('/api/payments/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          planId: targetPlan,
          cycle,
          forceNew: true,
          promoCode: activePromo,
          workspace: (this._workspace && this._workspace.workspace) || 'personal'
        }),
        signal: controller.signal
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        this.handleSessionExpired();
        return false;
      }
      if (!res.ok || !data.checkoutUrl) {
        const msg = data.error || `Impossible de démarrer le paiement (HTTP ${res.status}).`;
        console.error('[SasPay] /api/payments/create a échoué :', res.status, data);
        errorText = msg;
        this.showToast(msg, 'error', 8000);
        return false;
      }

      console.log('[SasPay] Session de paiement créée :', data.checkoutUrl);
      // Le paiement démarre : on n'a plus besoin du forfait choisi avant connexion.
      this._pendingPromoCode = null;
      try {
        localStorage.removeItem('kivo_pending_plan');
        localStorage.removeItem('kivo_pending_cycle');
      } catch (_) {}
      if (btn) btn.textContent = 'Redirection vers le paiement…';
      isRedirecting = true;
      window.location.href = data.checkoutUrl;
      return true;
    } catch (err) {
      const isTimeout = err && err.name === 'AbortError';
      errorText = isTimeout
        ? 'Le serveur de paiement ne répond pas. Réessayez dans un instant.'
        : 'Impossible de joindre le serveur de paiement. Veuillez réessayer.';
      console.error('[SasPay] Erreur appel /api/payments/create :', err);
      this.showToast(errorText, 'error', 8000);
      return false;
    } finally {
      clearTimeout(timeoutId);
      if (btn && !isRedirecting) {
        btn.disabled = false;
        btn.textContent = errorText
          ? (errorText.length > 80 ? errorText.slice(0, 77) + '…' : errorText)
          : originalText;
        if (errorText) {
          btn.title = errorText;
          setTimeout(() => {
            if (btn) {
              btn.disabled = false;
              btn.textContent = originalText;
              btn.title = '';
            }
          }, 8000);
        }
      }
    }
  },

  /**
   * Écran de retour paiement SasPay (#subscription-return)
   */
  renderSubscriptionReturn: async function () {
    const container = document.getElementById('view-subscription-return');
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref') || '';

    // Nettoyer ?ref=... de l'URL
    try {
      if (window.location.search) {
        window.history.replaceState(null, '', window.location.pathname + '#subscription-return');
      }
    } catch (_) {}

    const renderScreen = (title, msg, iconColor, iconSvg, actionHtml) => {
      container.innerHTML = `
        <div style="min-height:80vh;display:flex;align-items:center;justify-content:center;padding:2rem;">
          <div class="card" style="max-width:480px;width:100%;text-align:center;padding:2.5rem 2rem;border-radius:16px;">
            <div style="width:64px;height:64px;border-radius:50%;background:${iconColor};display:flex;align-items:center;justify-content:center;margin:0 auto 1.25rem;">
              ${iconSvg}
            </div>
            <h2 style="font-size:1.35rem;font-weight:700;margin-bottom:0.75rem;color:var(--text-primary);">${escapeHtml(title)}</h2>
            <p style="font-size:0.95rem;color:var(--text-secondary);line-height:1.5;margin-bottom:1.75rem;">${escapeHtml(msg)}</p>
            <div>${actionHtml}</div>
          </div>
        </div>
      `;
    };

    if (!ref) {
      renderScreen(
        'Référence manquante',
        'Aucun paiement à vérifier.',
        '#FEE2E2',
        '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
        `<button class="btn btn-primary" onclick="KivoApp.navigate('pricing')">Retour aux forfaits</button>`
      );
      return;
    }

    renderScreen(
      'Vérification de votre paiement…',
      'Merci de patienter quelques secondes pendant la confirmation de votre paiement.',
      '#EEF2FF',
      '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#4F46E5" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
      ''
    );

    const startTime = Date.now();
    const maxDurationMs = 120000;
    const pollIntervalMs = 4000;

    const runCheck = async () => {
      try {
        const token = await this._getAuthAccessToken();
        const res = await fetch('/api/payments/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ ref })
        });
        const data = await res.json().catch(() => ({}));

        if (data.status === 'SUCCESS') {
          if (typeof this.syncFromSupabase === 'function') {
            await this.syncFromSupabase();
          }

          if (data.kind === 'caisse') {
            renderScreen(
              'KIVO Caisse activée !',
              'Votre abonnement mensuel KIVO Caisse est actif. Vous pouvez encaisser immédiatement sans limite de ventes ni de tickets.',
              '#D1FAE5',
              '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>',
              `<button class="btn btn-primary" onclick="KivoApp.navigate('caisse')">Ouvrir KIVO Caisse</button>`
            );
            return;
          }

          if (data.kind === 'seat') {
            const extra = Number(data.extraSeats || 0);
            const total = 5 + extra;
            renderScreen(
              'Siège supplémentaire ajouté !',
              `Votre forfait Business compte désormais ${total} sièges (5 inclus + ${extra} supplémentaire${extra > 1 ? 's' : ''}).`,
              '#D1FAE5',
              '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>',
              `<button class="btn btn-primary" onclick="KivoApp.navigate('team')">Retour à l'équipe</button>`
            );
            return;
          }

          const rawEnd = data.periodEnd || (this.state && this.state.business && (this.state.business.plan_expires_at || this.state.business.plan_period_end));
          let dateFormatted = '';
          if (rawEnd) {
            const d = new Date(rawEnd);
            if (!isNaN(d.getTime())) {
              const dd = String(d.getDate()).padStart(2, '0');
              const mm = String(d.getMonth() + 1).padStart(2, '0');
              const yyyy = d.getFullYear();
              dateFormatted = `${dd}/${mm}/${yyyy}`;
            }
          }
          const successMsg = dateFormatted
            ? `Votre forfait est actif jusqu'au ${dateFormatted}`
            : 'Votre forfait est désormais actif.';
          renderScreen(
            'Paiement confirmé !',
            successMsg,
            '#D1FAE5',
            '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>',
            `<button class="btn btn-primary" onclick="KivoApp.navigate('dashboard')">Accéder au tableau de bord</button>`
          );
          return;
        }

        if (data.status === 'FAILED') {
          renderScreen(
            'Le paiement n\'a pas abouti',
            'La transaction a été refusée ou annulée. Aucun montant n\'a été débité.',
            '#FEE2E2',
            '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
            `<button class="btn btn-primary" onclick="KivoApp.navigate('pricing')">Réessayer</button>`
          );
          return;
        }
      } catch (_) {}

      if (Date.now() - startTime < maxDurationMs) {
        this._subReturnTimer = setTimeout(runCheck, pollIntervalMs);
      } else {
        renderScreen(
          'Confirmation en attente',
          'Paiement en cours de confirmation, votre forfait s\'activera dans quelques minutes.',
          '#FEF3C7',
          '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
          `<button class="btn btn-primary" onclick="KivoApp._verifyPaymentOnce('${escapeHtml(ref)}')">Vérifier à nouveau</button>`
        );
      }
    };

    if (this._subReturnTimer) clearTimeout(this._subReturnTimer);
    runCheck();
  },

  _verifyPaymentOnce: async function (ref) {
    try {
      const token = await this._getAuthAccessToken();
      const res = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ ref })
      });
      const data = await res.json().catch(() => ({}));
      if (data.status === 'SUCCESS') {
        if (typeof this.syncFromSupabase === 'function') await this.syncFromSupabase();
        if (data.kind === 'seat') {
          this.showToast('Siège supplémentaire ajouté !', 'success');
          this.navigate('team');
          return;
        }
        this.showToast('Votre forfait est désormais actif !', 'success');
        this.navigate('dashboard');
      } else if (data.status === 'FAILED') {
        this.showToast('Le paiement n\'a pas abouti.', 'error');
        this.navigate('pricing');
      } else {
        this.showToast('Paiement toujours en cours de confirmation.', 'info');
      }
    } catch (_) {
      this.showToast('Impossible de vérifier le paiement pour le moment.', 'error');
    }
  },

  /**
   * Redirige tout appel historique de checkout vers le flux unique SasPay.
   */
  openSubscriptionCheckout: function (planId, cycle = 'monthly') {
    const normalizedCycle = (cycle === 'annual' || cycle === 'yearly') ? 'annual' : 'monthly';
    this._currentPricingCycle = normalizedCycle;
    const tier = String(planId || '').toLowerCase().trim() === 'business' ? 'Business' : 'Pro';
    return this.switchSubscriptionTier(tier, { cycleOverride: normalizedCycle });
  },

  /**
   * Annulation de l'abonnement à la fin de la période
   */
  cancelSubscriptionAtPeriodEnd: async function () {
    if (this.isTeamMember()) {
      this.showToast('Seul le propriétaire de l\'entreprise peut résilier l\'abonnement.', 'info');
      return;
    }
    this.confirmAction(
      'Résilier l\'abonnement ?',
      'Êtes-vous sûr de vouloir résilier votre abonnement à la fin de la période en cours ? Vous conserverez vos accès complets jusqu\'à la date d\'échéance.',
      async () => {
        try {
          const token = await this._getAuthAccessToken();
          if (!token) {
            this.showToast('Veuillez vous reconnecter pour gérer votre abonnement.', 'warning');
            return;
          }
          const res = await fetch('/api/subscription', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ action: 'cancel_at_period_end' })
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success) {
            if (!this.state.business) this.state.business = {};
            this.state.business.cancelAtPeriodEnd = true;
            this.state.business.cancel_at_period_end = true;
            this.saveState();
            this.showToast(data.message || 'Résiliation programmée.', 'info');
            this.renderProfilePlanSection();
          } else {
            this.showToast(data.error || 'Erreur lors de la résiliation.', 'error');
          }
        } catch (_) {
          this.showToast('Impossible de joindre le serveur. Réessayez.', 'error');
        }
      },
      'Résilier'
    );
  },

  /**
   * Annule une résiliation programmée : l'abonnement sera renouvelé normalement.
   */
  resumeSubscription: async function () {
    if (this.isTeamMember()) {
      this.showToast('Seul le propriétaire de l\'entreprise peut gérer l\'abonnement.', 'info');
      return;
    }
    try {
      const token = await this._getAuthAccessToken();
      if (!token) {
        this.showToast('Veuillez vous reconnecter pour gérer votre abonnement.', 'warning');
        return;
      }
      const res = await fetch('/api/subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ action: 'resume' })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        if (!this.state.business) this.state.business = {};
        this.state.business.cancelAtPeriodEnd = false;
        this.state.business.cancel_at_period_end = false;
        this.saveState();
        this.showToast(data.message || 'Votre abonnement sera renouvelé normalement.', 'success');
        this.renderProfilePlanSection();
      } else {
        this.showToast(data.error || 'Impossible de reprendre l\'abonnement.', 'error');
      }
    } catch (_) {
      this.showToast('Impossible de joindre le serveur. Réessayez.', 'error');
    }
  },

  /**
   * Met à jour dynamiquement la section Forfait & Abonnement (Paramètres > Forfait)
   */
  renderProfilePlanSection: function () {
    const plan = this.getPlan();
    const biz = (this.state && this.state.business) || {};

    const nameEl = document.getElementById('profile-plan-status-name');
    const descEl = document.getElementById('profile-plan-status-desc');
    const cycleEl = document.getElementById('profile-plan-cycle-info');
    const cancelBtn = document.getElementById('btn-cancel-subscription');
    const docsKpi = document.getElementById('profile-plan-docs-kpi');
    const clientsKpi = document.getElementById('profile-plan-clients-kpi');
    const seatsKpi = document.getElementById('profile-plan-seats-kpi');

    if (nameEl) {
      nameEl.textContent = `Forfait ${plan.planDef ? plan.planDef.name.toUpperCase() : plan.name.toUpperCase()}`;
    }
    if (descEl && plan.planDef) {
      descEl.textContent = plan.planDef.description;
    }

    if (cycleEl) {
      if (plan.isGratuit) {
        cycleEl.textContent = "Formule gratuite permanente.";
      } else {
        const expStr = plan.periodEnd ? new Date(plan.periodEnd).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Période active';
        if (plan.isPastDue) {
          cycleEl.innerHTML = `<span style="color:#DC2626;font-weight:700;">Attention — Paiement en retard, période de grâce (${plan.graceDaysLeft} jour(s) restant(s)).</span>`;
        } else if (plan.cancelAtPeriodEnd) {
          cycleEl.innerHTML = `<span style="color:#D97706;font-weight:600;">Résiliation programmée au ${expStr}.</span>`;
        } else {
          cycleEl.textContent = `Renouvellement le ${expStr}.`;
        }
      }
    }

    if (cancelBtn) {
      const canManage = !this.isTeamMember();
      if (!canManage || plan.isGratuit) {
        cancelBtn.style.display = 'none';
      } else if (plan.cancelAtPeriodEnd) {
        cancelBtn.style.display = 'inline-block';
        cancelBtn.textContent = "Reprendre l'abonnement";
        cancelBtn.onclick = () => this.resumeSubscription();
      } else {
        cancelBtn.style.display = 'inline-block';
        cancelBtn.textContent = "Résilier à la fin de la période";
        cancelBtn.onclick = () => this.cancelSubscriptionAtPeriodEnd();
      }
    }

    if (docsKpi) {
      const docsCount = this.getMonthlyDocsCount();
      docsKpi.textContent = plan.isGratuit ? `${docsCount} / 3` : `${docsCount} (Illimité)`;
    }

    if (clientsKpi) {
      const cliCount = (this.state && this.state.clients) ? this.state.clients.length : 0;
      clientsKpi.textContent = plan.isGratuit ? `${cliCount} / 3` : `${cliCount} (Illimité)`;
    }

    if (seatsKpi) {
      const extraSeats = parseInt(biz.extraSeats || 0, 10);
      seatsKpi.textContent = plan.isBusiness ? `${5 + extraSeats} sièges inclus` : '1 siège inclus';
    }

    // Historique des paiements (subscription_payments)
    const historyEl = document.getElementById('profile-plan-history-list');
    if (historyEl) {
      if (this.isTeamMember()) {
        historyEl.innerHTML = '<div style="padding:1rem;text-align:center;font-size:0.85rem;color:var(--text-muted);">Les paiements et factures de l\'abonnement sont gérés par le propriétaire de l\'entreprise.</div>';
      } else {
        this._loadSubscriptionPaymentHistory(historyEl);
      }
    }
  },

  _loadSubscriptionPaymentHistory: async function (historyEl) {
    try {
      const token = await this._getAuthAccessToken();
      if (!token) return;
      const res = await fetch('/api/subscription', {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) return;
      const data = await res.json();
      const rows = Array.isArray(data.paymentsHistory) ? data.paymentsHistory : [];
      if (rows.length === 0) {
        historyEl.innerHTML = '<div style="padding:1rem;text-align:center;font-size:0.85rem;color:var(--text-muted);">Aucun paiement enregistré.</div>';
        return;
      }
      historyEl.innerHTML = rows.map(p => {
        const dt = p.created_at ? new Date(p.created_at).toLocaleDateString('fr-FR') : '—';
        const planLbl = (p.plan || '').toUpperCase();
        const amt = Number(p.amount || 0).toLocaleString('fr-FR') + ' ' + (p.currency || 'FCFA');
        const st = String(p.status || '').toLowerCase();
        const stLbl = (st === 'succeeded' || st === 'success') ? 'Payé' : (st === 'failed' ? 'Échoué' : 'En attente');
        const stColor = (st === 'succeeded' || st === 'success') ? '#059669' : (st === 'failed' ? '#DC2626' : '#D97706');
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:0.75rem 1rem;border-bottom:1px solid var(--border-color);font-size:0.85rem;">
          <div><strong>${escapeHtml(planLbl)}</strong> <span style="color:var(--text-muted);">· ${escapeHtml(dt)}</span></div>
          <div style="display:flex;align-items:center;gap:0.75rem;">
            <span style="font-weight:600;">${escapeHtml(amt)}</span>
            <span style="color:${stColor};font-weight:600;">${escapeHtml(stLbl)}</span>
          </div>
        </div>`;
      }).join('');
    } catch (_) {}
  },

  /**
   * Adapte le bandeau Notifications du profil selon le forfait (évite de réclamer Business à un abonné Business)
   */
  _updateNotificationsCardForPlan: function (plan) {
    const p = plan || this.getPlan();
    const badge = document.getElementById('profile-notifications-badge');
    const desc = document.getElementById('profile-notifications-desc');
    const banner = document.getElementById('profile-notifications-upsell-banner');
    const upTitle = document.getElementById('profile-notifications-upsell-title');
    const upDesc = document.getElementById('profile-notifications-upsell-desc');
    const upBtn = document.getElementById('profile-notifications-upsell-btn');

    if (p && p.isBusiness) {
      if (badge) badge.textContent = 'Inclus Business · Bientôt disponible';
      if (desc) desc.textContent = 'Alertes automatiques par email et WhatsApp — bientôt activées sur votre forfait Business.';
      if (banner) {
        banner.style.background = '#ECFDF5';
        banner.style.borderColor = '#A7F3D0';
      }
      if (upTitle) {
        upTitle.style.color = '#065F46';
        upTitle.textContent = 'Inclus dans votre forfait Business — Bientôt disponible';
      }
      if (upDesc) {
        upDesc.style.color = '#047857';
        upDesc.textContent = 'Votre abonnement Business inclut déjà ces notifications dès leur lancement prochain, sans surcoût.';
      }
      if (upBtn) upBtn.style.display = 'none';
    } else {
      if (badge) badge.textContent = 'Bientôt disponible';
      if (desc) desc.textContent = 'Alertes d\'envoi et de relance automatique — bientôt disponibles sur KIVO MATIQUE.';
      if (banner) {
        banner.style.background = '#FAF5FF';
        banner.style.borderColor = '#E9D5FF';
      }
      if (upTitle) {
        upTitle.style.color = '#6D28D9';
        upTitle.textContent = 'Bientôt disponible — Inclus avec le forfait Business';
      }
      if (upDesc) {
        upDesc.style.color = '#7E22CE';
        upDesc.textContent = 'Les notifications automatiques par email & WhatsApp sont en cours de finalisation.';
      }
      if (upBtn) upBtn.style.display = this.isTeamMember() ? 'none' : 'inline-block';
    }
  },

  /**
   * Affiche l'alerte J-3 / période de grâce avant le retour au forfait Gratuit
   * avec le choix : payer / renouveler ou repasser à Gratuit sans perte de données.
   */
  updateSubscriptionExpiryBanner: function () {
    const banner = document.getElementById('kivo-sub-expiry-banner');
    if (!banner) return;

    const hiddenViews = ['landing', 'auth', 'onboarding', 'public-doc', 'subscription-return'];
    const isAuth = !!(window.KivoAuth && window.KivoAuth.user);
    if (!isAuth || this.isTeamMember() || hiddenViews.includes(this.activeView)) {
      banner.style.display = 'none';
      return;
    }

    const plan = this.getPlan();
    if (!plan || plan.isGratuit || !plan.periodEnd) {
      banner.style.display = 'none';
      return;
    }

    const endMs = new Date(plan.periodEnd).getTime();
    if (isNaN(endMs)) {
      banner.style.display = 'none';
      return;
    }

    const daysUntilEnd = Math.ceil((endMs - Date.now()) / (24 * 60 * 60 * 1000));
    const inPreExpiry = daysUntilEnd >= 0 && daysUntilEnd <= 3;
    const inGrace = !!(plan.isPastDue || plan.isInGracePeriod);

    if (!inPreExpiry && !inGrace) {
      banner.style.display = 'none';
      return;
    }

    const planName = (plan.planDef && plan.planDef.name) ? plan.planDef.name : (plan.isBusiness ? 'Business' : 'Pro');
    const titleEl = document.getElementById('kivo-sub-expiry-title');
    const descEl = document.getElementById('kivo-sub-expiry-desc');
    const renewBtn = document.getElementById('kivo-sub-expiry-renew-btn');

    if (inGrace) {
      const gDays = Math.max(1, plan.graceDaysLeft || 3);
      if (titleEl) {
        titleEl.textContent = `Derniers jours (${gDays} jour${gDays > 1 ? 's' : ''} restant${gDays > 1 ? 's' : ''}) avant le passage au forfait Gratuit`;
      }
      if (descEl) {
        descEl.textContent = `Votre forfait ${planName} est en période de grâce. Payez maintenant pour le prolonger ou repassez au forfait Gratuit sans perdre aucune donnée (factures, devis, clients conservés).`;
      }
    } else {
      const dLeft = Math.max(0, daysUntilEnd);
      const dayText = dLeft === 0
        ? "aujourd'hui"
        : `dans ${dLeft} jour${dLeft > 1 ? 's' : ''}`;
      if (titleEl) {
        titleEl.textContent = `Votre forfait ${planName} arrive à échéance ${dayText}`;
      }
      if (descEl) {
        descEl.textContent = `Avant le retour automatique au forfait Gratuit, choisissez de renouveler par paiement ou de repasser à Gratuit sans perdre aucune donnée (factures, devis, clients conservés).`;
      }
    }

    if (renewBtn) {
      renewBtn.textContent = `Payer / Renouveler (${planName})`;
    }
    banner.style.display = 'flex';
  },

  renewCurrentPlan: function () {
    const plan = this.getPlan();
    const tier = (plan && plan.isBusiness) ? 'Business' : 'Pro';
    return this.switchSubscriptionTier(tier);
  },

  downgradeToFreePlan: function () {
    if (this.isTeamMember()) {
      this.showToast('Seul le propriétaire de l\'entreprise peut modifier l\'abonnement.', 'info');
      return;
    }
    this.confirmAction(
      'Repasser au forfait Gratuit ?',
      'Votre compte repassera sur le forfait Gratuit sans perdre aucune donnée : toutes vos factures, devis, clients et paramètres restent 100 % conservés.',
      async () => {
        try {
          const token = await this._getAuthAccessToken();
          if (!token) {
            this.showToast('Veuillez vous reconnecter pour modifier votre forfait.', 'warning');
            return;
          }
          const res = await fetch('/api/subscription', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
              action: 'downgrade_to_free',
              workspace: (this._workspace && this._workspace.workspace) || 'personal'
            })
          });
          const data = await res.json().catch(() => ({}));
          if (res.status === 401) {
            this.handleSessionExpired();
            return;
          }
          if (!res.ok || !data.success) {
            this.showToast(data.error || 'Impossible de repasser au forfait Gratuit.', 'error');
            return;
          }

          if (!this.state.business) this.state.business = {};
          this.state.business.subscriptionTier = 'Gratuit';
          this.state.business.subscription_tier = 'gratuit';
          this.state.business.current_plan = 'gratuit';
          this.state.business.subscription_status = 'active';
          this.state.business.plan_expires_at = null;
          this.state.business.plan_period_end = null;
          this.state.business.extraSeats = 0;
          this.state.business.cancelAtPeriodEnd = false;
          this.saveState();

          if (typeof this.syncFromSupabase === 'function') {
            await this.syncFromSupabase().catch(() => {});
          }
          this.updatePlanUsageBadge();
          this.updateSubscriptionExpiryBanner();
          if (typeof this.renderProfilePlanSection === 'function') this.renderProfilePlanSection();
          if (typeof this._updatePricingActionButtons === 'function') this._updatePricingActionButtons();
          if (typeof this.renderTemplateGallery === 'function') this.renderTemplateGallery();

          this.showToast(data.message || 'Vous êtes passé au forfait Gratuit sans perdre aucune donnée.', 'success', 6000);
        } catch (_) {
          this.showToast('Impossible de joindre le serveur. Réessayez.', 'error');
        }
      },
      'Repasser à Gratuit'
    );
  },

  applyPromoCode: async function (inputId, feedbackId) {
    if (this.isTeamMember()) {
      this.showToast('Seul le propriétaire de l\'entreprise peut appliquer un code promo.', 'info');
      return;
    }
    const input = document.getElementById(inputId || 'pricing-promo-input');
    const feedback = document.getElementById(feedbackId || 'pricing-promo-feedback');
    const rawCode = input ? String(input.value || '').trim().toUpperCase() : '';

    const showFeedback = (msg, isError) => {
      if (feedback) {
        feedback.style.display = 'block';
        feedback.style.color = isError ? '#DC2626' : '#059669';
        feedback.style.fontWeight = '600';
        feedback.textContent = msg;
      }
      this.showToast(msg, isError ? 'error' : 'success', 6000);
    };

    if (!rawCode) {
      showFeedback('Veuillez saisir un code promo.', true);
      return;
    }

    const token = await this._getAuthAccessToken();
    if (!token) {
      showFeedback('Veuillez vous connecter pour utiliser un code promo.', true);
      return;
    }

    try {
      const res = await fetch('/api/subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'redeem_promo',
          code: rawCode,
          cycle: this._currentPricingCycle || 'monthly',
          workspace: (this._workspace && this._workspace.workspace) || 'personal'
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        this.handleSessionExpired();
        return;
      }
      if (!res.ok || !data.success) {
        showFeedback(data.error || 'Code promo invalide.', true);
        return;
      }

      if (data.activated) {
        this._pendingPromoCode = null;
        if (!this.state.business) this.state.business = {};
        const dbPlan = data.planId === 'business' ? 'Business' : 'Pro';
        this.state.business.subscriptionTier = dbPlan;
        this.state.business.subscription_tier = dbPlan;
        this.state.business.current_plan = dbPlan;
        this.state.business.subscriptionCycle = data.cycle || 'monthly';
        this.state.business.subscription_status = 'active';
        this.state.business.plan_expires_at = data.periodEnd || null;
        this.state.business.plan_period_end = data.periodEnd || null;
        this.state.business.cancelAtPeriodEnd = false;
        this.saveState();
        if (input) input.value = '';

        if (typeof this.syncFromSupabase === 'function') {
          await this.syncFromSupabase().catch(() => {});
        }
        this.updatePlanUsageBadge();
        this.updateSubscriptionExpiryBanner();
        if (typeof this.renderProfilePlanSection === 'function') this.renderProfilePlanSection();
        if (typeof this._updatePricingActionButtons === 'function') this._updatePricingActionButtons();
        if (typeof this.renderTemplateGallery === 'function') this.renderTemplateGallery();

        showFeedback(data.message || `Forfait ${data.planName} activé avec succès !`, false);
        return;
      }

      if (data.requiresPayment) {
        this._pendingPromoCode = {
          code: data.code,
          discountPercent: data.discountPercent,
          planId: data.planId,
          cycle: data.cycle
        };
        const fmtFinal = Number(data.finalAmount || 0).toLocaleString('fr-FR') + ' FCFA';
        showFeedback(
          `Code ${data.code} appliqué (-${data.discountPercent}%) : ${data.planName} passe à ${fmtFinal}. Cliquez sur « Payer maintenant » pour finaliser.`,
          false
        );
      }
    } catch (_) {
      showFeedback('Impossible de vérifier le code promo pour le moment.', true);
    }
  },

  /**
   * Enterprise / custom support : ouvre la page Support sans afficher d'adresse email
   */
  contactEnterpriseSupport: function () {
    this.openSupportPage('Support KIVO MATIQUE — Question générale (Enterprise)');
  },

  /**
   * Commit 3 — Synchronise le cycle de facturation (mensuel / annuel) sur :
   *  • La section tarifs de la landing page (#landing-pricing)
   *  • La vue tarifs in-app (#view-pricing) via togglePricingBilling
   *  • Le wizard step 11 via wizardSelectBillingCycle
   *  • L'état global this.state.business.billingCycle
   *
   * @param {'monthly'|'yearly'} cycle
   */
  setBillingCycle: function (cycle) {
    const isYearly = cycle === 'yearly';

    // ── 1. État global ─────────────────────────────────────────────────
    if (this.state && this.state.business) {
      this.state.business.billingCycle = cycle;
    }

    // ── 2. Landing page toggle ──────────────────────────────────────────
    const landingBtnM = document.getElementById('landing-toggle-billing-monthly');
    const landingBtnY = document.getElementById('landing-toggle-billing-yearly');
    if (landingBtnM) landingBtnM.classList.toggle('active', !isYearly);
    if (landingBtnY) landingBtnY.classList.toggle('active', isYearly);

    // ── 3. Landing page prix ────────────────────────────────────────────
    const landingPricePro  = document.getElementById('landing-price-pro');
    const landingPeriodPro = document.getElementById('landing-period-pro');
    const landingNotePro   = document.getElementById('landing-note-pro');
    const landingPriceBiz  = document.getElementById('landing-price-biz');
    const landingPeriodBiz = document.getElementById('landing-period-biz');
    const landingNoteBiz   = document.getElementById('landing-note-biz');
    const landingPriceFree  = document.getElementById('landing-price-free');
    const landingPeriodFree = document.getElementById('landing-period-free');

    const plansMod = window.KivoPlans;
    const proP = plansMod ? plansMod.getPlan('pro').pricing : { monthly: 3990, annual: 38280, monthlyEquivalentAnnual: 3190 };
    const bizP = plansMod ? plansMod.getPlan('business').pricing : { monthly: 9990, annual: 95880, monthlyEquivalentAnnual: 7990 };
    const fmt = (n) => Number(n || 0).toLocaleString('fr-FR') + ' FCFA';

    if (isYearly) {
      if (landingPriceFree)  landingPriceFree.textContent  = '0 FCFA';
      if (landingPeriodFree) landingPeriodFree.textContent = '/ an';
      if (landingPricePro)   landingPricePro.textContent   = fmt(proP.annual);
      if (landingPeriodPro)  landingPeriodPro.textContent  = '/ an';
      if (landingNotePro)    landingNotePro.textContent    = `Pour les créateurs, freelances et professionnels actifs (soit ${fmt(proP.monthlyEquivalentAnnual)} / mois · économisez 20 %).`;
      if (landingPriceBiz)   landingPriceBiz.textContent   = fmt(bizP.annual);
      if (landingPeriodBiz)  landingPeriodBiz.textContent  = '/ an';
      if (landingNoteBiz)    landingNoteBiz.textContent    = `Pour les entreprises et équipes (soit ${fmt(bizP.monthlyEquivalentAnnual)} / mois · économisez 20 % · 5 sièges inclus).`;
    } else {
      if (landingPriceFree)  landingPriceFree.textContent  = '0 FCFA';
      if (landingPeriodFree) landingPeriodFree.textContent = '/ mois';
      if (landingPricePro)   landingPricePro.textContent   = fmt(proP.monthly);
      if (landingPeriodPro)  landingPeriodPro.textContent  = '/ mois';
      if (landingNotePro)    landingNotePro.textContent    = `Pour les créateurs, freelances et professionnels actifs (ou ${fmt(proP.annual)} / an soit ${fmt(proP.monthlyEquivalentAnnual)} / mois).`;
      if (landingPriceBiz)   landingPriceBiz.textContent   = fmt(bizP.monthly);
      if (landingPeriodBiz)  landingPeriodBiz.textContent  = '/ mois';
      if (landingNoteBiz)    landingNoteBiz.textContent    = `Pour les entreprises et équipes (ou ${fmt(bizP.annual)} / an soit ${fmt(bizP.monthlyEquivalentAnnual)} / mois · 5 sièges inclus).`;
    }

    // ── 4. In-app pricing view (#view-pricing) ─────────────────────────
    const billingTypeForApp = isYearly ? 'annual' : 'monthly';
    this.togglePricingBilling(billingTypeForApp);

    // ── 5. Wizard step 11 ──────────────────────────────────────────────
    this.wizardSelectBillingCycle(cycle);
  },

  /**
   * Commit 3 — Ouvre WhatsApp avec un message pré-rempli pour demander
   * l'activation d'un plan (Pro ou Business) au cycle courant.
   *
   * @param {'Pro'|'Business'} plan
   */
  /**
   * Bouton d'abonnement de la page d'accueil : TOUS les paiements passent
   * par SasPay — plus aucune redirection WhatsApp pour souscrire.
   * Si le visiteur n'est pas connecté, son choix est mémorisé (clef
   * kivo_pending_plan) puis la page de connexion s'affiche ; le checkout
   * s'ouvre automatiquement juste après l'authentification.
   */
  choosePlanFromLanding: function (plan) {
    const planKey = String(plan || '').toLowerCase() === 'business' ? 'business' : 'pro';
    const cycleKey = this._currentPricingCycle === 'annual' ? 'annual' : 'monthly';
    try {
      localStorage.setItem('kivo_pending_plan', planKey);
      localStorage.setItem('kivo_pending_cycle', cycleKey);
    } catch (_) {}
    this.switchSubscriptionTier(planKey === 'business' ? 'Business' : 'Pro', { cycleOverride: cycleKey });
  },

  /**
   * Ouvre le checkout SasPay pour un forfait choisi depuis la page d'accueil
   * avant connexion. Appelé après la connexion ET après l'onboarding.
   */
  _consumePendingPlanCheckout: function () {
    let plan = '';
    let cycle = 'monthly';
    try {
      plan = localStorage.getItem('kivo_pending_plan') || '';
      cycle = localStorage.getItem('kivo_pending_cycle') || 'monthly';
    } catch (_) {}
    if (!plan) return;
    try {
      localStorage.removeItem('kivo_pending_plan');
      localStorage.removeItem('kivo_pending_cycle');
    } catch (_) {}
    if (!(window.KivoAuth && window.KivoAuth.user)) return;
    if (this.isTeamMember()) return;
    const normalizedCycle = (cycle === 'annual' || cycle === 'yearly') ? 'annual' : 'monthly';
    this._currentPricingCycle = normalizedCycle;
    const self = this;
    // Laisse la navigation (tableau de bord) se terminer avant la redirection SasPay.
    setTimeout(() => {
      try {
        self.switchSubscriptionTier(plan === 'business' ? 'Business' : 'Pro', { cycleOverride: normalizedCycle });
      } catch (_) {}
    }, 700);
  }
};

window.app = window.KivoApp;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.KivoApp.init();
  });
} else {
  window.KivoApp.init();
}

