import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

// base './' — сайт GitHub Pages-те кез келген қапшық атымен жұмыс істейді
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
});
