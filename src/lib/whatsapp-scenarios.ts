export type MessageStyle = '' | 'bilgilendirme' | 'pazarlama' | 'kutlama' | 'destek'

export type ScenarioType =
  | ''
  | 'welcome'
  | 'listing_suggestion'
  | 'portfolio_showcase'
  | 'holiday'
  | 'subscription_cancel'
  | 'appointment_reminder'

export const styleLabels: Record<string, string> = {
  bilgilendirme: 'Bilgilendirme',
  pazarlama: 'Pazarlama',
  kutlama: 'Kutlama',
  destek: 'Destek',
}

export const scenarioByStyle: Record<MessageStyle, Array<{ id: ScenarioType; label: string }>> = {
  '': [],
  bilgilendirme: [
    { id: 'welcome', label: 'Hoş Geldiniz Mesajı' },
    { id: 'appointment_reminder', label: 'Randevu Hatırlatma' },
  ],
  pazarlama: [
    { id: 'listing_suggestion', label: 'Size Uygun Daire Önerisi' },
    { id: 'portfolio_showcase', label: 'Portföy Tanıtımı' },
  ],
  kutlama: [{ id: 'holiday', label: 'Bayram / Özel Gün Mesajı' }],
  destek: [{ id: 'subscription_cancel', label: 'Abonelik / İptal Bilgilendirme' }],
}

export function getScenarioLabel(scenario: string) {
  for (const group of Object.values(scenarioByStyle)) {
    const found = group.find((s) => s.id === scenario)
    if (found) return found.label
  }
  return scenario || '-'
}

export const scenarioPreviewSamples: Record<string, string> = {
  welcome: 'Merhaba {{1}}, New World Emlak ailesine hoş geldiniz. Size en kısa sürede dönüş yapacağız.',
  listing_suggestion: 'Sayın {{1}}, talebinize uygun {{2}} seçeneklerimiz hazır. İncelemek ister misiniz?',
  portfolio_showcase: 'Merhaba {{1}}, {{2}}. Detaylar için bizimle iletişime geçebilirsiniz.',
  holiday: 'Sayın {{1}}, {{2}}. Sağlık ve mutluluklar dileriz.',
  subscription_cancel: 'Sayın {{1}}, {{2}} işleminiz kayıt altına alınmıştır.',
  appointment_reminder: 'Sayın {{1}}, randevunuzu hatırlatmak isteriz: {{2}}.',
}

export function buildPreviewText(scenario: string, params: string[]) {
  const sample = scenarioPreviewSamples[scenario] || 'Merhaba {{1}}{{2}}'
  const p1 = params[0] || 'Değerli müşterimiz'
  const p2 = params[1] || ''
  return sample.replace('{{1}}', p1).replace('{{2}}', p2 ? ` ${p2}` : '')
}
