import PageTitle from '@/components/PageTitle'
import DegerArtisView from './components/DegerArtisView'

export const dynamic = 'force-dynamic'

export default function DegerArtisPage() {
  return (
    <>
      <PageTitle title="Değer Artış Kazancı" subName="Belediye & Vergi" />
      <DegerArtisView />
    </>
  )
}
