import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { randomBytes } from 'crypto'
import { compare, hash } from 'bcryptjs'
import { clientIp, loginLockMinutes, recordLoginFailure, recordLoginSuccess } from '@/lib/auth-rate-limit'
import { avatarSource } from '@/lib/avatar'
import { prisma } from '@/lib/db'

// Compared against when the e-mail is unknown, so response time does not reveal which accounts exist.
let unknownUserHash: Promise<string> | undefined

export const options: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: {
          label: 'Email:',
          type: 'text',
          placeholder: 'E-posta adresiniz',
        },
        password: {
          label: 'Password',
          type: 'password',
        },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('E-posta ve şifre gerekli')
        }
        const limitKey = credentials.email.trim().toLowerCase()
        const ip = clientIp(req?.headers)
        const waitMinutes = loginLockMinutes(limitKey, ip)
        if (waitMinutes) {
          throw new Error(`Çok fazla hatalı deneme. ${waitMinutes} dakika sonra tekrar deneyin.`)
        }
        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        })
        unknownUserHash ??= hash(randomBytes(16).toString('hex'), 12)
        const isValid = await compare(credentials.password, user?.passwordHash ?? (await unknownUserHash))
        if (!user || !isValid) {
          recordLoginFailure(limitKey, ip)
          throw new Error('E-posta veya şifre hatalı')
        }
        if (!user.isActive) {
          throw new Error('Hesabiniz henuz onaylanmadi')
        }
        recordLoginSuccess(limitKey)
        return {
          id: user.id,
          email: user.email,
          name: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email,
          image: avatarSource(user.avatar) ?? undefined,
          role: user.role,
          firstName: user.firstName ?? undefined,
          lastName: user.lastName ?? undefined,
        }
      },
    }),
  ],
  secret: process.env.NEXTAUTH_SECRET,
  pages: {
    signIn: '/auth/sign-in',
  },
  callbacks: {
    async jwt({ token, user, account, trigger }) {
      if (trigger === 'update' && typeof token.id === 'string') {
        const current = await prisma.user.findFirst({ where: { id: token.id, isActive: true } })
        if (current) {
          token.name = [current.firstName, current.lastName].filter(Boolean).join(' ') || current.email
          token.firstName = current.firstName ?? undefined
          token.lastName = current.lastName ?? undefined
          token.image = avatarSource(current.avatar) ?? undefined
        }
      }
      if (user && account) {
        token.id = user.id
        token.role = (user as { role?: string }).role
        token.firstName = (user as { firstName?: string }).firstName
        token.lastName = (user as { lastName?: string }).lastName
        token.image = (user as { image?: string }).image
      }
      return token
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id ?? ''
        session.user.email = token.email ?? ''
        session.user.name = token.name ?? token.email ?? ''
        session.user.image = token.image
        session.user.role = token.role
        session.user.firstName = token.firstName
        session.user.lastName = token.lastName
      }
      return session
    },
  },
  session: {
    maxAge: 24 * 60 * 60,
    strategy: 'jwt',
    generateSessionToken: () => randomBytes(32).toString('hex'),
  },
}
