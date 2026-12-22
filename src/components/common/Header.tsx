'use client'

import type { Config } from '@/schemas'
import { useClickOutside, useHideOnScrollDown, useToggle } from '@zl-asica/react'
import { Menu, Search, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import HeaderMenu from './HeaderMenu'

interface HeaderProps {
  config: Config
}

const Header = ({ config }: HeaderProps) => {
  const [isOpen, toggleOpen] = useToggle()
  const menuReference = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const isHeaderVisible = useHideOnScrollDown(headerRef)
  const pathname = usePathname()
  const isHomePage = pathname === '/'

  useClickOutside(menuReference, () => {
    if (isOpen) {
      toggleOpen()
    }
  })

  useEffect(() => {
    if (!isOpen) {
      return
    }

    const firstLink = menuReference.current?.querySelector<HTMLAnchorElement>('a')
    firstLink?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        toggleOpen()
        buttonRef.current?.focus()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, toggleOpen])

  // Avoid scrolling when the menu is open (mobile)
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    }
    else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  return (
    <header
      ref={headerRef}
      className={`fixed top-0 left-0 z-50 w-full border-b border-zinc-200/90 bg-background/95 backdrop-blur-md transition-transform-300 dark:border-zinc-800
        ${isHeaderVisible ? 'translate-y-0' : '-translate-y-full'}
      `}
    >
      <a
        href="#main-content"
        className="
          sr-only focus:not-sr-only
          focus:fixed focus:left-4 focus:top-4 focus:z-60
          focus:rounded-md focus:bg-background focus:px-3 focus:py-2
          focus:text-sm focus:font-semibold focus:text-foreground
          focus:shadow-lg focus:ring-2 focus:ring-primary-300
          focus:outline-none
        "
        onClick={(e) => {
          e.preventDefault()
          const el = document.getElementById('main-content')
          el?.focus()
        }}
      >
        {config.translation.aria.skipToContent}
      </a>

      {/* Navigation Menu */}
      <nav
        className="relative mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6"
        aria-label="Main navigation"
      >
        {/* Logo */}
        <Link
          href="/"
          aria-label={`${config.translation.navigate} ${config.title}`}
          className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap text-xl font-bold tracking-tight text-foreground no-underline transition-opacity hover:opacity-80"
        >
          <span
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary-300 text-[11px] font-bold tracking-tight text-white dark:bg-primary-200 dark:text-primary-950"
            aria-hidden
          >
            AX
          </span>
          {isHomePage ? <h1>{config.title}</h1> : <span>{config.title}</span>}
        </Link>

        {/* Mobile Actions */}
        <div className="flex items-center gap-2 md:hidden">
          <Link
            href="/posts"
            aria-label={config.translation.search.title}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-200 text-zinc-600 transition-colors hover:border-zinc-400 hover:text-foreground dark:border-zinc-700 dark:text-zinc-300"
          >
            <Search size={16} aria-hidden />
          </Link>
          <button
            type="button"
            ref={buttonRef}
            className="z-50 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-background text-foreground transition-colors hover:border-zinc-400 dark:border-zinc-700"
            onClick={toggleOpen}
            aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isOpen}
            aria-controls="mobile-menu"
            aria-pressed={isOpen}
          >
            {isOpen ? <X size={18} aria-hidden strokeWidth={2} /> : <Menu size={18} aria-hidden strokeWidth={2} />}
          </button>
        </div>

        {/* Mobile Menu */}
        <div
          id="mobile-menu"
          ref={menuReference}
          aria-hidden={!isOpen}
          className={`transition-all-300 fixed right-0 top-0 z-50 h-screen w-64 border-l border-zinc-200 bg-background/98 shadow-xl backdrop-blur-xl dark:border-zinc-800 md:hidden
            ${isOpen
      ? 'translate-x-0 opacity-100 visible pointer-events-auto'
      : 'translate-x-full opacity-0 invisible pointer-events-none'
    }
          `}
        >
          <HeaderMenu
            config={config}
            isMobile
            className="flex flex-col items-start gap-2 p-6 pt-16"
            onClickHandler={toggleOpen}
          />
        </div>

        {/* Backdrop */}
        {isOpen && (
          <div
            className="fixed inset-0 z-40 h-screen w-screen bg-black/40 transition-opacity-300 md:hidden"
            onClick={toggleOpen}
            aria-hidden="true"
          />
        )}

        {/* Desktop Menu */}
        <HeaderMenu
          config={config}
          isMobile={false}
          className="hidden shrink-0 md:flex md:items-center md:gap-2 lg:gap-4"
        />
      </nav>
    </header>
  )
}

export default Header
