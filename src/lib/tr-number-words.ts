const TR_ONES = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz']
const TR_TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan']
const TR_SCALES = ['', 'bin', 'milyon', 'milyar', 'trilyon']

function threeDigitsToWords(n: number): string {
  if (n === 0) return ''
  const hundreds = Math.floor(n / 100)
  const tens = Math.floor((n % 100) / 10)
  const ones = n % 10
  const parts: string[] = []
  if (hundreds > 0) parts.push(hundreds === 1 ? 'yüz' : `${TR_ONES[hundreds]} yüz`)
  if (tens > 0) parts.push(TR_TENS[tens])
  if (ones > 0) parts.push(TR_ONES[ones])
  return parts.join(' ')
}

/** Tam sayıyı Türkçe yazıya çevirir (ör. 24000 → yirmi dört bin) */
export function numberToTurkishWords(value: number): string {
  const integer = Math.floor(Math.abs(value))
  if (!Number.isFinite(integer)) return ''
  if (integer === 0) return 'sıfır'
  let n = integer
  let scale = 0
  const chunks: string[] = []
  while (n > 0 && scale < TR_SCALES.length) {
    const chunk = n % 1000
    if (chunk > 0) {
      const chunkText = threeDigitsToWords(chunk)
      if (scale === 1 && chunk === 1) chunks.unshift('bin')
      else chunks.unshift(`${chunkText}${TR_SCALES[scale] ? ` ${TR_SCALES[scale]}` : ''}`.trim())
    }
    n = Math.floor(n / 1000)
    scale += 1
  }
  return chunks.join(' ').trim()
}

export function amountToTurkishLiraText(amount: number): string {
  return `${numberToTurkishWords(amount)} Türk lirası`
}
