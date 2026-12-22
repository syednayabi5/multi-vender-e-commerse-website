import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Port 5173 is what your Spring CorsConfig allows.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
});