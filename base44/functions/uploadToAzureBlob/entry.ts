import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { base64Data, filename, contentType = 'application/pdf', folder = 'pdfs' } = body;

    if (!base64Data || !filename) {
      return Response.json({ error: 'Missing base64Data or filename' }, { status: 400 });
    }

    const connectionString = Deno.env.get('AZURE_STORAGE_CONNECTION_STRING');
    const containerName = Deno.env.get('AZURE_STORAGE_CONTAINER_NAME');

    if (!connectionString || !containerName) {
      return Response.json({ error: 'Azure Storage credentials missing' }, { status: 400 });
    }

    // Parse connection string
    const accountNameMatch = connectionString.match(/AccountName=([^;]+)/);
    const accountKeyMatch = connectionString.match(/AccountKey=([^;]+)/);

    if (!accountNameMatch || !accountKeyMatch) {
      return Response.json({ error: 'Invalid connection string format' }, { status: 400 });
    }

    const accountName = accountNameMatch[1];
    const accountKey = accountKeyMatch[1];

    // Decode base64 to binary
    const binaryString = atob(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const blobPath = `${folder}/${filename}`;
    const blobUrl = `https://${accountName}.blob.core.windows.net/${containerName}/${blobPath}`;
    const contentLength = bytes.length.toString();

    // RFC 1123 date
    const now = new Date().toUTCString();

    // Azure Blob Storage SharedKey — string to sign (REST API 2020-10-02)
    // https://docs.microsoft.com/en-us/rest/api/storageservices/authorize-with-shared-key
    const stringToSign = [
      'PUT',          // HTTP Verb
      '',             // Content-Encoding
      '',             // Content-Language
      contentLength,  // Content-Length
      '',             // Content-MD5
      contentType,    // Content-Type
      '',             // Date (empty when x-ms-date used)
      '',             // If-Modified-Since
      '',             // If-Match
      '',             // If-None-Match
      '',             // If-Unmodified-Since
      '',             // Range
      // Canonicalized headers
      `x-ms-blob-type:BlockBlob\nx-ms-date:${now}\nx-ms-version:2020-10-02`,
      // Canonicalized resource
      `/${accountName}/${containerName}/${blobPath}`,
    ].join('\n');

    // HMAC-SHA256 sign
    const keyBytes = Uint8Array.from(atob(accountKey), c => c.charCodeAt(0));
    const cryptoKey = await crypto.subtle.importKey(
      'raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    );
    const signatureBytes = await crypto.subtle.sign(
      'HMAC', cryptoKey, new TextEncoder().encode(stringToSign)
    );
    const signature = btoa(String.fromCharCode(...new Uint8Array(signatureBytes)));

    const uploadRes = await fetch(blobUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        'Content-Length': contentLength,
        'x-ms-blob-type': 'BlockBlob',
        'x-ms-date': now,
        'x-ms-version': '2020-10-02',
        'Authorization': `SharedKey ${accountName}:${signature}`,
      },
      body: bytes,
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      console.error('Azure upload error:', errText);
      return Response.json({ error: 'Upload failed', details: errText }, { status: 500 });
    }

    return Response.json({ success: true, url: blobUrl });
  } catch (error) {
    console.error('uploadToAzureBlob error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});