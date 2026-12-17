const projectId = 'b3670700-fd36-4a2f-8156-659bba5077ae'

export default {
  expo: {
    name: '唰数据',
    slug: 'swish',
    version: '1.1.2',
    runtimeVersion: { policy: 'appVersion' },
    updates: {
      url: `https://u.expo.dev/${projectId}`,
      checkAutomatically: 'ON_LOAD',
      fallbackToCacheTimeout: 0,
    },
    orientation: 'portrait',
    icon: './assets/brand/swish.png',
    scheme: 'swish',
    userInterfaceStyle: 'automatic',
    splash: {
      image: './assets/brand/splash.png',
      resizeMode: 'contain',
      backgroundColor: '#000000',
    },
    ios: {
      icon: './assets/brand/Swish.icon',
      supportsTablet: false,
      bundleIdentifier: 'com.taklip.swish',
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      adaptiveIcon: {
        backgroundColor: '#000000',
        foregroundImage: './assets/brand/adaptive.png',
        monochromeImage: './assets/brand/monochrome.png',
      },
      package: 'com.taklip.swish',
    },
    web: {
      bundler: 'metro',
      output: 'static',
      favicon: './assets/brand/favicon.png',
    },
    plugins: [
      'expo-router',
      'expo-web-browser',
      [
        'expo-media-library',
        {
          savePhotosPermission:
            'Swish Insight saves your player performance card image to your photo library.',
          photosPermission:
            'Allow Swish Insight to save performance card images to your photos.',
        },
      ],
      [
        'expo-notifications',
        {
          icon: './assets/brand/notification.png',
          color: '#1d9bf0',
        },
      ],
      '@sentry/react-native',
    ],
    experiments: {
      typedRoutes: true,
    },
    extra: {
      router: {},
      eas: {
        projectId,
      },
      posthogProjectToken: process.env.POSTHOG_PROJECT_TOKEN,
      posthogHost: process.env.POSTHOG_HOST,
    },
    owner: 'askar.alim',
  },
}
