import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ignoreTypeErrorsInCi = process.env.CI_IGNORE_TYPE_ERRORS === '1';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // PDFKit .afm font metrics — bundle edilince production'da ENOENT verir
  serverExternalPackages: ['pdfkit'],
  experimental: {
    proxyClientMaxBodySize: '500mb',
    serverActions: {
      bodySizeLimit: '500mb',
    },
  },
  typescript: {
    // Allow CI image builds while existing TS debt is being cleaned up.
    ignoreBuildErrors: ignoreTypeErrorsInCi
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
