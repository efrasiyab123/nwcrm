// Filters for cleaning up and distributing customers in bulk (e.g. after a phone-book import).
export const IMPORT_SOURCE = 'Rehber içe aktarma'
export const BULK_FILTERS = {
  'danismansiz': 'Danışmanı olmayanlar',
  'rehber-dokunulmamis': 'Rehberden gelip hiç işlem görmeyenler',
  'rehber': 'Rehberden aktarılan tümü',
  'tum': 'Tüm aktif müşteriler',
} as const
export type BulkFilter = keyof typeof BULK_FILTERS
