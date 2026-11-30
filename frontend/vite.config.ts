import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

function storefrontHtml(mode: string) {
  const albizco = mode === 'albizco';
  const identity = albizco
    ? {
        color: '#C8262F',
        description: 'Albizco - Corporate gifts, promotional products and personalized items across Pakistan',
        icon: '/brands/albizco/logo.png',
        title: 'Albizco - Gifts people remember',
      }
    : {
        color: '#6DB33F',
        description: 'AlClean - Premium Cleaning Products & Equipment in Pakistan',
        icon: '/logo.png',
        title: 'AlClean - Premium Cleaning Products',
      };

  return {
    name: 'storefront-html',
    transformIndexHtml(html: string) {
      return html
        .replace(/<meta name="theme-color" content="[^"]*" \/>/, `<meta name="theme-color" content="${identity.color}" />`)
        .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${identity.description}" />`)
        .replaceAll('href="/logo.png"', `href="${identity.icon}"`)
        .replace(/<title>[^<]*<\/title>/, `<title>${identity.title}</title>`);
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), storefrontHtml(mode)],
  publicDir: mode === 'albizco' ? 'public-albizco' : 'public',
  esbuild: {
    drop: ['console', 'debugger'],
  },
  resolve: {
    extensions: ['.js', '.jsx', '.ts', '.tsx', '.json'],
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    target: 'esnext',
    outDir: mode === 'albizco' ? 'dist-albizco' : 'dist',
    sourcemap: false,
    minify: 'esbuild',
  },
  server: {
    port: 3000,
    host: true,
  },
}));
