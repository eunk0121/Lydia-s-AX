'use client'

import type { Config } from '@/schemas'
import { isEmpty } from '@zl-asica/react/utils'
import { clsx } from 'clsx'
import { Moon, Search, Sun, TrainFront } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Fragment } from 'react'
import { useSiteTheme } from '@/hooks'

interface MenuItem {
  href: string
  label: string
  children?: MenuItem[]
}

interface HeaderMenuProps {
  config: Config
  isMobile: boolean
  className?: string
  onClickHandler?: () => void
}

const HeaderMenu = ({ config, isMobile, className, onClickHandler }: HeaderMenuProps) => {
  const translation = config.translation
  const currentPath = usePathname()
  const { isDarkTheme, toggleTheme } = useSiteTheme()

  const menuItems: MenuItem[] = [
    { href: '/', label: translation.home.title },
    { href: '/posts', label: translation.posts.title },
    { href: '/friends', label: translation.friends.title },
    {
      href: '/about',
      label: translation.about.title,
      children: isEmpty(config.anilist_username)
        ? undefined
        : [
            { href: '/about/anime', label: translation.anime.title },
          ],
    },
  ]

  const blurActive = () => {
    const el = document.activeElement
    if (el instanceof HTMLElement) {
      el.blur()
    }
  }

  return (
    <ul className={clsx('gap-2', className)}>
      {menuItems.map((item) => {
        const isActive
          = item.href === '/'
            ? currentPath === '/'
            : currentPath === item.href || currentPath.startsWith(`${item.href}/`)

        const hasSubMenu = item.children !== undefined && item.children.length > 0

        return (
          <Fragment key={item.href}>
            <li
              className={clsx(
                'group relative flex items-center',
                isMobile ? 'w-full' : 'w-auto shrink-0 justify-center',
              )}
            >
              <Link
                href={item.href}
                title={item.label}
                className={clsx(
                  'relative flex items-center whitespace-nowrap rounded-md no-underline transition-colors',
                  isActive
                    ? 'font-semibold text-foreground'
                    : 'font-normal text-zinc-500 hover:text-foreground dark:text-zinc-400 dark:hover:text-zinc-100',
                  isMobile
                    ? 'w-full px-3 py-2.5 text-base hover:bg-gray-light'
                    : 'w-auto shrink-0 px-3 py-2 text-[15px] hover:bg-gray-light/80',
                )}
                onClick={() => {
                  onClickHandler?.()
                  !isMobile && hasSubMenu && blurActive()
                }}
                aria-label={`${translation.navigate} ${item.label}`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.label}
              </Link>

              {/* Desktop Hover - sub menu */}
              {item.children !== undefined && !isMobile && (
                <ul
                  className="
                    pointer-events-none absolute left-0 top-full mt-1 min-w-36 w-max rounded-lg border border-zinc-200 bg-background p-1 shadow-sm
                    opacity-0 scale-95 transition-all-300 dark:border-zinc-800
                    group-hover:pointer-events-auto group-hover:scale-100 group-hover:opacity-100
                    group-focus-within:pointer-events-auto group-focus-within:scale-100 group-focus-within:opacity-100
                  "
                >
                  {item.children.map(subItem => (
                    <li
                      key={subItem.href}
                      className={`rounded-md transition-colors hover:bg-gray-light ${
                        currentPath.startsWith(subItem.href) ? 'font-semibold text-foreground' : 'text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      <Link
                        href={subItem.href}
                        className="block whitespace-nowrap px-3 py-2 text-sm"
                        aria-current={currentPath.startsWith(subItem.href) ? 'page' : undefined}
                        onClick={() => {
                          blurActive()
                        }}
                      >
                        {subItem.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>

            {/* Mobile - sub menu */}
            {isMobile && item.children && (
              <li className="w-full">
                <ul className="ml-4 border-l border-zinc-200 pl-3 dark:border-zinc-700">
                  {item.children.map(subItem => (
                    <li key={subItem.href}>
                      <Link
                        href={subItem.href}
                        title={subItem.label}
                        onClick={onClickHandler}
                        className={`block whitespace-nowrap py-2 text-sm transition-colors hover:text-foreground ${
                          currentPath.startsWith(subItem.href) ? 'font-semibold text-foreground' : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                        aria-current={currentPath.startsWith(subItem.href) ? 'page' : undefined}
                      >
                        {subItem.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            )}
          </Fragment>
        )
      })}

      {/* Search & Theme Switch */}
      <li className={clsx(isMobile ? 'mt-4 flex w-full items-center gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800' : 'ml-2 flex shrink-0 items-center gap-2 border-l border-zinc-200 pl-4 dark:border-zinc-800')}>
        {!isMobile && (
          <Link
            href="/posts"
            title={translation.search.title}
            aria-label={translation.search.title}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-200 text-zinc-600 transition-colors hover:border-zinc-400 hover:text-foreground dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-zinc-500 dark:hover:text-white"
          >
            <Search size={16} aria-hidden />
          </Link>
        )}
        {config.travellings && (
          <Link
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-200 text-zinc-600 transition-colors hover:border-zinc-400 hover:text-foreground dark:border-zinc-700 dark:text-zinc-300"
            title={translation.aria.travellings}
            aria-label={translation.aria.travellings}
            href="https://www.travellings.cn/go.html"
            rel="noopener noreferrer"
            target="_blank"
          >
            <TrainFront size={16} aria-hidden />
          </Link>
        )}
        <button
          type="button"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-200 text-zinc-600 transition-colors hover:cursor-pointer hover:border-zinc-400 hover:text-foreground dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-zinc-500 dark:hover:text-white"
          aria-label={isDarkTheme ? translation.aria.theme.light : translation.aria.theme.dark}
          aria-pressed={isDarkTheme}
          onClick={() => {
            toggleTheme()
            onClickHandler?.()
          }}
        >
          {isDarkTheme ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
        </button>
      </li>
    </ul>
  )
}

export default HeaderMenu
