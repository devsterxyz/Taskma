import { useState, useEffect } from 'react'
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

function TaskmaApp() {
  const [currentPage, setCurrentPage] = useState<'home' | 'auth'>('auth')
  const [isBackendReady, setIsBackendReady] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null)
  const [isDarkMode, setIsDarkMode] = useState(getInitialTheme)

 useEffect(() => {
  let isCancelled = false
  let retryTimer: ReturnType<typeof setTimeout> | null = null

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
      setCurrentPage('auth')
      setIsLoggingOut(false)
    }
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
    return <OAuthSuccess />
  }

  return <TaskmaApp />
}

export default App
