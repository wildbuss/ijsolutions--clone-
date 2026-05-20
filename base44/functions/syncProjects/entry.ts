import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const tenantId     = Deno.env.get('AZURE_TENANT_ID');
    const clientId     = Deno.env.get('AZURE_CLIENT_ID');
    const clientSecret = Deno.env.get('AZURE_CLIENT_SECRET');

    if (!tenantId || !clientId || !clientSecret) {
      return Response.json({ error: 'Azure credentials missing' }, { status: 400 });
    }

    // Token Azure
    const tokenRes = await fetch(
      `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: clientId,
          client_secret: clientSecret,
          scope: 'https://graph.microsoft.com/.default',
        }),
      }
    );

    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) {
      return Response.json({ error: 'Failed to get Azure token', details: tokenData }, { status: 500 });
    }

    const { access_token } = tokenData;

    // Fetch groupes Azure (= projets)
    const groupsRes = await fetch(
      'https://graph.microsoft.com/v1.0/groups?$select=id,displayName,description&$top=100',
      { headers: { Authorization: `Bearer ${access_token}` } }
    );

    const groupsData = await groupsRes.json();
    const groups = groupsData.value || [];

    const results = { created: 0, updated: 0, errors: 0 };

    for (const g of groups) {
      try {
        // Parser le numéro depuis displayName (ex: "20-5829_MTQ...")
        const parts = (g.displayName || '').split('_');
        const numero = parts[0] || g.displayName;
        const nom = parts.slice(1).join('_') || g.displayName;

        const existing = await base44.asServiceRole.entities.Projet.filter({ azure_group_id: g.id });

        const data = {
          azure_group_id: g.id,
          numero,
          nom,
          display_name: g.displayName,
          description: g.description || '',
          statut: 'actif',
        };

        if (existing.length > 0) {
          await base44.asServiceRole.entities.Projet.update(existing[0].id, data);
          results.updated++;
        } else {
          await base44.asServiceRole.entities.Projet.create(data);
          results.created++;
        }
      } catch (e) {
        console.error('Error syncing group:', g.displayName, e.message);
        results.errors++;
      }
    }

    return Response.json({ success: true, results, total: groups.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});