import { serverAccess } from '@/lib/server-record-scope'
import { isAdmin } from '@/lib/access-control'
import PageTitle from '@/components/PageTitle'
import HakedisView from './components/HakedisView'

export const dynamic = 'force-dynamic'

export default async function HakedisPage() {
  const actor = await serverAccess()
  return (
    <>
      <PageTitle title="Personel Hakedişleri" subName="Finans" />
      <HakedisView canManage={!!actor && isAdmin(actor.role)} />
    </>
  )
}
