import type { CapacitorConfig } from '@capacitor/cli';

// DOKO_DEV=1 lets the app talk to a plain-http server on your laptop (never ship that).
const dev = process.env.DOKO_DEV === '1';

const config: CapacitorConfig = {
  appId: 'gr.simfisemfites.doko',
  appName: 'Doko',
  webDir: 'www',
  backgroundColor: '#EEF5FF',
  server: dev ? { androidScheme: 'http', cleartext: true } : { androidScheme: 'https' },
  ios: { contentInset: 'always', preferredContentMode: 'mobile' },
};
export default config;
