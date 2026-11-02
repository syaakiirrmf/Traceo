import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Allow Cloudflare tunnels and local origins for Turbopack HMR WebSockets
  allowedDevOrigins: [
    '*.trycloudflare.com',
    'localhost:3000',
    '127.0.0.1:3000',
  ],
  // Jangan bundle pakej berat ke dalam server graph. Turbopack hanya resolve
  // sekali; runtime `require` dari node_modules. Ini yang paling banyak
  // memotong masa compile server action (docx/xlsx/pdfme/nodemailer).
  serverExternalPackages: [
    '@aws-sdk/client-s3',
    '@aws-sdk/s3-request-presigner',
    '@google/generative-ai',
    '@pdfme/common',
    '@pdfme/generator',
    '@pdfme/schemas',
    'cloudinary',
    'docx',
    'nodemailer',
    'xlsx',
  ],
  experimental: {
    // staleTimes: cache router payload di client side.
    //
    // dynamic: 120s — pages yang guna force-dynamic (auth API etc.) disimpan
    //          120s dalam client router cache. Navigate balik = instant.
    //
    // static:  180s — pages dengan revalidate=30 (dashboard, fasiliti, summary
    //          dll.) disimpan 3 minit dalam client router. Navigate balik ke
    //          mana-mana page ini = served terus dari cache, tiada roundtrip ke
    //          server langsung. Cache bust serta-merta bila revalidatePath dipanggil.
    staleTimes: {
      dynamic: 120,
      static: 180,
    },
  },
}

// Sentry plugin hanya dimuat semasa production. Import statik di sini
// memaksa seluruh SDK + OpenTelemetry dimuatkan setiap kali `next dev`
// bermula (~7s) walaupun plugin tidak digunakan.
function withSentry(config: NextConfig): NextConfig {
  // next.config.ts ditranspile ke CommonJS, jadi require tersedia.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { withSentryConfig } = require('@sentry/nextjs') as typeof import('@sentry/nextjs')
  return withSentryConfig(config, {
    org: 'syaakiirr',
    project: 'traceo',
    silent: !process.env.CI,
    telemetry: false,
  })
}

export default process.env.NODE_ENV === 'production' ? withSentry(nextConfig) : nextConfig
