 'use client'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import SimplebarReactClient from '@/components/wrappers/SimplebarReactClient'
import Image from 'next/image'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'
import { Col, Dropdown, DropdownItem, DropdownMenu, DropdownToggle, Row } from 'react-bootstrap'
import AppAvatar from '@/components/ui/AppAvatar'

type NotificationItemType = {
  from: string
  content: string
  icon: string | null
}

const NotificationItem = ({ from, content, icon }: NotificationItemType) => {
  return (
    <DropdownItem className="py-3 border-bottom text-wrap">
      <div className="d-flex">
        <div className="flex-shrink-0">
          {icon ? (
            <AppAvatar src={icon} className="img-fluid me-2 avatar-sm rounded-circle" alt="avatar-1" size={36} />
          ) : (
            <div className="avatar-sm me-2">
              <span className="avatar-title bg-soft-info text-info fs-20 rounded-circle">{from.charAt(0).toUpperCase()}</span>
            </div>
          )}
        </div>
        <div className="flex-grow-1">
          <p className="mb-0 fw-semibold">{from}</p>
          <p className="mb-0 text-wrap">{content}</p>
        </div>
      </div>
    </DropdownItem>
  )
}

const STORAGE_KEY = 'topbar.notifications.read'

const Notifications = () => {
  const [notificationList, setNotificationList] = useState<NotificationItemType[]>([])
  const [readIds, setReadIds] = useState<number[]>([])

  useEffect(() => {
    fetch('/api/notifications', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { items?: NotificationItemType[] }) => setNotificationList(Array.isArray(d.items) ? d.items : []))
      .catch(() => setNotificationList([]))
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      const parsed = raw ? (JSON.parse(raw) as number[]) : []
      setReadIds(Array.isArray(parsed) ? parsed : [])
    } catch {
      setReadIds([])
    }
  }, [])

  const unreadCount = Math.max(0, notificationList.length - readIds.length)

  const clearAll = () => {
    const ids = notificationList.map((_, i) => i)
    setReadIds(ids)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
    } catch {
      // no-op
    }
  }
  return (
    <Dropdown className="topbar-item ">
      <DropdownToggle
        as={'a'}
        type="button"
        className="topbar-button position-relative content-none"
        id="page-header-notifications-dropdown"
        data-bs-toggle="dropdown"
        aria-haspopup="true"
        aria-expanded="false">
        <IconifyIcon icon="ri:notification-3-line" className="fs-24 align-middle " />
        {unreadCount > 0 && (
          <span className="position-absolute topbar-badge fs-10 translate-middle badge bg-danger rounded-pill">
            {unreadCount}
            <span className="visually-hidden">okunmamis bildirim</span>
          </span>
        )}
      </DropdownToggle>
      <DropdownMenu className="py-0 dropdown-lg dropdown-menu-end" aria-labelledby="page-header-notifications-dropdown">
        <div className="p-3 border-top-0 border-start-0 border-end-0 border-dashed border">
          <Row className="align-items-center">
            <Col>
              <h6 className="m-0 fs-16 fw-semibold"> Bildirimler</h6>
            </Col>
            <Col xs={'auto'}>
              <button type="button" className="btn btn-link p-0 text-dark text-decoration-underline" onClick={clearAll}>
                <small>Tümünü temizle</small>
              </button>
            </Col>
          </Row>
        </div>
        <SimplebarReactClient style={{ maxHeight: 280 }}>
          {notificationList.map((notification, idx) => (
            <NotificationItem key={idx} {...notification} />
          ))}
        </SimplebarReactClient>
        <div className="text-center py-3">
          <Link href="/panel/gorevler" className="btn btn-primary btn-sm">
            Tüm bildirimler <IconifyIcon icon="bx:right-arrow-alt" className="ms-1" />
          </Link>
        </div>
      </DropdownMenu>
    </Dropdown>
  )
}

export default Notifications
