/**
 * KIVO MATIQUE — Cron Job (/api/cron/check-subscriptions)
 * Tâche planifiée quotidienne pour la gestion du cycle de vie des abonnements :
 * - Détection des échéances
 * - Application de la période de grâce (3 jours, statut 'past_due')
 * - Rétrogradation au Forfait Gratuit à expiration
 * - Suspension des membres excédentaires en cas de rétrogradation Business -> Gratuit/Pro
 */

const { supabaseFetch, getAuthUserEmail } = require('../_lib/supabase');
const { sendSubscriptionExpiryEmail } = require('../_lib/mailer');
const plansConfig = require('../../js/plans.config');

module.exports = async function handler(req, res) {
  // Sécurisation optionnelle par CRON_SECRET (Vercel Cron Header)
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = req.headers['authorization'];
    if (authHeader !== `Bearer ${cronSecret}`) {
      return res.status(401).json({ error: 'Non autorisé' });
    }
  } else {
    const ua = String(req.headers['user-agent'] || '');
    const fromVercelCron = !!req.headers['x-vercel-cron'] || /vercel-cron/i.test(ua);
    if (!fromVercelCron) {
      // Sans CRON_SECRET configuré, on refuse tout appel qui ne vient pas du
      // planificateur Vercel. Ce n'est pas une protection cryptographique :
      // configurez CRON_SECRET pour la vraie.
      return res.status(401).json({ error: 'Non autorisé' });
    }
  }

  const now = new Date();
  console.log(`[Cron check-subscriptions] Exécution au ${now.toISOString()}`);

  let updatedCount = 0;
  let suspendedMembersCount = 0;
  let notifiedCount = 0;
  const appUrl = (process.env.APP_URL || 'https://kivo-68rg.vercel.app').replace(/\/+$/, '');

  try {
    // 1. Récupérer tous les business_settings (le plan peut être stocké
    //    « Pro »/« Business » ou en minuscules selon l'historique).
    //    select=* : toutes les colonnes ne sont pas présentes sur toutes les
    //    bases (ex. subscription_tier) et une colonne absente faisait échouer
    //    toute la requête (400) -> 0 compte traité.
    const resSettings = await supabaseFetch(
      `/business_settings?select=*`
    );

    const allAccounts = (resSettings.status === 200 && Array.isArray(resSettings.data)) ? resSettings.data : [];
    const accounts = allAccounts.filter(acc =>
      plansConfig.normalizePlanId(acc.current_plan || acc.subscription_tier) !== 'gratuit'
    );

    for (const acc of accounts) {
      const planId = plansConfig.normalizePlanId(acc.current_plan || acc.subscription_tier);
      const rawPeriodEnd = acc.plan_expires_at || acc.plan_period_end;
      const evaluation = plansConfig.evaluateSubscriptionStatus({
        plan: planId,
        period_end: rawPeriodEnd,
        status: acc.subscription_status
      });

      // Cas 0 : Rappel par e-mail à J-3 avant expiration ou à l'entrée en période de grâce (3 jours avant bascule Gratuit)
      if (!evaluation.isExpired && rawPeriodEnd) {
        const endDate = new Date(rawPeriodEnd);
        if (!isNaN(endDate.getTime())) {
          const msUntilEnd = endDate.getTime() - now.getTime();
          const daysUntilEnd = Math.ceil(msUntilEnd / (24 * 60 * 60 * 1000));
          const inPreExpiryWindow = daysUntilEnd >= 0 && daysUntilEnd <= 3;
          const inGraceWindow = !!evaluation.isPastDue;
          const noticePhase = inGraceWindow ? 'grace' : (inPreExpiryWindow ? 'j3' : null);

          if (noticePhase) {
            const fourDaysAgoIso = new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000).toISOString();
            let alreadyNotified = false;
            try {
              const actRes = await supabaseFetch(
                `/activities?user_id=eq.${encodeURIComponent(acc.user_id)}&type=eq.subscription_expiry_notice&created_at=gte.${encodeURIComponent(fourDaysAgoIso)}&select=id,details&limit=10`
              );
              if (actRes.status === 200 && Array.isArray(actRes.data)) {
                alreadyNotified = actRes.data.some(row =>
                  row && row.details && row.details.phase === noticePhase && row.details.periodEnd === rawPeriodEnd
                );
              }
            } catch (_) {}

            if (!alreadyNotified) {
              const recipientEmail = (await getAuthUserEmail(acc.user_id)) || acc.email || null;
              if (recipientEmail) {
                const planDef = plansConfig.getPlan(planId);
                const endLabel = endDate.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
                const daysLeft = inGraceWindow ? Math.max(1, evaluation.graceDaysLeft || 3) : Math.max(0, daysUntilEnd);
                const mailRes = await sendSubscriptionExpiryEmail({
                  to: recipientEmail,
                  ownerName: acc.owner || '',
                  companyName: acc.company_name || '',
                  planName: planDef ? planDef.name : planId,
                  daysLeft,
                  isGracePeriod: inGraceWindow,
                  periodEndLabel: endLabel,
                  renewUrl: `${appUrl}/#pricing`,
                  freeUrl: `${appUrl}/#settings/forfait`,
                  logoUrl: `${appUrl}/logo-kivo-email.png`
                });
                if (mailRes && mailRes.sent) {
                  notifiedCount++;
                  await supabaseFetch('/activities', {
                    method: 'POST',
                    body: {
                      user_id: acc.user_id,
                      type: 'subscription_expiry_notice',
                      icon: 'bell',
                      title: `Rappel abonnement ${planDef ? planDef.name : planId} (${daysLeft}j)`,
                      details: { phase: noticePhase, periodEnd: rawPeriodEnd, planId, email: recipientEmail }
                    }
                  }).catch(() => {});
                }
              }
            }
          }
        }
      }

      // Cas 1 : Dans la période de grâce (statut 'past_due')
      if (evaluation.isPastDue && acc.subscription_status !== 'past_due') {
        await supabaseFetch(`/business_settings?id=eq.${acc.id}`, {
          method: 'PATCH',
          body: {
            subscription_status: 'past_due',
            updated_at: now.toISOString()
          }
        });
        updatedCount++;
      }

      // Cas 2 : Période de grâce terminée -> Expiré -> Rétrogradation en 'gratuit'
      if (evaluation.isExpired) {
        // Toutes les bases n'ont pas les mêmes colonnes : on retente avec un
        // jeu de plus en plus minimal pour que la rétrogradation soit écrite
        // même si subscription_status ou extra_seats manque.
        const downgradePayloads = [
          {
            current_plan: 'gratuit',
            subscription_status: 'expired',
            // Les sièges supplémentaires sont liés au forfait Business :
            // ils expirent avec lui (ils seront refacturés à la réactivation).
            extra_seats: 0,
            updated_at: now.toISOString()
          },
          { current_plan: 'gratuit', extra_seats: 0, updated_at: now.toISOString() },
          { current_plan: 'gratuit', subscription_status: 'expired', updated_at: now.toISOString() },
          { current_plan: 'gratuit' }
        ];

        let downgraded = false;
        for (const payload of downgradePayloads) {
          const patchRes = await supabaseFetch(`/business_settings?id=eq.${acc.id}`, {
            method: 'PATCH',
            body: payload
          });
          if (patchRes.status >= 200 && patchRes.status < 300) {
            downgraded = true;
            break;
          }
          console.warn('[Cron] Rétrogradation refusée, essai minimal:', patchRes.status);
        }
        if (downgraded) updatedCount++;

        // Si l'ancien plan était Business et qu'il y a des membres d'équipe :
        // SUSPENDRE les membres (sans les supprimer)
        if (planId === 'business') {
          const memRes = await supabaseFetch(
            `/team_members?user_id=eq.${encodeURIComponent(acc.user_id)}&status=neq.suspended`
          );
          if (memRes.status === 200 && Array.isArray(memRes.data) && memRes.data.length > 0) {
            for (const m of memRes.data) {
              await supabaseFetch(`/team_members?id=eq.${m.id}`, {
                method: 'PATCH',
                body: {
                  status: 'suspended',
                  updated_at: now.toISOString()
                }
              });
              suspendedMembersCount++;
            }
          }
        }
      }
    }

    return res.status(200).json({
      success: true,
      processed: accounts.length,
      updated: updatedCount,
      suspendedMembers: suspendedMembersCount,
      notified: notifiedCount,
      timestamp: now.toISOString()
    });
  } catch (err) {
    console.error('[Cron check-subscriptions Error]:', err);
    return res.status(500).json({ error: 'Cron execution failed' });
  }
};

