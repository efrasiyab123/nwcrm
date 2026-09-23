import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'New World Emlak CRM',
    short_name: 'NW CRM',
    lang: 'tr',
    start_url: '/pages/calendar',
    scope: '/',
    display: 'standalone',
    background_color: '#f5f6f8',
    theme_color: '#007aff',
    icons: [{ src: '/crm-app-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  }
}
