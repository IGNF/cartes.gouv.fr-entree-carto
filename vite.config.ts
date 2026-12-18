/// <reference types="vitest" />
import { URL, fileURLToPath } from 'node:url'

import { defineConfig, /* ProxyOptions, ViteDevServer */ } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import EnvRuntime from 'vite-plugin-env-runtime';
import pluginPurgeCss from 'vite-plugin-purgecss-updated-v5';

// INFO 
// mode https avec certificats unsecure (dev)
// import basicSsl from '@vitejs/plugin-basic-ssl'

import { compression } from 'vite-plugin-compression2'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import {
  vueDsfrAutoimportPreset,
  // ohVueIconAutoimportPreset,
  vueDsfrComponentResolver,
} from '@gouvminint/vue-dsfr/meta'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueJsx(),
    // INFO mode https
    // basicSsl(),
    AutoImport({
      include: [
        /\.[tj]sx?$/,
        /\.vue$/,
        /\.vue\?vue/,
      ],
      imports: [
        'vue',
        'vue-router',
        vueDsfrAutoimportPreset,
      ],
      vueTemplate: true,
      dts: './src/auto-imports.d.ts',
      eslintrc: {
        enabled: true,
        filepath: './.eslintrc-auto-import.json',
        globalsPropValue: true,
      },
    }),
    // https://github.com/antfu/unplugin-vue-components
    Components({
      extensions: ['vue'],
      dirs: ['src/components'], // Autoimport de vos composants qui sont dans le dossier `src/components`
      include: [/\.vue$/, /\.vue\?vue/],
      dts: './src/components.d.ts',
      resolvers: [
        vueDsfrComponentResolver,
      ],
    }),
    EnvRuntime({
      name: '__ENV__',
      filename: 'env/env.js'
    }),
    // Options de compression pour les fichiers de production
    compression({
      exclude: [/\.(br)$/, /\.(gz)$/],
      algorithms: [
        'gzip',
        'brotliCompress'
      ]
    }),
    pluginPurgeCss({
      safelist: [
        /^(?!fr-).*/,    // safelist: ce qui ne commence pas par fr- (= purge les classes dsfr uniquement)
        /^fr-icon-ign-/, // préserver les icônes DSFR injectées par geopf-extensions-openlayers
        /^fr-btn--/,     // préserver toutes les classes fr-btn-- (utilisées par DsfrShare avec ::before/::after)
        /^fr-alert--/,   // préserver les sévérités d'alerte (DsfrAlert construit `fr-alert--${type}` dynamiquement → icône ::before)
        /^fr-.+::/,      // préserver les sélecteurs avec pseudo-éléments
      ],
      variables: true, // supprime les variables css inutilisées
    })
  ],
  // INFO
  // pour tester la collecte des statistiques en local, il faut modifier l'URL (filtre Eulerian) :
  // > BASE_URL=stat.cartes.gouv.fr npm run dev
  base: process.env.BASE_URL || '/cartes.gouv.fr-entree-carto',
  envDir: "env",
  envPrefix: ["VITE_", "IAM_"],
  resolve: {
    alias: [
      {
        find: /^@panoramax\/web-viewer$/,
        replacement: fileURLToPath(new URL('./node_modules/@panoramax/web-viewer/build/cjs/index_photoviewer.js', import.meta.url)),
      },
      {
        find: '@',
        replacement: fileURLToPath(new URL('./src', import.meta.url)),
      },
    ],
  },
  build: {
    // Permet de garder les classes CSS dans un seul bundle de production
    cssCodeSplit: false,
    // Permet de garder le CSS lisible dans un bundle de production
    cssMinify: false,
    sourcemap: process.env.SOURCE_MAP === 'true',
  },
  server: {
    allowedHosts: true,
    cors : true,
    headers : {
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "*",
      "Access-Control-Allow-Methods": "*",
      "Access-Control-Expose-Headers": "*"
    },
    // proxy : {
    //   '/api': {
    //     target: "https://data.geopf.fr/api",
    //     changeOrigin: true,
    //     secure: false,
    //     ws: true,
    //     configure: (proxy, _options) => {
    //         proxy.on('error', (err, _req, _res) => {
    //           console.log('proxy error', err);
    //         });
    //         proxy.on('proxyReq', (proxyReq, req, _res) => {
    //           console.log('Sending Request to the Target:', req.method, req.url);
    //         });
    //         proxy.on('proxyRes', (proxyRes, req, _res) => {
    //           console.log('Received Response from the Target:', proxyRes.statusCode, req.url);
    //         });
    //     },
    //   }
    // }
  },
  define: {},
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern-compiler'
      }
    }
  },
  test: {
    globals: false,
    environment: 'jsdom',
    setupFiles: ["tests/test/vitest.setup.js"],
    include: ["./tests/test/**/*.{test,spec}.{ts,js}"],
    coverage: {
      reporter: ['text', 'json', 'html'], // Génération des rapports de couverture
      exclude: ['node_modules/', 'tests/'], // Exclure certains dossiers
    },
  },
})
