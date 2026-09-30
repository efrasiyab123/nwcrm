/** Built-in office roles; existing custom role policies remain authoritative. */
export const OFFICE_ROLES: Record<string, string> = {
  Broker: 'Broker / Yönetici',
  Danisman: 'Emlak Danışmanı',
  Asistan: 'Ofis Asistanı',
  Ekspertiz: 'Ekspertiz Personeli',
  Admin: 'Sistem Yöneticisi',
  Manager: 'Yönetici',
  User: 'Kullanıcı',
  Satici: 'Satıcı',
  Muhasebe: 'Muhasebe',
}
const daily = ['yonetim.*', 'finans.hakedis.goruntule']
const sales = ['crm.*', 'ilan.goruntule', 'ilan.ekle', 'ilan.duzenle', 'finans.sozlesmeler.goruntule', 'finans.sozlesmeler.duzenle', 'saha.kontrol.*']
export const OFFICE_DEFAULTS: Record<string, string[]> = {
  Broker: ['*'],
  Danisman: [...daily, ...sales],
  Asistan: [...daily, ...sales],
  Ekspertiz: [...daily, 'crm.musteri.goruntule', 'ekspertiz.ozel.*', 'saha.kontrol.*'],
}
export const roleLabel = (role: string) => OFFICE_ROLES[role] || role
