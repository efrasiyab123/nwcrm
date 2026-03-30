import React from 'react'
import { Col, Container, Row } from 'react-bootstrap'
import { currentYear } from '@/context/constants'

const Footer = () => {
  return (
    <footer className="footer">
      <Container fluid>
        <Row>
          <Col xs={12} className="text-center">
            New World Emlak CRM sistemi {currentYear} ©
          </Col>
        </Row>
      </Container>
    </footer>
  )
}

export default Footer
