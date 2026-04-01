import { MenuItemType } from '@/types/menu'

const COMING_SOON_URLS = new Set<string>([
  '/panel/hizli-mesajlar',
  '/panel/crm/uyelik-onay',
  '/panel/crm/musteri-panel-ayar',
  '/panel/proje/devam-eden',
  '/panel/proje/ilerleme',
  '/panel/proje/ruhsat',
  '/panel/proje/tescil',
  '/panel/ruhsat/yapi',
  '/panel/ruhsat/iskan',
  '/panel/ruhsat/enerji-kimlik',
  '/panel/ruhsat/kat-irtifak',
  '/panel/personel/tedarikciler',
  '/panel/personel/logs',
  '/panel/personel/onay-bekleyenler',
])

function applyComingSoon(items: MenuItemType[]): MenuItemType[] {
  return items.map((item) => {
    const children = item.children ? applyComingSoon(item.children) : undefined
    if (item.url && COMING_SOON_URLS.has(item.url)) {
      return {
        ...item,
        isDisabled: true,
        badge: { variant: 'warning', text: 'Yakında' },
        children,
      }
    }
    return { ...item, children }
  })
}

export const MENU_ITEMS: MenuItemType[] = applyComingSoon([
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
    url: '/profile',
  },
  {
    key: 'shortcut-messages',
    label: 'Mesajlar',
    icon: 'ri:message-3-line',
    url: '/messages', // mesajlar.php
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
        url: '/dashboards/analytics', // admin.php
        parentKey: 'general-admin',
      },
      {
        key: 'agenda',
        label: 'Ajanda & Takvim',
        url: '/pages/calendar', // ajanda.php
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
        url: '/messages', // chat.php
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
        url: '/customers/list-view', // musteriler.php
        parentKey: 'crm-customer',
      },
      {
        key: 'owners-sellers',
        label: 'Malikler (Satıcı)',
        url: '/owners/list-view',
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
        key: 'payroll',
        label: 'Bordro',
        url: '/panel/finans/bordro',
        parentKey: 'finance-accounting',
      },
      {
        key: 'invoices-receipts',
        label: 'Fatura & Makbuz',
        url: '/panel/finans/faturalar', // faturalar.php
        parentKey: 'finance-accounting',
      },
      {
        key: 'cari-hesaplar',
        label: 'Cari Hesaplar',
        url: '/panel/finans/cari-hesaplar',
        parentKey: 'finance-accounting',
      },
      {
        key: 'staff-progress-pay',
        label: 'Personel Hakedişleri',
        url: '/panel/finans/hakedis', // hakedisler.php
        parentKey: 'finance-accounting',
      },
      {
        key: 'reports-center',
        label: 'Raporlar',
        url: '/panel/finans/raporlar',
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
        label: 'Kontratlar & Sözleşmeler',
        url: '/panel/kira/kontratlar', // kira_kontratlar.php
        parentKey: 'rentals',
      },
      
      {
        key: 'rental-tracking',
        label: 'Kiralama Takip',
        url: '/panel/kira/takip', // kira_takip.php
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
        url: '/post/create', // blog_ekle.php
        parentKey: 'blog-management',
      },
      {
        key: 'blog-list',
        label: 'Blog Listele',
        url: '/post', // blog_liste.php
        parentKey: 'blog-management',
      },
      {
        key: 'blog-approval',
        label: 'Onay Bekleyen Yazılar',
        url: '/post', // blog_onay.php
        parentKey: 'blog-management',
      },
      {
        key: 'blog-settings',
        label: 'Blog Sayfa Ayarları',
        url: '/post', // blog_ayar.php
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

])
