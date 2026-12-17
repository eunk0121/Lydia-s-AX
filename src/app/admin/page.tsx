import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { adminCookie, validAdminSession } from '@/services/admin/session'
import { AdminDrafts } from './AdminDrafts'
import { AdminLogin } from './AdminLogin'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '블로그 관리',
  robots: { index: false, follow: false },
}

export default async function AdminPage() {
  const session = (await cookies()).get(adminCookie)?.value
  return validAdminSession(session) ? <AdminDrafts /> : <AdminLogin />
}
