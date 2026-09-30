import LogoBox from '@/components/LogoBox'
import React from 'react'
import HoverMenuToggle from './components/HoverMenuToggle'
import SimplebarReactClient from '@/components/wrappers/SimplebarReactClient'
import AppMenu from './components/AppMenu'
import { getMenuItems } from '@/helpers/Manu'
import { serverAccess } from '@/lib/server-record-scope'
import { pagePermission, permits } from '@/lib/access-control'
import type { MenuItemType } from '@/types/menu'

const page = async () => {
  const member = await serverAccess()
  const filter = (items: MenuItemType[]): MenuItemType[] => items.flatMap(item => {
    if (item.children) { const children = filter(item.children); return children.length ? [{ ...item, children }] : [] }
    const permission = item.url ? pagePermission(item.url) : null
    return !permission || member && permits(member, permission) ? [item] : []
  }).filter((item, index, list) => !item.isTitle || list.slice(index + 1).find(next => !next.isTitle) !== undefined)
  const menuItems = filter(getMenuItems())
  return (
    <div className="main-nav" id="leftside-menu-container">
      <div className="crm-brand"><LogoBox /><div className="crm-brand-copy" aria-hidden="true"><strong>New World</strong><span>Ofis çalışma alanı</span></div></div>
      <HoverMenuToggle />
      <SimplebarReactClient className="scrollbar" data-simplebar>
        <AppMenu menuItems={menuItems} />
      </SimplebarReactClient>
    </div>
  )
}

export default page
