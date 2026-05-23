import { redirect } from 'next/navigation'

import { getCurrentUserFromCookie } from '@/lib/auth'

export default function Home() {
  const user = getCurrentUserFromCookie()
  if (user) redirect('/tracks')
  redirect('/login')
}
