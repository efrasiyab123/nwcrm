'use client'

import Link from 'next/link'

export default function PropertyDetailError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card">
      <div className="card-body">
        <h4>İlan detayı yüklenemedi</h4>
        <p>Sayfayı tekrar yükleyin. Sorun sürerse aşağıdaki hata kodunu yöneticinizle paylaşın.</p>
        {error.digest && <p className="text-muted">Hata kodu: {error.digest}</p>}
        <div className="d-flex gap-2">
          <button className="btn btn-primary" onClick={reset}>
            Tekrar dene
          </button>
          <Link className="btn btn-outline-secondary" href="/property/grid">
            İlanlara dön
          </Link>
        </div>
      </div>
    </div>
  )
}
