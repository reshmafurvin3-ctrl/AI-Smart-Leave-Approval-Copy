const path = require('node:path');
const { defineConfig } = require('vite');

const projectRoot = __dirname;

module.exports = defineConfig({
  root: path.join(projectRoot, 'public'),
  publicDir: false,
  envDir: projectRoot,
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:3000',
      '/uploads': 'http://127.0.0.1:3000',
    },
    fs: { allow: [projectRoot] },
  },
  build: {
    outDir: path.join(projectRoot, 'dist'),
    emptyOutDir: true,
  },
});