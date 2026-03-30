'use client'

import AuthLogo from '../../components/AuthLogo'
import TextFormInput from '@/components/from/TextFormInput'
import { yupResolver } from '@hookform/resolvers/yup'
import Link from 'next/link'
import { useEffect } from 'react'
import { Card, CardBody, Col, Container, Row } from 'react-bootstrap'
import { useForm } from 'react-hook-form'
import * as yup from 'yup'

const messageSchema = yup.object({
  email: yup.string().email('Geçerli bir e-posta girin').required('E-posta girin'),
})

type FormFields = yup.InferType<typeof messageSchema>

const ResetPassword = () => {
  useEffect(() => {
    document.body.classList.add('authentication-bg')
    return () => {
      document.body.classList.remove('authentication-bg')
    }
  }, [])

  const { handleSubmit, control } = useForm<FormFields>({
    resolver: yupResolver(messageSchema),
    defaultValues: { email: '' },
  })

  const onSubmit = handleSubmit((_data) => {
    // TODO: Şifre sıfırlama e-posta gönderimi entegre edilebilir
  })

  return (
    <div className="account-pages pt-2 pt-sm-5 pb-4 pb-sm-5">
      <Container>
        <Row className="justify-content-center">
          <Col xl={5}>
            <Card className="auth-card">
              <CardBody className="px-3 py-5">
                <AuthLogo />
                <h2 className="fw-bold text-uppercase text-center fs-18">Şifremi Unuttum</h2>
                <p className="text-muted text-center mt-1 mb-4">
                  E-posta adresinizi girin, size şifre sıfırlama talimatları gönderelim.
                </p>
                <div className="px-4">
                  <form onSubmit={onSubmit} className="authentication-form">
                    <div className="mb-3">
                      <TextFormInput
                        control={control}
                        name="email"
                        placeholder="E-posta adresiniz"
                        className="bg-light bg-opacity-50 border-light py-2"
                        label="E-posta"
                      />
                    </div>
                    <div className="mb-1 text-center d-grid">
                      <button className="btn btn-danger py-2 fw-medium" type="submit">
                        Sıfırlama bağlantısı gönder
                      </button>
                    </div>
                  </form>
                </div>
              </CardBody>
            </Card>
            <p className="mb-0 text-center text-white mt-3">
              <Link href="/auth/sign-in" className="text-reset text-unline-dashed fw-bold">
                Giriş sayfasına dön
              </Link>
            </p>
          </Col>
        </Row>
      </Container>
    </div>
  )
}

export default ResetPassword
