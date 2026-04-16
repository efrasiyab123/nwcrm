import type { Metadata } from 'next'
import CvBasvuruForm from './components/CvBasvuruForm'

export const metadata: Metadata = {
  title: 'Kariyer Başvuru Formu',
  description: 'New World Emlak kariyer başvuru formu',
}

const CvBasvuruPage = () => {
  return (
    <div className="min-vh-100 bg-light">
      <div className="container">
        <CvBasvuruForm />
      </div>
    </div>
  )
}

export default CvBasvuruPage
