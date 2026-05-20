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

    // 1. Token Azure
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

    // 2. Fetch users from Graph API
    const usersRes = await fetch(
      'https://graph.microsoft.com/v1.0/users?$select=id,displayName,mail,userPrincipalName,jobTitle,department,mobilePhone&$filter=accountEnabled eq true&$top=999',
      { headers: { Authorization: `Bearer ${access_token}` } }
    );

    const usersData = await usersRes.json();

    if (!usersData.value) {
      return Response.json({ error: 'Graph API error', details: usersData }, { status: 500 });
    }

    const azureUsers = usersData.value || [];
    const results = { created: 0, updated: 0, skipped: 0, errors: 0 };
    const now = new Date().toISOString();

    for (const azUser of azureUsers) {
      const email = azUser.mail || azUser.userPrincipalName;

      // Skip accounts without valid email
      if (!email || !email.includes('@')) {
        results.skipped++;
        continue;
      }

      try {
        const existing = await base44.asServiceRole.entities.AzureUser.filter({ azure_id: azUser.id });

        const userData = {
          azure_id: azUser.id,
          full_name: azUser.displayName || email,
          email,
          job_title: azUser.jobTitle || '',
          department: azUser.department || '',
          phone: azUser.mobilePhone || '',
          synced_at: now,
        };

        if (existing && existing.length > 0) {
          await base44.asServiceRole.entities.AzureUser.update(existing[0].id, userData);
          results.updated++;
        } else {
          await base44.asServiceRole.entities.AzureUser.create(userData);
          results.created++;
        }
      } catch (e) {
        console.error(`Error syncing user ${email}:`, e.message);
        results.errors++;
      }
    }

    console.log('Sync AzureUser complete:', JSON.stringify(results));

    return Response.json({
      success: true,
      total_fetched: azureUsers.length,
      results,
    });

  } catch (error) {
    console.error('syncAzureUsersToEntity fatal error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});