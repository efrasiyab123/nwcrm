import PageTitle from '@/components/PageTitle'
import UyapDavaView from './components/UyapDavaView'

export const dynamic = 'force-dynamic'

export default function UyapDavaPage() {
  return (
    <>
      <PageTitle title="Hukuk İşlemleri" subName="UYAP & Hukuk" />
      <UyapDavaView />
    </>
  )
}
