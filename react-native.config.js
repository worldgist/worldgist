/**
 * Stock react-native-webrtc and @cloudflare/react-native-webrtc both export
 * WebRTCModulePackage — Android PackageList cannot import both. Calls use the
 * Cloudflare WebRTC fork for native audio/video.
 */
module.exports = {
  dependencies: {
    'react-native-webrtc': {
      platforms: {
        android: null,
        ios: null,
      },
    },
  },
};
