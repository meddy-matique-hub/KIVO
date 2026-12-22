/**
 * KIVO MATIQUE — Permissions des collaborateurs (Directeur vs Collaborateur)
 *
 * Les fonctions administratives (paramètres de l'entreprise, équipe,
 * invitations, abonnements, facturation, suppression de documents finalisés)
 * sont STRICTEMENT réservées au Directeur et ne peuvent jamais être activées ici.
 */

const ALLOWED_PERMISSION_KEYS = [
  'invoices',
  'quotes',
  'clients',
  'analytics',
  'services',
  'catalog',
  'ai',
  'caisse'
];

const DEFAULT_MEMBER_PERMISSIONS = {
  invoices: true,
  quotes: true,
  clients: true,
  analytics: true,
  services: true,
  catalog: false,
  ai: false,
  caisse: false
};

function normalizeMemberPermissions(raw) {
  const src = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  const out = {};
  for (const key of ALLOWED_PERMISSION_KEYS) {
    if (Object.prototype.hasOwnProperty.call(src, key)) {
      out[key] = !!src[key];
    } else {
      out[key] = DEFAULT_MEMBER_PERMISSIONS[key];
    }
  }
  return out;
}

module.exports = {
  ALLOWED_PERMISSION_KEYS,
  DEFAULT_MEMBER_PERMISSIONS,
  normalizeMemberPermissions
};
