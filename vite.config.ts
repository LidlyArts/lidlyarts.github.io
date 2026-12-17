import { copyFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

function buildProductionCsp(supabaseUrl: string): string {
  let supabaseOrigin = '';
  let supabaseWssOrigin = '';
  try {
    if (supabaseUrl) {
      const parsed = new URL(supabaseUrl);
      supabaseOrigin = parsed.origin;
      supabaseWssOrigin = `wss://${parsed.host}`;
    }
  } catch {
    // Ignore invalid URL during unconfigured build
  }

  const imgSrc = ["'self'", 'data:', 'blob:', supabaseOrigin].filter(Boolean).join(' ');
  const mediaSrc = ["'self'", 'blob:', supabaseOrigin].filter(Boolean).join(' ');
  const connectSrc = ["'self'", supabaseOrigin, supabaseWssOrigin].filter(Boolean).join(' ');

  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    `img-src ${imgSrc}`,
    `media-src ${mediaSrc}`,
    `connect-src ${connectSrc}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'upgrade-insecure-requests',
  ].join('; ');
}

function productionCspAndSpaFallbackPlugin(supabaseUrl: string): Plugin {
  return {
    name: 'inject-production-csp-and-404',
    apply: 'build',
    transformIndexHtml(html) {
      const csp = buildProductionCsp(supabaseUrl);
      const metaTag = `  <meta http-equiv="Content-Security-Policy" content="${csp}">\n`;
      return html.replace('<meta name="referrer"', `${metaTag}  <meta name="referrer"`);
    },
    closeBundle() {
      const outDir = resolve(process.cwd(), 'dist');
      const indexFile = resolve(outDir, 'index.html');
      const fallbackFile = resolve(outDir, '404.html');
      if (existsSync(indexFile)) {
        copyFileSync(indexFile, fallbackFile);
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const supabaseUrl = env.VITE_SUPABASE_URL || '';

  return {
    base: '/',
    plugins: [react(), productionCspAndSpaFallbackPlugin(supabaseUrl)],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('@supabase')) return 'vendor-supabase';
            if (id.includes('@tiptap') || id.includes('prosemirror')) return 'vendor-tiptap';
            if (id.includes('react-router') || id.includes('react-dom') || id.includes(`${resolve('node_modules/react')}`)) {
              return 'vendor-react';
            }
            return undefined;
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
    },
  };
});
