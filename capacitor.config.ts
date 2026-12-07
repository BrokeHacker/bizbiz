import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'fr.alexgirerd.bzzbzz',
  appName: "Patrick's Gang",
  webDir: 'dist',
  backgroundColor: '#0b0d1a',
  ios: { contentInset: 'never', backgroundColor: '#0b0d1a' },
  android: { backgroundColor: '#0b0d1a' },
  plugins: {
    SplashScreen: { launchShowDuration: 800, backgroundColor: '#0b0d1a', showSpinner: false },
  },
};

export default config;
