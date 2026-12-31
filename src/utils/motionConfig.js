/**
 * Centralized Creative Playground / Neo-Brutalist motion language.
 * Deliberate, smooth, GPU-friendly (transform + opacity only), never delays data or auth.
 */

export const EASE_OUT_SNAPPY = [0.22, 1, 0.36, 1]

export const SPRING_TACTILE = {
  type: 'spring',
  stiffness: 210,
  damping: 24,
  mass: 1.05,
}

export const SPRING_BOUNCY = {
  type: 'spring',
  stiffness: 195,
  damping: 18,
  mass: 1.0,
}

export const VIEWPORT_ONCE = {
  once: true,
  amount: 0.16,
}

export const staggerContainer = (stagger = 0.12, delayChildren = 0.08) => ({
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: stagger,
      delayChildren,
    },
  },
})

export const fadeUpItem = {
  hidden: { opacity: 0, y: 22 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.68, ease: EASE_OUT_SNAPPY },
  },
}

export const scalePopItem = {
  hidden: { opacity: 0, scale: 0.93, y: 18 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: SPRING_TACTILE,
  },
}

export const modalBackdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.32, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.24, ease: 'easeIn' } },
}

export const modalPanelVariants = {
  hidden: { opacity: 0, scale: 0.95, y: 18 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: SPRING_TACTILE,
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 12,
    transition: { duration: 0.24, ease: 'easeIn' },
  },
}

export const dropdownVariants = {
  hidden: { opacity: 0, scale: 0.95, y: -8 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.28, ease: EASE_OUT_SNAPPY },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: -6,
    transition: { duration: 0.2, ease: 'easeIn' },
  },
}

export const tabPanelVariants = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: EASE_OUT_SNAPPY },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.24, ease: 'easeIn' },
  },
}
