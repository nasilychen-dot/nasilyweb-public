import { defineConfig, UserConfig, ConfigEnv } from 'vite';
import path from 'path';

export default defineConfig((env: ConfigEnv): UserConfig => {
  const apiProxyTarget = process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:5000';
  let common: UserConfig = {
    server: {
      port: 5173,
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
      target: 'modules',
      assetsDir: 'assets',
      outDir: './dist',
      sourcemap: env.mode == 'development' ? true : false,
      rollupOptions: {
        input: {
          index: path.resolve(__dirname, 'index.html'),
          column1: path.resolve(__dirname, 'column1.html'),
          column2: path.resolve(__dirname, 'column2.html'),
          column3: path.resolve(__dirname, 'column3.html'),
          column4: path.resolve(__dirname, 'column4.html'),
          guestbook: path.resolve(__dirname, 'guestbook.html'),
        },
      },
    },
  };
  return common;
});
