import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// In development, /api calls are forwarded to the local server, so no CORS setup is needed.
export default defineConfig({ plugins: [react()], base: './', server: { proxy: { '/api': 'http://localhost:4000' } } });
