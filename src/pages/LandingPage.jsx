import CreativeLandingPage from '../components/creative-playground/CreativeLandingPage'
import { useTheme } from '../hooks/useTheme'

export default function LandingPage() {
  const { preference, setTheme } = useTheme()

  return (
    <CreativeLandingPage
      workspaceHref="/app/dashboard"
      loginHref="/login"
      themePreference={preference}
      onThemeChange={setTheme}
    />
  )
}
