/**
 * Upload Firebase service account key to Expo (FCM V1) using the local EAS login session.
 * Usage: node scripts/upload-fcm-credentials.cjs [path-to-json]
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const PROJECT_DIR = path.join(__dirname, '..');
const KEY_PATH =
  process.argv[2] || path.join(PROJECT_DIR, 'firebase-service-account.json');
const ANDROID_PACKAGE = 'com.worldgist.app';
const PROJECT_NAME = 'worldgist';
const ACCOUNT_NAME = 'versawealthearn';

const easRoot = path.join(
  process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'),
  'npm',
  'node_modules',
  'eas-cli',
  'build',
);

function loadSessionSecret() {
  const statePath = path.join(os.homedir(), '.expo', 'state.json');
  const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  const sessionSecret = state?.auth?.sessionSecret;
  if (!sessionSecret) {
    throw new Error('Not logged into Expo. Run: npx eas-cli login');
  }
  return sessionSecret;
}

async function main() {
  if (!fs.existsSync(KEY_PATH)) {
    throw new Error(`Service account file not found: ${KEY_PATH}`);
  }

  const jsonKey = JSON.parse(fs.readFileSync(KEY_PATH, 'utf8'));
  if (!jsonKey.private_key || !jsonKey.client_email || jsonKey.type !== 'service_account') {
    throw new Error('Invalid Google service account JSON');
  }

  const { createGraphqlClient } = require(path.join(
    easRoot,
    'commandUtils/context/contextUtils/createGraphqlClient',
  ));
  const androidApi = require(path.join(easRoot, 'credentials/android/api/GraphqlClient'));
  const { UserQuery } = require(path.join(easRoot, 'graphql/queries/UserQuery'));

  const sessionSecret = loadSessionSecret();
  const graphqlClient = createGraphqlClient({
    accessToken: process.env.EXPO_TOKEN || null,
    sessionSecret,
  });

  const actor = await UserQuery.currentUserAsync(graphqlClient);
  if (!actor?.accounts?.length) {
    throw new Error('No Expo accounts found for the logged-in user');
  }

  const account =
    actor.accounts.find((item) => item.name === ACCOUNT_NAME) ||
    actor.primaryAccount ||
    actor.accounts[0];

  const appLookup = {
    account,
    projectName: PROJECT_NAME,
    androidApplicationIdentifier: ANDROID_PACKAGE,
  };

  const existing = await androidApi.getAndroidAppCredentialsWithCommonFieldsAsync(
    graphqlClient,
    appLookup,
  );
  if (existing?.googleServiceAccountKeyForFcmV1) {
    console.log(
      `FCM V1 key already assigned for ${ANDROID_PACKAGE} (key id: ${existing.googleServiceAccountKeyForFcmV1.id}).`,
    );
    return;
  }

  const uploaded = await androidApi.createGoogleServiceAccountKeyAsync(
    graphqlClient,
    account,
    jsonKey,
  );
  console.log(`Uploaded Google service account key: ${uploaded.id}`);

  const appCredentials =
    await androidApi.createOrGetExistingAndroidAppCredentialsWithBuildCredentialsAsync(
      graphqlClient,
      appLookup,
    );

  await androidApi.updateAndroidAppCredentialsAsync(graphqlClient, appCredentials, {
    googleServiceAccountKeyForFcmV1Id: uploaded.id,
  });

  console.log(`Assigned FCM V1 key to ${ANDROID_PACKAGE} on @${account.name}/${PROJECT_NAME}`);
}

main().catch((error) => {
  console.error(error?.message || error);
  process.exit(1);
});
