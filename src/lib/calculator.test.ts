import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  amountToCalculatorExpression,
  appendCalculatorKey,
  type CalculatorKey,
  calculatorResultToAmount,
  calculatorResultToExpression,
  evaluateCalculatorExpression,
} from './calculator'

function type(keys: CalculatorKey[], start = ''): string {
  return keys.reduce(appendCalculatorKey, start)
}

describe('appendCalculatorKey', () => {
  it('builds numbers and expressions', () => {
    assert.equal(type(['1', '2', '+', '3', ',', '5']), '12+3,5')
  })

  it('replaces a trailing operator with the new one', () => {
    assert.equal(type(['8', '+', '×']), '8×')
    assert.equal(type(['8', ',', '−']), '8−')
  })

  it('ignores an operator or percent at the start', () => {
    assert.equal(type(['+', '%']), '')
  })

  it('accepts one comma per number, prefixing 0 when needed', () => {
    assert.equal(type([',', '5', ',', '2']), '0,52')
    assert.equal(type(['3', '+', ',']), '3+0,')
  })

  it('limits each number to two decimals', () => {
    assert.equal(type(['1', ',', '2', '3', '4']), '1,23')
  })

  it('replaces a leading zero', () => {
    assert.equal(type(['0', '7']), '7')
    assert.equal(type(['0', ',', '0', '5']), '0,05')
  })

  it('accepts percent only after a number, once', () => {
    assert.equal(type(['5', '0', '%', '%', '1']), '50%')
    assert.equal(type(['5', ',', '%']), '5%')
  })

  it('handles backspace and clear', () => {
    assert.equal(type(['1', '2', 'backspace']), '1')
    assert.equal(type(['1', '+', '2', 'clear']), '')
  })
})

describe('evaluateCalculatorExpression', () => {
  it('respects operator precedence', () => {
    assert.equal(evaluateCalculatorExpression('2+3×4'), 14)
    assert.equal(evaluateCalculatorExpression('10−6÷3'), 8)
  })

  it('reads Brazilian decimals and rounds to cents', () => {
    assert.equal(evaluateCalculatorExpression('12,5+0,25'), 12.75)
    assert.equal(evaluateCalculatorExpression('10÷3'), 3.33)
    assert.equal(evaluateCalculatorExpression('0,1+0,2'), 0.3)
  })

  it('applies percent like a pocket calculator', () => {
    assert.equal(evaluateCalculatorExpression('200+10%'), 220)
    assert.equal(evaluateCalculatorExpression('200−10%'), 180)
    assert.equal(evaluateCalculatorExpression('200×10%'), 20)
    assert.equal(evaluateCalculatorExpression('10%'), 0.1)
  })

  it('ignores a trailing operator so the preview follows the typing', () => {
    assert.equal(evaluateCalculatorExpression('12+'), 12)
  })

  it('returns negative results and null for empty, invalid or division by zero', () => {
    assert.equal(evaluateCalculatorExpression('5−8'), -3)
    assert.equal(evaluateCalculatorExpression(''), null)
    assert.equal(evaluateCalculatorExpression('5÷0'), null)
    assert.equal(evaluateCalculatorExpression('5++2'), null)
    assert.equal(evaluateCalculatorExpression('abc'), null)
  })
})

describe('conversions', () => {
  it('turns the masked field value into an expression', () => {
    assert.equal(amountToCalculatorExpression('1.234,56'), '1234,56')
    assert.equal(amountToCalculatorExpression(''), '')
    assert.equal(amountToCalculatorExpression(undefined), '')
  })

  it('turns a result back into an expression and into the masked field value', () => {
    assert.equal(calculatorResultToExpression(12.5), '12,5')
    assert.equal(calculatorResultToAmount(1234.5), '1.234,50')
    assert.equal(calculatorResultToAmount(0.1), '0,10')
    assert.equal(calculatorResultToAmount(0), '')
  })
})
