export function Tooltip({ content, children, position = 'top' }) {
  const posClasses = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2 translate-y-1 group-hover:translate-y-0 group-focus-within:translate-y-0',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2 -translate-y-1 group-hover:translate-y-0 group-focus-within:translate-y-0',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2 -translate-x-1 group-hover:translate-x-0 group-focus-within:translate-x-0',
  }

  return (
    <span className="group relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-lg border border-[#202124] bg-[#202124] px-2.5 py-1 text-[11px] font-semibold text-[#FFF9ED] opacity-0 scale-95 shadow-[2px_2px_0_0_rgba(32,33,36,0.25)] transition-all duration-150 ease-out group-hover:scale-100 group-hover:opacity-100 group-focus-within:scale-100 group-focus-within:opacity-100 dark:border-[#51594f] dark:bg-[#FFF9ED] dark:text-[#202124] ${
          posClasses[position] || posClasses.top
        }`}
      >
        {content}
      </span>
    </span>
  )
}
