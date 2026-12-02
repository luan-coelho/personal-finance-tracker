'use client'

import * as React from 'react'

import { CurrencyCalculator } from '@/components/ui/currency-calculator'
import { Input } from '@/components/ui/input'

import { formatBrazilianAmountInput } from '@/lib/amount-utils'
import { cn } from '@/lib/utils'

interface CurrencyInputProps
  extends Omit<React.ComponentProps<typeof Input>, 'value' | 'defaultValue' | 'onChange' | 'prefix' | 'type'> {
  /** Valor no formato digitado pelo usuário ("1.234,56"); vazio quando zero. */
  value?: string
  /** Recebe o valor já mascarado por `formatBrazilianAmountInput` ("1234" → "12,34"). */
  onChange?: (value: string) => void
  /** Botão-ícone no fim do campo que abre a calculadora; o resultado entra pelo `onChange`. */
  calculator?: boolean
}

/**
 * Campo de moeda Radar: Input com prefixo "R$", teclado numérico e algarismos tabulares.
 * A máscara entra pelos centavos e descarta vírgula e ponto, por isso `inputMode="numeric"`
 * (teclas maiores no celular). O foco seleciona o valor: digitar substitui em vez de emendar.
 * A máscara é a mesma dos formulários (`formatBrazilianAmountInput`); a normalização para o
 * banco continua em `normalizeBrazilianAmount`. Compatível com `{...field}` do react-hook-form.
 * Com `calculator` mostra a ação de calculadora (`CurrencyCalculator`) à direita.
 */
function CurrencyInput({
  value,
  onChange,
  onFocus,
  placeholder = '0,00',
  className,
  calculator = false,
  ref,
  ...props
}: CurrencyInputProps) {
  const inputRef = React.useRef<HTMLInputElement>(null)
  // O ref externo (ex.: `field.ref` do react-hook-form) e o interno, usado para devolver o foco
  const setRefs = React.useCallback(
    (node: HTMLInputElement | null) => {
      inputRef.current = node
      if (typeof ref === 'function') {
        ref(node)
      } else if (ref) {
        ref.current = node
      }
    },
    [ref],
  )

  return (
    <Input
      ref={setRefs}
      type="text"
      prefix="R$"
      inputMode="numeric"
      autoComplete="off"
      enterKeyHint="next"
      placeholder={placeholder}
      className={cn('tabular-nums', className)}
      value={value ?? ''}
      onChange={event => onChange?.(formatBrazilianAmountInput(event.target.value))}
      onFocus={event => {
        event.currentTarget.select()
        onFocus?.(event)
      }}
      action={
        calculator ? (
          <CurrencyCalculator
            value={value}
            onApply={amount => onChange?.(amount)}
            disabled={props.disabled || props.readOnly}
            returnFocusRef={inputRef}
          />
        ) : undefined
      }
      {...props}
    />
  )
}

export type { CurrencyInputProps }
export { CurrencyInput }
