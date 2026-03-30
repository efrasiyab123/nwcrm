import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default function BordroOnayPage() {
  redirect('/panel/finans/bordro')
}
