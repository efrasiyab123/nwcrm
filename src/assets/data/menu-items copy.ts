import { MenuItemType } from '@/types/menu'

export const MENU_ITEMS: MenuItemType[] = [
  // =========================================================
  // ÜST KISAYOLLAR
  // =========================================================
  {
    key: 'shortcuts-title',
    label: 'KISAYOLLAR',
    isTitle: true,
  },
  {
    key: 'shortcut-profile',
    label: 'Profil',
    icon: 'ri:user-line',
    url: '/panel/profil', // profil.php
  },
  {
    key: 'shortcut-messages',
    label: 'Mesajlar',
    icon: 'ri:message-3-line',
    url: '/panel/mesajlar', // mesajlar.php
  },
  {
    key: 'shortcut-settings',
    label: 'Ayarlar',
    icon: 'ri:settings-3-line',
    url: '/panel/ayarlar', // site_tasarim.php
  },
  {
    key: 'shortcut-logout',
    label: 'Çıkış',
    icon: 'ri:logout-box-r-line',
    url: '/panel/cikis', // logout.php
  },

  // =========================================================
  // GENEL YÖNETİM
  // =========================================================
  {
    key: 'general-admin-title',
    label: 'GENEL YÖNETİM',
    isTitle: true,
  },
  {
    key: 'general-admin',
    label: 'Yönetim',
    icon: 'ri:dashboard-2-line',
    children: [
      {
        key: 'dashboard',
        label: 'Dashboard',
        url: '/panel/dashboard', // admin.php
        parentKey: 'general-admin',
      },
      {
        key: 'agenda',
        label: 'Ajanda & Takvim',
        url: '/panel/ajanda', // ajanda.php
        parentKey: 'general-admin',
      },
      {
        key: 'tasks',
        label: 'Görevler / İş Takibi',
        url: '/panel/gorevler', // gorevler.php
        parentKey: 'general-admin',
      },
      {
        key: 'office-chat',
        label: 'Ofis İçi Chat',
        url: '/panel/ofis-chat', // chat.php
        parentKey: 'general-admin',
      },
      {
        key: 'boss-call',
        label: 'Patron Çağrısı',
        url: '/panel/hizli-mesajlar', // hizli_mesajlar.php
        parentKey: 'general-admin',
      },
    ],
  },

  // =========================================================
  // GAYRİMENKUL & HİZMETLER
  // =========================================================
  {
    key: 'realestate-title',
    label: 'GAYRİMENKUL & HİZMETLER',
    isTitle: true,
  },

  // İlan İşlemleri
  {
    key: 'listing-ops',
    label: 'İlan İşlemleri',
    icon: 'ri:community-line',
    children: [
      {
        key: 'listing-new',
        label: 'Yeni İlan Ekle',
        url: '/property/add', // yeni_ilan.php
        parentKey: 'listing-ops',
      },
      {
        key: 'listing-archive',
        label: 'Tüm İlanlar',
        url: '/property/grid', // arsiv.php
        parentKey: 'listing-ops',
      },
      {
        key: 'listing-all',
        label: 'Tüm İlanlar Liste',
        url: '/property/list', // liste.php
        parentKey: 'listing-ops',
      },
      {
        key: 'listing-applications',
        label: 'Talepler / Başvurular',
        url: '/property/applications', // basvurular.php
        parentKey: 'listing-ops',
      },
      
    ],
  },

  // CRM & Müşteri
  {
    key: 'crm-customer',
    label: 'CRM & Müşteri',
    icon: 'ri:contacts-book-3-line',
    children: [
      {
        key: 'customers-buyers',
        label: 'Müşteriler (Alıcı)',
        url: '/panel/crm/musteriler', // musteriler.php
        parentKey: 'crm-customer',
      },
      {
        key: 'owners-sellers',
        label: 'Malikler (Satıcı)',
        url: '/panel/crm/malikler', // malikler.php
        parentKey: 'crm-customer',
      },
      {
        key: 'smart-match',
        label: 'Akıllı Eşleşme',
        url: '/panel/crm/akilli-eslesme', // akilli_eslesme.php
        parentKey: 'crm-customer',
      },
      {
        key: 'after-sales',
        label: 'Satış Sonrası Destek',
        url: '/panel/crm/satis-destek', // satis_destek.php
        parentKey: 'crm-customer',
      },
      {
        key: 'membership-approval',
        label: 'Üyelik & Yetki Onay',
        url: '/panel/crm/uyelik-onay', // uyelik_onay.php
        parentKey: 'crm-customer',
      },
      {
        key: 'customer-panel-settings',
        label: 'Müşteri Panel Ayarları',
        url: '/panel/crm/musteri-panel-ayar', // musteri_panel_ayar.php
        parentKey: 'crm-customer',
      },
    ],
  },

  // Saha & Operasyon
  {
    key: 'field-ops',
    label: 'Saha & Operasyon',
    icon: 'ri:road-map-line',
    children: [
      {
        key: 'field-checklist',
        label: 'Saha Kontrol Listesi',
        url: '/panel/saha/kontrol', // saha_kontrol.php
        parentKey: 'field-ops',
      },
      {
        key: 'staff-location',
        label: 'Personel Konum',
        url: '/panel/saha/personel-konum', // personel_konum.php
        parentKey: 'field-ops',
      },
      {
        key: 'vehicle-list',
        label: 'Araç Listesi',
        url: '/panel/saha/arac-listesi', // arac_listesi.php
        parentKey: 'field-ops',
      },
      {
        key: 'vehicle-ops',
        label: 'Araç Al / Teslim Et',
        url: '/panel/saha/arac-islem', // arac_islem.php
        parentKey: 'field-ops',
      },
      {
        key: 'expense-entry',
        label: 'Personel Masraf Girişi',
        url: '/panel/saha/masraf-giris', // masraf_giris.php
        parentKey: 'field-ops',
      },
    ],
  },

  // Proje & İnşaat
  {
    key: 'project-construction',
    label: 'Proje & İnşaat',
    icon: 'ri:building-4-line',
    children: [
      {
        key: 'projects-active',
        label: 'Devam Eden Projeler',
        url: '/panel/proje/devam-eden', // projeler.php
        parentKey: 'project-construction',
      },
      {
        key: 'project-progress',
        label: 'İlerleme & Şantiye',
        url: '/panel/proje/ilerleme', // proje_ilerleme.php
        parentKey: 'project-construction',
      },
      {
        key: 'project-permits',
        label: 'Ruhsat & İskan Takibi',
        url: '/panel/proje/ruhsat', // proje_ruhsat.php
        parentKey: 'project-construction',
      },
      {
        key: 'project-registration',
        label: 'Kat İrtifakı & Tescil',
        url: '/panel/proje/tescil', // proje_tescil.php
        parentKey: 'project-construction',
      },
    ],
  },

  // Finans & Muhasebe
  {
    key: 'finance-accounting',
    label: 'Finans & Muhasebe',
    icon: 'ri:money-dollar-circle-line',
    children: [
      {
        key: 'cashbox',
        label: 'Gelir / Gider (Kasa)',
        url: '/panel/finans/kasa', // kasa.php
        parentKey: 'finance-accounting',
      },
      {
        key: 'closing-commission',
        label: 'Closing & Prim',
        url: '/panel/finans/satis-kapama', // satis_kapama.php
        parentKey: 'finance-accounting',
      },
      {
        key: 'invoices-receipts',
        label: 'Fatura & Makbuz',
        url: '/panel/finans/faturalar', // faturalar.php
        parentKey: 'finance-accounting',
      },
      {
        key: 'staff-progress-pay',
        label: 'Personel Hakedişleri',
        url: '/panel/finans/hakedis', // hakedisler.php
        parentKey: 'finance-accounting',
      },
      {
        key: 'contracts',
        label: 'Sözleşmeler',
        url: '/panel/finans/sozlesmeler', // sozlesmeler.php
        parentKey: 'finance-accounting',
      },
    ],
  },

  // Belediye & Vergi
  {
    key: 'municipality-tax',
    label: 'Belediye & Vergi',
    icon: 'ri:bank-line',
    children: [
      {
        key: 'declaration-status',
        label: 'Beyan Durumu',
        url: '/panel/vergi/beyan', // belediye_beyan.php
        parentKey: 'municipality-tax',
      },
      {
        key: 'rent-income-declaration',
        label: 'Kira Geliri Beyanı',
        url: '/panel/vergi/kira-beyan', // kira_beyan.php
        parentKey: 'municipality-tax',
      },
      {
        key: 'value-increase',
        label: 'Değer Artış Kazancı',
        url: '/panel/vergi/deger-artis', // deger_artis.php
        parentKey: 'municipality-tax',
      },
      {
        key: 'municipal-invoice',
        label: 'Fatura İşlemleri',
        url: '/panel/vergi/belediye-fatura', // belediye_fatura.php
        parentKey: 'municipality-tax',
      },
    ],
  },

  // Ekspertiz
  {
    key: 'appraisal',
    label: 'Ekspertiz',
    icon: 'ri:search-eye-line',
    children: [
      {
        key: 'appraisal-bank',
        label: 'Banka Değerleme',
        url: '/panel/ekspertiz/banka', // ekspertiz_banka.php
        parentKey: 'appraisal',
      },
      {
        key: 'appraisal-private',
        label: 'Özel Değerleme',
        url: '/panel/ekspertiz/ozel', // ekspertiz_ozel.php
        parentKey: 'appraisal',
      },
    ],
  },

  // Tapu Takip
  {
    key: 'deed-tracking',
    label: 'Tapu Takip',
    icon: 'ri:file-text-line',
    children: [
      {
        key: 'deed-buy-sell',
        label: 'Alış / Satış Takibi',
        url: '/panel/tapu/alis-satis', // tapu_alis_satis.php
        parentKey: 'deed-tracking',
      },
      {
        key: 'deed-attribute-change',
        label: 'Nitelik Değişikliği',
        url: '/panel/tapu/nitelik', // tapu_nitelik.php
        parentKey: 'deed-tracking',
      },
      {
        key: 'inheritance-transfer',
        label: 'İntikal İşlemleri',
        url: '/panel/tapu/miras-intikal', // miras_intikal.php
        parentKey: 'deed-tracking',
      },
      {
        key: 'cadastre',
        label: 'Kadastro İşlemleri',
        url: '/panel/tapu/kadastro', // tapu_kadastro.php
        parentKey: 'deed-tracking',
      },
    ],
  },

  // Kiralamalar
  {
    key: 'rentals',
    label: 'Kiralamalar',
    icon: 'ri:home-4-line',
    children: [
      {
        key: 'active-contracts',
        label: 'Aktif Kontratlar',
        url: '/panel/kira/kontratlar', // kira_kontratlar.php
        parentKey: 'rentals',
      },
      {
        key: 'rental-contracts',
        label: 'Sözleşmeler',
        url: '/panel/kira/sozlesmeler', // kira_sozlesmeler.php
        parentKey: 'rentals',
      },
      {
        key: 'rental-tracking',
        label: 'Kiralama Takip',
        url: '/panel/kira/takip', // kira_takip.php
        parentKey: 'rentals',
      },
      {
        key: 'subscriptions',
        label: 'Abonelik (Su / Elek)',
        url: '/panel/kira/abonelik', // abonelik_takip.php
        parentKey: 'rentals',
      },
      {
        key: 'notary',
        label: 'Noter İşlemleri',
        url: '/panel/kira/noter', // noter_islemleri.php
        parentKey: 'rentals',
      },
      {
        key: 'rental-lawsuits',
        label: 'Kira Dava İşlemleri',
        url: '/panel/kira/davalar', // kira_davalar.php
        parentKey: 'rentals',
      },
    ],
  },

  // Uyap & Hukuk
  {
    key: 'uyap-law',
    label: 'Uyap & Hukuk',
    icon: 'ri:scales-3-line',
    children: [
      {
        key: 'enforcement',
        label: 'İcra İşlemleri',
        url: '/panel/uyap/icra', // uyap_icra.php
        parentKey: 'uyap-law',
      },
      {
        key: 'lawsuits',
        label: 'Hukuk İşlemleri',
        url: '/panel/uyap/dava', // hukuk_dava.php
        parentKey: 'uyap-law',
      },
      {
        key: 'admin-judiciary',
        label: 'İdari Yargı',
        url: '/panel/uyap/idari', // uyap_idari.php
        parentKey: 'uyap-law',
      },
      {
        key: 'uyap-sales',
        label: 'Uyap Satış İşlemleri',
        url: '/panel/uyap/satis', // uyap_satis.php
        parentKey: 'uyap-law',
      },
    ],
  },

  // Ruhsat İşlemleri
  {
    key: 'permits',
    label: 'Ruhsat İşlemleri',
    icon: 'ri:clipboard-line',
    children: [
      {
        key: 'contractor',
        label: 'Müteahhit İşlemleri',
        url: '/panel/ruhsat/proje', // ruhsat_proje.php
        parentKey: 'permits',
      },
      {
        key: 'building-permit',
        label: 'Yapı Ruhsatı',
        url: '/panel/ruhsat/yapi', // ruhsat_yapi.php
        parentKey: 'permits',
      },
      {
        key: 'occupancy',
        label: 'İskan (Yapı Kul.)',
        url: '/panel/ruhsat/iskan', // ruhsat_iskan.php
        parentKey: 'permits',
      },
      {
        key: 'energy-certificate',
        label: 'Enerji Kimlik',
        url: '/panel/ruhsat/enerji-kimlik', // enerji_kimlik.php
        parentKey: 'permits',
      },
      {
        key: 'floor-easement',
        label: 'Kat İrtifak & Tescil',
        url: '/panel/ruhsat/kat-irtifak', // kat_irtifak.php
        parentKey: 'permits',
      },
    ],
  },

  // Blog Yönetimi
  {
    key: 'blog-management',
    label: 'Blog Yönetimi',
    icon: 'ri:news-line',
    children: [
      {
        key: 'blog-new',
        label: 'Yeni Blog Ekle',
        url: '/panel/blog/ekle', // blog_ekle.php
        parentKey: 'blog-management',
      },
      {
        key: 'blog-list',
        label: 'Blog Listele',
        url: '/panel/blog/liste', // blog_liste.php
        parentKey: 'blog-management',
      },
      {
        key: 'blog-approval',
        label: 'Onay Bekleyen Yazılar',
        url: '/panel/blog/onay', // blog_onay.php
        parentKey: 'blog-management',
      },
      {
        key: 'blog-settings',
        label: 'Blog Sayfa Ayarları',
        url: '/panel/blog/ayar', // blog_ayar.php
        parentKey: 'blog-management',
      },
    ],
  },

  // Müşteri & Personel
  {
    key: 'staff-customer',
    label: 'Müşteri & Personel',
    icon: 'ri:group-line',
    children: [
      {
        key: 'suppliers',
        label: 'Tedarikçi / Usta Havuzu',
        url: '/panel/personel/tedarikciler', // tedarikciler.php
        parentKey: 'staff-customer',
      },
      {
        key: 'logs',
        label: 'İşlem Geçmişi (Log)',
        url: '/panel/personel/logs', // logs.php
        parentKey: 'staff-customer',
      },
      {
        key: 'pending-approvals',
        label: 'Onay Bekleyenler',
        url: '/panel/personel/onay-bekleyenler', // onay_bekleyenler.php
        parentKey: 'staff-customer',
      },
      {
        key: 'user-permissions',
        label: 'Personel Yetki',
        url: '/panel/personel/kullanicilar', // kullanicilar.php
        parentKey: 'staff-customer',
      },
      {
        key: 'site-settings-2',
        label: 'Site Ayarı',
        url: '/panel/ayarlar', // site_tasarim.php
        parentKey: 'staff-customer',
      },
      {
        key: 'profile-settings-2',
        label: 'Profil Ayarı',
        url: '/panel/profil', // profil.php
        parentKey: 'staff-customer',
      },
      {
        key: 'go-to-site',
        label: 'Siteye Git',
        url: '/', // index.php
        parentKey: 'staff-customer',
      },
    ],
  },

  // =========================================================
  // TEMPLATE / DEMO (İstersen kaldırırız)
  // =========================================================
  {
    key: 'template-title',
    label: 'TEMPLATE / BİLEŞENLER',
    isTitle: true,
  },

  {
    key: 'template-pages',
    label: 'Hazır Sayfalar',
    icon: 'ri:pages-line',
    children: [
      { key: 'page-welcome', label: 'Karşılama', url: '/pages/welcome', parentKey: 'template-pages' },
      { key: 'page-calendar', label: 'Takvim', url: '/pages/calendar', parentKey: 'template-pages' },
      { key: 'page-invoice', label: 'Fatura', url: '/pages/invoice', parentKey: 'template-pages' },
      { key: 'page-faqs', label: 'SSS', url: '/pages/faqs', parentKey: 'template-pages' },
      { key: 'page-coming-soon', label: 'Çok Yakında', url: '/coming-soon', parentKey: 'template-pages' },
      { key: 'page-timeline', label: 'Zaman Çizelgesi', url: '/pages/timeline', parentKey: 'template-pages' },
      { key: 'page-pricing', label: 'Fiyatlandırma', url: '/pages/pricing', parentKey: 'template-pages' },
      { key: 'page-maintenance', label: 'Bakım Modu', url: '/maintenance', parentKey: 'template-pages' },
      { key: 'page-404', label: '404 Hata', url: '/404-error', parentKey: 'template-pages' },
      { key: 'page-404-alt', label: '404 (Alternatif)', url: '/pages/error-404-alt', parentKey: 'template-pages' },
    ],
  },

  {
    key: 'template-auth',
    label: 'Giriş / Üyelik',
    icon: 'ri:lock-password-line',
    children: [
      { key: 'auth-sign-in', label: 'Giriş Yap', url: '/auth/sign-in', parentKey: 'template-auth' },
      { key: 'auth-sign-up', label: 'Kayıt Ol', url: '/auth/sign-up', parentKey: 'template-auth' },
      { key: 'auth-reset', label: 'Şifre Sıfırla', url: '/auth/reset-password', parentKey: 'template-auth' },
      { key: 'auth-lock', label: 'Ekran Kilidi', url: '/auth/lock-screen', parentKey: 'template-auth' },
    ],
  },

  {
    key: 'template-widgets',
    label: 'Widgetlar',
    icon: 'ri:shapes-line',
    badge: { text: 'Hot', variant: 'danger' },
    url: '/widgets',
  },

  {
    key: 'template-base-ui',
    label: 'Base UI',
    icon: 'ri:contrast-drop-line',
    children: [
      { key: 'ui-accordion', label: 'Accordion', url: '/base-ui/accordion', parentKey: 'template-base-ui' },
      { key: 'ui-alerts', label: 'Alerts', url: '/base-ui/alerts', parentKey: 'template-base-ui' },
      { key: 'ui-avatar', label: 'Avatar', url: '/base-ui/avatar', parentKey: 'template-base-ui' },
      { key: 'ui-badge', label: 'Badge', url: '/base-ui/badge', parentKey: 'template-base-ui' },
      { key: 'ui-breadcrumb', label: 'Breadcrumb', url: '/base-ui/breadcrumb', parentKey: 'template-base-ui' },
      { key: 'ui-buttons', label: 'Buttons', url: '/base-ui/buttons', parentKey: 'template-base-ui' },
      { key: 'ui-cards', label: 'Cards', url: '/base-ui/cards', parentKey: 'template-base-ui' },
      { key: 'ui-carousel', label: 'Carousel', url: '/base-ui/carousel', parentKey: 'template-base-ui' },
      { key: 'ui-collapse', label: 'Collapse', url: '/base-ui/collapse', parentKey: 'template-base-ui' },
      { key: 'ui-dropdown', label: 'Dropdown', url: '/base-ui/dropdown', parentKey: 'template-base-ui' },
      { key: 'ui-list-group', label: 'List Group', url: '/base-ui/list-group', parentKey: 'template-base-ui' },
      { key: 'ui-modals', label: 'Modals', url: '/base-ui/modals', parentKey: 'template-base-ui' },
      { key: 'ui-tabs', label: 'Tabs', url: '/base-ui/tabs', parentKey: 'template-base-ui' },
      { key: 'ui-offcanvas', label: 'Offcanvas', url: '/base-ui/offcanvas', parentKey: 'template-base-ui' },
      { key: 'ui-pagination', label: 'Pagination', url: '/base-ui/pagination', parentKey: 'template-base-ui' },
      { key: 'ui-placeholders', label: 'Placeholders', url: '/base-ui/placeholders', parentKey: 'template-base-ui' },
      { key: 'ui-popovers', label: 'Popovers', url: '/base-ui/popovers', parentKey: 'template-base-ui' },
      { key: 'ui-progress', label: 'Progress', url: '/base-ui/progress', parentKey: 'template-base-ui' },
      { key: 'ui-spinners', label: 'Spinners', url: '/base-ui/spinners', parentKey: 'template-base-ui' },
      { key: 'ui-toasts', label: 'Toasts', url: '/base-ui/toasts', parentKey: 'template-base-ui' },
      { key: 'ui-tooltips', label: 'Tooltips', url: '/base-ui/tooltips', parentKey: 'template-base-ui' },
    ],
  },

  {
    key: 'template-advanced-ui',
    label: 'Gelişmiş UI',
    icon: 'ri:briefcase-line',
    children: [
      { key: 'adv-ratings', label: 'Ratings', url: '/advanced-ul/ratings', parentKey: 'template-advanced-ui' },
      { key: 'adv-sweet-alert', label: 'Sweet Alert', url: '/advanced-ul/alert', parentKey: 'template-advanced-ui' },
      { key: 'adv-swiper', label: 'Swiper Slider', url: '/advanced-ul/swiper', parentKey: 'template-advanced-ui' },
      { key: 'adv-scrollbar', label: 'Scrollbar', url: '/advanced-ul/scrollbar', parentKey: 'template-advanced-ui' },
      { key: 'adv-toastify', label: 'Toastify', url: '/advanced-ul/toastify', parentKey: 'template-advanced-ui' },
    ],
  },

  {
    key: 'template-charts',
    label: 'Grafikler',
    icon: 'ri:bar-chart-line',
    children: [
      { key: 'chart-area', label: 'Area', url: '/charts/area', parentKey: 'template-charts' },
      { key: 'chart-bar', label: 'Bar', url: '/charts/bar', parentKey: 'template-charts' },
      { key: 'chart-bubble', label: 'Bubble', url: '/charts/bubble', parentKey: 'template-charts' },
      { key: 'chart-candlestick', label: 'Candlestick', url: '/charts/candlestick', parentKey: 'template-charts' },
      { key: 'chart-column', label: 'Column', url: '/charts/column', parentKey: 'template-charts' },
      { key: 'chart-heatmap', label: 'Heatmap', url: '/charts/heatmap', parentKey: 'template-charts' },
      { key: 'chart-line', label: 'Line', url: '/charts/line', parentKey: 'template-charts' },
      { key: 'chart-mixed', label: 'Mixed', url: '/charts/mixed', parentKey: 'template-charts' },
      { key: 'chart-timeline', label: 'Timeline', url: '/charts/timeline', parentKey: 'template-charts' },
      { key: 'chart-boxplot', label: 'Boxplot', url: '/charts/boxplot', parentKey: 'template-charts' },
      { key: 'chart-treemap', label: 'Treemap', url: '/charts/treemap', parentKey: 'template-charts' },
      { key: 'chart-pie', label: 'Pie', url: '/charts/pie', parentKey: 'template-charts' },
      { key: 'chart-radar', label: 'Radar', url: '/charts/radar', parentKey: 'template-charts' },
      { key: 'chart-radial', label: 'RadialBar', url: '/charts/radial-bar', parentKey: 'template-charts' },
      { key: 'chart-scatter', label: 'Scatter', url: '/charts/scatter', parentKey: 'template-charts' },
      { key: 'chart-polar', label: 'Polar Area', url: '/charts/polar', parentKey: 'template-charts' },
    ],
  },

  {
    key: 'template-forms',
    label: 'Formlar',
    icon: 'ri:survey-line',
    children: [
      { key: 'form-basic', label: 'Temel Elemanlar', url: '/forms/basic', parentKey: 'template-forms' },
      { key: 'form-checkbox', label: 'Checkbox & Radio', url: '/forms/checkbox', parentKey: 'template-forms' },
      { key: 'form-select', label: 'Choices Select', url: '/forms/select', parentKey: 'template-forms' },
      { key: 'form-clipboard', label: 'Clipboard', url: '/forms/clipboard', parentKey: 'template-forms' },
      { key: 'form-flatpickr', label: 'Flatpickr', url: '/forms/flat-picker', parentKey: 'template-forms' },
      { key: 'form-validation', label: 'Validation', url: '/forms/validation', parentKey: 'template-forms' },
      { key: 'form-wizard', label: 'Wizard', url: '/forms/wizard', parentKey: 'template-forms' },
      { key: 'form-uploads', label: 'Dosya Yükleme', url: '/forms/file-uploads', parentKey: 'template-forms' },
      { key: 'form-editors', label: 'Editörler', url: '/forms/editors', parentKey: 'template-forms' },
      { key: 'form-input-mask', label: 'Input Mask', url: '/forms/input-mask', parentKey: 'template-forms' },
      { key: 'form-range', label: 'Slider', url: '/forms/range-slider', parentKey: 'template-forms' },
    ],
  },

  {
    key: 'template-tables',
    label: 'Tablolar',
    icon: 'ri:table-line',
    children: [
      { key: 'table-basic', label: 'Basic Tables', url: '/tables/basic', parentKey: 'template-tables' },
      { key: 'table-gridjs', label: 'GridJs', url: '/tables/gridjs', parentKey: 'template-tables' },
    ],
  },

  {
    key: 'template-icons',
    label: 'İkonlar',
    icon: 'ri:pencil-ruler-2-line',
    children: [
      { key: 'icons-box', label: 'Box Icons', url: '/icons/boxicons', parentKey: 'template-icons' },
      { key: 'icons-solar', label: 'Solar Icons', url: '/icons/solaricons', parentKey: 'template-icons' },
    ],
  },

  {
    key: 'template-maps',
    label: 'Haritalar',
    icon: 'ri:road-map-line',
    children: [
      { key: 'maps-google', label: 'Google Maps', url: '/maps/google', parentKey: 'template-maps' },
      { key: 'maps-vector', label: 'Vector Maps', url: '/maps/vector', parentKey: 'template-maps' },
    ],
  },

  {
    key: 'template-badge-menu',
    label: 'Bildirim Menüsü',
    icon: 'ri:shield-star-line',
    badge: { text: '1', variant: 'danger' },
  },

  {
    key: 'template-menu-items',
    label: 'Menü Örnekleri',
    icon: 'ri:share-line',
    children: [
      { key: 'template-menu-items-1', label: 'Menu Items 1', parentKey: 'template-menu-items' },
      {
        key: 'template-menu-items-2',
        label: 'Menu Items 2',
        parentKey: 'template-menu-items',
        children: [
          {
            key: 'template-menu-sub-item',
            label: 'Menu Sub Item',
            parentKey: 'template-menu-items-2',
          },
        ],
      },
    ],
  },

  {
    key: 'template-disabled',
    label: 'Devre Dışı Menü',
    icon: 'ri:prohibited-2-line',
  },
]
