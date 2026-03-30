/**
 * TR uyumlu Kasa vergi hesaplamaları
 * KDV: matrah * oran; veya dahilse brüt/(1+oran) = matrah
 * Tevkifat: KDV * (pay/payda)
 * Stopaj: matrah * oran
 * Net = brüt - tevkifat - stopaj
 */

export function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/** KDV Hariç: matrah girilir → KDV ve brüt hesaplanır */
export function fromNet(netOrBrut: number, kdvRate: number): { matrah: number; kdv: number; brut: number } {
  const matrah = round2(netOrBrut)
  const kdv = round2(matrah * (kdvRate / 100))
  const brut = round2(matrah + kdv)
  return { matrah, kdv, brut }
}

/** KDV Dahil: brüt girilir → matrah ve KDV ayrıştırılır (kuruş farkı KDV'ye) */
export function fromBrut(netOrBrut: number, kdvRate: number): { matrah: number; kdv: number; brut: number } {
  const brut = round2(netOrBrut)
  const matrah = round2(brut / (1 + kdvRate / 100))
  const kdv = round2(brut - matrah)
  return { matrah, kdv, brut }
}

/** Tevkifat tutarı: KDV * (pay/payda), örn 2/10 => KDV'nin %20'si */
export function tevkifatAmount(kdv: number, pay: number, payda: number): number {
  return round2(kdv * (pay / payda))
}

/** Stopaj tutarı: matrah * oran/100 */
export function stopajAmount(matrah: number, rate: number): number {
  return round2(matrah * (rate / 100))
}

/** Net tahsilat/ödeme = brüt - tevkifat - stopaj */
export function netAmount(brut: number, tevkifat: number, stopaj: number, damga?: number): number {
  return round2(brut - tevkifat - stopaj - (damga ?? 0))
}
