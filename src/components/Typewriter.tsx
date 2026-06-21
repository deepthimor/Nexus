import { useEffect, useState } from 'react'

export default function Typewriter({
  text,
  speed = 9,
  start = true,
  onDone,
}: {
  text: string
  speed?: number
  start?: boolean
  onDone?: () => void
}) {
  const [n, setN] = useState(0)

  useEffect(() => {
    if (!start) return
    setN(0)
    let i = 0
    const id = setInterval(() => {
      i += Math.max(2, Math.round(text.length / 90))
      setN(i)
      if (i >= text.length) {
        clearInterval(id)
        onDone?.()
      }
    }, speed)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, start])

  const done = n >= text.length
  return (
    <span className={done ? '' : 'caret'}>
      {text.slice(0, n)}
    </span>
  )
}
