/**
 * Download google-services.json from Firebase using the local service account key.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PROJECT_ID = 'worldgist';
const ANDROID_PACKAGE = 'com.worldgist.app';
const KEY_PATH = path.join(__dirname, '..', 'firebase-service-account.json');
const OUT_PATH = path.join(__dirname, '..', 'google-services.json');

function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getAccessToken(serviceAccount) {
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = base64url(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: 'https://www.googleapis.com/auth/firebase',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  );
  const unsigned = `${header}.${payload}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const signature = signer
    .sign(serviceAccount.private_key)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  const assertion = `${unsigned}.${signature}`;

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!tokenRes.ok) {
    throw new Error(`Token exchange failed: ${tokenRes.status} ${await tokenRes.text()}`);
  }
  const tokenJson = await tokenRes.json();
  return tokenJson.access_token;
}

async function firebaseFetch(token, url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Firebase API ${res.status}: ${text}`);
  }
  return text ? JSON.parse(text) : {};
}

async function waitForOperation(token, operationName) {
  const url = operationName.startsWith('http')
    ? operationName
    : `https://firebase.googleapis.com/v1beta1/${operationName}`;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const operation = await firebaseFetch(token, url);
    if (operation.done) {
      if (operation.error) {
        throw new Error(operation.error.message || 'Firebase operation failed');
      }
      return operation.response;
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error('Timed out waiting for Firebase operation');
}

async function main() {
  if (!fs.existsSync(KEY_PATH)) {
    throw new Error(`Missing ${KEY_PATH}`);
  }
  const serviceAccount = JSON.parse(fs.readFileSync(KEY_PATH, 'utf8'));
  const token = await getAccessToken(serviceAccount);

  const apps = await firebaseFetch(
    token,
    `https://firebase.googleapis.com/v1beta1/projects/${PROJECT_ID}/androidApps`,
  );
  let app = (apps.apps || []).find((item) => item.packageName === ANDROID_PACKAGE);

  if (!app) {
    const created = await firebaseFetch(
      token,
      `https://firebase.googleapis.com/v1beta1/projects/${PROJECT_ID}/androidApps`,
      {
        method: 'POST',
        body: JSON.stringify({ packageName: ANDROID_PACKAGE, displayName: 'Worldgist' }),
      },
    );
    app = created.name?.includes('operations/')
      ? await waitForOperation(token, created.name)
      : created;
    console.log(`Registered Firebase Android app: ${app.name || ANDROID_PACKAGE}`);
  }

  if (!app?.name) {
    const listed = await firebaseFetch(
      token,
      `https://firebase.googleapis.com/v1beta1/projects/${PROJECT_ID}/androidApps`,
    );
    app = (listed.apps || []).find((item) => item.packageName === ANDROID_PACKAGE);
  }
  if (!app?.name) {
    throw new Error(`No Firebase Android app found for ${ANDROID_PACKAGE}`);
  }

  const config = await firebaseFetch(
    token,
    `https://firebase.googleapis.com/v1beta1/${app.name}/config`,
  );
  fs.writeFileSync(OUT_PATH, JSON.stringify(config, null, 2));
  console.log(`Wrote ${OUT_PATH}`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
