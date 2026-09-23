import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
export async function crmCurrentMember(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id || token?.sub
  return typeof id === 'string' ? prisma.user.findFirst({ where: { id, isActive: true }, select: { id: true } }) : null
}
