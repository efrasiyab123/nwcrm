'use client'

import { FormEvent, useState } from 'react'

type SubmitState = {
  type: 'idle' | 'success' | 'error'
  message: string
}

const initialState: SubmitState = { type: 'idle', message: '' }

const CvBasvuruForm = () => {
  const [isUploading, setIsUploading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitState, setSubmitState] = useState<SubmitState>(initialState)
  const [cvFileUrl, setCvFileUrl] = useState('')
  const [cvOriginalFileName, setCvOriginalFileName] = useState('')

  const handleCvUpload = async (file: File) => {
    setIsUploading(true)
    setSubmitState(initialState)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const response = await fetch('/api/upload', { method: 'POST', body: formData })
      const data = (await response.json().catch(() => ({}))) as { error?: string; files?: Array<{ url: string; originalName?: string }> }

      if (!response.ok || !data.files?.[0]?.url) {
        throw new Error(data.error || 'CV yüklenemedi.')
      }

      setCvFileUrl(data.files[0].url)
      setCvOriginalFileName(data.files[0].originalName || file.name)
      setSubmitState({ type: 'success', message: 'CV dosyanız yüklendi.' })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'CV yükleme sırasında hata oluştu.'
      setSubmitState({ type: 'error', message })
      setCvFileUrl('')
      setCvOriginalFileName('')
    } finally {
      setIsUploading(false)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitState(initialState)

    const form = event.currentTarget
    const formData = new FormData(form)
    const payload = {
      fullName: String(formData.get('fullName') || '').trim(),
      email: String(formData.get('email') || '').trim(),
      phone: String(formData.get('phone') || '').trim(),
      city: String(formData.get('city') || '').trim(),
      position: String(formData.get('position') || '').trim(),
      experienceYears: String(formData.get('experienceYears') || '').trim(),
      linkedinUrl: String(formData.get('linkedinUrl') || '').trim(),
      portfolioUrl: String(formData.get('portfolioUrl') || '').trim(),
      coverLetter: String(formData.get('coverLetter') || '').trim(),
      cvFileUrl,
      cvOriginalFileName,
    }

    if (!payload.cvFileUrl) {
      setSubmitState({ type: 'error', message: 'Lütfen önce CV dosyanızı yükleyin.' })
      return
    }

    setIsSubmitting(true)
    try {
      const response = await fetch('/api/public/cv-submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) {
        throw new Error(data.error || 'Başvuru gönderilemedi.')
      }

      form.reset()
      setCvFileUrl('')
      setCvOriginalFileName('')
      setSubmitState({
        type: 'success',
        message: 'Başvurunuz başarıyla alındı. Ekibimiz CV’nizi inceleyip size dönüş yapacaktır.',
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Beklenmeyen bir hata oluştu.'
      setSubmitState({ type: 'error', message })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="row justify-content-center py-5">
      <div className="col-12 col-lg-9 col-xl-8">
        <div className="card border-0 shadow-sm rounded-4">
          <div className="card-body p-4 p-md-5">
            <div className="mb-4">
              <h1 className="h3 fw-bold mb-2">Kariyer Başvuru Formu</h1>
              <p className="text-muted mb-0">
                CV dosyanızı ekleyerek başvurunuzu tamamlayın. Uygun pozisyonlar için insan kaynakları ekibimiz sizinle
                iletişime geçecektir.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="row g-3">
              <div className="col-md-6">
                <label className="form-label fw-semibold">Ad Soyad *</label>
                <input name="fullName" className="form-control form-control-lg" required placeholder="Ad Soyad" />
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">Telefon *</label>
                <input name="phone" className="form-control form-control-lg" required placeholder="05xx xxx xx xx" />
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">E-posta</label>
                <input name="email" type="email" className="form-control form-control-lg" placeholder="ornek@mail.com" />
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">Şehir</label>
                <input name="city" className="form-control form-control-lg" placeholder="İstanbul" />
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">Başvurulan Pozisyon</label>
                <input name="position" className="form-control form-control-lg" placeholder="Satış Danışmanı" />
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">Deneyim (Yıl)</label>
                <input
                  name="experienceYears"
                  type="number"
                  min={0}
                  max={60}
                  className="form-control form-control-lg"
                  placeholder="3"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">LinkedIn URL</label>
                <input name="linkedinUrl" className="form-control form-control-lg" placeholder="https://linkedin.com/in/..." />
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">Portföy URL</label>
                <input name="portfolioUrl" className="form-control form-control-lg" placeholder="https://..." />
              </div>

              <div className="col-12">
                <label className="form-label fw-semibold">Ön Yazı / Not</label>
                <textarea
                  name="coverLetter"
                  className="form-control"
                  rows={4}
                  placeholder="Kısaca kendinizden bahsedin..."
                />
              </div>

              <div className="col-12">
                <label className="form-label fw-semibold">CV Dosyası (PDF/DOC/DOCX) *</label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="form-control form-control-lg"
                  onChange={(e) => {
                    const file = (e.target as HTMLInputElement).files?.[0]
                    if (file) void handleCvUpload(file)
                  }}
                />
                <div className="form-text">
                  Maksimum dosya boyutu 10MB. Önce dosya yüklenir, sonra form kaydedilir.
                </div>
                {isUploading && <div className="small text-primary mt-2">CV yükleniyor...</div>}
                {!isUploading && cvOriginalFileName && <div className="small text-success mt-2">Yüklendi: {cvOriginalFileName}</div>}
              </div>

              {submitState.type !== 'idle' && (
                <div className="col-12">
                  <div className={`alert mb-0 ${submitState.type === 'success' ? 'alert-success' : 'alert-danger'}`}>
                    {submitState.message}
                  </div>
                </div>
              )}

              <div className="col-12 d-grid d-md-flex justify-content-md-end mt-2">
                <button type="submit" className="btn btn-primary btn-lg px-5" disabled={isSubmitting || isUploading}>
                  {isSubmitting ? 'Gönderiliyor...' : 'Başvuruyu Gönder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CvBasvuruForm
