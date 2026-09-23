'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, FormControl, FormGroup, FormLabel, Row } from 'react-bootstrap'
import { useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'
import { toast } from 'react-toastify'

import TextFormInput from '@/components/from/TextFormInput'
import PasswordFormInput from '@/components/from/PasswordFormInput'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

const UPLOAD_DIR = 'uploads'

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
    .min(6, 'En az 6 karakter'),
  confirmPassword: yup.string().when('newPassword', {
    is: (val: string | undefined) => Boolean(val && val.trim()),
    then: (s) => s.required('Yeni şifreyi tekrar girin').oneOf([yup.ref('newPassword')], 'Şifreler eşleşmiyor'),
    otherwise: (s) => s.notRequired(),
  }),
}) as yup.ObjectSchema<FormValues>

export default function ProfileForm() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [avatarFilename, setAvatarFilename] = useState<string | null>(null)
  const [avatarUploading, setAvatarUploading] = useState(false)

  const { handleSubmit, control, setValue, watch, reset, register } = useForm<FormValues>({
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

  const newPassword = watch('newPassword')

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
    if (!file.type.startsWith('image/')) {
      toast.error('Sadece resim dosyası yükleyin')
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

  const avatarUrl = avatarFilename ? `/${UPLOAD_DIR}/${avatarFilename}` : null

  return (
    <Row>
      <Col xl={8} lg={10}>
        <Card>
          <CardHeader>
            <CardTitle as="h4" className="mb-0">
              Profil Bilgileri
            </CardTitle>
          </CardHeader>
          <CardBody>
            <form onSubmit={handleSubmit(onSubmit)} className="needs-validation">
              <Row className="g-3">
                {/* Profil resmi */}
                <Col xs={12}>
                  <FormGroup>
                    <FormLabel>Profil resmi</FormLabel>
                    <div className="d-flex align-items-center gap-3 flex-wrap">
                      <div className="position-relative">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt="Profil"
                            width={96}
                            height={96}
                            className="rounded-circle object-fit-cover border"
                            style={{ width: 96, height: 96 }}
                          />
                        ) : (
                          <div className="rounded-circle border bg-light d-flex align-items-center justify-content-center text-muted" style={{ width: 96, height: 96 }}>
                            <IconifyIcon icon="ri:user-line" className="fs-1" />
                          </div>
                        )}
                      </div>
                      <div className="d-flex flex-column gap-1">
                        <label className="btn btn-sm btn-outline-primary mb-0">
                          <IconifyIcon icon="ri:upload-cloud-line" className="me-1" />
                          {avatarUploading ? 'Yükleniyor...' : 'Resim seç'}
                          <input
                            type="file"
                            accept="image/*"
                            className="d-none"
                            disabled={avatarUploading}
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
                            disabled={avatarUploading}>
                            Kaldır
                          </Button>
                        )}
                      </div>
                    </div>
                  </FormGroup>
                </Col>

                <Col md={6}>
                  <TextFormInput
                    control={control}
                    name="firstName"
                    label="Ad"
                    placeholder="Adınız"
                    containerClassName="mb-0"
                  />
                </Col>
                <Col md={6}>
                  <TextFormInput
                    control={control}
                    name="lastName"
                    label="Soyad"
                    placeholder="Soyadınız"
                    containerClassName="mb-0"
                  />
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
                    <FormControl
                      id="profile-birthDate"
                      type="date"
                      {...register('birthDate')}
                    />
                  </FormGroup>
                </Col>

                <Col xs={12}>
                  <hr className="my-4" />
                  <h5 className="mb-3">Şifre değiştir</h5>
                  <p className="text-muted small mb-3">Değiştirmek istemiyorsanız boş bırakın.</p>
                </Col>
                <Col md={6}>
                  <PasswordFormInput
                    control={control}
                    name="currentPassword"
                    label="Mevcut şifre"
                    placeholder="••••••••"
                    containerClassName="mb-0"
                  />
                </Col>
                <Col md={6} />
                <Col md={6}>
                  <PasswordFormInput
                    control={control}
                    name="newPassword"
                    label="Yeni şifre"
                    placeholder="••••••••"
                    containerClassName="mb-0"
                  />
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
                  <Button type="submit" variant="primary" disabled={saving}>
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
    </Row>
  )
}
