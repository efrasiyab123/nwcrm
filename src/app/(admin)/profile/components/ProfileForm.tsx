'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Form, FormControl, FormGroup, FormLabel, Row } from 'react-bootstrap'
import { useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'
import { passwordProblem } from '@/lib/password-policy'
import { toast } from 'react-toastify'

import TextFormInput from '@/components/from/TextFormInput'
import PasswordFormInput from '@/components/from/PasswordFormInput'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

import AppAvatar from '@/components/ui/AppAvatar'
import { useLayoutContext } from '@/context/useLayoutContext'
import type { MenuType, ThemeType } from '@/types/context'

type ProfileData = {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
  birthDate: string | null
  avatar: string | null
  role: string
}

type FormValues = {
  firstName: string
  lastName: string
  birthDate: string
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

const schema = yup.object({
  firstName: yup.string(),
  lastName: yup.string(),
  birthDate: yup.string(),
  currentPassword: yup.string().when('newPassword', {
    is: (val: string | undefined) => Boolean(val && val.trim()),
    then: (s) => s.required('Mevcut şifre gerekli'),
    otherwise: (s) => s.notRequired(),
  }),
  newPassword: yup
    .string()
    .transform((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v))
    .notRequired()
    .test('password-policy', (value, ctx) => {
      const problem = value ? passwordProblem(value.trim()) : null
      return problem ? ctx.createError({ message: problem }) : true
    }),
  confirmPassword: yup.string().when('newPassword', {
    is: (val: string | undefined) => Boolean(val && val.trim()),
    then: (s) => s.required('Yeni şifreyi tekrar girin').oneOf([yup.ref('newPassword')], 'Şifreler eşleşmiyor'),
    otherwise: (s) => s.notRequired(),
  }),
}) as yup.ObjectSchema<FormValues>

export default function ProfileForm() {
  const { data: session, status, update } = useSession()
  const router = useRouter()
  const layout = useLayoutContext()
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [avatarFilename, setAvatarFilename] = useState<string | null>(null)
  const [avatarUploading, setAvatarUploading] = useState(false)

  const { handleSubmit, control, setValue, reset, register } = useForm<FormValues>({
    resolver: yupResolver(schema),
    defaultValues: {
      firstName: '',
      lastName: '',
      birthDate: '',
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  })

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/auth/sign-in')
      return
    }
    if (status !== 'authenticated') return

    const fetchProfile = async () => {
      try {
        const res = await fetch('/api/profile')
        if (res.status === 401) {
          setLoading(false)
          router.replace('/auth/sign-in')
          return
        }
        if (!res.ok) {
          setLoading(false)
          toast.error('Profil yüklenemedi')
          return
        }
        const data = (await res.json()) as ProfileData
        if (data && typeof data.id === 'string' && typeof data.email === 'string') {
          setProfile(data)
          setAvatarFilename(data.avatar ?? null)
          reset({
            firstName: data.firstName ?? '',
            lastName: data.lastName ?? '',
            birthDate: data.birthDate ?? '',
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
          })
        } else {
          toast.error('Profil verisi okunamadı')
        }
      } catch (e) {
        console.error('Profile fetch error:', e)
        toast.error('Profil yüklenemedi')
      } finally {
        setLoading(false)
      }
    }
    fetchProfile()
  }, [status, router, reset])

  const handleAvatarDrop = async (acceptedFiles: File[]) => {
    if (!acceptedFiles.length) return
    const file = acceptedFiles[0]
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      toast.error('Sadece resim dosyası yükleyin')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Fotoğraf en fazla 10 MB olabilir.')
      return
    }
    setAvatarUploading(true)
    try {
      const formData = new FormData()
      formData.append('files', file)
      const res = await fetch('/api/upload', { method: 'POST', body: formData })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        toast.error((err as { error?: string }).error || 'Yükleme başarısız')
        return
      }
      const data = (await res.json()) as { files: { name: string }[] }
      const name = data.files?.[0]?.name
      if (name) {
        setAvatarFilename(name)
        toast.success('Profil resmi yüklendi. Kaydet butonuna basarak kaydedin.')
      }
    } catch {
      toast.error('Yükleme sırasında hata oluştu')
    } finally {
      setAvatarUploading(false)
    }
  }

  const onSubmit = async (values: FormValues) => {
    if (!session?.user?.id) return
    setSaving(true)
    try {
      const body: Record<string, unknown> = {
        firstName: values.firstName.trim() || null,
        lastName: values.lastName.trim() || null,
        birthDate: values.birthDate.trim() || null,
        avatar: avatarFilename || null,
      }
      if (values.newPassword?.trim()) {
        body.currentPassword = values.currentPassword
        body.newPassword = values.newPassword.trim()
      }
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error((json as { error?: string }).error || 'Profil güncellenemedi')
        return
      }
      await update()
      window.dispatchEvent(new Event('crm:profile-updated'))
      setProfile({ ...profile!, firstName: values.firstName, lastName: values.lastName, birthDate: values.birthDate, avatar: avatarFilename })
      toast.success('Profil güncellendi')
      if (values.newPassword?.trim()) {
        setValue('currentPassword', '')
        setValue('newPassword', '')
        setValue('confirmPassword', '')
      }
    } catch {
      toast.error('Profil güncellenemedi')
    } finally {
      setSaving(false)
    }
  }

  if (status === 'loading' || loading) {
    return (
      <Card>
        <CardBody className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
          <p className="mt-2 text-muted mb-0">Yükleniyor...</p>
        </CardBody>
      </Card>
    )
  }

  if (!profile) {
    return (
      <Card>
        <CardBody className="text-center py-5">
          <p className="text-muted mb-0">Profil yüklenemedi.</p>
        </CardBody>
      </Card>
    )
  }

  return (
    <Row>
      <Col xl={8} lg={8}>
        <Card>
          <CardHeader>
            <CardTitle as="h4" className="mb-0">
              Profil Bilgileri
            </CardTitle>
          </CardHeader>
          <CardBody>
            <form onSubmit={handleSubmit(onSubmit)} className="needs-validation">
              <p className="text-muted">
                Fotoğraf ve kişisel bilgileriniz Kaydet ile güncellenir. Fotoğraf: JPG, PNG, WebP veya GIF, en fazla 10 MB.
              </p>
              <Row className="g-3">
                {/* Profil resmi */}
                <Col xs={12}>
                  <FormGroup>
                    <FormLabel>Profil resmi</FormLabel>
                    <div className="d-flex align-items-center gap-3 flex-wrap">
                      <div className="position-relative">
                        <AppAvatar src={avatarFilename ?? undefined} alt="Profil fotoğrafı önizlemesi" size={96} className="rounded-circle border" />
                      </div>
                      <div className="d-flex flex-column gap-1">
                        <label className="btn btn-sm btn-outline-primary mb-0">
                          <IconifyIcon icon="ri:upload-cloud-line" className="me-1" />
                          {avatarUploading ? 'Yükleniyor...' : 'Resim seç'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            className="d-none"
                            disabled={avatarUploading || saving}
                            onChange={(e) => {
                              const f = (e.target as HTMLInputElement).files?.[0]
                              if (f) handleAvatarDrop([f])
                              e.target.value = ''
                            }}
                          />
                        </label>
                        {avatarFilename && (
                          <Button
                            type="button"
                            variant="outline-secondary"
                            size="sm"
                            onClick={() => setAvatarFilename(null)}
                            disabled={avatarUploading || saving}>
                            Kaldır
                          </Button>
                        )}
                      </div>
                    </div>
                  </FormGroup>
                </Col>

                <Col md={6}>
                  <TextFormInput control={control} name="firstName" label="Ad" placeholder="Adınız" containerClassName="mb-0" />
                </Col>
                <Col md={6}>
                  <TextFormInput control={control} name="lastName" label="Soyad" placeholder="Soyadınız" containerClassName="mb-0" />
                </Col>

                <Col xs={12}>
                  <FormGroup>
                    <FormLabel htmlFor="profile-email">E-posta</FormLabel>
                    <FormControl id="profile-email" type="text" value={profile?.email ?? ''} disabled className="bg-light" />
                    <small className="text-muted">E-posta değiştirilemez.</small>
                  </FormGroup>
                </Col>

                <Col md={6}>
                  <FormGroup>
                    <FormLabel htmlFor="profile-birthDate">Doğum tarihi</FormLabel>
                    <FormControl id="profile-birthDate" type="date" {...register('birthDate')} />
                  </FormGroup>
                </Col>

                <Col xs={12}>
                  <hr className="my-4" />
                  <h5 className="mb-3">Şifre değiştir</h5>
                  <p className="text-muted small mb-3">Değiştirmek istemiyorsanız boş bırakın.</p>
                </Col>
                <Col md={6}>
                  <PasswordFormInput control={control} name="currentPassword" label="Mevcut şifre" placeholder="••••••••" containerClassName="mb-0" />
                </Col>
                <Col md={6} />
                <Col md={6}>
                  <PasswordFormInput control={control} name="newPassword" label="Yeni şifre" placeholder="••••••••" containerClassName="mb-0" />
                </Col>
                <Col md={6}>
                  <PasswordFormInput
                    control={control}
                    name="confirmPassword"
                    label="Yeni şifre (tekrar)"
                    placeholder="••••••••"
                    containerClassName="mb-0"
                  />
                </Col>

                <Col xs={12}>
                  <hr className="my-4" />
                  <Button type="submit" variant="primary" disabled={saving || avatarUploading}>
                    {saving ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status" />
                        Kaydediliyor...
                      </>
                    ) : (
                      <>
                        <IconifyIcon icon="ri:save-line" className="me-1" />
                        Kaydet
                      </>
                    )}
                  </Button>
                </Col>
              </Row>
            </form>
          </CardBody>
        </Card>
      </Col>
      <Col xl={4} lg={4} className="profile-preferences">
        <Card>
          <CardBody>
            <h5>Görünümünü kişiselleştir</h5>
            <p className="text-muted small">Bu tarayıcıda otomatik kaydedilir.</p>
            <Form.Group className="mb-3" controlId="profile-theme">
              <Form.Label>Uygulama teması</Form.Label>
              <Form.Select value={layout.theme} onChange={(e) => layout.changeTheme(e.target.value as ThemeType)}>
                <option value="light">Açık</option>
                <option value="dark">Koyu</option>
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3" controlId="profile-topbar">
              <Form.Label>Üst menü rengi</Form.Label>
              <Form.Select value={layout.topbarTheme} onChange={(e) => layout.changeTopbarTheme(e.target.value as ThemeType)}>
                <option value="light">Açık</option>
                <option value="dark">Koyu</option>
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3" controlId="profile-menu-theme">
              <Form.Label>Yan menü rengi</Form.Label>
              <Form.Select value={layout.menu.theme} onChange={(e) => layout.changeMenu.theme(e.target.value as ThemeType)}>
                <option value="light">Açık</option>
                <option value="dark">Koyu</option>
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3" controlId="profile-menu-size">
              <Form.Label>Yan menü düzeni</Form.Label>
              <Form.Select value={layout.menu.size} onChange={(e) => layout.changeMenu.size(e.target.value as MenuType['size'])}>
                <option value="default">Geniş</option>
                <option value="condensed">Dar</option>
                <option value="sm-hover">Üzerine gelince aç</option>
                <option value="sm-hover-active">Üzerine gelince aç (aktif)</option>
                <option value="hidden">Gizli</option>
              </Form.Select>
            </Form.Group>
            <Button variant="outline-secondary" size="sm" onClick={layout.resetSettings}>
              Görünümü sıfırla
            </Button>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <h5>Hesabım</h5>
            <p className="text-break mb-1">{profile.email}</p>
            <span className="badge bg-primary-subtle text-primary">{profile.role}</span>
          </CardBody>
        </Card>
      </Col>
    </Row>
  )
}
