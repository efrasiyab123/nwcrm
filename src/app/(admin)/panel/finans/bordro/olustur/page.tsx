import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default function BordroOlusturPage() {
  redirect('/panel/finans/bordro')
}
