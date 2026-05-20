import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const tenantId = Deno.env.get('AZURE_TENANT_ID');
    const clientId = Deno.env.get('AZURE_CLIENT_ID');
    const clientSecret = Deno.env.get('AZURE_CLIENT_SECRET');

    if (!tenantId || !clientId || !clientSecret) {
      return Response.json(
        { error: 'Azure credentials missing' },
        { status: 400 }
      );
    }

    const tokenRes = await fetch(
      `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: clientId,
          client_secret: clientSecret,
          scope: 'https://graph.microsoft.com/.default',
        }),
      }
    );

    const data = await tokenRes.json();
    if (!data.access_token) {
      return Response.json(
        { error: 'Token invalide', details: data },
        { status: 401 }
      );
    }

    return Response.json({ token: data.access_token });
  } catch (error) {
    return Response.json(
      { error: error.message },
      { status: 500 }
    );
  }
});