/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json';
// Relative base so the same build works at any GitHub Pages sub-path.
// Routing uses the URL hash, so page reloads never hit a missing file.
export default defineConfig({
    base: './',
    define: { __APP_VERSION__: JSON.stringify(pkg.version), __BUILD_TIME__: JSON.stringify(Date.now()) },
    plugins: [
        react(),
        VitePWA({
            // "prompt": a new version waits until the user taps Reload,
            // so an update can never wipe a half-typed expense.
            registerType: 'prompt',
            injectRegister: false,
            includeAssets: ['apple-touch-icon.png', 'favicon.png'],
            manifest: {
                id: './',
                name: 'My Expenses',
                short_name: 'My Expenses',
                description: 'Personal expense tracker',
                start_url: './',
                scope: './',
                display: 'standalone',
                orientation: 'portrait',
                background_color: '#111111',
                theme_color: '#111111',
                icons: [
                    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                    { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
                ],
            },
            workbox: {
                cacheId: 'my-expenses',
                globPatterns: ['**/*.{js,css,html,png,svg,ico,webmanifest}'],
                navigateFallback: 'index.html',
                cleanupOutdatedCaches: true,
            },
        }),
    ],
    test: {
        environment: 'node',
        include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    },
});
