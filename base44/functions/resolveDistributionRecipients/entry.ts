import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

async function getAzureToken() {
  const tenantId = Deno.env.get('AZURE_TENANT_ID');
  const clientId = Deno.env.get('AZURE_CLIENT_ID');
  const clientSecret = Deno.env.get('AZURE_CLIENT_SECRET');

  const res = await fetch(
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
  const data = await res.json();
  if (!data.access_token) throw new Error('Azure token error: ' + JSON.stringify(data));
  return data.access_token;
}

async function fetchAzureUser(userId, token) {
  const res = await fetch(
    `https://graph.microsoft.com/v1.0/users/${userId}?$select=id,givenName,surname,mail,userPrincipalName,jobTitle`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const data = await res.json();
  if (!data.id) return null;
  return {
    id: data.id,
    name: `${data.givenName || ''} ${data.surname || ''}`.trim(),
    email: data.mail || data.userPrincipalName,
    jobTitle: data.jobTitle || '',
  };
}

async function fetchAzureGroupMembers(groupId, token) {
  let members = [];
  let url = `https://graph.microsoft.com/v1.0/groups/${groupId}/members?$select=id,givenName,surname,mail,userPrincipalName,jobTitle`;
  while (url) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    members = [...members, ...(data.value || [])];
    url = data['@odata.nextLink'] || null;
  }
  return members.map(m => ({
    id: m.id,
    name: `${m.givenName || ''} ${m.surname || ''}`.trim(),
    email: m.mail || m.userPrincipalName,
    jobTitle: m.jobTitle || '',
  }));
}

async function fetchAzureGroupInfo(groupId, token) {
  const res = await fetch(
    `https://graph.microsoft.com/v1.0/groups/${groupId}?$select=id,displayName,description`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return await res.json();
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const distribution_users = body.distribution_users || [];
    const distribution_groupes = body.distribution_groupes || [];

    const token = await getAzureToken();
    const allRecipients = new Map(); // email.toLowerCase() → recipient obj
    const warnings = [];

    // 1. Resolve direct users
    for (const userId of distribution_users) {
      // If it looks like an email, use it directly
      if (userId.includes('@')) {
        allRecipients.set(userId.toLowerCase(), {
          id: userId,
          name: userId,
          email: userId,
          source: 'direct',
        });
        continue;
      }
      try {
        const azUser = await fetchAzureUser(userId, token);
        if (azUser?.email) {
          allRecipients.set(azUser.email.toLowerCase(), { ...azUser, source: 'direct' });
        }
      } catch (err) {
        warnings.push(`User ${userId} could not be resolved: ${err.message}`);
      }
    }

    // 2. Resolve group members
    for (const groupId of distribution_groupes) {
      try {
        const [members, groupInfo] = await Promise.all([
          fetchAzureGroupMembers(groupId, token),
          fetchAzureGroupInfo(groupId, token),
        ]);
        const groupName = groupInfo.displayName || groupId;
        for (const member of members) {
          if (!member.email) continue;
          const emailKey = member.email.toLowerCase();
          if (!allRecipients.has(emailKey)) {
            allRecipients.set(emailKey, { ...member, source: `group:${groupName}` });
          }
          // else skip — deduplication
        }
      } catch (err) {
        warnings.push(`Group ${groupId} could not be resolved: ${err.message}`);
      }
    }

    const recipients = Array.from(allRecipients.values());

    return Response.json({
      success: true,
      recipients,
      total: recipients.length,
      duplicates_removed: distribution_users.length + distribution_groupes.length - recipients.length,
      from_direct: distribution_users.length,
      from_groups: distribution_groupes.length,
      ...(warnings.length ? { warnings } : {}),
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});