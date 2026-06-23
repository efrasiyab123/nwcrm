'use client'

import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { Card, CardBody, Col, Row } from 'react-bootstrap'
import type { StatisticType } from '../data'

const StatCard = ({ amount, icon, title, variant }: StatisticType) => {
  return (
    <Card>
      <CardBody>
        <div className="avatar-md bg-light bg-opacity-50 rounded flex-centered mb-3">
          <IconifyIcon width={32} height={32} icon={icon} className={`text-${variant || 'primary'}`} />
        </div>
        <p className="text-muted mb-1">{title}</p>
        <h3 className="text-dark fw-bold mb-0">{amount}</h3>
      </CardBody>
    </Card>
  )
}

type Props = {
  items: StatisticType[]
}

const Statistics = ({ items }: Props) => {
  return (
    <Row>
      {items.map((item, idx) => (
        <Col md={6} xl={3} key={idx}>
          <StatCard {...item} />
        </Col>
      ))}
    </Row>
  )
}

export default Statistics
