import PageTitle from '@/components/PageTitle'
import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { options } from '@/app/api/auth/[...nextauth]/options'
import { Alert } from 'react-bootstrap'
import WhatsappClient from './components/WhatsappClient'

export const metadata = { title: 'WhatsApp Modülü' }

export default async function WhatsappModulePage() {
  const session = await getServerSession(options)
  if (!session?.user?.id) redirect('/auth/sign-in')
  const role = String(session.user.role || '').toLowerCase()
  const isAdmin = role === 'admin' || role === 'superadmin'

  return (
    <>
      <PageTitle title="WhatsApp Modülü" subName="Yönetim" />
      {!isAdmin ? (
        <Alert variant="danger" className="mb-0">
          Bu ekran sadece admin kullanıcılar içindir.
        </Alert>
      ) : (
        <WhatsappClient />
      )}
    </>
  )
}
