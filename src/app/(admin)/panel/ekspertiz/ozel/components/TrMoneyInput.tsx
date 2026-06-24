'use client'

import { useEffect, useState } from 'react'
import { Form } from 'react-bootstrap'
import {
  formatTrDecimalInput,
  formatTrIntegerInput,
  parseTrDecimalInput,
  parseTrIntegerInput,
} from '@/lib/tr-number-input'

type MoneyProps = {
  label?: string
  value: number | null | undefined
  onChange: (value: number | null) => void
  placeholder?: string
  className?: string
  size?: 'sm' | 'lg'
  readOnly?: boolean
  disabled?: boolean
  decimals?: 'integer' | 'decimal'
}

export function TrMoneyInput({
  label,
  value,
  onChange,
  placeholder,
  className,
  size,
  readOnly,
  disabled,
  decimals = 'integer',
}: MoneyProps) {
  const format = decimals === 'decimal' ? formatTrDecimalInput : formatTrIntegerInput
  const parse = decimals === 'decimal' ? parseTrDecimalInput : parseTrIntegerInput

  const valueToDisplay = (v: number | null | undefined) => {
    if (v == null || Number.isNaN(v)) return ''
    if (decimals === 'decimal') {
      return formatTrDecimalInput(String(v).replace('.', ','))
    }
    return formatTrIntegerInput(String(Math.round(v)))
  }

  const [text, setText] = useState(() => valueToDisplay(value))

  useEffect(() => {
    setText(valueToDisplay(value))
  }, [value, decimals])

  const handleChange = (raw: string) => {
    if (readOnly || disabled) return
    const formatted = format(raw)
    setText(formatted)
    onChange(parse(formatted))
  }

  return (
    <>
      {label ? <Form.Label className="small">{label}</Form.Label> : null}
      <Form.Control
        className={className}
        size={size}
        value={text}
        placeholder={placeholder}
        readOnly={readOnly}
        disabled={disabled}
        inputMode="decimal"
        onChange={(e) => handleChange(e.target.value)}
      />
    </>
  )
}
