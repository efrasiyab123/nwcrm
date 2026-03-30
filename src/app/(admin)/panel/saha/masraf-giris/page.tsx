import PageTitle from '@/components/PageTitle'
import ExpenseEntryView from './components/ExpenseEntryView'

export const dynamic = 'force-dynamic'

export default function MasrafGirisPage() {
  return (
    <>
      <PageTitle title="Masraf Girişi" subName="Saha & Operasyon" />
      <ExpenseEntryView />
    </>
  )
}
