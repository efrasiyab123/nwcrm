'use client'

import ReactApexChart from 'react-apexcharts'
import { salesChart } from '../data'
import { Card, CardBody, CardFooter, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { currency } from '@/context/constants'

type Props = {
  incomeSeries: number[]
  expenseSeries: number[]
  totalIncome: number
  totalExpense: number
}

const formatMoney = (v: number) => `${currency}${v.toLocaleString('tr-TR', { maximumFractionDigits: 0 })}`

const SalesChart = ({ incomeSeries, expenseSeries, totalIncome, totalExpense }: Props) => {
  const balance = totalIncome - totalExpense
  const chartData = {
    ...salesChart,
    series: [
      { name: 'Gider', data: expenseSeries },
      { name: 'Gelir', data: incomeSeries },
    ],
  }

  return (
    <Col xl={12}>
      <Card className="overflow-hidden">
        <CardHeader className="pb-1">
          <CardTitle as="h4" className="mb-0">
            Gelir / Gider Analizi
          </CardTitle>
          <p className="text-muted small mb-0 mt-1">Son 12 ay — onaylı kasa hareketleri</p>
        </CardHeader>
        <CardBody>
          <div className="text-end">
            <p className="mb-0 fs-18 fw-medium text-dark icons-center">
              <IconifyIcon icon="ri:wallet-3-fill" className="me-1" /> Net:{' '}
              <span className="text-primary fw-bold">{formatMoney(balance)}</span>
            </p>
          </div>
          <Row className="align-items-top text-center">
            <Col lg={12}>
              <ReactApexChart
                options={chartData}
                series={chartData.series}
                height={341}
                type="area"
                className="apex-charts mt-2"
              />
            </Col>
          </Row>
        </CardBody>
        <CardFooter className="p-2 bg-light-subtle text-center">
          <Row className="g-3">
            <Col md={4} className="border-end">
              <p className="text-muted mb-1">Gelir</p>
              <p className="text-dark fs-18 fw-medium mb-0">{formatMoney(totalIncome)}</p>
            </Col>
            <Col md={4} className="border-end">
              <p className="text-muted mb-1">Gider</p>
              <p className="text-dark fs-18 fw-medium mb-0">{formatMoney(totalExpense)}</p>
            </Col>
            <Col md={4}>
              <p className="text-muted mb-1">Bakiye</p>
              <p className="text-dark fs-18 fw-medium mb-0">{formatMoney(balance)}</p>
            </Col>
          </Row>
        </CardFooter>
      </Card>
    </Col>
  )
}

export default SalesChart
