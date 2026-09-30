import { serverAccess } from '@/lib/server-record-scope'
import { allRecords } from '@/lib/access-control'
import PageTitle from '@/components/PageTitle'
import SozlesmelerView from './components/SozlesmelerView'

export const dynamic = 'force-dynamic'

export default async function SozlesmelerPage() {
  const actor = await serverAccess()
  return (
    <>
      <PageTitle title="Sözleşmeler" subName="Finans" />
      <SozlesmelerView canManageOffice={!!actor && allRecords(actor.role)} />
    </>
  )
}
