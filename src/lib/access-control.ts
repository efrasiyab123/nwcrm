import { OFFICE_DEFAULTS } from './office-roles'
import { SHARED_READ_PERMISSIONS, withSharedReadPermissions, ownsPropertyChanges } from './shared-record-access'
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from './db'
import { officeContext, officeUserSelect, ownsOfficeRecord } from './office-scope'
export const isAdmin = (role: string) => ['admin', 'superadmin', 'broker'].includes(role.toLowerCase())
export const allRecords = (role: string) => isAdmin(role) || ['Manager', 'Muhasebe'].includes(role)
export const defaults: Record<string, string[]> = {
  User: ['crm.*', 'ilan.*', 'yonetim.*'],
  Satici: ['crm.*', 'ilan.*', 'yonetim.*'],
  Danisman: ['crm.*', 'ilan.*', 'yonetim.*'],
  Muhasebe: ['finans.*', 'yonetim.*', 'crm.musteri.goruntule', 'ilan.goruntule'],
  Manager: ['crm.*', 'ilan.*', 'yonetim.*', 'saha.*'],
  ...OFFICE_DEFAULTS,
}
export async function currentAccess(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id || token?.sub
  if (typeof id !== 'string') return null
  const user = await prisma.user.findFirst({
    where: { id, isActive: true },
    select: { id: true, role: true, email: true, firstName: true, lastName: true, ...officeUserSelect },
  })
  if (!user) return null
  const policy = await prisma.crmAccessPolicy.findUnique({ where: { id: 'office' } })
  const config = (policy?.data || {}) as { roleTemplates?: Record<string, string[]>; perUser?: Record<string, string[]> }
  const { office, ...rest } = user
  return { ...rest, ...officeContext(user.role, office), permissions: withSharedReadPermissions(config.perUser?.[id] ?? config.roleTemplates?.[user.role] ?? defaults[user.role] ?? []) }
}
/**
 * Modules whose records are not yet separated per office. Branch offices cannot use them,
 * whatever their role, until each module is office-scoped; headquarters keeps full use.
 */
export const HQ_ONLY_MODULES = ['finans.', 'tapu.', 'vergi.', 'uyap.', 'ruhsat.', 'kira.', 'ekspertiz.', 'saha.', 'blog.', 'ayar.site.', 'personel.logs.', 'personel.tedarikci.', 'personel.is-basvurulari.']
export const branchBlocked = (member: { isHeadquarters?: boolean }, permission: string) =>
  member.isHeadquarters === false && HQ_ONLY_MODULES.some((m) => permission.startsWith(m))
export function permits(member: { role: string; permissions: string[]; isHeadquarters?: boolean }, permission: string) {
  if (branchBlocked(member, permission)) return false
  return SHARED_READ_PERMISSIONS.includes(permission) || isAdmin(member.role) || member.permissions.some((p) => p === permission || (p.endsWith('.*') && permission.startsWith(p.slice(0, -1))))
}
export function canChangeProperty(
  member: { id: string; role: string; permissions: string[]; officeId?: string; isHeadquarters?: boolean; networkAdmin?: boolean } | null,
  property: { uploadedById: string | null; officeId?: string | null },
  action: 'duzenle' | 'sil' = 'duzenle',
) {
  // Listings are shared across offices, but only the owning office changes them.
  const office = member?.officeId && 'officeId' in property ? ownsOfficeRecord({ officeId: member.officeId, isHeadquarters: !!member.isHeadquarters, networkAdmin: !!member.networkAdmin }, property.officeId) : true
  return !!member && office && permits(member, `ilan.${action}`) && ownsPropertyChanges(member, property)
}
export function apiPermission(path: string, method: string): string {
  const action = ['GET', 'HEAD', 'OPTIONS'].includes(method) ? 'goruntule' : method === 'DELETE' ? 'sil' : method === 'POST' ? 'ekle' : 'duzenle'
  if (/^\/api\/users\/[^/]+/.test(path) || path.startsWith('/api/access-policy')) return 'personel.yetki-yonetimi.duzenle'
  if (path.startsWith('/api/ekspertiz/private-valuations')) return `ekspertiz.ozel.${action}`
  if (path.startsWith('/api/ekspertiz/valuations')) return `ekspertiz.banka.${action}`
  if (path.startsWith('/api/finans/')) {
    const area =
      (
        {
          closing: 'closing-prim',
          bordro: 'bordro',
          hakedis: 'hakedis',
          contracts: 'sozlesmeler',
          reports: 'raporlar',
          invoices: 'fatura-makbuz',
          receipts: 'fatura-makbuz',
          'invoice-payments': 'fatura-makbuz',
          caris: 'cari-hesap',
          'cari-hesaplar': 'cari-hesap',
          'cari-ledger': 'cari-hesap',
        } as Record<string, string>
      )[path.split('/')[3]] || 'kasa'
    return `finans.${area}.${['GET', 'HEAD', 'OPTIONS'].includes(method) ? 'goruntule' : 'duzenle'}`
  }
  // Office names are needed for labels and share requests; changes are checked in the handler.
  if (path.startsWith('/api/offices')) return action === 'goruntule' ? 'crm.musteri.goruntule' : 'personel.yetki-yonetimi.duzenle'
  if (path.startsWith('/api/customers')) return `crm.musteri.${action}`
  if (path.startsWith('/api/properties') || path.startsWith('/api/property-applications') || path.startsWith('/api/showing-feedbacks'))
    return `ilan.${action}`
  if (/^\/api\/crm\/(portal-memberships|portal-packages|customer-property-access)(\/|$)/.test(path)) return 'personel.yetki-yonetimi.duzenle'
  if (path === '/api/crm/workspace' || path === '/api/crm/assistant' || path.startsWith('/api/crm/assistant/')) return 'crm.musteri.goruntule'
  if (path.startsWith('/api/crm/')) return `crm.musteri.${action}`
  if (path.startsWith('/api/whatsapp/settings')) return 'ayar.site.duzenle'
  if (path.startsWith('/api/whatsapp/')) return `crm.musteri.${action}`
  if (path.startsWith('/api/personel/')) return `personel.${path.split('/')[3]}.${action}`
  for (const group of ['kira', 'tapu', 'vergi', 'uyap', 'ruhsat', 'ekspertiz'])
    if (path.startsWith(`/api/${group}/`)) return `${group}.${path.split('/')[3]}.${action}`
  if (/^\/api\/(vehicles|expenses|field-inspections)/.test(path)) return `saha.kontrol.${action}`
  if (/^\/api\/(tasks|chat|notifications|reminders|users|profile|upload|media|after-sales)(\/|$)/.test(path)) return 'yonetim.gorevler.goruntule'
  return 'ayar.site.duzenle'
}

export function pagePermission(path: string): string | null {
  if (path === '/panel/ayarlar') return 'ayar.site.goruntule'
  if (path.startsWith('/customers')) return 'crm.musteri.goruntule'
  if (path.startsWith('/owners')) return 'crm.malik.goruntule'
  if (path.startsWith('/property/edit/')) return 'ilan.duzenle'
  if (path.startsWith('/property/add')) return 'ilan.ekle'
  if (path.startsWith('/property')) return 'ilan.goruntule'
  if (path.startsWith('/panel/crm/')) return 'crm.musteri.goruntule'
  const match = path.match(/^\/panel\/(finans|personel|tapu|kira|vergi|uyap|ruhsat|ekspertiz|saha)\/([^/]+)/)
  if (!match) return null
  const aliases: Record<string, string> = {
    'finans/satis-kapama': 'finans.closing-prim',
    'finans/cari-hesaplar': 'finans.cari-hesap',
    'finans/faturalar': 'finans.fatura-makbuz',
    'personel/kullanicilar': 'personel.yetki-yonetimi',
  }
  return `${aliases[`${match[1]}/${match[2]}`] || `${match[1]}.${match[2]}`}.goruntule`
}
