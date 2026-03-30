import { Prisma } from '@prisma/client'

export function isPrismaTimeoutError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P1008') {
    return true
  }

  if (error instanceof Error) {
    const message = error.message.toLowerCase()
    const timeoutLike =
      message.includes('timeout') ||
      message.includes('timed out') ||
      message.includes('connection terminated')
    if (timeoutLike) return true

    const cause = (error as Error & { cause?: unknown }).cause
    if (cause instanceof Error) {
      const causeMessage = cause.message.toLowerCase()
      if (
        causeMessage.includes('timeout') ||
        causeMessage.includes('timed out') ||
        causeMessage.includes('connection terminated')
      ) {
        return true
      }
    }
  }

  return false
}
