import PageTitle from '@/components/PageTitle'
import UyapSatisView from './components/UyapSatisView'

export const dynamic = 'force-dynamic'

export default function UyapSatisPage() {
  return (
    <>
      <PageTitle title="Uyap Satış İşlemleri" subName="UYAP & Hukuk" />
      <UyapSatisView />
    </>
  )
}
