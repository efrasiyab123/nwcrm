import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

type LogInput = {
  action: string
  entityType: string
  entityId?: string
  entityLabel?: string
  payload?: unknown
}

export async function logPersonnelAction(req: NextRequest, input: LogInput) {
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    const userId = typeof token?.id === 'string' ? token.id : typeof token?.sub === 'string' ? token.sub : null
    const userEmail = typeof token?.email === 'string' ? token.email : null
    const userName =
      typeof token?.name === 'string'
        ? token.name
        : [token?.firstName, token?.lastName].filter((x) => typeof x === 'string' && x).join(' ') || null

    await prisma.personnelActionLog.create({
      data: {
        userId,
        userEmail,
        userName,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        entityLabel: input.entityLabel ?? null,
        payload: (input.payload ?? null) as any,
        ipAddress: req.headers.get('x-forwarded-for') || null,
        userAgent: req.headers.get('user-agent') || null,
      },
    })
  } catch (error) {
    console.warn('Personnel action log write failed:', error)
  }
}
