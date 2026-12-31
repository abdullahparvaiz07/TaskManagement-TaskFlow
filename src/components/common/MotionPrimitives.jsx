import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import { EASE_OUT_SNAPPY, VIEWPORT_ONCE, fadeUpItem, staggerContainer } from '../../utils/motionConfig'

/**
 * Smoothly animates a numeric KPI value up or down.
 * When `fromZero` is true, waits until the counter enters the viewport and counts from 0 -> value.
 * Respects prefers-reduced-motion and renders the exact final integer cleanly.
 */
export function AnimatedCounter({ value = 0, suffix = '', fromZero = false, className = '' }) {
  const numericTarget = Number.isFinite(Number(value)) ? Number(value) : 0
  const shouldReduce = useReducedMotion()
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, amount: 0.2 })
  const initialVal = shouldReduce || !fromZero ? numericTarget : 0
  const motionVal = useMotionValue(initialVal)
  const springVal = useSpring(motionVal, { stiffness: 60, damping: 18, mass: 1.0 })
  const [display, setDisplay] = useState(() => Math.round(initialVal))

  useEffect(() => {
    if (shouldReduce) {
      Promise.resolve().then(() => setDisplay(Math.round(numericTarget)))
      return
    }
    if (fromZero && !isInView) return
    motionVal.set(numericTarget)
  }, [numericTarget, shouldReduce, fromZero, isInView, motionVal])

  useEffect(() => {
    if (shouldReduce) return undefined
    const unsubscribe = springVal.on('change', (latest) => {
      setDisplay(Math.round(latest))
    })
    return () => unsubscribe()
  }, [springVal, shouldReduce])

  return (
    <span ref={ref} className={className}>
      {display}
      {suffix}
    </span>
  )
}

/**
 * Scroll-triggered entrance for landing & marketing sections.
 */
export function ScrollReveal({ children, className = '', delay = 0, y = 24 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT_ONCE}
      transition={{ duration: 0.72, delay, ease: EASE_OUT_SNAPPY }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/**
 * Lightweight page entrance wrapper for authenticated app views.
 */
export function PageTransition({ children, className = '' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.48, ease: EASE_OUT_SNAPPY }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function StaggerGroup({ children, className = '', stagger = 0.1 }) {
  return (
    <motion.div
      variants={staggerContainer(stagger)}
      initial="hidden"
      animate="visible"
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className = '' }) {
  return (
    <motion.div variants={fadeUpItem} className={className}>
      {children}
    </motion.div>
  )
}

/**
 * Editorial masked word-by-word text reveal.
 * Preserves full screen-reader text via aria-label and disables motion under prefers-reduced-motion.
 */
export function SplitTextReveal({
  text = '',
  delay = 0,
  stagger = 0.1,
  trigger = 'view',
  className = '',
}) {
  const reduced = useReducedMotion()
  const words = String(text).split(' ')

  if (reduced) {
    return <span className={className}>{text}</span>
  }

  const containerVariants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: stagger,
        delayChildren: delay,
      },
    },
  }

  const wordVariants = {
    hidden: { y: '108%', opacity: 0 },
    visible: {
      y: '0%',
      opacity: 1,
      transition: { duration: 0.68, ease: EASE_OUT_SNAPPY },
    },
  }

  const motionProps =
    trigger === 'mount'
      ? { initial: 'hidden', animate: 'visible' }
      : { initial: 'hidden', whileInView: 'visible', viewport: VIEWPORT_ONCE }

  return (
    <motion.span
      aria-label={text}
      variants={containerVariants}
      {...motionProps}
      className={className}
      style={{ display: 'inline' }}
    >
      {words.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          aria-hidden="true"
          style={{
            display: 'inline-block',
            overflow: 'hidden',
            verticalAlign: 'bottom',
            paddingBottom: '0.06em',
            marginBottom: '-0.06em',
          }}
        >
          <motion.span variants={wordVariants} style={{ display: 'inline-block' }}>
            {word}
          </motion.span>
          {idx < words.length - 1 ? '\u00A0' : ''}
        </span>
      ))}
    </motion.span>
  )
}

/**
 * Masked single-line rise for oversized multi-line hero display headlines.
 */
export function MaskedLineReveal({ children, delay = 0, className = '' }) {
  const reduced = useReducedMotion()

  if (reduced) {
    return <span className={className}>{children}</span>
  }

  return (
    <span
      style={{
        display: 'inline-block',
        overflow: 'hidden',
        verticalAlign: 'bottom',
        paddingBottom: '0.08em',
        marginBottom: '-0.08em',
      }}
    >
      <motion.span
        initial={{ y: '105%', opacity: 0 }}
        animate={{ y: '0%', opacity: 1 }}
        transition={{ duration: 0.72, delay, ease: EASE_OUT_SNAPPY }}
        style={{ display: 'inline-block' }}
        className={className}
      >
        {children}
      </motion.span>
    </span>
  )
}
