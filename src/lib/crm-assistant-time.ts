const normalize = (text: string) => text.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export function resolveMeetingTime(message: string, history: { role: string; content: string }[] = []): { value?: string; question?: string } {
  let text = normalize(message)
  if (/^\d{1,2}$/.test(text.trim())) text = 'saat ' + text.trim()
  const last = history.at(-1)
  if (last?.role === 'assistant' && /sabah|akşam|hangi saat|saat kaç|saati/.test(last.content.toLocaleLowerCase('tr-TR'))) {
    const previous = history.slice(0, -1).reverse().find(e => e.role === 'user')
    if (previous) text += ' ' + normalize(previous.content)
  }
  const matches = [...text.matchAll(/\bsaat\s+(\d{1,2})(?:[:.](\d{2}))?|\b(\d{1,2})[:.](\d{2})\b|\b(\d{1,2})['’]?(?:a|e|da|de|ta|te)\b/g)]
  const match = matches[0]
  if (!match) return { question: 'Saat kaçta olsun? Örneğin sabah 09:00 veya 17:00 yazabilirsiniz.' }
  const raw = match[1] || match[3] || match[5]
  let hour = Number(raw)
  const minute = Number(match[2] || match[4] || 0)
  if (hour > 23 || minute > 59) return { question: 'Geçerli bir saat yazar mısınız? Örneğin 09:00 veya 17:00.' }
  const morning = /\bsabah\b/.test(text), evening = /\b(aksam|ogleden sonra)\b/.test(text)
  if (morning && evening) return { question: 'Sabah mı, akşam mı? Tek bir saat belirtin; örneğin 09:00 veya 21:00.' }
  if (evening && hour < 12) hour += 12
  if (!morning && !evening && hour > 0 && hour <= 12 && !raw.startsWith('0') && match[2] === undefined && match[4] === undefined) return { question: `Saat ${hour} için sabah mı, akşam mı demek istediniz? ${String(hour).padStart(2, '0')}:00 veya ${hour === 12 ? '00' : hour + 12}:00 olarak yazabilirsiniz.` }
  return { value: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}` }
}
