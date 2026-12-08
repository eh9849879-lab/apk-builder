import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.temp.app',
  appName: 'TempApp',
  webDir: 'www',
  server: {
    androidScheme: 'https'
  }
};

export default config;
