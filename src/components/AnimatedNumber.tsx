import { useEffect, useRef, useState } from 'react'

export default function AnimatedNumber({ value, duration = 900 }: { value: number; duration?: number }) {
  const [display, setDisplay] = useState(0)
  const from = useRef(0)
  const raf = useRef<number>()

  useEffect(() => {
    const start = performance.now()
    const startVal = from.current
    const animate = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplay(startVal + (value - startVal) * eased)
      if (t < 1) raf.current = requestAnimationFrame(animate)
      else from.current = value
    }
    raf.current = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(raf.current!)
  }, [value, duration])

  return <>{Math.round(display).toLocaleString('en-US')}</>
}
