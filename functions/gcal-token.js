// Cloudflare Pages Function, served at /gcal-token.
// Google OAuth code exchange + refresh. The client secret is the Pages secret GCAL_CLIENT_SECRET.
const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
};
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

function reply(status, obj) {
  return new Response(obj === null ? '' : JSON.stringify(obj), { status, headers: HEADERS });
}

async function askGoogle(params, failText) {
  const resp = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });
  const data = await resp.json();
  if (!resp.ok) {
    return { fail: reply(resp.status, { error: data.error_description || data.error || failText }) };
  }
  return { data };
}

export function onRequestOptions() {
  return reply(200, null);
}

export async function onRequestPost({ request, env }) {
  const CLIENT_SECRET = env.GCAL_CLIENT_SECRET;
  if (!CLIENT_SECRET) {
    return reply(500, { error: 'GCAL_CLIENT_SECRET not configured in Cloudflare Pages settings' });
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return reply(400, { error: 'Invalid JSON' });
  }
  if (!body || typeof body !== 'object') return reply(400, { error: 'Invalid JSON' });

  // Client ID comes from the frontend request (it's public, not secret)
  const CLIENT_ID = body.client_id || '';

  try {
    if (body.action === 'exchange') {
      const r = await askGoogle({
        code: body.code,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        redirect_uri: body.redirect_uri,
        grant_type: 'authorization_code',
      }, 'Token exchange failed');
      if (r.fail) return r.fail;
      return reply(200, {
        access_token: r.data.access_token,
        refresh_token: r.data.refresh_token,
        expires_in: r.data.expires_in,
        token_type: r.data.token_type,
      });
    }

    if (body.action === 'refresh') {
      const r = await askGoogle({
        refresh_token: body.refresh_token,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        grant_type: 'refresh_token',
      }, 'Token refresh failed');
      if (r.fail) return r.fail;
      return reply(200, {
        access_token: r.data.access_token,
        expires_in: r.data.expires_in,
        token_type: r.data.token_type,
        // Google may issue a new refresh token
        refresh_token: r.data.refresh_token || null,
      });
    }

    return reply(400, { error: 'Invalid action. Use "exchange" or "refresh".' });
  } catch (e) {
    return reply(500, { error: 'Server error: ' + e.message });
  }
}

export function onRequest() {
  return reply(405, { error: 'Method not allowed' });
}
