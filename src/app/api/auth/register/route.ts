import { NextResponse } from 'next/server'
import { hash } from 'bcryptjs'
import { prisma } from '@/lib/db'
import { allowRegistration, clientIp } from '@/lib/auth-rate-limit'
import { passwordProblem } from '@/lib/password-policy'

export async function POST(request: Request) {
  if (!allowRegistration(clientIp(request.headers))) {
    return NextResponse.json({ error: 'Çok fazla kayıt denemesi. Lütfen daha sonra tekrar deneyin.' }, { status: 429 })
  }
  try {
    const body = await request.json()
    const { name, email, password } = body

    if (!email || !password) {
      return NextResponse.json(
        { error: 'E-posta ve şifre gerekli' },
        { status: 400 }
      )
    }
    const problem = typeof password === 'string' ? passwordProblem(password) : 'Geçerli bir şifre girin'
    if (problem) {
      return NextResponse.json({ error: problem }, { status: 400 })
    }

    const trimmedEmail = String(email).trim().toLowerCase()
    const trimmedName = String(name || '').trim()

    const existing = await prisma.user.findUnique({
      where: { email: trimmedEmail },
    })
    if (existing) {
      return NextResponse.json(
        { error: 'Bu e-posta adresi zaten kayıtlı' },
        { status: 409 }
      )
    }

    const passwordHash = await hash(password, 12)
    const [firstName, ...lastNameParts] = trimmedName.split(/\s+/)
    const lastName = lastNameParts.join(' ') || null

    await prisma.user.create({
      data: {
        email: trimmedEmail,
        passwordHash,
        firstName: firstName || null,
        lastName: lastName || null,
        role: 'User',
        isActive: false,
      },
    })

    return NextResponse.json({ success: true, message: 'Kayıt alındı. Yönetici onayından sonra giriş yapabilirsiniz.' })
  } catch (e) {
    console.error('Register error:', e)
    return NextResponse.json(
      { error: 'Kayıt sırasında bir hata oluştu' },
      { status: 500 }
    )
  }
}
