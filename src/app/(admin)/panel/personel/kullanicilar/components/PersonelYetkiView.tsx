'use client'

import { useEffect, useMemo, useState } from 'react'
import { passwordProblem } from '@/lib/password-policy'
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Form, Modal, Table } from 'react-bootstrap'
import { OFFICE_DEFAULTS, roleLabel } from '@/lib/office-roles'
import { SHARED_READ_PERMISSIONS, withSharedReadPermissions } from '@/lib/shared-record-access'
import { toast } from 'react-toastify'
import NewStaffModal from './NewStaffModal'

type UserItem = {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
  role: string
  isActive: boolean
  office?: { name: string } | null
}



const permissionGroups: Record<string, string[]> = {
  'Genel Yonetim': [
    'yonetim.dashboard.goruntule',
    'yonetim.ajanda.goruntule',
    'yonetim.gorevler.goruntule',
    'yonetim.chat.goruntule',
    'yonetim.hizli-mesaj.goruntule',
  ],
  'Ilan Islemleri': [
    'ilan.goruntule',
    'ilan.ekle',
    'ilan.duzenle',
    'ilan.sil',
    'ilan.arsiv.goruntule',
    'ilan.arsiv.geri-al',
    'ilan.arsiv.kalici-sil',
    'ilan.satildi.isaretle',
    'ilan.basvurular.goruntule',
  ],
  'CRM & Musteri': [
    'crm.musteri.goruntule',
    'crm.musteri.ekle',
    'crm.musteri.duzenle',
    'crm.musteri.sil',
    'crm.malik.goruntule',
    'crm.malik.ekle',
    'crm.malik.duzenle',
    'crm.malik.sil',
    'crm.akilli-eslesme.goruntule',
    'crm.satis-sonrasi.goruntule',
    'crm.uyelik-yetki-onay.goruntule',
    'crm.uyelik-yetki-onay.onayla',
    'crm.panel-ayarlari.duzenle',
  ],
  'Saha & Operasyon': [
    'saha.kontrol.goruntule',
    'saha.kontrol.duzenle',
    'saha.personel-konum.goruntule',
    'saha.arac-listesi.goruntule',
    'saha.arac-islem.duzenle',
    'saha.masraf.giris',
  ],
  'Proje & Insaat': [
    'proje.devam-eden.goruntule',
    'proje.ilerleme.goruntule',
    'proje.ruhsat-takip.goruntule',
    'proje.kat-irtifak-tescil.goruntule',
  ],
  'Finans & Muhasebe': [
    'finans.kasa.goruntule',
    'finans.kasa.duzenle',
    'finans.closing-prim.goruntule',
    'finans.closing-prim.duzenle',
    'finans.bordro.goruntule',
    'finans.bordro.duzenle',
    'finans.fatura-makbuz.goruntule',
    'finans.fatura-makbuz.duzenle',
    'finans.cari-hesap.goruntule',
    'finans.cari-hesap.duzenle',
    'finans.hakedis.goruntule',
    'finans.hakedis.duzenle',
    'finans.raporlar.goruntule',
    'finans.sozlesmeler.goruntule',
    'finans.sozlesmeler.duzenle',
  ],
  'Belediye & Vergi': [
    'vergi.beyan-durumu.goruntule',
    'vergi.kira-geliri-beyani.goruntule',
    'vergi.deger-artis.goruntule',
    'vergi.belediye-fatura.goruntule',
    'vergi.belediye-fatura.duzenle',
  ],
  Ekspertiz: ['ekspertiz.banka.goruntule', 'ekspertiz.ozel.goruntule', 'ekspertiz.ozel.ekle', 'ekspertiz.ozel.duzenle', 'ekspertiz.ozel.sil'],
  'Tapu Takip': [
    'tapu.alis-satis.goruntule',
    'tapu.alis-satis.duzenle',
    'tapu.nitelik-degisikligi.goruntule',
    'tapu.miras-intikal.goruntule',
    'tapu.kadastro.goruntule',
  ],
  Kiralamalar: ['kira.kontratlar.goruntule', 'kira.kontratlar.duzenle', 'kira.takip.goruntule', 'kira.noter.goruntule', 'kira.davalar.goruntule'],
  'Uyap & Hukuk': ['uyap.icra.goruntule', 'uyap.icra.duzenle', 'uyap.hukuk-dava.goruntule', 'uyap.idari-yargi.goruntule', 'uyap.satis-islemleri.goruntule'],
  'Ruhsat Islemleri': [
    'ruhsat.muteahhit.goruntule',
    'ruhsat.yapi-ruhsati.goruntule',
    'ruhsat.iskan.goruntule',
    'ruhsat.enerji-kimlik.goruntule',
    'ruhsat.kat-irtifak-tescil.goruntule',
  ],
  Blog: ['blog.goruntule', 'blog.ekle', 'blog.duzenle', 'blog.onayla', 'blog.ayarlar.duzenle'],
  'Musteri & Personel': [
    'personel.tedarikci.goruntule',
    'personel.logs.goruntule',
    'personel.onay-bekleyenler.goruntule',
    'personel.yetki-yonetimi.goruntule',
    'personel.yetki-yonetimi.duzenle',
    'ayar.site.duzenle',
    'ayar.profil.duzenle',
  ],
}

const basePermissions = Object.values(permissionGroups).flat()

const defaultRoleTemplates: Record<string, string[]> = {
  ...OFFICE_DEFAULTS,
  Admin: [...basePermissions],
  User: ['ilan.goruntule', 'crm.musteri.goruntule'],
  Satici: ['ilan.goruntule', 'ilan.ekle', 'crm.musteri.goruntule'],
}

type StoredData = {
  roleTemplates: Record<string, string[]>
  perUser: Record<string, string[]>
}

export default function PersonelYetkiView() {
  const [users, setUsers] = useState<UserItem[]>([])
  const [loading, setLoading] = useState(false)
  const [roleTemplates, setRoleTemplates] = useState<Record<string, string[]>>(defaultRoleTemplates)
  const [perUserPermissions, setPerUserPermissions] = useState<Record<string, string[]>>({})
  const [newRoleName, setNewRoleName] = useState('')
  const [permissionSearch, setPermissionSearch] = useState('')
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [selectedRoleName, setSelectedRoleName] = useState<string | null>(null)
  const [rolePermissionSearch, setRolePermissionSearch] = useState('')
  const [passwordModalUserId, setPasswordModalUserId] = useState<string | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)

  const [policyVersion, setPolicyVersion] = useState<string | null>(null)
  const [policyReady, setPolicyReady] = useState(false)
  const [policySaving, setPolicySaving] = useState(false)
  // Role templates apply to every office; only headquarters may change them.
  const [canEditRoles, setCanEditRoles] = useState(false)
  const [newStaffOpen, setNewStaffOpen] = useState(false)
  useEffect(() => {
    fetch('/api/access-policy').then(async r => { const row = await r.json(); if (!r.ok) throw new Error(row.error); setRoleTemplates(row.data.roleTemplates); setPerUserPermissions(row.data.perUser); setPolicyVersion(row.updatedAt); setCanEditRoles(!!row.canEditRoles); setPolicyReady(true) }).catch(e => toast.error(e.message))
  }, [])
  async function savePolicy() {
    setPolicySaving(true)
    try {
      const r = await fetch('/api/access-policy', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: { roleTemplates, perUser: perUserPermissions }, updatedAt: policyVersion }) })
      const row = await r.json(); if (!r.ok) throw new Error(row.error)
      setPolicyVersion(row.updatedAt); toast.success('İzinler sunucuda kaydedildi')
    } catch(e) { toast.error(e instanceof Error ? e.message : 'Kaydedilemedi') } finally { setPolicySaving(false) }
  }

  const roleNames = useMemo(() => Object.keys(roleTemplates), [roleTemplates])
  const selectedUser = useMemo(() => users.find((u) => u.id === selectedUserId) || null, [selectedUserId, users])
  const passwordModalUser = useMemo(() => users.find((u) => u.id === passwordModalUserId) || null, [passwordModalUserId, users])
  const selectedRolePermissions = useMemo(
    () => (selectedRoleName ? roleTemplates[selectedRoleName] || [] : []),
    [selectedRoleName, roleTemplates]
  )
  const activeUsers = useMemo(() => users.filter((u) => u.isActive), [users])
  const newUsers = useMemo(() => users.filter((u) => !u.isActive), [users])

  const formatPermissionLabel = (perm: string) => {
    const [section, area, action] = perm.split('.')
    return [section, area, action]
      .filter(Boolean)
      .map((p) => p.replace(/-/g, ' '))
      .join(' / ')
  }

  const filteredPermissionGroups = useMemo(() => {
    const query = permissionSearch.trim().toLowerCase()
    if (!query) return permissionGroups
    const entries = Object.entries(permissionGroups)
      .map(([group, perms]) => [
        group,
        perms.filter((perm) => perm.toLowerCase().includes(query) || formatPermissionLabel(perm).toLowerCase().includes(query)),
      ] as const)
      .filter(([, perms]) => perms.length > 0)
    return Object.fromEntries(entries)
  }, [permissionSearch])

  const filteredRolePermissionGroups = useMemo(() => {
    const query = rolePermissionSearch.trim().toLowerCase()
    if (!query) return permissionGroups
    const entries = Object.entries(permissionGroups)
      .map(([group, perms]) => [
        group,
        perms.filter((perm) => perm.toLowerCase().includes(query) || formatPermissionLabel(perm).toLowerCase().includes(query)),
      ] as const)
      .filter(([, perms]) => perms.length > 0)
    return Object.fromEntries(entries)
  }, [rolePermissionSearch])

  const fetchUsers = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/users', { cache: 'no-store' })
      const data = (await res.json().catch(() => [])) as UserItem[]
      setUsers(Array.isArray(data) ? data : [])
    } catch {
      toast.error('Kullanicilar alinamadi.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [])

  const patchUser = async (id: string, patch: Partial<Pick<UserItem, 'role' | 'isActive'>>) => {
    const res = await fetch(`/api/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    })
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    if (!res.ok) {
      toast.error(data.error || 'Kullanici guncellenemedi.')
      return false
    }
    return true
  }

  const handleApprove = async (user: UserItem, nextActive: boolean) => {
    const ok = await patchUser(user.id, { isActive: nextActive })
    if (!ok) return
    setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, isActive: nextActive } : u)))
    toast.success(nextActive ? 'Kullanici onaylandi.' : 'Kullanici pasife alindi.')
  }

  const handleRoleChange = async (user: UserItem, role: string) => {
    const ok = await patchUser(user.id, { role })
    if (!ok) return
    setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, role } : u)))
  }

  const handleDeleteUser = async (user: UserItem) => {
    const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email
    if (!confirm(`"${fullName}" kullanicisini silmek istiyor musunuz? Bu islem geri alinmaz.`)) return
    try {
      const res = await fetch(`/api/users/${user.id}`, { method: 'DELETE' })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        toast.error(data.error || 'Kullanici silinemedi.')
        return
      }
      setUsers((prev) => prev.filter((u) => u.id !== user.id))
      setPerUserPermissions((prev) => {
        const next = { ...prev }
        delete next[user.id]
        return next
      })
      toast.success('Kullanici silindi.')
    } catch {
      toast.error('Baglanti hatasi olustu.')
    }
  }

  const handleResetPassword = async () => {
    if (!passwordModalUser) return
    const passwordError = passwordProblem(newPassword.trim())
    if (passwordError) {
      toast.error(passwordError)
      return
    }
    setPasswordSaving(true)
    try {
      const res = await fetch(`/api/users/${passwordModalUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword: newPassword.trim() }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        toast.error(data.error || 'Sifre guncellenemedi.')
        return
      }
      toast.success('Yeni sifre kaydedildi.')
      setPasswordModalUserId(null)
      setNewPassword('')
    } catch {
      toast.error('Baglanti hatasi olustu.')
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleAddRole = () => {
    const name = newRoleName.trim()
    if (!name) return
    if (roleTemplates[name]) {
      toast.error('Bu rol zaten var.')
      return
    }
    setRoleTemplates((prev) => ({ ...prev, [name]: [] }))
    setNewRoleName('')
    toast.success('Yeni yetki rolu olusturuldu.')
  }

  const toggleRolePermission = (role: string, permission: string) => {
    setRoleTemplates((prev) => {
      const current = new Set(prev[role] || [])
      if (current.has(permission)) current.delete(permission)
      else current.add(permission)
      return { ...prev, [role]: Array.from(current) }
    })
  }

  const grantAllVisibleToRole = (role: string) => {
    const visible = Object.values(filteredRolePermissionGroups).flat()
    setRoleTemplates((prev) => {
      const merged = new Set([...(prev[role] || []), ...visible])
      return { ...prev, [role]: Array.from(merged) }
    })
  }

  const clearAllVisibleFromRole = (role: string) => {
    const visible = new Set(Object.values(filteredRolePermissionGroups).flat())
    setRoleTemplates((prev) => {
      const next = (prev[role] || []).filter((perm) => !visible.has(perm))
      return { ...prev, [role]: next }
    })
  }

  const toggleUserPermission = (userId: string, permission: string) => {
    setPerUserPermissions((prev) => {
      const current = new Set(prev[userId] || [])
      if (current.has(permission)) current.delete(permission)
      else current.add(permission)
      return { ...prev, [userId]: Array.from(current) }
    })
  }

  const effectivePermissions = (user: UserItem) => {
    const rolePerms = roleTemplates[user.role] || []
    const userPerms = perUserPermissions[user.id] || []
    return withSharedReadPermissions(perUserPermissions[user.id] ?? rolePerms)
  }

  const grantAllVisibleToUser = (userId: string) => {
    const visible = Object.values(filteredPermissionGroups).flat()
    setPerUserPermissions((prev) => {
      const merged = new Set([...(prev[userId] || []), ...visible])
      return { ...prev, [userId]: Array.from(merged) }
    })
  }

  const clearAllVisibleFromUser = (userId: string) => {
    const visible = new Set(Object.values(filteredPermissionGroups).flat())
    setPerUserPermissions((prev) => {
      const next = (prev[userId] || []).filter((perm) => !visible.has(perm))
      return { ...prev, [userId]: next }
    })
  }

  return (
    <div className="d-flex flex-column gap-3">
      <div className="alert alert-info mb-0">
        İlanlar tüm ofislerde görünür, yalnızca sahibi olan ofis değiştirir. Müşteriler ofise özeldir; başka ofis ancak paylaşım onayıyla görür. Bu ekranda yalnızca kendi ofisinizin personelini yönetebilir ve kendinizde olan yetkileri verebilirsiniz.
      </div>
      {!canEditRoles && policyReady && (
        <div className="alert alert-secondary mb-0">Rol şablonları tüm ofisler için ortaktır ve genel merkez tarafından düzenlenir. Personelinize özel yetkiyi aşağıdaki listeden verebilirsiniz.</div>
      )}
      <Card className={canEditRoles ? undefined : 'd-none'}>
        <CardHeader>
          <CardTitle as="h5" className="mb-0">
            Dinamik Yetki Rolleri
          </CardTitle>
        </CardHeader>
        <CardBody><Button className="mb-3" disabled={!policyReady || policySaving} onClick={savePolicy}>{policySaving ? "Kaydediliyor…" : "Yetki değişikliklerini kaydet"}</Button>
          <div className="d-flex gap-2 mb-3">
            <Form.Control
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              placeholder="Yeni rol adi (orn: Satici)"
            />
            <Button onClick={handleAddRole}>Rol Ekle</Button>
          </div>
          <div className="d-flex flex-column gap-3">
            {roleNames.map((role) => (
              <div key={role} className="border rounded p-3 bg-light-subtle">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <div className="fw-semibold">{roleLabel(role)}</div>
                  <Badge bg="primary-subtle" text="dark">
                    {(roleTemplates[role] || []).length} yetki
                  </Badge>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <Button variant="outline-secondary" size="sm" onClick={() => setSelectedRoleName(role)}>
                    Yetkileri Duzenle
                  </Button>
                  <div className="small text-muted">
                    Rol bazli dinamik yetkileri bu butondan yonetebilirsin.
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="d-flex justify-content-between align-items-center">
          <CardTitle as="h5" className="mb-0">
            Kullanici Onay / Yetki
          </CardTitle>
          <div className="d-flex gap-2">
            <Button variant="primary" size="sm" onClick={() => setNewStaffOpen(true)}>
              Personel ekle
            </Button>
            <Button variant="outline-primary" size="sm" onClick={fetchUsers} disabled={loading}>
              Yenile
            </Button>
          </div>
        </CardHeader>
        <CardBody>
          <Table responsive hover className="align-middle mb-0">
            <thead>
              <tr>
                <th>Kullanici</th>
                <th>Ofis</th>
                <th>E-posta</th>
                <th>Onay</th>
                <th>Rol</th>
                <th>Ozel Yetki</th>
                <th>Efektif Yetki Ozeti</th>
              </tr>
            </thead>
            <tbody>
              {activeUsers.map((u) => (
                <tr key={u.id}>
                  <td>{[u.firstName, u.lastName].filter(Boolean).join(' ') || '—'}</td>
                  <td className="small">{u.office?.name || 'Merkez'}</td>
                  <td>{u.email}</td>
                  <td>
                    <Form.Check
                      type="switch"
                      id={`active-${u.id}`}
                      checked={u.isActive}
                      onChange={(e) => handleApprove(u, e.target.checked)}
                      label={u.isActive ? 'Onayli' : 'Yeni'}
                    />
                  </td>
                  <td>
                    <Form.Select value={u.role} onChange={(e) => handleRoleChange(u, e.target.value)}>
                      {roleNames.map((role) => (
                        <option key={role} value={role}>
                          {roleLabel(role)}
                        </option>
                      ))}
                    </Form.Select>
                  </td>
                  <td>
                    <div className="d-flex flex-wrap gap-2">
                      <Button variant="outline-secondary" size="sm" onClick={() => setSelectedUserId(u.id)}>
                        Ozel Yetki Duzenle ({(perUserPermissions[u.id] || []).length})
                      </Button>
                      <Button variant="outline-warning" size="sm" onClick={() => setPasswordModalUserId(u.id)}>
                        Sifre Sifirla
                      </Button>
                      <Button variant="outline-danger" size="sm" onClick={() => handleDeleteUser(u)}>
                        Sil
                      </Button>
                    </div>
                  </td>
                  <td>
                    <div className="d-flex flex-wrap gap-1">
                      {effectivePermissions(u)
                        .slice(0, 4)
                        .map((perm) => (
                          <Badge key={`${u.id}-eff-${perm}`} bg="light" text="dark" className="border">
                            {formatPermissionLabel(perm)}
                          </Badge>
                        ))}
                      {effectivePermissions(u).length > 4 && (
                        <Badge bg="secondary">+{effectivePermissions(u).length - 4}</Badge>
                      )}
                      {!effectivePermissions(u).length && <span className="small text-muted">Yetki yok</span>}
                    </div>
                  </td>
                </tr>
              ))}
              {newUsers.length > 0 && (
                <tr>
                  <td colSpan={7} className="bg-light fw-semibold">
                    Yeni Kullanıcılar ({newUsers.length})
                  </td>
                </tr>
              )}
              {newUsers.map((u) => (
                <tr key={u.id}>
                  <td>{[u.firstName, u.lastName].filter(Boolean).join(' ') || '—'}</td>
                  <td className="small">{u.office?.name || 'Merkez'}</td>
                  <td>{u.email}</td>
                  <td>
                    <Form.Check
                      type="switch"
                      id={`active-${u.id}`}
                      checked={u.isActive}
                      onChange={(e) => handleApprove(u, e.target.checked)}
                      label={u.isActive ? 'Onayli' : 'Yeni'}
                    />
                  </td>
                  <td>
                    <Form.Select value={u.role} onChange={(e) => handleRoleChange(u, e.target.value)}>
                      {roleNames.map((role) => (
                        <option key={role} value={role}>
                          {roleLabel(role)}
                        </option>
                      ))}
                    </Form.Select>
                  </td>
                  <td>
                    <div className="d-flex flex-wrap gap-2">
                      <Button variant="outline-secondary" size="sm" onClick={() => setSelectedUserId(u.id)}>
                        Ozel Yetki Duzenle ({(perUserPermissions[u.id] || []).length})
                      </Button>
                      <Button variant="outline-warning" size="sm" onClick={() => setPasswordModalUserId(u.id)}>
                        Sifre Sifirla
                      </Button>
                      <Button variant="outline-danger" size="sm" onClick={() => handleDeleteUser(u)}>
                        Sil
                      </Button>
                    </div>
                  </td>
                  <td>
                    <div className="d-flex flex-wrap gap-1">
                      {effectivePermissions(u)
                        .slice(0, 4)
                        .map((perm) => (
                          <Badge key={`${u.id}-eff-${perm}`} bg="light" text="dark" className="border">
                            {formatPermissionLabel(perm)}
                          </Badge>
                        ))}
                      {effectivePermissions(u).length > 4 && (
                        <Badge bg="secondary">+{effectivePermissions(u).length - 4}</Badge>
                      )}
                      {!effectivePermissions(u).length && <span className="small text-muted">Yetki yok</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </CardBody>
      </Card>

      <Modal show={!!selectedUser} onHide={() => setSelectedUserId(null)} size="xl" centered>
        <Modal.Header closeButton>
          <Modal.Title>
            Ozel Yetki Duzenle - {[selectedUser?.firstName, selectedUser?.lastName].filter(Boolean).join(' ') || selectedUser?.email}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="d-flex gap-2 mb-3">
            <Form.Control
              placeholder="Yetki ara (orn: ruhsat, uyap, finans, sil)"
              value={permissionSearch}
              onChange={(e) => setPermissionSearch(e.target.value)}
            />
            {selectedUser && (
              <>
                <Button variant="outline-success" onClick={() => grantAllVisibleToUser(selectedUser.id)}>
                  Gorunenleri Sec
                </Button>
                <Button variant="outline-danger" onClick={() => clearAllVisibleFromUser(selectedUser.id)}>
                  Gorunenleri Kaldir
                </Button>
              </>
            )}
          </div>

          {selectedUser &&
            Object.entries(filteredPermissionGroups).map(([groupName, perms]) => (
              <Card key={groupName} className="mb-2">
                <CardHeader className="py-2 d-flex justify-content-between align-items-center">
                  <span className="fw-semibold">{groupName}</span>
                  <Badge bg="secondary">{perms.length}</Badge>
                </CardHeader>
                <CardBody className="py-2">
                  <div className="d-flex flex-wrap gap-2">
                    {perms.map((perm) => (
                      <Form.Check
                        key={`${selectedUser.id}-${perm}`}
                        type="checkbox"
                        label={formatPermissionLabel(perm)}
                        checked={SHARED_READ_PERMISSIONS.includes(perm) || (perUserPermissions[selectedUser.id] || []).includes(perm)}
                        disabled={SHARED_READ_PERMISSIONS.includes(perm)}
                        onChange={() => toggleUserPermission(selectedUser.id, perm)}
                      />
                    ))}
                  </div>
                </CardBody>
              </Card>
            ))}
        </Modal.Body>
      </Modal>

      <Modal show={!!selectedRoleName} onHide={() => setSelectedRoleName(null)} size="xl" centered>
        <Modal.Header closeButton>
          <Modal.Title>Rol Yetkileri - {selectedRoleName}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="d-flex gap-2 mb-3">
            <Form.Control
              placeholder="Yetki ara (orn: ruhsat, uyap, finans, goruntule)"
              value={rolePermissionSearch}
              onChange={(e) => setRolePermissionSearch(e.target.value)}
            />
            {selectedRoleName && (
              <>
                <Button variant="outline-success" onClick={() => grantAllVisibleToRole(selectedRoleName)}>
                  Gorunenleri Sec
                </Button>
                <Button variant="outline-danger" onClick={() => clearAllVisibleFromRole(selectedRoleName)}>
                  Gorunenleri Kaldir
                </Button>
              </>
            )}
          </div>

          {selectedRoleName &&
            Object.entries(filteredRolePermissionGroups).map(([groupName, perms]) => (
              <Card key={`role-${groupName}`} className="mb-2">
                <CardHeader className="py-2 d-flex justify-content-between align-items-center">
                  <span className="fw-semibold">{groupName}</span>
                  <Badge bg="secondary">{perms.length}</Badge>
                </CardHeader>
                <CardBody className="py-2">
                  <div className="d-flex flex-wrap gap-2">
                    {perms.map((perm) => (
                      <Form.Check
                        key={`${selectedRoleName}-${perm}`}
                        type="checkbox"
                        label={formatPermissionLabel(perm)}
                        checked={SHARED_READ_PERMISSIONS.includes(perm) || selectedRolePermissions.includes(perm)}
                        disabled={SHARED_READ_PERMISSIONS.includes(perm)}
                        onChange={() => toggleRolePermission(selectedRoleName, perm)}
                      />
                    ))}
                  </div>
                </CardBody>
              </Card>
            ))}
        </Modal.Body>
      </Modal>

      <Modal
        show={!!passwordModalUser}
        onHide={() => {
          if (passwordSaving) return
          setPasswordModalUserId(null)
          setNewPassword('')
        }}
        centered
      >
        <Modal.Header closeButton={!passwordSaving}>
          <Modal.Title>Sifre Sifirla</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="mb-2">
            <strong>
              {[passwordModalUser?.firstName, passwordModalUser?.lastName].filter(Boolean).join(' ') || passwordModalUser?.email}
            </strong>
          </div>
          <Form.Group>
            <Form.Label>Yeni Sifre</Form.Label>
            <Form.Control
              type="text"
              placeholder="En az 8 karakter, harf ve rakam"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={passwordSaving}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="secondary"
            onClick={() => {
              setPasswordModalUserId(null)
              setNewPassword('')
            }}
            disabled={passwordSaving}
          >
            Vazgec
          </Button>
          <Button variant="warning" onClick={handleResetPassword} disabled={passwordSaving}>
            {passwordSaving ? 'Kaydediliyor...' : 'Sifreyi Guncelle'}
          </Button>
        </Modal.Footer>
      </Modal>
      <NewStaffModal show={newStaffOpen} roles={roleNames} onClose={() => setNewStaffOpen(false)} onCreated={() => { setNewStaffOpen(false); void fetchUsers() }} />
    </div>
  )
}
