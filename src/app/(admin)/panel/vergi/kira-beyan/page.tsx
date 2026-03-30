import PageTitle from '@/components/PageTitle'
import KiraBeyanView from './components/KiraBeyanView'

export const dynamic = 'force-dynamic'

export default function KiraGeliriBeyanPage() {
  return (
    <>
      <PageTitle title="Kira Geliri Beyanı" subName="Belediye & Vergi" />
      <KiraBeyanView />
    </>
  )
}
