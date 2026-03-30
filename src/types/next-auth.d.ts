import 'next-auth'
import 'next-auth/jwt'

declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      email: string
      name: string
      image?: string
      role?: string
      firstName?: string
      lastName?: string
    }
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id?: string
    image?: string
    role?: string
    firstName?: string
    lastName?: string
  }
}
