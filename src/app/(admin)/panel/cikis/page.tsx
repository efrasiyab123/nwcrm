'use client'

import { useEffect } from 'react'
import { signOut } from 'next-auth/react'
import { disableDeviceReminders } from '@/lib/reminder-browser'

const LogoutPage = () => {
  useEffect(() => {
    void disableDeviceReminders().catch(() => {}).finally(() => signOut({ callbackUrl: '/auth/sign-in' }))
  }, [])

  return (
    <div className="container py-5 text-center">
      <h5 className="mb-2">Cikis yapiliyor...</h5>
      <p className="text-muted mb-0">Lutfen bekleyin.</p>
    </div>
  )
}

export default LogoutPage
