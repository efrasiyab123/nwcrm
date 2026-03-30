import { NextRequest, NextResponse } from 'next/server'
import { fetchAndStoreTCMB } from '@/lib/fx'

/**
 * Bugünkü kurları TCMB'dan çekip DB'ye yazar.
 * Cron (günde 1 kez) veya manuel tetikleme için: GET veya POST /api/finans/fx/fetch-today
 */
export async function GET(req: NextRequest) {
  return runFetch(req)
}

export async function POST(req: NextRequest) {
  return runFetch(req)
}

async function runFetch(_req: NextRequest) {
  try {
    const today = new Date()
    const { stored, errors } = await fetchAndStoreTCMB(today)
    return NextResponse.json({
      ok: true,
      date: today.toISOString().slice(0, 10),
      stored,
      errors: errors.length ? errors : undefined,
    })
  } catch (error) {
    console.error('FX fetch-today error:', error)
    return NextResponse.json({ error: 'Kur çekilemedi' }, { status: 500 })
  }
}
