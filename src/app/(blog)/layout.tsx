import type { Metadata } from 'next'
import process from 'node:process'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { Toaster } from 'sonner'
import { BackToTop, Footer, Head, Header, ScrollPositionBar } from '@/components/common'
import { buildMetadata } from '@/lib/buildMetadata'

import { getConfig } from '@/services/config'

const config = getConfig()

export const metadata: Metadata = buildMetadata({
  title: `${config.title} - ${config.subTitle}`,
  description: config.description,
  keywords: config.keywords !== null ? config.keywords.split(',').map(k => k.trim()) : [],
  urlPath: '/',
  ogType: 'website',
  image: config.avatar,
})

export default function BlogLayout(
  { children }: Readonly<{ children: React.ReactNode }>,
) {
  return (
    <>
      <Head
        rss={config.socialMedia.rss}
        siteUrl={config.siteUrl}
        headerJavascript={config.headerJavascript}
        googleAnalytics={config.googleAnalytics}
        links={config.links}
      />
      <Toaster richColors position="top-center" />
      <ScrollPositionBar />
      <Header config={config} />
      <main
        id="main-content"
        tabIndex={-1}
        className="grow mt-16"
      >
        {children}
        {process.env.VERCEL === '1'
          && (
            <>
              <Analytics />
              <SpeedInsights />
            </>
          )}
      </main>
      <BackToTop />
      <Footer config={config} />
    </>
  )
}
