const fs = require('fs');

const hasLocalGoogleServices = fs.existsSync('./google-services.json');
const googleServicesFile =
  process.env.GOOGLE_SERVICES_JSON || (hasLocalGoogleServices ? './google-services.json' : undefined);

const backgroundModes = ['audio', 'voip', 'remote-notification'];

/** @type {import('expo/config').ExpoConfig} */
const expo = {
  name: 'worldgist',
  slug: 'worldgist',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'worldgist',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: true,
    bitcode: false,
    bundleIdentifier: 'com.worldgist.app',
    infoPlist: {
      UIBackgroundModes: backgroundModes,
    },
  },
  android: {
    package: 'com.worldgist.app',
    adaptiveIcon: {
      backgroundColor: '#FFFFFF',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
    ...(googleServicesFile ? { googleServicesFile } : {}),
    permissions: [
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.CAMERA',
      'android.permission.RECORD_AUDIO',
      'android.permission.MODIFY_AUDIO_SETTINGS',
      'android.permission.ACCESS_NETWORK_STATE',
      'android.permission.INTERNET',
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.READ_MEDIA_VIDEO',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.WAKE_LOCK',
      'android.permission.BLUETOOTH',
    ],
  },
  web: {
    bundler: 'metro',
    output: 'single',
    favicon: './assets/images/favicon.png',
    name: 'Worldgist',
    shortName: 'Worldgist',
    description:
      'Worldgist is a social network for chat, stories, friends, and video calls. Connect with people, share updates, and belong to communities that matter.',
    themeColor: '#7B4DFF',
    backgroundColor: '#ffffff',
    lang: 'en',
  },
  plugins: [
    [
      'expo-router',
      {
        // Expo 57 asyncRequire tries a sync importAll first; missing split IDs
        // throw "Requiring unknown module" on web and native in development.
        asyncRoutes: false,
      },
    ],
    [
      'expo-location',
      {
        locationAlwaysAndWhenInUsePermission:
          'Allow Worldgist to use your location to find people nearby.',
        locationWhenInUsePermission: 'Allow Worldgist to use your location to find people nearby.',
      },
    ],
    [
      'expo-camera',
      {
        cameraPermission: 'Allow Worldgist to use your camera for photos and video calls.',
        microphonePermission: 'Allow Worldgist to use your microphone for calls and voice notes.',
        recordAudioAndroid: true,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Allow Worldgist to access your photos so you can share media.',
        cameraPermission: 'Allow Worldgist to use your camera to take photos.',
      },
    ],
    'expo-document-picker',
    [
      'expo-audio',
      {
        microphonePermission: 'Allow Worldgist to record voice messages.',
        recordAudioAndroid: true,
      },
    ],
    'expo-video',
    'expo-image',
    'expo-web-browser',
    [
      'expo-splash-screen',
      {
        image: './assets/images/logo.png',
        imageWidth: 220,
        resizeMode: 'contain',
        backgroundColor: '#ffffff',
        dark: {
          backgroundColor: '#ffffff',
        },
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/images/icon.png',
        color: '#7B4DFF',
        sounds: [],
        defaultChannel: 'default',
      },
    ],
    [
      '@config-plugins/react-native-webrtc',
      {
        cameraPermission: 'Allow Worldgist to use your camera for video calls.',
        microphonePermission: 'Allow Worldgist to use your microphone for voice and video calls.',
      },
    ],
    'expo-asset',
    '@cloudflare/react-native-webrtc',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    eas: {
      projectId: '7667d1ed-b4ee-41bf-a1bf-ee364104d925',
    },
    router: {
      asyncRoutes: false,
    },
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL || '',
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '',
  },
  owner: 'versawealthearn',
};

module.exports = { expo };
