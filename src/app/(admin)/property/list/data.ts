import { currency } from '@/context/constants'

export type PropertyStatType = {
  title: string
  amount: string
  icon: string
  change: number
  variant: string
}

export const propertyStatData: PropertyStatType[] = [
  {
    title: 'Toplam Gelir',
    amount: `${currency}12.781,09`,
    icon: 'solar:wallet-money-broken',
    change: 34.4,
    variant: 'success',
  },
  {
    title: 'Toplam İlan',
    amount: 'Adet',
    icon: 'solar:home-broken',
    change: 8.5,
    variant: 'danger',
  },
  {
    title: 'Satılan',
    amount: 'Adet',
    icon: 'solar:dollar-broken',
    change: 17,
    variant: 'success',
  },
  {
    title: 'Kiralanan',
    amount: 'Adet',
    icon: 'solar:key-minimalistic-square-broken',
    change: 12,
    variant: 'danger',
  },
]
