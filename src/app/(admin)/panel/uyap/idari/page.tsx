import PageTitle from '@/components/PageTitle'
import UyapIdariView from './components/UyapIdariView'

export const dynamic = 'force-dynamic'

export default function UyapIdariPage() {
  return (
    <>
      <PageTitle title="İdari Yargı" subName="UYAP & Hukuk" />
      <UyapIdariView />
    </>
  )
}
