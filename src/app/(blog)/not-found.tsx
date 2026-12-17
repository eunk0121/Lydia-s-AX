'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

function Custom404() {
  const router = useRouter()
  const [countdown, setCountdown] = useState(10)

  useEffect(() => {
    // Set up a countdown timer
    const timer = setInterval(() => {
      setCountdown(previous => Math.max(0, previous - 1))
    }, 1000)

    // Redirect after 10 seconds
    const redirectTimer = setTimeout(() => {
      router.replace('/')
    }, 10_000)

    // Clean up both timers on component unmount
    return () => {
      clearTimeout(redirectTimer)
      clearInterval(timer)
    }
  }, [router])

  return (
    <section
      aria-labelledby="not-found-title"
      className="mx-auto flex min-h-[calc(100vh-16rem)] max-w-xl flex-col items-center justify-center px-6 py-20 text-center"
    >
      <h1
        id="not-found-title"
        className="mb-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
      >
        404 — 페이지를 찾을 수 없습니다
      </h1>
      <p className="mb-2 text-base leading-7 text-zinc-600 dark:text-zinc-400">
        요청하신 페이지가 사라졌거나 주소가 올바르지 않습니다.
      </p>
      <p
        className="mb-8 text-sm leading-6 text-zinc-500 dark:text-zinc-400"
        aria-live="polite"
      >
        <span className="font-mono font-semibold tabular-nums text-foreground">
          {countdown}
        </span>
        초 후 자동으로 홈으로 이동합니다.
      </p>
      <Link
        href="/"
        className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white no-underline transition-colors hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 dark:focus-visible:outline-zinc-100"
      >
        홈으로 돌아가기
      </Link>
    </section>
  )
}

export default Custom404
