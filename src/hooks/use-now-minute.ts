'use client'

import { useEffect, useState } from 'react'

import { type IsoDate, todayIso } from '@/lib/planner/iso-date'
import { nowMinute } from '@/lib/planner/routine'

interface Now {
  today: IsoDate
  minute: number
}

const CHECK_INTERVAL_MS = 10_000

function readNow(): Now {
  const now = new Date()
  return { today: todayIso(now), minute: nowMinute(now) }
}

/** Dia e minuto atuais no Brasil. Só renderiza quando o minuto muda; acerta ao voltar para a aba. */
export function useNowMinute(): Now {
  const [now, setNow] = useState(readNow)

  useEffect(() => {
    function refresh() {
      setNow(previous => {
        const next = readNow()
        return next.minute === previous.minute && next.today === previous.today ? previous : next
      })
    }

    refresh()
    const interval = window.setInterval(refresh, CHECK_INTERVAL_MS)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  return now
}
