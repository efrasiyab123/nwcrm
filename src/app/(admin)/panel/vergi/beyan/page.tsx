import PageTitle from '@/components/PageTitle'
import BeyanView from './components/BeyanView'

export const dynamic = 'force-dynamic'

export default function VergiBeyanPage() {
  return (
    <>
      <PageTitle title="Beyan Durumu" subName="Belediye & Vergi" />
      <BeyanView />
    </>
  )
}
