import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import type { OutputAsset } from 'rollup';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import pkg from './package.json';

const stub = fileURLToPath(new URL('./src/pdf/stub.ts', import.meta.url));

/**
 * Inline the (small) app stylesheet into index.html so the first paint does not wait
 * for a second request on slow mobile networks. Runs before the service worker is
 * generated, so the precache revision of index.html matches what is served.
 */
function inlineCss(): Plugin {
  return {
    name: 'neon-inline-css',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return html;
        return html.replace(/<link rel="stylesheet"[^>]*href="\/([^"]+\.css)"[^>]*>/g, (tag, file: string) => {
          const asset = bundle[file] as OutputAsset | undefined;
          if (!asset || asset.type !== 'asset') return tag;
          const css = typeof asset.source === 'string' ? asset.source : new TextDecoder().decode(asset.source);
          delete bundle[file];
          return `<style>${css}</style>`;
        });
      },
    },
  };
}

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  resolve: {
    // jsPDF 2.5.1 lazy-imports these only for doc.html() and SVG, which this app never uses.
    // Stubbing them keeps ~600 KB (and DOMPurify's advisories) out of the build.
    alias: { html2canvas: stub, dompurify: stub, canvg: stub },
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    reportCompressedSize: true,
    chunkSizeWarningLimit: 600,
  },
  plugins: [
    react(),
    inlineCss(),
    VitePWA({
      strategies: 'generateSW',
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'favicon.png', 'robots.txt', 'icons/apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'Neon Print quote desk',
        short_name: 'Neon Print',
        description: 'Quotes, proforma and tax invoices for Neon Print, a product of Neon Visuals.',
        lang: 'en-IN',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#1A1A2E',
        theme_color: '#1A1A2E',
        categories: ['business', 'productivity'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,ttf,png,svg,webmanifest,txt}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/sw\.js$/, /^\/workbox-/, /^\/__auth\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts', 'auth/**/*.test.js'],
    environment: 'node',
  },
});
