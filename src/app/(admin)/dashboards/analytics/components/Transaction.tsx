import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardBody, CardFooter, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import { currency } from '@/context/constants'

const Transaction = async () => {
  const transaction = await prisma.cashTransaction.findMany({
    orderBy: { transactionDate: 'desc' },
    take: 8,
    include: {
      customer: { select: { adSoyad: true } },
      cashCari: { select: { name: true } },
    },
  })

  return (
    <Row>
      <Col xl={12}>
        <Card>
          <CardHeader>
            <CardTitle as="h4" className="mb-0">
              Son Kasa İşlemleri
            </CardTitle>
          </CardHeader>
          <CardBody className="p-0">
            <div className="table-responsive">
              <table className="table align-middle text-nowrap table-hover table-centered mb-0">
                <thead className="bg-light-subtle">
                  <tr>
                    <th>İşlem No</th>
                    <th>Taraf</th>
                    <th>Belge</th>
                    <th>İşlem Tarihi</th>
                    <th>Tutar</th>
                    <th>Ödeme Yöntemi</th>
                    <th>Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {transaction.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center text-muted py-4">
                        Henüz kasa işlemi yok.
                      </td>
                    </tr>
                  ) : (
                    transaction.map((item) => (
                      <tr key={item.id}>
                        <td className="text-dark fw-medium">#{item.id.slice(-8)}</td>
                        <td>{item.customer?.adSoyad || item.cashCari?.name || '—'}</td>
                        <td>{item.documentNo || '—'}</td>
                        <td>
                          {item.transactionDate.toLocaleString('tr-TR', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td>
                          {currency}
                          {Number(item.netAmount || 0).toLocaleString('tr-TR', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        <td>{item.paymentMethod || '—'}</td>
                        <td>
                          <span
                            className={`badge bg-${item.status === 'DRAFT' ? 'warning' : item.status === 'APPROVED' || item.status === 'POSTED' ? 'success' : 'secondary'}-subtle text-${item.status === 'DRAFT' ? 'warning' : item.status === 'APPROVED' || item.status === 'POSTED' ? 'success' : 'secondary'} py-1 px-2 fs-12`}
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardBody>
          <CardFooter className="border-top text-end">
            <Link href="/panel/finans/kasa" className="btn btn-primary btn-sm">
              Tüm kasa işlemleri
            </Link>
          </CardFooter>
        </Card>
      </Col>
    </Row>
  )
}

export default Transaction
