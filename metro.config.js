const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const { resolve } = require('metro-resolver');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Latest @supabase/supabase-js breaks under Metro package-exports (Expo SDK 54).
config.resolver.unstable_enablePackageExports = false;
config.resolver.unstable_conditionNames = ['browser', 'require', 'react-native'];
config.transformer.asyncRequireModulePath = path.resolve(__dirname, 'metro-async-require.js');

config.resolver.extraNodeModules = {
  ...(config.resolver.extraNodeModules ?? {}),
  'react-native-svg': path.resolve(__dirname, 'node_modules/react-native-svg'),
};

// FlashList 2's dist uses relative `./components/CompatView` requires. Metro on
// Windows often fails to resolve those when package-exports are disabled.
const flashListComponents = path.resolve(
  __dirname,
  'node_modules/@shopify/flash-list/dist/recyclerview/components',
);

const defaultResolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // One native WebRTC binary: Cloudflare fork. Keep JS imports working if any
  // code still asks for react-native-webrtc.
  if (moduleName === 'react-native-webrtc') {
    return resolve(context, '@cloudflare/react-native-webrtc', platform);
  }
  // Package-exports are disabled; map Vercel Analytics subpaths explicitly.
  if (moduleName === '@vercel/analytics/react') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(__dirname, 'node_modules/@vercel/analytics/dist/react/index.js'),
    };
  }
  if (moduleName === '@vercel/analytics') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(__dirname, 'node_modules/@vercel/analytics/dist/index.js'),
    };
  }
  const origin = context.originModulePath.replace(/\\/g, '/');
  if (origin.includes('/@shopify/flash-list/') && moduleName.startsWith('./components/')) {
    return {
      type: 'sourceFile',
      filePath: path.join(flashListComponents, `${moduleName.slice('./components/'.length)}.js`),
    };
  }
  if (typeof defaultResolveRequest === 'function') {
    return defaultResolveRequest(context, moduleName, platform);
  }
  return resolve(context, moduleName, platform);
};

module.exports = config;
