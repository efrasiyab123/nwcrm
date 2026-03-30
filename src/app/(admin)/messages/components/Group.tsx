'use client'
import { useEffect, useState } from 'react'
import { Button, Form, Modal } from 'react-bootstrap'

import IconifyIcon from '@/components/wrappers/IconifyIcon'
import SimplebarReactClient from '@/components/wrappers/SimplebarReactClient'
import { toast } from 'react-toastify'

type UiGroup = {
  id: string
  name: string
  description: string
  memberCount: number
  joined: boolean
  isAdmin?: boolean
}

const Group = ({ onGroupSelect }: { onGroupSelect: (group: { id: string; name: string }) => void }) => {
  const [groups, setGroups] = useState<UiGroup[]>([])
  const [loading, setLoading] = useState(false)
  const [personnel, setPersonnel] = useState<Array<{ id: string; name: string; email: string }>>([])
  const [showAddMemberModal, setShowAddMemberModal] = useState(false)
  const [selectedGroupForMember, setSelectedGroupForMember] = useState<UiGroup | null>(null)
  const [selectedMemberId, setSelectedMemberId] = useState('')

  const loadGroups = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/chat/groups', { cache: 'no-store' })
      const data = (await res.json().catch(() => [])) as Array<{
        id: string
        name: string
        description: string
        memberCount: number
        joined: boolean
        isAdmin?: boolean
      }>
      setGroups(Array.isArray(data) ? data : [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadGroups()
  }, [])

  const createGroup = async () => {
    const name = (typeof window !== 'undefined' ? window.prompt('Grup adı girin:') : '')?.trim()
    if (!name) return
    const description = (typeof window !== 'undefined' ? window.prompt('Kisa aciklama (opsiyonel):') : '')?.trim() || ''
    const res = await fetch('/api/chat/groups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description }),
    })
    if (!res.ok) {
      toast.error('Grup olusturulamadi')
      return
    }
    await loadGroups()
    toast.success(`"${name}" grubu oluşturuldu`)
  }

  const toggleMembership = async (group: UiGroup) => {
    const action = group.joined ? 'leave' : 'join'
    const res = await fetch(`/api/chat/groups/${group.id}/membership`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    if (!res.ok) {
      toast.error('Islem basarisiz')
      return
    }
    await loadGroups()
    toast.success(group.joined ? 'Gruptan cikildi' : 'Gruba katilindi')
  }

  const addMember = async (group: UiGroup) => {
    setSelectedGroupForMember(group)
    setSelectedMemberId('')
    setShowAddMemberModal(true)

    const res = await fetch('/api/users', { cache: 'no-store' })
    const data = (await res.json().catch(() => [])) as Array<{
      id: string
      email: string
      firstName: string | null
      lastName: string | null
      isActive?: boolean
    }>
    const activePersonnel = (Array.isArray(data) ? data : [])
      .filter((u) => u.isActive !== false)
      .map((u) => ({
        id: u.id,
        email: u.email,
        name: [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email,
      }))
    setPersonnel(activePersonnel)
  }

  const submitAddMember = async () => {
    if (!selectedGroupForMember || !selectedMemberId) return
    const res = await fetch(`/api/chat/groups/${selectedGroupForMember.id}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: selectedMemberId }),
    })
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    if (!res.ok) {
      toast.error(data.error || 'Kisi eklenemedi')
      return
    }
    toast.success('Kisi gruba eklendi')
    setShowAddMemberModal(false)
    setSelectedGroupForMember(null)
    setSelectedMemberId('')
    await loadGroups()
  }

  return (
    <>
      <SimplebarReactClient className="px-2 mb-3 chat-setting-height">
      <div className="d-flex flex-column h-100 border-bottom">
        <div
          className="d-flex align-items-center bg-light bg-opacity-75 p-2 mb-1 rounded cursor-pointer"
          role="button"
          tabIndex={0}
          onClick={createGroup}
          onKeyDown={(e) => e.key === 'Enter' && createGroup()}>
            <div className="position-relative">
              <div className="avatar flex-shrink-0">
                <span className="avatar-title bg-primary text-white fs-4 rounded-circle">
                  <IconifyIcon icon="ri:group-line" />
                </span>
              </div>
            </div>
            <div className="d-block ms-3 flex-grow-1">
              <h5 className="mb-0 fw-medium">Yeni Grup Oluştur</h5>
            </div>
          </div>
      </div>
      {loading && <div className="text-muted small p-2">Yukleniyor...</div>}
      {groups.map((group, idx) => (
        <div className={`d-flex flex-column h-100 ${groups.length - 1 !== idx ? 'border-bottom' : ''}`} key={group.id}>
          <div
            className="d-flex align-items-center p-2 mb-1 rounded cursor-pointer"
            role="button"
            tabIndex={0}
            onClick={() => onGroupSelect({ id: group.id, name: group.name })}
            onKeyDown={(e) =>
              e.key === 'Enter' && onGroupSelect({ id: group.id, name: group.name })
            }>
              <div className="position-relative">
                <div className="avatar flex-shrink-0">
                  <span className="avatar-title bg-primary-subtle text-primary fw-medium fs-4 rounded-circle">
                    {group.name.slice(0, 1)}
                  </span>
                </div>
                <span className="position-absolute bottom-0 end-0  p-1 bg-success border border-light border-2 rounded-circle">
                  <span className="visually-hidden">New alerts</span>
                </span>
              </div>
              <div className="d-block ms-3 flex-grow-1">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <h5 className="mb-0">{group.name}</h5>
                  <div>
                    <p className="text-muted fs-13 mb-0">{group.memberCount} uye</p>
                  </div>
                </div>
                <div className="d-flex justify-content-between align-items-center">
                  <p className="mb-0 text-muted d-flex align-items-center gap-1">
                    {group.description || 'Aciklama yok'}
                  </p>
                  <div className="d-flex gap-1">
                    {group.joined && group.isAdmin && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-success"
                        onClick={(e) => {
                          e.stopPropagation()
                          addMember(group)
                        }}>
                        Kisi Ekle
                      </button>
                    )}
                    <button
                      type="button"
                      className={`btn btn-sm ${group.joined ? 'btn-outline-danger' : 'btn-outline-primary'}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleMembership(group)
                      }}>
                      {group.joined ? 'Cik' : 'Katil'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
      ))}
      </SimplebarReactClient>
      <Modal show={showAddMemberModal} onHide={() => setShowAddMemberModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Gruba Kisi Ekle</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="mb-2 fw-semibold">{selectedGroupForMember?.name}</div>
          <Form.Select value={selectedMemberId} onChange={(e) => setSelectedMemberId(e.target.value)}>
            <option value="">Personel secin</option>
            {personnel.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.email})
              </option>
            ))}
          </Form.Select>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowAddMemberModal(false)}>
            Vazgec
          </Button>
          <Button variant="primary" onClick={submitAddMember} disabled={!selectedMemberId}>
            Ekle
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}

export default Group
