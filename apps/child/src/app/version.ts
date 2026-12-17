/** Set at build time (vite.config.ts); 'dev' in tests and dev builds without it. */
export const APP_VERSION: string = import.meta.env.VITE_APP_VERSION ?? 'dev';
