import PageTitle from '@/components/PageTitle'
import RuhsatProjeView from '../proje/components/RuhsatProjeView'

export const dynamic = 'force-dynamic'

export default function RuhsatEnerjiKimlikPage() {
  return (
    <>
      <PageTitle title="Enerji Kimlik" subName="Ruhsat İşlemleri" />
      <RuhsatProjeView preset={{ mode: 'PROGRESS', tab: 'MISSING', contractType: 'OZEL_TAAHHUT' }} />
    </>
  )
}
