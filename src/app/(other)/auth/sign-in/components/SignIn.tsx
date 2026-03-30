'use client'

import AuthLogo from '../../components/AuthLogo'
import TextFormInput from '@/components/from/TextFormInput'
import PasswordFormInput from '@/components/from/PasswordFormInput'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import Link from 'next/link'
import { useEffect } from 'react'
import { Button, Card, CardBody, Col, Container, Row } from 'react-bootstrap'
import useSignIn from './useSignIn'

const SignIn = () => {
  useEffect(() => {
    document.body.classList.add('authentication-bg')
    return () => {
      document.body.classList.remove('authentication-bg')
    }
  }, [])

  const { loading, login, control, signInWithGoogle, signInWithFacebook } = useSignIn()

  return (
    <div className="account-pages pt-2 pt-sm-5 pb-4 pb-sm-5">
      <Container>
        <Row className="justify-content-center">
          <Col xl={5}>
            <Card className="auth-card">
              <CardBody className="px-3 py-5">
                <AuthLogo />
                <h2 className="fw-bold text-uppercase text-center fs-18">Giriş Yap</h2>
                <p className="text-muted text-center mt-1 mb-4">
                  Yönetim paneline erişmek için e-posta ve şifrenizi girin.
                </p>
                <div className="px-4">
                  <form className="authentication-form" onSubmit={login}>
                    <div className="mb-3">
                      <TextFormInput
                        control={control}
                        name="email"
                        placeholder="E-posta adresiniz"
                        className="bg-light bg-opacity-50 border-light py-2"
                        label="E-posta"
                      />
                    </div>
                    <div className="mb-3">
                      <Link href="/auth/reset-password" className="float-end text-muted text-unline-dashed ms-1">
                        Şifremi unuttum
                      </Link>
                      <PasswordFormInput
                        control={control}
                        name="password"
                        placeholder="Şifrenizi girin"
                        className="bg-light bg-opacity-50 border-light py-2"
                        label="Şifre"
                      />
                    </div>
                    <div className="mb-3">
                      <div className="form-check">
                        <input type="checkbox" className="form-check-input" id="checkbox-signin" />
                        <label className="form-check-label" htmlFor="checkbox-signin">
                          Beni hatırla
                        </label>
                      </div>
                    </div>
                    <div className="mb-1 text-center d-grid">
                      <button disabled={loading} className="btn btn-danger py-2 fw-medium" type="submit">
                        {loading ? 'Giriş yapılıyor...' : 'Giriş Yap'}
                      </button>
                    </div>
                  </form>
                  <p className="mt-3 fw-semibold no-span text-center">veya şununla giriş yap</p>
                  <div className="text-center d-flex justify-content-center gap-2 flex-wrap">
                    <Button
                      type="button"
                      variant="outline-secondary"
                      className="shadow-none border"
                      onClick={() => signInWithGoogle()}
                      disabled={loading}
                    >
                      <IconifyIcon icon="bxl:google" className="fs-20 me-1" />
                      Google
                    </Button>
                    <Button
                      type="button"
                      variant="outline-primary"
                      className="shadow-none"
                      onClick={() => signInWithFacebook()}
                      disabled={loading}
                    >
                      <IconifyIcon icon="ri:facebook-fill" className="fs-20 me-1" />
                      Facebook
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>
            <p className="mb-0 text-center text-white mt-3">
              Hesabınız yok mu?{' '}
              <Link href="/auth/sign-up" className="text-reset text-unline-dashed fw-bold ms-1">
                Kayıt olun
              </Link>
            </p>
          </Col>
        </Row>
      </Container>
    </div>
  )
}

export default SignIn
