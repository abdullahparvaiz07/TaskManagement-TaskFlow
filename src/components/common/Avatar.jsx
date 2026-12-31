const AVATAR_SIZES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-7 w-7 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-16 w-16 text-lg',
}

export function Avatar({ name = 'User', initials, color = '#FF9078', size = 'md', className = '' }) {
  const computedInitials =
    initials ||
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('')

  return (
    <span
      title={name}
      aria-label={name}
      style={{ backgroundColor: color }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-[var(--bg-surface)] transition-transform duration-150 ease-out hover:scale-110 hover:-rotate-3 ${AVATAR_SIZES[size] || AVATAR_SIZES.md} ${className}`}
    >
      {computedInitials}
    </span>
  )
}

export function AvatarGroup({ users = [], max = 3, size = 'sm' }) {
  const visible = users.slice(0, max)
  const overflow = users.length - visible.length

  return (
    <div className="flex items-center -space-x-2">
      {visible.map((user) => (
        <Avatar
          key={user.id}
          name={user.name}
          initials={user.initials}
          color={user.avatarColor}
          size={size}
          className="hover:z-10"
        />
      ))}
      {overflow > 0 && (
        <span
          className={`inline-flex items-center justify-center rounded-full bg-[var(--bg-surface-muted)] font-semibold text-[var(--text-secondary)] ring-2 ring-[var(--bg-surface)] transition-transform duration-150 hover:scale-105 ${AVATAR_SIZES[size] || AVATAR_SIZES.sm}`}
        >
          +{overflow}
        </span>
      )}
    </div>
  )
}
