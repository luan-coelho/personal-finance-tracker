import { formatBrazilianAmountInput } from './amount-utils'

/**
 * Calculadora do campo de moeda: monta e avalia expressões no formato brasileiro
 * ("1.234,56" vira "1234,56" na expressão) sem `eval`.
 * Precedência usual (× e ÷ antes de + e −). O `%` segue a calculadora de bolso:
 * "200 + 10%" = 220, "200 − 10%" = 180, "200 × 10%" = 20 e "10%" sozinho = 0,1.
 */

export const CALCULATOR_OPERATORS = ['+', '−', '×', '÷'] as const
export type CalculatorOperator = (typeof CALCULATOR_OPERATORS)[number]

export type CalculatorKey =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | ','
  | '%'
  | CalculatorOperator
  | 'backspace'
  | 'clear'

/** Casas decimais aceitas por número digitado (centavos). */
const MAX_DECIMALS = 2
/** Algarismos inteiros por número digitado: evita perder precisão no `number`. */
const MAX_INTEGER_DIGITS = 12

type Token = { type: 'number'; value: number; percent: boolean } | { type: 'operator'; value: CalculatorOperator }

function isOperator(char: string | undefined): char is CalculatorOperator {
  return CALCULATOR_OPERATORS.includes(char as CalculatorOperator)
}

/** Número que está sendo digitado no fim da expressão ("12+3,5" → "3,5"). */
function trailingNumber(expression: string): string {
  return expression.match(/[\d,]*$/)?.[0] ?? ''
}

/**
 * Acrescenta uma tecla à expressão respeitando as regras de digitação:
 * um operador seguido de outro troca o anterior, a vírgula entra uma vez por número,
 * no máximo 2 casas decimais e `%` só depois de um número.
 */
export function appendCalculatorKey(expression: string, key: CalculatorKey): string {
  const last = expression.at(-1)

  if (key === 'clear') {
    return ''
  }

  if (key === 'backspace') {
    return expression.slice(0, -1)
  }

  if (key === ',') {
    if (last === '%') {
      return expression
    }
    const current = trailingNumber(expression)
    if (current.includes(',')) {
      return expression
    }
    return current === '' ? `${expression}0,` : `${expression},`
  }

  if (key === '%') {
    if (last === undefined || last === '%' || isOperator(last)) {
      return expression
    }
    return `${last === ',' ? expression.slice(0, -1) : expression}%`
  }

  if (isOperator(key)) {
    if (last === undefined) {
      return expression
    }
    if (isOperator(last) || last === ',') {
      return `${expression.slice(0, -1)}${key}`
    }
    return `${expression}${key}`
  }

  // Algarismo
  if (last === '%') {
    return expression
  }
  const current = trailingNumber(expression)
  const [integerPart, decimalPart] = current.split(',')
  if (decimalPart !== undefined) {
    return decimalPart.length >= MAX_DECIMALS ? expression : `${expression}${key}`
  }
  if (integerPart === '0') {
    // "0" à esquerda é trocado pelo algarismo ("0" → "7")
    return `${expression.slice(0, -1)}${key}`
  }
  if (integerPart.length >= MAX_INTEGER_DIGITS) {
    return expression
  }
  return `${expression}${key}`
}

function tokenize(expression: string): Token[] | null {
  const tokens: Token[] = []
  const pattern = /(\d+(?:,\d*)?|,\d+)(%?)|([+−×÷])/gy
  let match = pattern.exec(expression)

  while (match) {
    if (match[3]) {
      tokens.push({ type: 'operator', value: match[3] as CalculatorOperator })
    } else {
      tokens.push({ type: 'number', value: Number(match[1].replace(',', '.')), percent: match[2] === '%' })
    }
    if (pattern.lastIndex === expression.length) {
      return tokens
    }
    match = pattern.exec(expression)
  }

  return expression === '' ? tokens : null
}

/**
 * Avalia a expressão e arredonda para centavos. Um operador solto no fim é ignorado,
 * para a prévia acompanhar a digitação ("12+" → 12).
 * Retorna `null` para expressão vazia, inválida ou com divisão por zero.
 */
export function evaluateCalculatorExpression(expression: string): number | null {
  const tokens = tokenize(expression)
  if (!tokens) {
    return null
  }
  if (tokens.at(-1)?.type === 'operator') {
    tokens.pop()
  }
  if (tokens.length === 0 || tokens[0].type !== 'number') {
    return null
  }

  let total = 0
  let termSign = 1
  let term = 0
  // O termo é um percentual isolado ("+ 10%"), aplicado sobre o total acumulado
  let termIsLonePercent = false

  const closeTerm = () => {
    total += termSign * (termIsLonePercent ? (total * term) / 100 : term)
  }

  for (let index = 0; index < tokens.length; index += 2) {
    const token = tokens[index]
    const previous = index === 0 ? undefined : tokens[index - 1]
    if (token.type !== 'number' || previous?.type === 'number') {
      return null
    }
    const operator = previous?.value ?? '+'

    if (operator === '+' || operator === '−') {
      closeTerm()
      termSign = operator === '+' ? 1 : -1
      // Percentual isolado só faz sentido somando/subtraindo sobre um total anterior
      termIsLonePercent = token.percent && index > 0
      term = token.percent && !termIsLonePercent ? token.value / 100 : token.value
      continue
    }

    const factor = token.percent ? token.value / 100 : token.value
    // "200 × 10%" multiplica o termo inteiro: deixa de ser um percentual isolado
    const base = termIsLonePercent ? term / 100 : term
    termIsLonePercent = false
    if (operator === '÷' && factor === 0) {
      return null
    }
    term = operator === '×' ? base * factor : base / factor
  }
  closeTerm()

  if (!Number.isFinite(total)) {
    return null
  }
  const rounded = Math.round(total * 100) / 100
  return Object.is(rounded, -0) ? 0 : rounded
}

/** Valor mascarado do campo ("1.234,56") para o início de uma expressão ("1234,56"). */
export function amountToCalculatorExpression(amount: string | undefined): string {
  if (!amount) {
    return ''
  }
  const expression = amount.replace(/\./g, '').replace(/[^\d,]/g, '')
  return evaluateCalculatorExpression(expression) ? expression : ''
}

/** Resultado (12.5) de volta para expressão ("12,5"), para continuar calculando depois do "=". */
export function calculatorResultToExpression(result: number): string {
  return String(result).replace('.', ',')
}

/** Resultado positivo (1234.5) para o valor mascarado do campo ("1.234,50"), com a máscara dos formulários. */
export function calculatorResultToAmount(result: number): string {
  return formatBrazilianAmountInput(String(Math.round(result * 100)))
}
