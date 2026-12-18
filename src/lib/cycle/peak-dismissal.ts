/**
 * "Ainda não" no Ápice sugerido: guarda no aparelho qual sugestão foi dispensada, por ciclo.
 * Uma sugestão nova (outra data) volta a aparecer. Sem armazenamento, a sugestão só reaparece.
 */
function key(cycleId: string) {
  return `ciclo:apice-dispensado:${cycleId}`
}

export function readDismissedPeak(cycleId: string): string | null {
  try {
    return window.localStorage.getItem(key(cycleId))
  } catch {
    return null
  }
}

export function writeDismissedPeak(cycleId: string, date: string) {
  try {
    window.localStorage.setItem(key(cycleId), date)
  } catch {
    // Armazenamento bloqueado: a sugestão volta na próxima visita.
  }
}
