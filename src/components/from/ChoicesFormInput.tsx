'use client'
import Choices, { type Options as ChoiceOption } from 'choices.js'
import { type HTMLAttributes, type ReactElement, useEffect, useRef } from 'react'

export type ChoiceProps = Omit<HTMLAttributes<HTMLInputElement>, 'onChange'> &
  Omit<HTMLAttributes<HTMLSelectElement>, 'onChange'> & {
    multiple?: boolean
    className?: string
    options?: Partial<ChoiceOption>
    onChange?: (text: string) => void
  } & (
    | {
        allowInput?: false
        children: ReactElement[]
      }
    | { allowInput?: true }
  )

const ChoicesFormInput = ({ children, multiple, className, onChange, allowInput, options, ...props }: ChoiceProps) => {
  const choicesRef = useRef<HTMLInputElement & HTMLSelectElement>(null)

  const changeRef = useRef(onChange)
  changeRef.current = onChange
  useEffect(() => {
    if (choicesRef.current) {
      const choices = new Choices(choicesRef.current, {
        ...options,
        placeholder: true,
        allowHTML: false,
        shouldSort: false,
      })
      const onSelect = (e: Event) => {
        if (!(e.target instanceof HTMLSelectElement)) return
        if (changeRef.current) {
          changeRef.current(e.target.value)
        }
      }
      choices.passedElement.element.addEventListener('change', onSelect)
      return () => { choices.passedElement.element.removeEventListener('change', onSelect); choices.destroy() }
    }
  }, [])

  return allowInput ? (
    <input ref={choicesRef} multiple={multiple} className={className} {...props} />
  ) : (
    <select ref={choicesRef} multiple={multiple} className={className} {...props}>
      {children}
    </select>
  )
}

export default ChoicesFormInput
