import Constants from 'expo-constants';

// Set at build time via EXPO_PUBLIC_API_URL (see eas.json). Never localhost in release builds.
export const API_URL: string = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');
export const API_CONFIGURED = API_URL.length > 0 && !API_URL.includes('YOUR-SERVICE');
export const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';
