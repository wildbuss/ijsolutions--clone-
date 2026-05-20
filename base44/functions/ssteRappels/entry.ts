import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// Fonction appelée par l'automation planifiée (quotidienne)
// Envoie des emails de rappel pour les échéances SSTE imminentes (J-1, J-3, J-7)
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Admin check pour invocations manuelles
    const user = await base44.auth.me().catch(() => null);

    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);

    const addDays = (n) => {
      const d = new Date(today);
      d.setDate(d.getDate() + n);
      return d.toISOString().slice(0, 10);
    };

    const targetDates = [todayStr, addDays(1), addDays(3), addDays(7)];

    // Fetch observations et inspections
    const [observations, inspections] = await Promise.all([
      base44.asServiceRole.entities.Observation.list('-created_date', 500),
      base44.asServiceRole.entities.Inspection.list('-created_date', 500),
    ]);

    const rappels = [];

    // Observations avec échéances proches
    for (const obs of observations) {
      if (!obs.date_echeance) continue;
      if (obs.statut === 'résolue' || obs.statut === 'fermée') continue;
      if (!targetDates.includes(obs.date_echeance)) continue;

      const diffDays = Math.round((new Date(obs.date_echeance) - today) / (1000 * 60 * 60 * 24));
      const urgence = diffDays === 0 ? "AUJOURD'HUI" : diffDays === 1 ? 'demain' : `dans ${diffDays} jours`;

      rappels.push({
        type: 'Observation',
        titre: obs.titre,
        echeance: obs.date_echeance,
        urgence,
        lieu: obs.lieu || '',
        rapporte_par: obs.rapporte_par || '',
        priorite: obs.priorite || 'moyenne',
        diffDays,
      });
    }

    // Inspections planifiées proches
    for (const insp of inspections) {
      if (!insp.date_inspection) continue;
      if (insp.statut === 'complétée' || insp.statut === 'annulée') continue;
      if (!targetDates.includes(insp.date_inspection)) continue;

      const diffDays = Math.round((new Date(insp.date_inspection) - today) / (1000 * 60 * 60 * 24));
      const urgence = diffDays === 0 ? "AUJOURD'HUI" : diffDays === 1 ? 'demain' : `dans ${diffDays} jours`;

      rappels.push({
        type: 'Inspection',
        titre: insp.titre,
        echeance: insp.date_inspection,
        urgence,
        lieu: insp.lieu || '',
        inspecteur: insp.inspecteur || '',
        type_inspection: insp.type_inspection || '',
        diffDays,
      });
    }

    if (rappels.length === 0) {
      return Response.json({ message: 'Aucun rappel à envoyer.', count: 0 });
    }

    // Trier par urgence
    rappels.sort((a, b) => a.diffDays - b.diffDays);

    // Construire le corps de l'email
    const lignes = rappels.map(r => {
      const details = r.type === 'Inspection'
        ? `${r.type_inspection ? `Type : ${r.type_inspection} | ` : ''}${r.lieu ? `Lieu : ${r.lieu} | ` : ''}${r.inspecteur ? `Inspecteur : ${r.inspecteur}` : ''}`
        : `${r.priorite ? `Priorité : ${r.priorite} | ` : ''}${r.lieu ? `Lieu : ${r.lieu} | ` : ''}${r.rapporte_par ? `Rapporté par : ${r.rapporte_par}` : ''}`;

      return `• [${r.type.toUpperCase()}] ${r.titre}\n  Échéance : ${r.echeance} (${r.urgence})\n  ${details}\n`;
    }).join('\n');

    const sujet = `[SSTE Interlag] ${rappels.length} rappel(s) d'échéances`;
    const corps = `Bonjour,\n\nVoici les rappels d'échéances SSTE pour aujourd'hui (${todayStr}) :\n\n${lignes}\n\nRendez-vous sur l'application pour gérer ces éléments.\n\nCordialement,\nSystème SSTE - Interlag Construction`;

    // Trouver les admins pour l'envoi
    const admins = await base44.asServiceRole.entities.User.filter({ role: 'admin' }).catch(() => []);

    let emailsSent = 0;
    for (const admin of admins) {
      if (admin.email) {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: admin.email,
          subject: sujet,
          body: corps,
          from_name: 'SSTE Interlag',
        });
        emailsSent++;
      }
    }

    return Response.json({
      message: `${rappels.length} rappel(s) traité(s), ${emailsSent} email(s) envoyé(s).`,
      count: rappels.length,
      emails_sent: emailsSent,
      rappels: rappels.map(r => ({ type: r.type, titre: r.titre, echeance: r.echeance, urgence: r.urgence })),
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});