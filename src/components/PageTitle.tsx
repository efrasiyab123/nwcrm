import Link from 'next/link'

const PageTitle = ({ title, subName }: { title: string; subName: string }) => (
  <div className="crm-page-heading">
    <nav aria-label="Sayfa konumu" className="crm-breadcrumb">
      <Link href="/dashboards/analytics">New World</Link>
      <span aria-hidden="true">/</span>
      <span>{subName}</span>
    </nav>
    <h1>{title}</h1>
  </div>
)

export default PageTitle
