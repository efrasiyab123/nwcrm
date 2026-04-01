import PageTitle from '@/components/PageTitle'
import SmartMatchView from './components/SmartMatchView'
import { getSmartMatchDelegate } from '@/lib/smart-match/delegate'

export const dynamic = 'force-dynamic'

const SmartMatchPage = async () => {
  let initialItems: any[] = []
  try {
    const smartMatch = getSmartMatchDelegate()
    initialItems = await smartMatch.findMany({
      where: { score: { gte: 70 } },
      include: {
        customer: {
          select: { id: true, adSoyad: true, telefon: true, email: true, talepler: true },
        },
        property: {
          select: {
            id: true,
            title: true,
            type: true,
            propertyType: true,
            city: true,
            district: true,
            neighborhood: true,
            price: true,
            currency: true,
            status: true,
            mainimage: true,
          },
        },
      },
      orderBy: [{ score: 'desc' }, { updatedAt: 'desc' }],
      take: 300,
    })
  } catch (error) {
    console.warn('Smart match model not ready yet:', error)
  }

  return (
    <>
      <PageTitle title="Akıllı Eşleşme" subName="CRM" />
      <SmartMatchView initialItems={initialItems} />
    </>
  )
}

export default SmartMatchPage
