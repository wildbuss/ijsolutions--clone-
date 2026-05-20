import { PublicClientApplication } from "@azure/msal-browser";
import { base44 } from "@/api/base44Client";

const msalConfig = {
  auth: {
    clientId: import.meta.env.VITE_AZURE_CLIENT_ID,
    authority: `https://login.microsoftonline.com/${import.meta.env.VITE_AZURE_TENANT_ID}`,
    redirectUri: window.location.origin,
    postLogoutRedirectUri: window.location.origin,
    navigateToLoginRequestUrl: false,
  },
  cache: {
    cacheLocation: "localStorage",
    storeAuthStateInCookie: true,
  },
  system: {
    allowNativeBroker: false,
    loggerOptions: {
      logLevel: 3,
      loggerCallback: (level, message) => console.log("[MSAL]", message),
    },
  },
};

let msalInstance = null;
let initialized = false;

const GRAPH_SCOPES = [
  "User.Read",
  "User.ReadBasic.All",
  "GroupMember.Read.All",
];

export const initMsal = async () => {
  if (initialized) return msalInstance;

  msalInstance = new PublicClientApplication(msalConfig);
  await msalInstance.initialize();
  await msalInstance.handleRedirectPromise();

  initialized = true;
  return msalInstance;
};

export const signInAzure = async () => {
  const msal = await initMsal();

  try {
    const accounts = msal.getAllAccounts();
    if (accounts.length > 0) {
      const silent = await msal.acquireTokenSilent({
        scopes: GRAPH_SCOPES,
        account: accounts[0],
      });
      return { account: accounts[0], token: silent.accessToken };
    }
  } catch (e) {
    console.log("Silent failed, trying popup...", e);
  }

  const result = await msal.loginPopup({
    scopes: GRAPH_SCOPES,
    prompt: "select_account",
  });

  return { account: result.account, token: result.accessToken };
};

export const getGraphToken = async () => {
  const msal = await initMsal();
  const accounts = msal.getAllAccounts();

  if (accounts.length === 0) {
    throw new Error("Non connecté à Azure AD");
  }

  try {
    const result = await msal.acquireTokenSilent({
      scopes: GRAPH_SCOPES,
      account: accounts[0],
    });
    return result.accessToken;
  } catch (e) {
    const result = await msal.acquireTokenPopup({
      scopes: GRAPH_SCOPES,
      account: accounts[0],
    });
    return result.accessToken;
  }
};

export const signOutAzure = async () => {
  const msal = await initMsal();
  const accounts = msal.getAllAccounts();
  if (accounts.length > 0) {
    await msal.logoutPopup({ account: accounts[0] });
  }
};

export const checkAzureConnection = async () => {
  const msal = await initMsal();
  const accounts = msal.getAllAccounts();
  return accounts.length > 0 ? accounts[0] : null;
};

export const fetchAzureUsers = async () => {
  const token = await getGraphToken();

  const response = await fetch(
    "https://graph.microsoft.com/v1.0/users" +
      "?$select=id,displayName,mail,userPrincipalName,jobTitle,department,mobilePhone" +
      "&$top=999" +
      "&$filter=accountEnabled eq true",
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  if (!response.ok) {
    const err = await response.json();
    console.error("Graph API error:", err);
    throw new Error(err.error?.message || "Erreur Graph API");
  }

  const data = await response.json();
  return data.value || [];
};

export const fetchAzureGroups = async () => {
  const token = await getGraphToken();

  const response = await fetch(
    "https://graph.microsoft.com/v1.0/groups" +
      "?$select=id,displayName,description" +
      "&$top=999",
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  const data = await response.json();
  return data.value || [];
};

export const fetchGroupMembers = async (groupId) => {
  const token = await getGraphToken();

  const response = await fetch(
    `https://graph.microsoft.com/v1.0/groups/${groupId}/members/microsoft.graph.user` +
      `?$select=id,displayName,mail,userPrincipalName,jobTitle`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  const data = await response.json();
  return data.value || [];
};

export const syncAzureUsersToBase44 = async () => {
  const azureUsers = await fetchAzureUsers();
  const results = { created: 0, updated: 0, errors: 0 };

  for (const azUser of azureUsers) {
    const email = azUser.mail || azUser.userPrincipalName;
    if (!email) continue;

    try {
      const existing = await base44.entities.User.filter({ email });

      const userData = {
        email,
        full_name: azUser.displayName || "",
        azure_id: azUser.id,
        job_title: azUser.jobTitle || "",
        department: azUser.department || "",
        phone: azUser.mobilePhone || "",
      };

      if (existing.length > 0) {
        await base44.entities.User.update(existing[0].id, userData);
        results.updated++;
      } else {
        await base44.entities.User.create({ ...userData, role: "user" });
        results.created++;
      }
    } catch (e) {
      console.error(`Erreur sync ${email}:`, e);
      results.errors++;
    }
  }

  return results;
};