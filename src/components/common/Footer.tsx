'use client'

import type { Config } from '@/schemas'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import SocialMediaLink from '@/components/common/SocialMediaLinks'

interface FooterProps {
  config: Config
}

const getYearDisplay = (startYear: number | null, currentYear: number) => {
  if (startYear !== null && startYear < currentYear) {
    return `${startYear} - `
  }
  return ''
}

const Footer = ({ config }: FooterProps) => {
  const currentYear = new Date().getFullYear()
  const pathname = usePathname()
  const isHomePage = pathname === '/'

  return (
    <footer className="mt-12 w-full border-t border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto max-w-6xl px-4 py-8 text-center text-sm text-zinc-500 sm:px-6 dark:text-zinc-400">
        {!isHomePage && <SocialMediaLink socialMedia={config.socialMedia} iconSize={20} />}
        <p>
          {`© ${getYearDisplay(config.startYear, currentYear)}${currentYear} ${config.title}`}
        </p>
        {/* AGPL-3.0 §13: offer the source to visitors of the hosted site. */}
        <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
          <Link
            href="https://github.com/eunk0121/Lydia-s-AX"
            target="_blank"
            aria-label="소스 코드 (새 탭)"
            rel="noopener noreferrer"
            className="text-hover-primary underline-interactive"
          >
            소스 코드
          </Link>
        </p>
        {config.slotFooter !== null && config.slotFooter.length > 0 && (
          <div dangerouslySetInnerHTML={{ __html: config.slotFooter }} />
        )}
      </div>
    </footer>
  )
}

export default Footer
