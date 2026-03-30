'use client'

import AuthLogo from '../../components/AuthLogo'
import TextFormInput from '@/components/from/TextFormInput'
import PasswordFormInput from '@/components/from/PasswordFormInput'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { yupResolver } from '@hookform/resolvers/yup'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Button, Card, CardBody, Col, Container, Row } from 'react-bootstrap'
import { Controller, useForm } from 'react-hook-form'
import * as yup from 'yup'
import { useNotificationContext } from '@/context/useNotificationContext'

const signUpSchema = yup.object({
  name: yup.string().required('Ad soyad girin'),
  email: yup.string().email('Geçerli bir e-posta girin').required('E-posta girin'),
  password: yup.string().min(6, 'Şifre en az 6 karakter olmalı').required('Şifre girin'),
  acceptTerms: yup.boolean().oneOf([true], 'Koşulları kabul etmelisiniz'),
})

type SignUpFormFields = yup.InferType<typeof signUpSchema>

const SignUp = () => {
  const router = useRouter()
  const { showNotification } = useNotificationContext()
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    document.body.classList.add('authentication-bg')
    return () => {
      document.body.classList.remove('authentication-bg')
    }
  }, [])

  const { handleSubmit, control } = useForm<SignUpFormFields>({
    resolver: yupResolver(signUpSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      acceptTerms: false,
    },
  })

  const onSubmit = handleSubmit(async (values) => {
    setLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: values.name,
          email: values.email,
          password: values.password,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        showNotification({ message: data.error ?? 'Kayıt başarısız', variant: 'danger' })
        setLoading(false)
        return
      }
      showNotification({ message: 'Hesap oluşturuldu. Giriş yapabilirsiniz.', variant: 'success' })
      router.push('/auth/sign-in')
    } catch {
      showNotification({ message: 'Bir hata oluştu', variant: 'danger' })
    } finally {
      setLoading(false)
    }
  })

  return (
    <div className="account-pages pt-2 pt-sm-5 pb-4 pb-sm-5">
      <Container>
        <Row className="justify-content-center">
          <Col xl={5}>
            <Card className="auth-card">
              <CardBody className="px-3 py-5">
                <AuthLogo />
                <h2 className="fw-bold text-uppercase text-center fs-18">Kayıt Ol</h2>
                <p className="text-muted text-center mt-1 mb-4">Yeni hesap oluşturun. Sadece bir dakikanızı alır.</p>
                <div className="px-4">
                  <form onSubmit={onSubmit} className="authentication-form">
                    <div className="mb-3">
                      <TextFormInput
                        control={control}
                        name="name"
                        placeholder="Ad soyad girin"
                        className="bg-light bg-opacity-50 border-light py-2"
                        label="Ad Soyad"
                      />
                    </div>
                    <div className="mb-3">
                      <TextFormInput
                        control={control}
                        name="email"
                        type="email"
                        placeholder="E-posta adresiniz"
                        className="bg-light bg-opacity-50 border-light py-2"
                        label="E-posta"
                      />
                    </div>
                    <div className="mb-3">
                      <PasswordFormInput
                        control={control}
                        name="password"
                        placeholder="Şifre (en az 6 karakter)"
                        className="bg-light bg-opacity-50 border-light py-2"
                        label="Şifre"
                      />
                    </div>
                    <div className="mb-3">
                      <Controller
                        control={control}
                        name="acceptTerms"
                        render={({ field, fieldState }) => (
                          <div className="form-check">
                            <input
                              type="checkbox"
                              className="form-check-input"
                              id="checkbox-terms"
                              checked={!!field.value}
                              onChange={(e) => field.onChange(e.target.checked)}
                              onBlur={field.onBlur}
                            />
                            <label className="form-check-label" htmlFor="checkbox-terms">
                              Koşul ve şartları kabul ediyorum
                            </label>
                            {fieldState.error && (
                              <div className="text-danger small mt-1">{fieldState.error.message}</div>
                            )}
                          </div>
                        )}
                      />
                    </div>
                    <div className="mb-1 text-center d-grid">
                      <button
                        className="btn btn-danger py-2"
                        type="submit"
                        disabled={loading}
                      >
                        {loading ? 'Kaydediliyor...' : 'Hesap Oluştur'}
                      </button>
                    </div>
                  </form>
                  <p className="mt-3 fw-semibold no-span text-center">veya şununla giriş yap</p>
                  <div className="text-center">
                    <Button variant="outline-secondary" className="shadow-none border" asChild>
                      <Link href="/auth/sign-in">
                        <IconifyIcon icon="bxl:google" className="fs-20 me-1" />
                        Google ile giriş
                      </Link>
                    </Button>
                    &nbsp;
                    <Button variant="outline-primary" className="shadow-none" asChild>
                      <Link href="/auth/sign-in">
                        <IconifyIcon icon="ri:facebook-fill" className="fs-20 me-1" />
                        Facebook ile giriş
                      </Link>
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>
            <p className="mb-0 text-center text-white mt-3">
              Zaten hesabınız var mı?{' '}
              <Link href="/auth/sign-in" className="text-reset text-unline-dashed fw-bold ms-1">
                Giriş yapın
              </Link>
            </p>
          </Col>
        </Row>
      </Container>
    </div>
  )
}

export default SignUp
