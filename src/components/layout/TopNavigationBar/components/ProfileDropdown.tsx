'use client'
import AppAvatar from '@/components/ui/AppAvatar'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import Link from 'next/link'
import { signOut } from 'next-auth/react'
import { disableDeviceReminders } from '@/lib/reminder-browser'
import { Dropdown, DropdownHeader, DropdownItem, DropdownMenu, DropdownToggle } from 'react-bootstrap'
import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'

const ProfileDropdown = () => {
  const { data: session } = useSession()
  const displayName = session?.user?.name ?? session?.user?.email ?? 'Kullanıcı'
  const [liveAvatar, setLiveAvatar] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    let active = true
    const refresh = () =>
      fetch('/api/profile', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { avatar?: string | null } | null) => {
          if (active && d) setLiveAvatar(d.avatar ?? null)
        })
        .catch(() => undefined)
    void refresh()
    window.addEventListener('crm:profile-updated', refresh)
    return () => {
      active = false
      window.removeEventListener('crm:profile-updated', refresh)
    }
  }, [session?.user?.image, session?.user?.id])

  const avatarSrc = liveAvatar === undefined ? session?.user?.image : (liveAvatar ?? undefined)

  return (
    <Dropdown className="topbar-item" drop="down">
      <DropdownToggle
        as={'a'}
        type="button"
        className="topbar-button content-none"
        id="page-header-user-dropdown "
        data-bs-toggle="dropdown"
        aria-haspopup="true"
        aria-expanded="false">
        <span className="d-flex align-items-center">
          <AppAvatar className="rounded-circle" size={32} src={avatarSrc} alt="Profil fotoğrafınız" />
        </span>
      </DropdownToggle>
      <DropdownMenu className="dropdown-menu-end">
        <DropdownHeader as={'h6'} className="dropdown-header">
          {displayName}
        </DropdownHeader>
        <DropdownItem as={Link} href="/profile">
          <IconifyIcon icon="solar:user-circle-broken" className="align-middle me-2 fs-18" />
          <span className="align-middle">Profili Düzenle</span>
        </DropdownItem>
        <DropdownItem as={Link} href="/support/faqs">
          <IconifyIcon icon="solar:help-broken" className="align-middle me-2 fs-18" />
          <span className="align-middle">Yardım</span>
        </DropdownItem>
        <DropdownItem as={Link} href="/auth/lock-screen">
          <IconifyIcon icon="solar:lock-keyhole-broken" className="align-middle me-2 fs-18" />
          <span className="align-middle">Ekranı Kilitle</span>
        </DropdownItem>
        <div className="dropdown-divider my-1" />
        <DropdownItem
          as="button"
          className="text-danger"
          onClick={async () => {
            await disableDeviceReminders().catch(() => {})
            await signOut({ callbackUrl: '/auth/sign-in' })
          }}>
          <IconifyIcon icon="solar:logout-3-broken" className="align-middle me-2 fs-18" />
          <span className="align-middle">Çıkış</span>
        </DropdownItem>
      </DropdownMenu>
    </Dropdown>
  )
}

export default ProfileDropdown
