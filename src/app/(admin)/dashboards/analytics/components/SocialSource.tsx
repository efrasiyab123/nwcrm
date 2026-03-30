'use client'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import ReactApexChart from 'react-apexcharts'
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardTitle,
  Col,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownToggle,
  Row,
} from 'react-bootstrap'
import { socialOptions } from '../data'
import SalesLocation from './SalesLocation'
import WeeklySales from './WeeklySales'

type Props = {
  totalBuyers?: number
  latestProperties?: {
    id: string
    title: string
    city: string | null
    district: string | null
    createdAt: Date
  }[]
  visitAnalytics?: {
    totalVisits: number
    uniqueSessions: number
    repeatVisits: number
    topReferrers: { key: string; count: number }[]
    topPaths: { key: string; count: number }[]
  }
}

const SocialSourceCard = ({ totalBuyers = 0 }: Props) => {
  const chartData = { ...socialOptions, series: [Math.min(100, Math.max(0, totalBuyers > 0 ? 70 : 0))] }
  return (
    <Col xl={3} lg={6}>
      <Card>
        <CardHeader className="d-flex justify-content-between align-items-center pb-1">
          <div>
            <CardTitle as={'h4'} className="mb-1">
              Sosyal Kaynak
            </CardTitle>
            <p className="fs-13 mb-0">Bu haftaki toplam trafik</p>
          </div>
          <Dropdown>
            <DropdownToggle
              as={'a'}
              className="btn btn-sm btn-outline-light rounded content-none icons-center"
              data-bs-toggle="dropdown"
              aria-expanded="false">
              Bu Ay <IconifyIcon className="ms-1" width={16} height={16} icon="ri:arrow-down-s-line" />
            </DropdownToggle>
            <DropdownMenu className="dropdown-menu-end">
              <DropdownItem>Hafta</DropdownItem>
              <DropdownItem>Ay</DropdownItem>
              <DropdownItem>Yıl</DropdownItem>
            </DropdownMenu>
          </Dropdown>
        </CardHeader>
        <CardBody>
          <ReactApexChart options={chartData} series={chartData.series} height={349} type="radialBar" className="apex-charts" />
          <p className="mb-0 fs-18 fw-medium text-dark">
            <IconifyIcon icon="ri:group-fill" /> Alıcılar: <span className="text-primary fw-bold">{totalBuyers}</span>
          </p>
        </CardBody>
        <CardFooter className="border-top d-flex align-items-center justify-content-between">
          <h5 className="mb-0">Daha fazla istatistik</h5>
          <div>
            <Button variant="primary" size="sm">
              Detaylar
            </Button>
          </div>
        </CardFooter>
      </Card>
    </Col>
  )
}

const SocialSource = () => {
  return (
    <Row>
      <SocialSourceCard />
      <SalesLocation />
      <WeeklySales />
    </Row>
  )
}

export const SocialSourceWithData = ({ totalBuyers, latestProperties, visitAnalytics }: Props) => {
  return (
    <Row>
      <SocialSourceCard totalBuyers={totalBuyers} />
      <SalesLocation
        totalVisits={visitAnalytics?.totalVisits}
        uniqueSessions={visitAnalytics?.uniqueSessions}
        repeatVisits={visitAnalytics?.repeatVisits}
        topReferrers={visitAnalytics?.topReferrers}
        topPaths={visitAnalytics?.topPaths}
      />
      <WeeklySales items={latestProperties} />
    </Row>
  )
}

export default SocialSource
