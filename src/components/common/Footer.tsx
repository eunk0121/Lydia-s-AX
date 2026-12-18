'use client'

import type { Config } from '@/schemas'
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
        {config.slotFooter !== null && config.slotFooter.length > 0 && (
          <div dangerouslySetInnerHTML={{ __html: config.slotFooter }} />
        )}
      </div>
    </footer>
  )
}

export default Footer
