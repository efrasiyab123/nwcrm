'use client'

import AuthLogo from '../../components/AuthLogo'
import PasswordFormInput from '@/components/from/PasswordFormInput'
import { yupResolver } from '@hookform/resolvers/yup'
import Link from 'next/link'
import { useEffect } from 'react'
import { Card, CardBody, Col, Container, Row } from 'react-bootstrap'
import { useForm } from 'react-hook-form'
import * as yup from 'yup'

const messageSchema = yup.object({
  password: yup.string().required('Şifre girin'),
})

type FormFields = yup.InferType<typeof messageSchema>

const LockScreen = () => {
  useEffect(() => {
    document.body.classList.add('authentication-bg')
    return () => {
      document.body.classList.remove('authentication-bg')
    }
  }, [])

  const { handleSubmit, control } = useForm<FormFields>({
    resolver: yupResolver(messageSchema),
    defaultValues: { password: '' },
  })

  const onSubmit = handleSubmit(() => {
    // Kilit ekranı: şifre doğrulama burada veya session ile yapılabilir
  })

  return (
    <div className="account-pages pt-2 pt-sm-5 pb-4 pb-sm-5">
      <Container>
        <Row className="justify-content-center">
          <Col xl={5}>
            <Card className="auth-card">
              <CardBody className="px-3 py-5">
                <AuthLogo />
                <h2 className="fw-bold text-uppercase text-center fs-18">Kilit Ekranı</h2>
                <p className="text-muted text-center mt-1 mb-4">
                  Devam etmek için şifrenizi girin.
                </p>
                <div className="px-4">
                  <form onSubmit={onSubmit} className="authentication-form">
                    <div className="mb-3">
                      <PasswordFormInput
                        control={control}
                        name="password"
                        placeholder="Şifrenizi girin"
                        className="bg-light bg-opacity-50 border-light py-2"
                        label="Şifre"
                      />
                    </div>
                    <div className="mb-1 text-center d-grid">
                      <button className="btn btn-danger py-2 fw-medium" type="submit">
                        Giriş Yap
                      </button>
                    </div>
                  </form>
                </div>
              </CardBody>
            </Card>
            <p className="mb-0 text-center text-white mt-3">
              Siz değil misiniz?{' '}
              <Link href="/auth/sign-in" className="text-reset text-unline-dashed fw-bold ms-1">
                Farklı hesapla giriş yap
              </Link>
            </p>
          </Col>
        </Row>
      </Container>
    </div>
  )
}

export default LockScreen
