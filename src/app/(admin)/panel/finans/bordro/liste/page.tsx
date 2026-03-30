import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default function BordroListePage() {
  redirect('/panel/finans/bordro')
}
