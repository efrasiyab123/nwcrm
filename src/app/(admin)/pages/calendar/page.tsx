import { lazy, Suspense } from 'react'
import { Card, CardBody, Col, Row } from 'react-bootstrap'
import type { Metadata } from 'next'
import PageTitle from '@/components/PageTitle'
export const dynamic = 'force-dynamic'

const CalendarPage = lazy(() => import('./components/CalendarPage'))

export const metadata: Metadata = { title: 'Ajanda & Takvim' }
const Schedule = () => {
  return (
    <>
      <PageTitle title="Ajanda & Takvim" subName="Yönetim" />
      <Row>
        <Col xs={12}>
          <Card>
            <CardBody>
              <Row>
                <Suspense>
                  <CalendarPage />
                </Suspense>
              </Row>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </>
  )
}

export default Schedule
