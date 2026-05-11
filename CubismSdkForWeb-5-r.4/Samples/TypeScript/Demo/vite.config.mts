import { defineConfig, UserConfig, ConfigEnv } from 'vite';
import path from 'path';

export default defineConfig((env: ConfigEnv): UserConfig => {
  const apiProxyTarget = process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:5000';
  let common: UserConfig = {
    server: {
      port: 5000,
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        }
      }
    },
    root: './',
    base: '/',
    publicDir: './public',
    resolve: {
      extensions: ['.ts', '.js'],
      alias: {
        '@framework': path.resolve(__dirname, '../../../Framework/src'),
      }
    },
    build: {
      target: 'es2015',
      assetsDir: 'assets',
      outDir: './dist',
      sourcemap: env.mode == 'development' ? true : false,
      rollupOptions: {
        input: {
          index: path.resolve(__dirname, 'index.html'),
          about: path.resolve(__dirname, 'about.html'),
          emotion: path.resolve(__dirname, 'emotion.html'),
          apps: path.resolve(__dirname, 'apps.html'),
          games: path.resolve(__dirname, 'games.html'),
          loginin: path.resolve(__dirname, 'loginin.html'),
          notes: path.resolve(__dirname, 'notes.html'),
          icp: path.resolve(__dirname, 'icp.html'),
        },
      },
    },
  };
  return common;
});
