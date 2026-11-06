import type { Metadata } from 'next'
import PageTitle from '@/components/PageTitle'
import ShowingFeedbackList from '@/components/crm/ShowingFeedbackList'

export const metadata: Metadata = { title: 'Gösterim Değerlendirmeleri' }

/** Ofisin tüm gösterim yorumları ve teklifleri: arama, teklif filtresi, Excel çıktısı. */
export default function ShowingFeedbacksPage() {
  return (
    <>
      <PageTitle subName="İlanlar" title="Gösterim Değerlendirmeleri" />
      <ShowingFeedbackList />
    </>
  )
}
