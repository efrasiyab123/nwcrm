import dotenv from 'dotenv'
dotenv.config()
dotenv.config({ path: '.env.local', override: true })

import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import { hash } from 'bcryptjs'

const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error('DATABASE_URL is not set')
const pool = new Pool({ connectionString })
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

const EXPENSE_CATEGORIES: { name: string; code?: string; subcategories: string[] }[] = [
  {
    name: 'Ulaşım & Seyahat',
    subcategories: ['Yakıt gideri', 'Toplu taşıma (otobüs, metro, tren)', 'Taksi', 'Araç kiralama', 'Otopark', 'HGS / OGS', 'Uçak bileti', 'Şehirler arası yol masrafı'],
  },
  {
    name: 'Yemek & Günlük Harcamalar',
    subcategories: ['Günlük yemek', 'Yol yemeği', 'Müşteri yemeği', 'Harcırah (günlük/haftalık)'],
  },
  {
    name: 'Konaklama',
    subcategories: ['Otel', 'Pansiyon', 'Günlük kiralık ev', 'Konaklama vergisi / ekstra bedeller'],
  },
  {
    name: 'Saha & İş Giderleri',
    subcategories: ['İş ekipmanı alımı', 'El aletleri', 'Sarf malzemesi', 'Güvenlik ekipmanı (baret, eldiven vs.)', 'Teknik malzeme', 'Küçük tamir masrafları'],
  },
  {
    name: 'İletişim',
    subcategories: ['Telefon faturası', 'Mobil internet', 'Kontör / paket', 'Saha hattı masrafları'],
  },
  {
    name: 'Resmi & Zorunlu Giderler',
    subcategories: ['Evrak masrafları', 'Noter', 'Ruhsat / izin bedelleri', 'Harçlar'],
  },
  {
    name: 'Personel ile İlgili Diğer',
    subcategories: ['Sağlık gideri (işle ilgili)', 'İSG harcamaları', 'Eğitim / sertifika ücretleri', 'Zorunlu testler'],
  },
  {
    name: 'Diğer',
    subcategories: ['Açıklamalı serbest masraf'],
  },
]

async function seedExpenseCategories() {
  const count = await prisma.expenseCategory.count()
  if (count > 0) return
  for (let i = 0; i < EXPENSE_CATEGORIES.length; i++) {
    const cat = EXPENSE_CATEGORIES[i]
    const created = await prisma.expenseCategory.create({
      data: {
        name: cat.name,
        code: cat.code ?? null,
        order: i + 1,
        subcategories: {
          create: cat.subcategories.map((name, j) => ({ name, order: j + 1 })),
        },
      },
    })
    console.log('Masraf kategorisi eklendi:', created.name)
  }
}

const CASH_INCOME_CATEGORIES = [
  { name: 'Satış Geliri (Ürün/Hizmet)', sub: ['Ürün satışı', 'Hizmet geliri'] },
  { name: 'Kira Geliri', sub: ['Gayrimenkul kirası', 'Diğer kira'] },
  { name: 'Danışmanlık/Hizmet', sub: ['Danışmanlık', 'Komisyon geliri'] },
  { name: 'Diğer Gelir', sub: ['Diğer'] },
  { name: 'Kur Farkı Geliri', sub: ['Kur farkı'] },
  { name: 'Faiz Geliri', sub: ['Faiz'] },
]
const CASH_EXPENSE_CATEGORIES = [
  { name: 'Ofis Giderleri', sub: ['Kırtasiye', 'İnternet', 'Kira', 'Elektrik/Su'] },
  { name: 'Personel Giderleri', sub: ['Avans', 'Harcırah', 'Masraf', 'Maaş'] },
  { name: 'Araç Giderleri', sub: ['Yakıt', 'Bakım', 'Otopark', 'HGS/OGS'] },
  { name: 'Pazarlama/Reklam', sub: ['Reklam', 'Pazarlama'] },
  { name: 'Komisyon', sub: ['Komisyon'] },
  { name: 'Vergi/Harç/Resmi Ödeme', sub: ['Vergi', 'Harç', 'Resmi ödeme'] },
  { name: 'Tedarik/Alım', sub: ['Mal alımı', 'Hizmet alımı'] },
  { name: 'Kargo/Lojistik', sub: ['Kargo', 'Lojistik'] },
  { name: 'Diğer Gider', sub: ['Diğer'] },
]

async function seedAccounts() {
  if ((await prisma.account.count()) > 0) return
  await prisma.account.create({
    data: {
      name: 'Kasa TL',
      type: 'KASA',
      currency: 'TRY',
      openingBalance: 0,
      order: 1,
    },
  })
  await prisma.account.create({
    data: {
      name: 'Banka TL',
      type: 'BANKA',
      currency: 'TRY',
      openingBalance: 0,
      order: 2,
    },
  })
  console.log('Varsayılan hesaplar (Kasa TL, Banka TL) eklendi.')
}

async function seedCashCategories() {
  if ((await prisma.cashCategory.count()) > 0) return
  for (let i = 0; i < CASH_INCOME_CATEGORIES.length; i++) {
    const c = CASH_INCOME_CATEGORIES[i]
    await prisma.cashCategory.create({
      data: {
        type: 'INCOME',
        name: c.name,
        order: i + 1,
        subcategories: { create: c.sub.map((name, j) => ({ name, order: j + 1 })) },
      },
    })
  }
  for (let i = 0; i < CASH_EXPENSE_CATEGORIES.length; i++) {
    const c = CASH_EXPENSE_CATEGORIES[i]
    await prisma.cashCategory.create({
      data: {
        type: 'EXPENSE',
        name: c.name,
        order: i + 1,
        subcategories: { create: c.sub.map((name, j) => ({ name, order: j + 1 })) },
      },
    })
  }
  console.log('Kasa gelir/gider kategorileri eklendi.')
}

async function main() {
  const existing = await prisma.user.findFirst()
  if (!existing) {
    const passwordHash = await hash('Admin123!', 12)
    await prisma.user.create({
      data: {
        email: 'admin@example.com',
        passwordHash,
        firstName: 'Admin',
        lastName: 'User',
        role: 'Admin',
      },
    })
    console.log('İlk admin kullanıcı oluşturuldu: admin@example.com / Admin123!')
  }
  await seedExpenseCategories()
  await seedAccounts()
  await seedCashCategories()
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e)
    prisma.$disconnect()
    process.exit(1)
  })
