import PageTitle from '@/components/PageTitle'
import PersonelYetkiView from './components/PersonelYetkiView'

export const dynamic = 'force-dynamic'

export default function PersonelKullanicilarPage() {
  return (
    <>
      <PageTitle title="Personel Yetki Yönetimi" subName="Müşteri & Personel" />
      <PersonelYetkiView />
    </>
  )
}
