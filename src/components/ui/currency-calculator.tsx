'use client'

import * as React from 'react'

import { Button, IconButton } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

import {
  amountToCalculatorExpression,
  appendCalculatorKey,
  type CalculatorKey,
  calculatorResultToAmount,
  calculatorResultToExpression,
  evaluateCalculatorExpression,
} from '@/lib/calculator'
import { cn } from '@/lib/utils'

interface CurrencyCalculatorProps {
  /** Valor mascarado do campo ("1.234,56"): vira o ponto de partida da conta. */
  value?: string
  /** Recebe o resultado já mascarado como o campo espera ("1.234,56"). */
  onApply: (value: string) => void
  disabled?: boolean
  /** Para onde o foco volta depois de usar o valor (o `<input>` do campo). */
  returnFocusRef?: React.RefObject<HTMLInputElement | null>
}

type Key = {
  key: CalculatorKey | '='
  label: React.ReactNode
  /** Nome lido por leitores de tela quando o rótulo é símbolo. */
  ariaLabel?: string
  tone: 'digit' | 'operator' | 'action' | 'equals'
  className?: string
}

const KEYS: Key[] = [
  { key: 'clear', label: 'C', ariaLabel: 'Limpar', tone: 'action' },
  { key: 'backspace', label: <Icon name="delete" size={20} />, ariaLabel: 'Apagar', tone: 'action' },
  { key: '%', label: '%', ariaLabel: 'Porcentagem', tone: 'operator' },
  { key: '÷', label: '÷', ariaLabel: 'Dividir', tone: 'operator' },
  { key: '7', label: '7', tone: 'digit' },
  { key: '8', label: '8', tone: 'digit' },
  { key: '9', label: '9', tone: 'digit' },
  { key: '×', label: '×', ariaLabel: 'Multiplicar', tone: 'operator' },
  { key: '4', label: '4', tone: 'digit' },
  { key: '5', label: '5', tone: 'digit' },
  { key: '6', label: '6', tone: 'digit' },
  { key: '−', label: '−', ariaLabel: 'Subtrair', tone: 'operator' },
  { key: '1', label: '1', tone: 'digit' },
  { key: '2', label: '2', tone: 'digit' },
  { key: '3', label: '3', tone: 'digit' },
  { key: '+', label: '+', ariaLabel: 'Somar', tone: 'operator' },
  { key: '0', label: '0', tone: 'digit', className: 'col-span-2' },
  { key: ',', label: ',', ariaLabel: 'Vírgula', tone: 'digit' },
  { key: '=', label: '=', ariaLabel: 'Igual', tone: 'equals' },
]

const TONE_VARIANT = {
  digit: 'outline',
  operator: 'secondary',
  action: 'ghost',
  // "Usar valor" é o único primary do painel
  equals: 'secondary',
} as const

/** Teclado físico → tecla da calculadora (ponto e vírgula valem como separador decimal). */
const KEYBOARD_MAP: Record<string, CalculatorKey | '=' | 'apply'> = {
  ',': ',',
  '.': ',',
  '+': '+',
  '-': '−',
  '*': '×',
  x: '×',
  X: '×',
  '/': '÷',
  '%': '%',
  '=': '=',
  Enter: 'apply',
  Backspace: 'backspace',
  Delete: 'clear',
  c: 'clear',
  C: 'clear',
}

const currencyFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/**
 * Calculadora do CurrencyInput: botão-ícone dentro do campo que abre um Popover com teclado
 * de operações (+ − × ÷ %). O resultado aparece em tempo real e "Usar valor" o grava no campo.
 * Aceita o teclado físico: algarismos, operadores, Backspace, Delete/C para limpar,
 * "=" para calcular e Enter para usar o valor.
 */
function CurrencyCalculator({ value, onApply, disabled, returnFocusRef }: CurrencyCalculatorProps) {
  const [open, setOpen] = React.useState(false)
  const [expression, setExpression] = React.useState('')
  // Depois do "=" (ou ao abrir com o valor do campo) um algarismo começa uma conta nova
  const [showingResult, setShowingResult] = React.useState(false)
  const applied = React.useRef(false)
  const contentRef = React.useRef<HTMLDivElement>(null)

  const result = evaluateCalculatorExpression(expression)
  const canApply = result !== null && result > 0
  const resultHint =
    result === null
      ? expression
        ? 'Conta incompleta'
        : 'Digite uma conta'
      : result <= 0
        ? 'O valor precisa ser maior que zero'
        : null

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setExpression(amountToCalculatorExpression(value))
      setShowingResult(true)
      applied.current = false
    }
    setOpen(nextOpen)
  }

  function press(key: CalculatorKey | '=') {
    if (key === '=') {
      if (result !== null) {
        setExpression(calculatorResultToExpression(result))
        setShowingResult(true)
      }
      return
    }

    const startsNewNumber = showingResult && (/^\d$/.test(key) || key === ',')
    setExpression(current => appendCalculatorKey(startsNewNumber ? '' : current, key))
    setShowingResult(false)
  }

  function apply() {
    if (!canApply) {
      return
    }
    onApply(calculatorResultToAmount(result))
    applied.current = true
    setOpen(false)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return
    }
    const mapped = /^\d$/.test(event.key) ? (event.key as CalculatorKey) : KEYBOARD_MAP[event.key]
    if (!mapped) {
      return
    }
    event.preventDefault()
    if (mapped === 'apply') {
      apply()
    } else {
      press(mapped)
    }
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <IconButton icon="calculator" label="Abrir calculadora" size="sm" disabled={disabled} />
      </PopoverTrigger>
      <PopoverContent
        ref={contentRef}
        align="end"
        sideOffset={10}
        aria-label="Calculadora"
        className="max-h-(--radix-popover-content-available-height) w-[288px] gap-3 overflow-y-auto"
        onKeyDown={handleKeyDown}
        // Foco no painel (não no "C"): o teclado físico já funciona e nenhum botão aparece focado
        onOpenAutoFocus={event => {
          event.preventDefault()
          contentRef.current?.focus()
        }}
        // Depois de usar o valor o foco volta ao campo, pronto para seguir o formulário
        onCloseAutoFocus={event => {
          if (applied.current && returnFocusRef?.current) {
            event.preventDefault()
            returnFocusRef.current.focus()
          }
        }}>
        <output
          aria-live="polite"
          className="bg-muted flex min-h-[72px] shrink-0 flex-col items-end justify-center gap-0.5 rounded-sm px-3 py-2 text-right">
          <span className="text-muted-foreground min-h-5 w-full text-[13px]/5 break-all tabular-nums">
            {expression || '0'}
          </span>
          <span className={cn('text-xl font-semibold tabular-nums', !canApply && 'text-muted-foreground')}>
            {result === null ? currencyFormatter.format(0) : currencyFormatter.format(result)}
          </span>
          {resultHint ? <span className="text-muted-foreground text-xs">{resultHint}</span> : null}
        </output>

        <div className="grid grid-cols-4 gap-2">
          {KEYS.map(({ key, label, ariaLabel, tone, className }) => (
            <Button
              key={key}
              type="button"
              variant={TONE_VARIANT[tone]}
              aria-label={ariaLabel}
              className={cn('px-0 text-base tabular-nums', className)}
              onClick={() => press(key)}>
              {label}
            </Button>
          ))}
        </div>

        <Button type="button" variant="primary" icon="check" disabled={!canApply} onClick={apply}>
          Usar valor
        </Button>
      </PopoverContent>
    </Popover>
  )
}

export type { CurrencyCalculatorProps }
export { CurrencyCalculator }
