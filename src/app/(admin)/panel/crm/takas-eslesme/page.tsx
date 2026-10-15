import type { Metadata } from 'next'
import PageTitle from '@/components/PageTitle'
import ExchangeMatchesView from './components/ExchangeMatchesView'

export const metadata: Metadata = { title: 'Takas eşleştirme' }

export default function ExchangeMatchesPage() {
  return (
    <>
      <PageTitle subName="Müşteriler" title="Takas eşleştirme" />
      <ExchangeMatchesView />
    </>
  )
}
