import PageTitle from '@/components/PageTitle'
import ProfileForm from './components/ProfileForm'
import type { Metadata } from 'next'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Profil' }

const ProfilePage = () => {
  return (
    <>
      <PageTitle title="Profil" subName="Hesap" />
      <ProfileForm />
    </>
  )
}

export default ProfilePage
