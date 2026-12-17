'use client'

import { Globe } from 'lucide-react'
import Image from 'next/image'
import { useState } from 'react'

interface FriendLinkAvatarProps {
  src?: string
  alt: string
}

const isSupportedImageSrc = (src: string): boolean => {
  return src.startsWith('/') || src.startsWith('https://')
}

const FriendLinkAvatar = ({ src, alt }: FriendLinkAvatarProps) => {
  const [hasError, setHasError] = useState(false)
  const trimmedSrc = src?.trim() ?? ''
  const showImage = trimmedSrc !== '' && isSupportedImageSrc(trimmedSrc) && !hasError

  if (!showImage) {
    return (
      <span
        aria-hidden
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-zinc-200/80 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400"
      >
        <Globe className="h-3.5 w-3.5" />
      </span>
    )
  }

  return (
    <Image
      src={trimmedSrc}
      alt={alt}
      width={24}
      height={24}
      onError={() => setHasError(true)}
      className="h-6 w-6 shrink-0 rounded-full border border-zinc-200/80 bg-zinc-50 object-cover dark:border-zinc-700 dark:bg-zinc-800"
    />
  )
}

export default FriendLinkAvatar
