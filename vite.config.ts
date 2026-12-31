import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `base: './'` keeps asset links relative, so the build works from a GitHub Pages subfolder.
export default defineConfig({
  base: './',
  plugins: process.env.SINGLE ? [react(), viteSingleFile()] : [react()],
});
