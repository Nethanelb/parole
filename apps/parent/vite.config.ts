import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

// Served under the child app's site: /parole/parents/. CI may override with BASE_PATH.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/parole/parents/',
  plugins: [preact()],
});
