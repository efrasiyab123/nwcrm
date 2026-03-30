import { Metadata } from 'next'
import SignIn from './components/SignIn'
export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Giriş Yap' }

const SignInPage = () => {
  return <SignIn />
}

export default SignInPage
