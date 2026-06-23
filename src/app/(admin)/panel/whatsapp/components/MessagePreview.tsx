'use client'

import { buildPreviewText, getScenarioLabel, styleLabels } from '@/lib/whatsapp-scenarios'

type Props = {
  styleType: string
  scenario: string
  templateName: string
  templateDisplayName?: string
  params: string[]
  recipientLabel: string
}

const WA = {
  pageBg: '#efeae2',
  headerBg: '#008069',
  headerText: '#ffffff',
  bubbleBg: '#ffffff',
  bodyText: '#111b21',
  metaText: '#667781',
  labelText: '#54656f',
  timeText: '#667781',
}

export default function MessagePreview({
  styleType,
  scenario,
  templateName,
  templateDisplayName,
  params,
  recipientLabel,
}: Props) {
  const filled = params.map((p) => String(p || '').trim()).filter(Boolean)
  const body = scenario
    ? buildPreviewText(scenario, filled.length ? filled : ['Değerli müşterimiz', ''])
    : 'Önce mesaj tarzı ve senaryo seçin.'

  const time = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="d-flex flex-column h-100" style={{ minHeight: 480 }}>
      <div className="d-flex flex-wrap gap-2 mb-3">
        <span className="badge bg-light text-dark border">
          Tarz: {styleType ? styleLabels[styleType] || styleType : '-'}
        </span>
        <span className="badge bg-light text-dark border">Senaryo: {getScenarioLabel(scenario)}</span>
        {templateDisplayName && (
          <span className="badge bg-success-subtle text-success border">Şablon: {templateDisplayName}</span>
        )}
      </div>

      <div
        className="flex-grow-1 d-flex align-items-center justify-content-center p-2 p-md-4"
        style={{
          background: 'linear-gradient(160deg, #f0f2f5 0%, #e8ecef 100%)',
          borderRadius: 12,
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: 420,
            minWidth: 280,
            borderRadius: 20,
            overflow: 'hidden',
            boxShadow: '0 8px 32px rgba(0,0,0,0.14), 0 2px 8px rgba(0,0,0,0.08)',
            border: '1px solid rgba(0,0,0,0.06)',
          }}
        >
          {/* WhatsApp üst bar */}
          <div
            className="d-flex align-items-center gap-2 px-3 py-3"
            style={{ background: WA.headerBg, color: WA.headerText }}
          >
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: 'rgba(255,255,255,0.25)',
                flexShrink: 0,
              }}
            />
            <div className="flex-grow-1 overflow-hidden">
              <div className="fw-semibold text-truncate" style={{ fontSize: 16, color: WA.headerText }}>
                Müşteri
              </div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)' }}>çevrimiçi</div>
            </div>
          </div>

          {/* Sohbet alanı */}
          <div
            style={{
              background: WA.pageBg,
              backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23d4cdc4' fill-opacity='0.35'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
              minHeight: 320,
              padding: '20px 16px 24px',
            }}
          >
            <div
              style={{
                background: WA.bubbleBg,
                borderRadius: '8px 8px 8px 2px',
                padding: '10px 12px 8px',
                maxWidth: '92%',
                boxShadow: '0 1px 0.5px rgba(0,0,0,0.13)',
              }}
            >
              {templateName && templateName !== '—' && (
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: WA.metaText,
                    marginBottom: 6,
                    textTransform: 'uppercase',
                    letterSpacing: '0.02em',
                  }}
                >
                  {templateName}
                </div>
              )}
              <div
                style={{
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontSize: 15.5,
                  lineHeight: 1.5,
                  color: WA.bodyText,
                  fontWeight: 400,
                }}
              >
                {body}
              </div>
              <div className="d-flex justify-content-end align-items-center gap-1 mt-1">
                <span style={{ fontSize: 11, color: WA.timeText }}>{time}</span>
                <span style={{ fontSize: 14, color: '#53bdeb', lineHeight: 1 }} aria-hidden>
                  ✓✓
                </span>
              </div>
            </div>
          </div>

          {/* Alt bilgi */}
          <div
            className="px-3 py-2 text-center"
            style={{
              background: '#f7f8fa',
              borderTop: '1px solid rgba(0,0,0,0.06)',
              fontSize: 13,
              color: WA.labelText,
            }}
          >
            Alıcı: <span style={{ color: WA.bodyText, fontWeight: 600 }}>{recipientLabel}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
