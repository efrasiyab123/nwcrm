import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default function BordroRaporlarPage() {
  redirect('/panel/finans/bordro')
}
