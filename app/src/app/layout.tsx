import './globals.css'

import type { Metadata, Viewport } from 'next'

import { Providers } from './providers'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export const metadata: Metadata = {
  title: {
    default: 'Tracks — платформа учебных треков',
    template: '%s · Tracks',
  },
  description:
    'Коллаборативные конспекты, модерация Q&A и навигация по графу тем и предусловий. Единое пространство для учебных треков.',
  keywords: ['учебные треки', 'LMS', 'коллаборация', 'конспекты', 'Q&A', 'граф тем', 'образовательная платформа'],
  authors: [{ name: 'Tracks' }],
  openGraph: {
    type: 'website',
    locale: 'ru_RU',
    siteName: 'Tracks',
    title: 'Tracks — платформа учебных треков',
    description: 'Единое пространство для учебных треков: коллаборативные конспекты, модерация Q&A, навигация по графу тем.',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-inter">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
