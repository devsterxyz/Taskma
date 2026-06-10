import { useState, useEffect } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { Analytics } from '@vercel/analytics/react'
import Home from './components/Pages/Home'
import { API_BASE_URL, apiCall } from './utils/api'
import { getInitialTheme, THEME_STORAGE_KEY } from './utils/theme'
import SignupPage from './components/Pages/SignupPage'
import OAuthSuccess from './components/Pages/OAuthSuccess'

interface CurrentUser {
  name: string
  email: string
}

const BACKEND_CHECK_TIMEOUT_MS = 3500
const BACKEND_RETRY_DELAY_MS = 2500
const INITIAL_AUTH_GRACE_MS = 5000

function TaskmaApp() {
  const [currentPage, setCurrentPage] = useState<'home' | 'auth'>('auth')
  const [isBackendReady, setIsBackendReady] = useState(false)
  const [isInitialSessionResolved, setIsInitialSessionResolved] = useState(false)
  const [canShowAuthFallback, setCanShowAuthFallback] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null)
  const [isDarkMode, setIsDarkMode] = useState(getInitialTheme)

 useEffect(() => {
  let isCancelled = false
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  const fallbackTimer = setTimeout(() => {
    if (!isCancelled) {
      setCanShowAuthFallback(true)
    }
  }, INITIAL_AUTH_GRACE_MS)

  const validateSession = async () => {

    try {

      const response = await apiCall(
        '/user/profile',
        {
          method: 'GET',
        }
      )

      if (response.ok) {

        const data =
          await response.json()

        if (isCancelled) {
          return
        }

        setCurrentUser(data.user)

        localStorage.setItem(
          'currentUser',
          JSON.stringify(data.user)
        )

        setCurrentPage('home')

      } else {

        if (isCancelled) {
          return
        }

        localStorage.removeItem('currentUser')

        setCurrentUser(null)

        setCurrentPage('auth')
      }

    } catch (error) {

      if (isCancelled) {
        return
      }

      console.error(
        'Session validation failed:',
        error
      )

      localStorage.removeItem('currentUser')

      setCurrentUser(null)

      setCurrentPage('auth')
    } finally {
      if (!isCancelled) {
        setIsInitialSessionResolved(true)
      }
    }
  }

  const checkBackend = async () => {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), BACKEND_CHECK_TIMEOUT_MS)

    try {
      const response = await fetch(`${API_BASE_URL}/`, {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        signal: controller.signal,
      })

      return response.ok
    } catch {
      return false
    } finally {
      clearTimeout(timeoutId)
    }
  }

  const waitForBackend = async () => {
    while (!isCancelled) {
      const backendReady = await checkBackend()

      if (isCancelled) {
        return
      }

      if (backendReady) {
        setIsBackendReady(true)
        await validateSession()
        return
      }

      setIsBackendReady(false)

      await new Promise<void>(resolve => {
        retryTimer = setTimeout(resolve, BACKEND_RETRY_DELAY_MS)
      })
    }
  }

  waitForBackend()

  return () => {
    isCancelled = true
    clearTimeout(fallbackTimer)
    if (retryTimer) {
      clearTimeout(retryTimer)
    }
  }

}, [])

  useEffect(() => {
    localStorage.setItem(THEME_STORAGE_KEY, isDarkMode ? 'dark' : 'light')
  }, [isDarkMode])

  const handleLogout = async () => {
    if (isLoggingOut) {
      return
    }

    setIsLoggingOut(true)
    try {
      await apiCall('/user/logout', {
        method: 'POST',
      })
    } catch (error) {
      console.error('Error during logout:', error)
    } finally {
      localStorage.removeItem('currentUser')
      setCurrentUser(null)
      setIsInitialSessionResolved(true)
      setCanShowAuthFallback(true)
      setCurrentPage('auth')
      setIsLoggingOut(false)
    }
  }

  if (currentPage === 'auth' && !isInitialSessionResolved && !canShowAuthFallback) {
    const shellClass = isDarkMode
      ? 'bg-black text-zinc-100'
      : 'bg-zinc-50 text-zinc-950'
    const accentClass = isDarkMode
      ? 'bg-zinc-100 text-zinc-950'
      : 'bg-zinc-950 text-white'
    const mutedClass = isDarkMode ? 'text-zinc-400' : 'text-zinc-600'
    const dotClass = isDarkMode ? 'bg-zinc-700' : 'bg-zinc-300'

    return (
      <main className={`flex min-h-[100dvh] items-center justify-center px-5 ${shellClass}`}>
        <div className="flex flex-col items-center text-center">
          <div className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${accentClass}`}>
            <CheckCircle2 size={25} />
          </div>
          <h1 className="text-xl font-semibold">Taskma</h1>
          <p className={`mt-1 text-sm ${mutedClass}`}>Checking your session</p>
          <div className="mt-5 flex items-center justify-center gap-2" role="status" aria-live="polite">
            <span className={`h-2 w-2 animate-pulse rounded-full ${dotClass}`} />
            <span className={`h-2 w-2 animate-pulse rounded-full delay-150 ${dotClass}`} />
            <span className={`h-2 w-2 animate-pulse rounded-full delay-300 ${dotClass}`} />
          </div>
        </div>
      </main>
    )
  }

  return (
    <div>
      {currentPage === 'auth' ? (
        <SignupPage
          setCurrentPage={setCurrentPage}
          setCurrentUser={setCurrentUser}
          isDarkMode={isDarkMode}
          onThemeToggle={setIsDarkMode}
          backendReady={isBackendReady}
        />
      ) : (
        <Home
          onLogout={handleLogout}
          isLoggingOut={isLoggingOut}
          currentUser={currentUser}
          isDarkMode={isDarkMode}
          onThemeToggle={setIsDarkMode}
        />
      )}
    </div>
  )
}

function App() {
  if (window.location.pathname === '/oauth-success') {
    return (
      <>
        <OAuthSuccess />
        <Analytics />
      </>
    )
  }

  return (
    <>
      <TaskmaApp />
      <Analytics />
    </>
  )
}

export default App
