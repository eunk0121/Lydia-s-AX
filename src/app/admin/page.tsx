import type { Metadata } from 'next'
import { cookies, headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { isLocalAdminRequest } from '@/services/admin/local'
import { getPublishStatus } from '@/services/admin/publish'
import { adminCookie, validAdminSession } from '@/services/admin/session'
import { AdminDrafts } from './AdminDrafts'
import { AdminLogin } from './AdminLogin'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '블로그 관리',
  robots: { index: false, follow: false },
}

export default async function AdminPage() {
  if (!isLocalAdminRequest((await headers()).get('host'))) {
    notFound()
  }
  const session = (await cookies()).get(adminCookie)?.value
  return validAdminSession(session) ? <AdminDrafts publishStatus={getPublishStatus()} /> : <AdminLogin />
}
