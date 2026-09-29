'use client'
import { useLayoutEffect, useRef } from 'react'
import { Form } from 'react-bootstrap'
import { formatContractAmount, parseContractAmount } from '@/lib/contract-input'

export default function AmountInput({value, onChange, id}: {value: string; onChange: (value: string) => void; id?: string}) {
  const input = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)
  useLayoutEffect(() => { if(caret.current !== null && input.current) {input.current.setSelectionRange(caret.current,caret.current);caret.current=null} }, [value])
  return <Form.Control ref={input} id={id} type="text" inputMode="decimal" placeholder="0" value={formatContractAmount(value)} onChange={e => {
    const raw=e.target.value, pos=e.target.selectionStart ?? raw.length
    const significant=raw.slice(0,pos).replace(/[^\d,]/g,'').length
    const next=parseContractAmount(raw), display=formatContractAmount(next)
    let count=0, target=0
    while(target<display.length && count<significant){if(/[\d,]/.test(display[target]))count++;target++}
    caret.current=target;onChange(next)
  }} onBlur={()=>{if(value && value!=='.'){const [whole,fraction='']=value.split('.');onChange(`${whole||'0'}.${fraction.padEnd(2,'0')}`)}else if(value==='.')onChange('')}} />
}
