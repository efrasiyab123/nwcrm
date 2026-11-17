import { redirect } from 'next/navigation'

const LegacyMaliklerPage = () => {
  redirect('/customers/list-view?rol=OWNER')
}

export default LegacyMaliklerPage
