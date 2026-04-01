import PageTitle from '@/components/PageTitle'
import { getServerSession } from 'next-auth'
import { notFound } from 'next/navigation'
import { options } from '@/app/api/auth/[...nextauth]/options'
import HizliMesajlarClient from './components/HizliMesajlarClient'

export default async function HizliMesajlarPage() {
  const session = await getServerSession(options)
  if (!session?.user?.id || session.user.role !== 'Admin') notFound()
  return (
    <>
      <PageTitle title="Patron Çağrısı" subName="Yönetim" />
      <HizliMesajlarClient />
    </>
  )
}
