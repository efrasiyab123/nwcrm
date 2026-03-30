import PageTitle from '@/components/PageTitle'
import UyapIcraView from './components/UyapIcraView'

export const dynamic = 'force-dynamic'

export default function UyapIcraPage() {
  return (
    <>
      <PageTitle title="İcra İşlemleri" subName="UYAP & Hukuk" />
      <UyapIcraView />
    </>
  )
}
