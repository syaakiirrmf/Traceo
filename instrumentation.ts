import type { Instrumentation } from 'next'

// Sentry hanya untuk production. Import dinamik mengelak SDK besar daripada
// dikompil setiap kali dev server mula atau route dikompil.
export async function register() {
  if (process.env.NODE_ENV !== 'production') return

  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config')
  }

  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('./sentry.edge.config')
  }
}

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NODE_ENV !== 'production') return
  const Sentry = await import('@sentry/nextjs')
  await Sentry.captureRequestError(err, request, context)
}
