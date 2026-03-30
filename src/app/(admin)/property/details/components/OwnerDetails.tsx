'use client'
import avatar1 from '@/assets/images/users/avatar-1.jpg'
import TextAreaFormInput from '@/components/from/TextAreaFormInput'
import TextFormInput from '@/components/from/TextFormInput'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { yupResolver } from '@hookform/resolvers/yup'
import Image from 'next/image'
import { Button, Card, CardBody, CardFooter, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import { useForm } from 'react-hook-form'
import * as yup from 'yup'
import { toast } from 'react-toastify'

type OwnerDetailsProps = {
  property?: { ownerName?: string | null; ownerPhone?: string | null; ownerEmail?: string | null }
}

const OwnerDetails = ({ property }: OwnerDetailsProps) => {
  const messageSchema = yup.object({
    date: yup.string().required('Tarih giriniz'),
    time: yup.string().required('Saat giriniz'),
    name: yup.string().required('Ad soyad giriniz'),
    number: yup.string().required('Telefon giriniz'),
    email: yup.string().email('Geçerli e-posta giriniz').required('E-posta giriniz'),
    description: yup.string().required('Mesaj giriniz'),
  })

  const { handleSubmit, control } = useForm({
    resolver: yupResolver(messageSchema),
  })

  const onTourSubmit = (data: { date: string; time: string; name: string; number: string; email: string; description: string }) => {
    toast.success(`Tur talebiniz alındı. ${data.date} ${data.time} için planlandı. En kısa sürede dönüş yapacağız.`)
  }

  return (
    <Col xl={3} lg={4}>
      <Card>
        <CardHeader className="bg-light-subtle">
          <CardTitle as="h4">Mülk Sahibi</CardTitle>
        </CardHeader>
        <CardBody>
          <div className="text-center">
            <Image src={avatar1} alt="avatar" className="avatar-xl rounded-circle border border-2 border-light mx-auto" />
            <div className="mt-2">
              <span className="fw-medium text-dark fs-16">
                {property?.ownerName || 'Belirtilmemiş'}
              </span>
              <p className="mb-0">(Sahip)</p>
            </div>
            {property?.ownerPhone && (
              <p className="mb-0 mt-2 small">
                <IconifyIcon icon="solar:phone-bold-duotone" className="me-1" />
                <a href={`tel:${property.ownerPhone}`}>{property.ownerPhone}</a>
              </p>
            )}
            {property?.ownerEmail && (
              <p className="mb-0 small">
                <IconifyIcon icon="solar:letter-bold-duotone" className="me-1" />
                <a href={`mailto:${property.ownerEmail}`}>{property.ownerEmail}</a>
              </p>
            )}
            <div className="mt-3">
              <ul className="list-inline justify-content-center d-flex gap-1 mb-0 align-items-center">
                <li className="list-inline-item">
                  <Button variant="light" className="d-flex avatar-sm align-items-center justify-content-center text-primary fs-20">
                    <span>
                      {' '}
                      <IconifyIcon width={20} height={20} icon="ri:facebook-fill" />
                    </span>
                  </Button>
                </li>
                <li className="list-inline-item">
                  <Button variant="light" className="avatar-sm d-flex align-items-center justify-content-center text-danger fs-20  ">
                    <span>
                      {' '}
                      <IconifyIcon width={20} height={20} icon="ri:instagram-fill" />
                    </span>
                  </Button>
                </li>
                <li className="list-inline-item">
                  <Button variant="light" className="avatar-sm d-flex align-items-center justify-content-center text-info   fs-20">
                    <span>
                      {' '}
                      <IconifyIcon width={20} height={20} icon="ri:twitter-fill" />
                    </span>
                  </Button>
                </li>
                <li className="list-inline-item">
                  <Button variant="light" className="avatar-sm d-flex align-items-center justify-content-center text-success fs-20  ">
                    <span>
                      {' '}
                      <IconifyIcon width={20} height={20} icon="ri:whatsapp-fill" />
                    </span>
                  </Button>
                </li>
              </ul>
            </div>
          </div>
        </CardBody>
        <CardFooter className="bg-light-subtle">
          <Row className="g-2">
            <Col lg={6}>
              <Button variant="primary" className="w-100" asChild>
                <a href={property?.ownerPhone ? `tel:${property.ownerPhone}` : '#'}>
                  <IconifyIcon icon="solar:phone-calling-bold-duotone" className="align-middle fs-18" /> Ara
                </a>
              </Button>
            </Col>
            <Col lg={6}>
              <Button variant="success" className="w-100" asChild>
                <a href={property?.ownerEmail ? `mailto:${property.ownerEmail}` : '#'}>
                  <IconifyIcon icon="solar:chat-round-dots-bold-duotone" className="align-middle fs-16" /> Mesaj
                </a>
              </Button>
            </Col>
          </Row>
        </CardFooter>
      </Card>
      <Card>
        <CardHeader className="bg-light-subtle">
          <CardTitle as="h4">Tur Planla</CardTitle>
        </CardHeader>
        <form onSubmit={handleSubmit(onTourSubmit)}>
          <CardBody>
            <div className="mb-3">
              <TextFormInput control={control} name="date" label="Tarih" placeholder="gg.aa.yyyy" />
            </div>
            <div className="mb-3">
              <TextFormInput control={control} name="time" label="Saat" placeholder="14:00" />
            </div>
            <div className="mb-3">
              <TextFormInput control={control} name="name" label="Ad Soyad" placeholder="Adınız Soyadınız" />
            </div>
            <div className="mb-3">
              <TextFormInput control={control} name="email" label="E-posta" placeholder="ornek@email.com" />
            </div>
            <div className="mb-3">
              <TextFormInput control={control} name="number" label="Telefon" placeholder="05xx xxx xx xx" />
            </div>
            <div>
              <TextAreaFormInput
                control={control}
                name="description"
                label="Mesaj"
                className="form-control"
                id="schedule-textarea"
                rows={5}
                placeholder="Tur talebiniz veya notlarınız..."
              />
            </div>
          </CardBody>
          <CardFooter className="bg-light-subtle">
            <Button variant="primary" type="submit" className="w-100">
              Tur Talebi Gönder
            </Button>
          </CardFooter>
        </form>
      </Card>
    </Col>
  )
}

export default OwnerDetails
