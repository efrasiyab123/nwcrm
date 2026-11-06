import type { MenuItemType } from '@/types/menu'

// The office's active modules. Hidden modules keep their pages and stored data.
// Profile and the CRM assistant remain available from the top bar.
export const MENU_ITEMS: MenuItemType[] = [
  { key: 'daily-work-title', label: 'GÜNLÜK İŞLER', isTitle: true },
  { key: 'dashboard', label: 'Ana Sayfa', icon: 'ri:dashboard-line', url: '/dashboards/analytics' },
  { key: 'agenda', label: 'Ajanda', icon: 'ri:book-open-line', url: '/panel/ajanda' },
  { key: 'calendar', label: 'Takvim', icon: 'ri:calendar-check-line', url: '/pages/calendar' },
  { key: 'my-summary', label: 'Özetim / Rapor', icon: 'ri:file-chart-line', url: '/panel/crm/ozetim' },
  { key: 'my-reminders', label: 'Hatırlatmalarım', icon: 'ri:alarm-line', url: '/panel/crm/hatirlatmalar' },
  { key: 'tasks', label: 'Görevler / İş Takibi', icon: 'ri:task-line', url: '/panel/gorevler' },
  { key: 'office-chat', label: 'Ofis İçi Chat', icon: 'ri:chat-3-line', url: '/messages' },
  { key: 'office-modules-title', label: 'İŞLEMLER', isTitle: true },
  {
    key: 'listing-ops', label: 'İlanlar', icon: 'ri:home-4-line',
    children: [
      { key: 'listing-add', label: 'Yeni İlan Ekle', url: '/property/add', parentKey: 'listing-ops' },
      { key: 'listing-list', label: 'Tüm İlanlar', url: '/property/list', parentKey: 'listing-ops' },
      { key: 'listing-grid', label: 'Fotoğraflı İlanlar', url: '/property/grid', parentKey: 'listing-ops' },
      { key: 'listing-applications', label: 'İlan Başvuruları', url: '/property/applications', parentKey: 'listing-ops' },
      { key: 'listing-showing-feedbacks', label: 'Gösterim Değerlendirmeleri', url: '/property/gosterim-degerlendirmeleri', parentKey: 'listing-ops' },
    ],
  },
  { key: 'contracts', label: 'Sözleşmeler ve Belgeler', icon: 'ri:file-text-line', url: '/panel/finans/sozlesmeler' },
  {
    key: 'crm-customers', label: 'Müşteriler ve Talepler', icon: 'ri:contacts-line',
    children: [
      { key: 'customer-list', label: 'Müşteriler', url: '/customers/list-view', parentKey: 'crm-customers' },
      { key: 'customer-add', label: 'Yeni Müşteri Ekle', url: '/customers/add', parentKey: 'crm-customers' },
      { key: 'smart-match', label: 'Akıllı Eşleşme', url: '/panel/crm/akilli-eslesme', parentKey: 'crm-customers' },
      { key: 'network-demands', label: 'Ağdaki Talepler', url: '/panel/crm/ag-talepleri', parentKey: 'crm-customers' },
      { key: 'exchange-matches', label: 'Takas Eşleştirme', url: '/panel/crm/takas-eslesme', parentKey: 'crm-customers' },
      { key: 'dormant-customers', label: 'Uyuyan Müşteriler', url: '/panel/crm/uyuyan-musteriler', parentKey: 'crm-customers' },
      { key: 'bulk-assign', label: 'Toplu Atama / Temizlik', url: '/panel/crm/toplu-atama', parentKey: 'crm-customers' },
      { key: 'customer-properties', label: 'Müşterinin Sunduğu Mülkler', url: '/panel/crm/sunulan-mulkler', parentKey: 'crm-customers' },
    ],
  },
  {
    key: 'crm-owners', label: 'Malikler ve Mülkleri', icon: 'ri:key-2-line',
    children: [
      { key: 'owner-list', label: 'Malikler', url: '/owners/list-view', parentKey: 'crm-owners' },
      { key: 'owner-add', label: 'Yeni Malik Ekle', url: '/owners/add', parentKey: 'crm-owners' },
    ],
  },
  {
    key: 'sales-tracking', label: 'Satış ve İşlem Takibi', icon: 'ri:briefcase-line',
    children: [
      { key: 'crm-sales-workspace', label: 'Satış Merkezi', url: '/panel/crm/satis-merkezi', parentKey: 'sales-tracking' },
      { key: 'deed-sales', label: 'Tapu Alış / Satış Takibi', url: '/panel/tapu/alis-satis', parentKey: 'sales-tracking' },
    ],
  },
  {
    key: 'valuations', label: 'Ekspertiz', icon: 'ri:survey-line',
    children: [
      { key: 'private-valuation', label: 'Özel Ekspertiz ve Raporlar', url: '/panel/ekspertiz/ozel', parentKey: 'valuations' },
      { key: 'bank-valuation', label: 'Banka Değerleme', url: '/panel/ekspertiz/banka', parentKey: 'valuations' },
    ],
  },
  { key: 'field-checklist', label: 'Saha Kontrolü', icon: 'ri:checkbox-multiple-line', url: '/panel/saha/kontrol' },
  {
    key: 'staff-earnings', label: 'Kazançlar ve Primler', icon: 'ri:wallet-3-line',
    children: [
      { key: 'closing-commission', label: 'Prim Hesaplama', url: '/panel/finans/satis-kapama', parentKey: 'staff-earnings' },
      { key: 'staff-entitlements', label: 'Personel Kazançları', url: '/panel/finans/hakedis', parentKey: 'staff-earnings' },
    ],
  },
  {
    key: 'administration', label: 'Yönetim ve Ayarlar', icon: 'ri:settings-3-line',
    children: [
      { key: 'staff-permissions', label: 'Personel ve Yetkiler', url: '/panel/personel/kullanicilar', parentKey: 'administration' },
      { key: 'offices', label: 'Ofisler', url: '/panel/personel/ofisler', parentKey: 'administration' },
      { key: 'site-settings', label: 'Site Ayarları', url: '/panel/ayarlar', parentKey: 'administration' },
      { key: 'activity-log', label: 'İşlem Geçmişi', url: '/panel/personel/logs', parentKey: 'administration' },
    ],
  },
]
