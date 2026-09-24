import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import GoogleProvider from 'next-auth/providers/google'
import FacebookProvider from 'next-auth/providers/facebook'
import { randomBytes } from 'crypto'
import { compare, hash } from 'bcryptjs'
import { avatarSource } from '@/lib/avatar'
import { prisma } from '@/lib/db'

export const options: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    }),
    FacebookProvider({
      clientId: process.env.FACEBOOK_CLIENT_ID ?? '',
      clientSecret: process.env.FACEBOOK_CLIENT_SECRET ?? '',
    }),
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
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('E-posta ve şifre gerekli')
        }
        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        })
        if (!user) {
          throw new Error('E-posta veya şifre hatalı')
        }
        if (!user.isActive) {
          throw new Error('Hesabiniz henuz onaylanmadi')
        }
        const isValid = await compare(credentials.password, user.passwordHash)
        if (!isValid) {
          throw new Error('E-posta veya şifre hatalı')
        }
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
    async signIn({ user, account }) {
      if (account?.provider === 'google' || account?.provider === 'facebook') {
        const email = (user.email ?? '').toLowerCase().trim()
        if (!email) return false

        let dbUser = await prisma.user.findUnique({ where: { email } })
        if (!dbUser) {
          const placeholderHash = await hash('oauth-placeholder-' + email + (process.env.NEXTAUTH_SECRET ?? ''), 12)
          const nameParts = (user.name ?? '').trim().split(/\s+/)
          const firstName = nameParts[0] ?? null
          const lastName = nameParts.slice(1).join(' ') || null
          dbUser = await prisma.user.create({
            data: {
              email,
              passwordHash: placeholderHash,
              firstName,
              lastName,
              role: 'User',
              isActive: false,
            },
          })
        }
        if (!dbUser.isActive) {
          return '/auth/sign-in?error=onay-bekleniyor'
        }
      }
      return true
    },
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
        if (account.provider === 'google' || account.provider === 'facebook') {
          const email = (user.email ?? '').toLowerCase().trim()
          if (!email) return token
          const dbUser = await prisma.user.findUnique({ where: { email } })
          if (!dbUser || !dbUser.isActive) return token
          token.id = dbUser.id
          token.role = dbUser.role
          token.firstName = dbUser.firstName ?? undefined
          token.lastName = dbUser.lastName ?? undefined
          token.image = avatarSource(dbUser.avatar) ?? undefined
          token.email = dbUser.email
          token.name = [dbUser.firstName, dbUser.lastName].filter(Boolean).join(' ') || dbUser.email
        } else {
          token.id = user.id
          token.role = (user as { role?: string }).role
          token.firstName = (user as { firstName?: string }).firstName
          token.lastName = (user as { lastName?: string }).lastName
          token.image = (user as { image?: string }).image
        }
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
