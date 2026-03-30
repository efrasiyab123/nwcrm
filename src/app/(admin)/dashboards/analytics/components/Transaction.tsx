import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Dropdown, DropdownItem, DropdownMenu, DropdownToggle, Row } from 'react-bootstrap'
import { currency } from '@/context/constants'

const Transaction = async () => {
  const transaction = await prisma.cashTransaction.findMany({
    orderBy: { transactionDate: 'desc' },
    take: 6,
    include: {
      customer: { select: { adSoyad: true } },
      cashCari: { select: { name: true } },
    },
  })

  return (
    <Row>
      <Col xl={12}>
        <Card>
          <CardHeader className="d-flex justify-content-between align-items-center">
            <div>
              <CardTitle as={'h4'}>Son İşlemler</CardTitle>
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
          <CardBody className="p-0">
            <div className="table-responsive">
              <table className="table align-middle text-nowrap table-hover table-centered mb-0">
                <thead className="bg-light-subtle">
                  <tr>
                    <th style={{ width: 20 }}>
                      <div className="form-check">
                        <input type="checkbox" className="form-check-input" id="customCheck1" />
                        <label className="form-check-label" htmlFor="customCheck1" />
                      </div>
                    </th>
                    <th>İşlem No</th>
                    <th>Alıcı</th>
                    <th>Belge</th>
                    <th>İşlem Tarihi</th>
                    <th>Tutar</th>
                    <th>Ödeme Yöntemi</th>
                    <th>Durum</th>
                    <th>İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {transaction.map((item, idx) => (
                    <tr key={idx}>
                      <td>
                        <div className="form-check">
                          <input type="checkbox" className="form-check-input" id="customCheck2" />
                          <label className="form-check-label" htmlFor="customCheck2">
                            &nbsp;
                          </label>
                        </div>
                      </td>
                      <td>
                        <Link href="" className="text-dark fw-medium">
                          #{item.id}
                        </Link>{' '}
                      </td>
                      <td>{item.customer?.adSoyad || item.cashCari?.name || '-'}</td>
                      <td>{item.documentNo || '-'}</td>
                      <td>{item.transactionDate.toLocaleString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                      <td>
                        {currency}
                        {Number(item.netAmount || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td>{item.paymentMethod || '-'}</td>
                      <td>
                        {' '}
                        <span
                          className={`badge bg-${item.status === 'DRAFT' ? 'warning' : item.status === 'APPROVED' || item.status === 'POSTED' ? 'success' : 'secondary'}-subtle text-${item.status === 'DRAFT' ? 'warning' : item.status === 'APPROVED' || item.status === 'POSTED' ? 'success' : 'secondary'} py-1 px-2 fs-12`}>
                          {item.status}
                        </span>{' '}
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          <Button variant="light" size="sm">
                            <IconifyIcon icon="solar:eye-broken" className="align-middle fs-18" />
                          </Button>
                          <Button variant="soft-primary" size="sm">
                            <IconifyIcon icon="solar:pen-2-broken" className="align-middle fs-18" />
                          </Button>
                          <Button variant="soft-danger" size="sm">
                            <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="align-middle fs-18" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      </Col>
    </Row>
  )
}

export default Transaction
