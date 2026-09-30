import { NextResponse } from 'next/server'
export async function POST() {
  return NextResponse.json({ error: 'Ödemeler Personel Kazançları > Ödeme Merkezi ekranında broker onayıyla yapılır.' }, { status: 409 })
}
