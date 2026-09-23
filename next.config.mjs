import path from 'path';
import { fileURLToPath } from 'url';
import { config as loadPushEnvironment } from 'dotenv';
loadPushEnvironment({ path: '.env.push.local', quiet: true });

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.CRM_BUILD_DIR || '.next',
  // CRM workflow schema version 5.
  // PDFKit .afm font metrics — bundle edilince production'da ENOENT verir
  serverExternalPackages: ['pdfkit'],
  experimental: {
    proxyClientMaxBodySize: '500mb',
    serverActions: {
      bodySizeLimit: '500mb',
    },
  },
  typescript: {
    ignoreBuildErrors: false
  },
  sassOptions: {
    includePaths: [
      path.join(process.cwd(), 'node_modules'),
      path.join(process.cwd(), 'node_modules/bootstrap/scss'),
      path.join(process.cwd(), 'src/assets/scss')
    ]
  },
};

export default nextConfig;
