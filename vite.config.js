import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import viteCompression from 'vite-plugin-compression';

function preventPreviewProdFallback() {
  return {
    name: 'edufills-preview-env-guard',
    buildStart() {
      if (process.env.VERCEL === '1' && process.env.VERCEL_ENV === 'preview') {
        const api = String(
          process.env.VITE_API_BASE_URL ||
          process.env.VITE_API_URL ||
          process.env.VITE_BACKEND_URL ||
          ''
        ).trim();
        const fbProj = String(process.env.VITE_FIREBASE_PROJECT_ID || '').trim();
        const rzpKey = String(process.env.VITE_RAZORPAY_KEY_ID || '').trim();

        if (!api) {
          throw new Error('Vercel Preview blocked: VITE_API_BASE_URL is missing. Point Preview env vars to a staging/test backend.');
        }
        if (/edufill-server\.onrender\.com|api\.edufills\.com/i.test(api) && process.env.ALLOW_PREVIEW_PROD_API !== '1') {
          throw new Error('Vercel Preview blocked: VITE_API_BASE_URL points to Production backend.');
        }
        if (!fbProj || (fbProj === 'edufill-2bbb7' && process.env.ALLOW_PREVIEW_PROD_FIREBASE !== '1')) {
          throw new Error('Vercel Preview blocked: VITE_FIREBASE_PROJECT_ID must use a separate test/staging Firebase project.');
        }
        if (rzpKey.startsWith('rzp_live_')) {
          throw new Error('Vercel Preview blocked: VITE_RAZORPAY_KEY_ID cannot use live Razorpay keys in Preview.');
        }
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    preventPreviewProdFallback(),
    react(),
    // 🚀 COMPRESSION: JS/CSS files ka size kam karega
    viteCompression({
      algorithm: 'gzip',
      ext: '.gz',
      threshold: 10240,
    })
  ],
  
  // 🛠️ BUG FIX: React aur Recharts ko ek sath pre-bundle karega
  optimizeDeps: {
    include: ['react', 'react-dom', 'recharts', 'lucide-react']
  },

  build: {
    // 🛠️ BUG FIX: Mixed ES Modules ko allow karega
    commonjsOptions: {
      transformMixedEsModules: true
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('firebase')) return 'vendor-firebase';
          if (id.includes('recharts') || id.includes('d3-')) return 'vendor-charts';
          if (id.includes('lucide-react')) return 'vendor-icons';
          if (id.includes('react-router') || id.includes('react-dom') || /[\\/]react[\\/]/.test(id)) {
            return 'vendor-react';
          }
          return undefined;
        },
      },
    },
    // Warning limit badha di taaki terminal clean rahe
    chunkSizeWarningLimit: 2000 
  }
});