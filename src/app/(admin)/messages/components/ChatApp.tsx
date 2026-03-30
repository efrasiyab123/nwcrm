'use client'
import { useEffect, useState } from 'react'
import { Col, Offcanvas } from 'react-bootstrap'

import type { UserType } from '@/types/data'
import ChatArea from './ChatArea'
import ChatLeftSidebar from './ChatLeftSidebar'
import { useChatContext } from '@/context/useChatContext'

const fetchChatUsers = async () => {
  const res = await fetch('/api/chat/contacts', { cache: 'no-store' })
  if (!res.ok) return []
  const data = (await res.json().catch(() => [])) as Array<{
    id: string
    email: string
    name: string
    avatar?: string | null
    message?: string
    time?: string
  }>
  return data
    .map(
      (u): UserType => ({
        id: u.id,
        name: u.name || u.email,
        avatar: u.avatar || '',
        email: u.email,
        mutualCount: 0,
        contact: '',
        activityStatus: 'online',
        languages: [],
        status: 'Active',
        time: u.time ? new Date(u.time) : new Date(),
        message: u.message || '',
        location: '',
      }),
    )
}

const ChatApp = () => {
  const [selectedUser, setSelectedUser] = useState<UserType | null>(null)
  const [selectedGroup, setSelectedGroup] = useState<{ id: string; name: string } | null>(null)
  const [users, setUsers] = useState<UserType[]>([])
  const [loading, setLoading] = useState(true)
  const { chatList } = useChatContext()

  useEffect(() => {
    const fetchInitial = async () => {
      setLoading(true)
      const list = await fetchChatUsers()
      setUsers(list || [])
      setSelectedUser(list?.[0] || null)
      setLoading(false)
    }
    fetchInitial()
  }, [])

  const onUserChange = async (user: UserType) => {
    setSelectedGroup(null)
    setSelectedUser(user)
  }

  const onGroupChange = (group: { id: string; name: string }) => {
    setSelectedUser(null)
    setSelectedGroup(group)
  }

  if (loading) {
    return (
      <Col xs={12}>
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
          <p className="mt-2 text-muted">Yükleniyor...</p>
        </div>
      </Col>
    )
  }

  return (
    <>
      <Col xxl={3}>
        {users.length > 0 && (selectedUser || selectedGroup) && (
          <>
            <Offcanvas
              show={chatList.open}
              onHide={chatList.toggle}
              className="offcanvas-xxl offcanvas-start h-100"
              tabIndex={-1}
              id="Contactoffcanvas"
              aria-labelledby="ContactoffcanvasLabel">
              <ChatLeftSidebar users={users} onUserSelect={onUserChange} onGroupSelect={onGroupChange} selectedUser={selectedUser || users[0]} />
            </Offcanvas>
            <div className="d-none d-xxl-block">
              <ChatLeftSidebar users={users} onUserSelect={onUserChange} onGroupSelect={onGroupChange} selectedUser={selectedUser || users[0]} />
            </div>
          </>
        )}
      </Col>

      <Col xxl={9}>
        {selectedUser || selectedGroup ? (
          <ChatArea selectedUser={selectedUser} selectedGroup={selectedGroup} />
        ) : (
          <div className="d-flex align-items-center justify-content-center bg-light rounded p-5">
            <p className="text-muted mb-0">Sohbet başlatmak için soldan bir kişi seçin.</p>
          </div>
        )}
      </Col>
    </>
  )
}

export default ChatApp
