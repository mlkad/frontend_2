import { useEffect, useState } from 'react'

export default function LiveClock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="clock" data-testid="clock">
      Last sync: {now.toLocaleTimeString('en-GB')}
    </div>
  )
}
