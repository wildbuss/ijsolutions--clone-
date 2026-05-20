import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json(
        { error: 'Forbidden: Admin access required' },
        { status: 403 }
      );
    }

    const tenantId = Deno.env.get('AZURE_TENANT_ID');
    const clientId = Deno.env.get('AZURE_CLIENT_ID');
    const clientSecret = Deno.env.get('AZURE_CLIENT_SECRET');

    if (!tenantId || !clientId || !clientSecret) {
      return Response.json(
        { error: 'Azure credentials missing', tenantId: !!tenantId, clientId: !!clientId, clientSecret: !!clientSecret },
        { status: 400 }
      );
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
    console.log('Token status:', tokenRes.status, 'has_token:', !!tokenData.access_token, 'error:', tokenData.error || 'none');

    if (!tokenData.access_token) {
      return Response.json(
        { error: 'Token invalide', details: tokenData },
        { status: 401 }
      );
    }

    // 2. Fetch users Graph API
    const usersUrl = 'https://graph.microsoft.com/v1.0/users' +
      '?$select=id,displayName,mail,userPrincipalName,jobTitle,department,mobilePhone' +
      '&$filter=accountEnabled eq true' +
      '&$top=999';

    const usersRes = await fetch(usersUrl, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });

    const usersData = await usersRes.json();
    console.log('Graph API status:', usersRes.status, 'users count:', usersData.value?.length ?? 0);

    if (usersRes.status !== 200) {
      return Response.json(
        { error: 'Graph API error', details: usersData },
        { status: 500 }
      );
    }

    const azureUsers = usersData.value || [];
    console.log('First user sample:', azureUsers[0] ? JSON.stringify({ name: azureUsers[0].displayName, mail: azureUsers[0].mail, upn: azureUsers[0].userPrincipalName }) : 'none');

    const results = { created: 0, updated: 0, errors: 0, skipped: 0 };

    for (const azUser of azureUsers) {
      const email = azUser.mail || azUser.userPrincipalName;

      // Ignorer comptes sans email valide ou comptes techniques
      if (!email || !email.includes('@')) {
        results.skipped++;
        continue;
      }

      try {
        const existing = await base44.asServiceRole.entities.User.filter({ email });

        const userData = {
          email,
          full_name: azUser.displayName || email,
          azure_id: azUser.id,
          job_title: azUser.jobTitle || '',
          department: azUser.department || '',
          phone: azUser.mobilePhone || '',
        };

        if (existing && existing.length > 0) {
          await base44.asServiceRole.entities.User.update(existing[0].id, userData);
          results.updated++;
        } else {
          await base44.asServiceRole.entities.User.create({ ...userData, role: 'user' });
          results.created++;
        }
      } catch (e) {
        console.error(`Error syncing ${email}:`, e.message);
        results.errors++;
      }
    }

    console.log('Sync complete:', JSON.stringify(results));

    return Response.json({
      success: true,
      total_fetched: azureUsers.length,
      results
    });

  } catch (error) {
    console.error('syncAzureUsers fatal error:', error.message);
    return Response.json(
      { error: error.message },
      { status: 500 }
    );
  }
});