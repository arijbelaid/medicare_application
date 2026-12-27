import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 3000, proxy: { '/api/treatments': 'http://localhost:3003', '/api/auth': 'http://localhost:3001', '/api/users': 'http://localhost:3002', '/api/appointments': 'http://localhost:3003' } }
});
