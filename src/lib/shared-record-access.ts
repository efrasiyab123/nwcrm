/** Every active office member can browse listings, customers and owners. */
export const SHARED_READ_PERMISSIONS = ['ilan.goruntule', 'crm.musteri.goruntule', 'crm.malik.goruntule']

export function withSharedReadPermissions(permissions: string[]) {
  return [...new Set([...permissions, ...SHARED_READ_PERMISSIONS])]
}

export function managesAllProperties(role: string) {
  return ['admin', 'superadmin', 'broker', 'manager'].includes(role.toLowerCase())
}

/** Assignment does not transfer the uploader's right to change a listing. */
export function ownsPropertyChanges(member: { id: string; role: string }, property: { uploadedById: string | null }) {
  return managesAllProperties(member.role) || property.uploadedById === member.id
}
