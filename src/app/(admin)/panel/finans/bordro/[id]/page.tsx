import PageTitle from '@/components/PageTitle'
import BordroDetayView from '../components/BordroDetayView'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }> }

export default async function BordroDetayByIdPage({ params }: Props) {
  const { id } = await params
  return (
    <>
      <PageTitle title="Bordro Detayı" subName="Bordro" />
      <BordroDetayView payrollId={id} />
    </>
  )
}
