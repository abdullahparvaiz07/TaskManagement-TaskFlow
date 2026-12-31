import React from 'react'
import { Sun, Moon, Monitor } from 'lucide-react'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/inter'
import './playground-app.css'

export function PlaygroundLogo({ href = '/' }) {
  return (
    <a className="pg-logo" href={href} aria-label="TaskFlow home">
      <span className="pg-logo-mark" aria-hidden="true">
        <i />
        <i />
      </span>
      TaskFlow
    </a>
  )
}

export function PlaygroundArt({ kind = 'hero', className = '' }) {
  return <div className={'pg-art pg-art-' + kind + ' ' + className} aria-hidden="true" />
}

export function PlaygroundThemeSwitcher({ preference, change }) {
  return (
    <div className="pg-theme" aria-label="Appearance">
      {[
        [Sun, 'light'],
        [Moon, 'dark'],
        [Monitor, 'system'],
      ].map(([Icon, value]) => (
        <button
          type="button"
          key={value}
          aria-label={value + ' theme'}
          title={value + ' theme'}
          aria-pressed={preference === value}
          onClick={() => change(value)}
        >
          <Icon size={16} />
        </button>
      ))}
    </div>
  )
}

export function PlaygroundButton({
  children,
  className = '',
  variant = 'primary',
  type = 'button',
  ...props
}) {
  return (
    <button type={type} className={'pg-button pg-button-' + variant + ' ' + className} {...props}>
      {children}
    </button>
  )
}
