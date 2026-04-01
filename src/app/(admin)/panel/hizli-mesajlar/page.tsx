import PageTitle from '@/components/PageTitle'
import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { options } from '@/app/api/auth/[...nextauth]/options'
import HizliMesajlarClient from './components/HizliMesajlarClient'
import { Alert } from 'react-bootstrap'

export default async function HizliMesajlarPage() {
  const session = await getServerSession(options)
  if (!session?.user?.id) redirect('/auth/sign-in')
  const role = String(session.user.role || '').toLowerCase()
  const isAdmin = role === 'admin' || role === 'superadmin'
  return (
    <>
      <PageTitle title="Patron Çağrısı" subName="Yönetim" />
      {!isAdmin ? (
        <Alert variant="danger" className="mb-0">
          Bu ekran sadece admin kullanıcılar içindir.
        </Alert>
      ) : (
        <HizliMesajlarClient />
      )}
    </>
  )
}
