import { useEffect } from 'react'
import { apiCall } from '../../utils/api'

export default function OAuthSuccess() {
  useEffect(() => {
    const exchangeOAuthToken = async () => {
      const params = new URLSearchParams(window.location.search)
      const token = params.get('token')
      const userParam = params.get('user')

      if (!token || !userParam) {
        window.location.replace('/?oauth=failed')
        return
      }

      try {
        const response = await apiCall(
          `/auth/session/exchange?token=${encodeURIComponent(token)}`
        )

        if (!response.ok) {
          window.location.replace('/?oauth=failed')
          return
        }

        const user = JSON.parse(userParam)

        localStorage.removeItem('accessToken')
        localStorage.removeItem('refreshToken')
        localStorage.setItem('currentUser', JSON.stringify(user))

        window.location.replace('/')
      } catch (error) {
        console.error('OAuth session exchange failed:', error)
        window.location.replace('/?oauth=failed')
      }
    }

    void exchangeOAuthToken()
  }, [])

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 text-zinc-950">
      <div className="rounded-lg border border-zinc-200 bg-white px-5 py-4 text-sm shadow-sm">
        Logging in...
      </div>
    </main>
  )
}
