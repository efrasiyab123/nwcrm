'use client'

import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'

export type CustomerPreview = {
  adSoyad?: string
  tip?: string
  firmaAdi?: string
  email?: string
  telefon?: string
  telefon2?: string
  adres?: string
  sehir?: string
  ilce?: string
  mahalle?: string
  kaynak?: string
  puan?: number
  etiketler?: string
  sevmez?: string
  ozelNot?: string
  taleplerCount: number
  timelineCount: number
}

type ContextValue = {
  preview: CustomerPreview
  setPreview: (p: Partial<CustomerPreview> | ((prev: CustomerPreview) => CustomerPreview)) => void
}

const defaultPreview: CustomerPreview = {
  taleplerCount: 0,
  timelineCount: 0,
}

const CustomerAddPreviewContext = createContext<ContextValue | null>(null)

export function CustomerAddPreviewProvider({ children }: { children: ReactNode }) {
  const [preview, setPreviewState] = useState<CustomerPreview>(defaultPreview)
  const setPreview = useCallback((p: Partial<CustomerPreview> | ((prev: CustomerPreview) => CustomerPreview)) => {
    setPreviewState((prev) => (typeof p === 'function' ? p(prev) : { ...prev, ...p }))
  }, [])
  return (
    <CustomerAddPreviewContext.Provider value={{ preview, setPreview }}>
      {children}
    </CustomerAddPreviewContext.Provider>
  )
}

export function useCustomerAddPreview() {
  const ctx = useContext(CustomerAddPreviewContext)
  if (!ctx) return { preview: defaultPreview, setPreview: () => {} }
  return ctx
}
