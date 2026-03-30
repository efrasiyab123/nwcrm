import { Metadata } from 'next'
import SignUp from './components/SignUp'
export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Kayıt Ol' }

const SignUpPage = () => {
  return <SignUp />
}

export default SignUpPage
