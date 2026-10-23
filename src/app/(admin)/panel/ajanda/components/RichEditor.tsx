'use client'
import { useEffect, useRef, useState } from 'react'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

/**
 * Bağımlılıksız, Word benzeri zengin metin editörü (contentEditable + execCommand).
 * Değer HTML olarak tutulur. `resetKey` değiştiğinde (ör. gün değişimi) içerik `value` ile yeniden yüklenir.
 */
type Props = {
  value: string
  resetKey: string
  disabled?: boolean
  placeholder?: string
  onChange: (html: string) => void
  onBlur?: () => void
}

const TEXT_COLORS = ['#000000', '#495057', '#d63939', '#f76707', '#f59f00', '#2fb344', '#0ca678', '#206bc4', '#4263eb', '#ae3ec9', '#d6336c', '#ffffff']
const HIGHLIGHTS = ['transparent', '#fff3bf', '#ffe066', '#d3f9d8', '#c5f6fa', '#d0ebff', '#e5dbff', '#ffdeeb', '#ffc9c9']
const FONT_SIZES = [
  { label: 'Küçük', value: '2' },
  { label: 'Normal', value: '3' },
  { label: 'Büyük', value: '5' },
  { label: 'Çok büyük', value: '6' },
  { label: 'Dev', value: '7' },
]
const BLOCKS = [
  { label: 'Normal metin', value: 'P' },
  { label: 'Başlık 1', value: 'H1' },
  { label: 'Başlık 2', value: 'H2' },
  { label: 'Başlık 3', value: 'H3' },
  { label: 'Alıntı', value: 'BLOCKQUOTE' },
]
const FONTS = ['Varsayılan', 'Arial', 'Georgia', 'Times New Roman', 'Verdana', 'Courier New', 'Comic Sans MS']

const exec = (cmd: string, arg?: string) => {
  document.execCommand('styleWithCSS', false, 'true')
  document.execCommand(cmd, false, arg)
}

const RichEditor = ({ value, resetKey, disabled, placeholder, onChange, onBlur }: Props) => {
  const ref = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<Record<string, boolean>>({})
  const [block, setBlock] = useState('P')
  const [empty, setEmpty] = useState(true)
  const [palette, setPalette] = useState<'color' | 'highlight' | null>(null)

  // Gün değişince içeriği yükle (yazarken imleç zıplamasın diye sadece resetKey/disabled ile)
  useEffect(() => {
    if (!ref.current) return
    ref.current.innerHTML = value
    setEmpty(!ref.current.textContent?.trim() && !ref.current.querySelector('img,hr,li'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, disabled])

  const refreshState = () => {
    const q = (c: string) => {
      try {
        return document.queryCommandState(c)
      } catch {
        return false
      }
    }
    setActive({
      bold: q('bold'),
      italic: q('italic'),
      underline: q('underline'),
      strikeThrough: q('strikeThrough'),
      insertUnorderedList: q('insertUnorderedList'),
      insertOrderedList: q('insertOrderedList'),
      justifyLeft: q('justifyLeft'),
      justifyCenter: q('justifyCenter'),
      justifyRight: q('justifyRight'),
    })
    const b = String(document.queryCommandValue('formatBlock') || '').toUpperCase()
    setBlock(BLOCKS.some((x) => x.value === b) ? b : 'P')
  }

  useEffect(() => {
    const handler = () => {
      if (ref.current && ref.current.contains(document.getSelection()?.anchorNode ?? null)) refreshState()
    }
    document.addEventListener('selectionchange', handler)
    return () => document.removeEventListener('selectionchange', handler)
  }, [])

  const emit = () => {
    if (!ref.current) return
    const el = ref.current
    const isEmpty = !el.textContent?.trim() && !el.querySelector('img,hr,li')
    setEmpty(isEmpty)
    onChange(isEmpty ? '' : el.innerHTML)
  }

  const run = (cmd: string, arg?: string) => {
    ref.current?.focus()
    exec(cmd, arg)
    emit()
    refreshState()
  }

  const changeCase = (mode: 'upper' | 'lower') => {
    const sel = document.getSelection()
    if (!sel || sel.isCollapsed) return
    const text = sel.toString()
    run('insertText', mode === 'upper' ? text.toLocaleUpperCase('tr-TR') : text.toLocaleLowerCase('tr-TR'))
  }

  const addLink = () => {
    const url = window.prompt('Bağlantı adresi (https://...)')
    if (!url) return
    const safe = /^(https?:|mailto:|tel:)/i.test(url) ? url : `https://${url}`
    run('createLink', safe)
  }

  const Btn = ({ cmd, icon, title, onClick }: { cmd?: string; icon: string; title: string; onClick?: () => void }) => (
    <button
      type="button"
      title={title}
      disabled={disabled}
      className={`btn btn-sm px-2 ${cmd && active[cmd] ? 'btn-primary' : 'btn-light'}`}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick ?? (() => cmd && run(cmd))}>
      <IconifyIcon icon={icon} className="fs-16" />
    </button>
  )
  const Sep = () => <span className="vr mx-1" />

  return (
    <div className="border rounded">
      <div
        className="d-flex flex-wrap align-items-center gap-1 p-2 border-bottom bg-light-subtle position-sticky top-0"
        style={{ zIndex: 2 }}>
        <Btn icon="ri:arrow-go-back-line" title="Geri al (Ctrl+Z)" onClick={() => run('undo')} />
        <Btn icon="ri:arrow-go-forward-line" title="Yinele (Ctrl+Y)" onClick={() => run('redo')} />
        <Sep />
        <select
          className="form-select form-select-sm"
          style={{ width: 130 }}
          value={block}
          disabled={disabled}
          onChange={(e) => run('formatBlock', `<${e.target.value}>`)}>
          {BLOCKS.map((b) => (
            <option key={b.value} value={b.value}>
              {b.label}
            </option>
          ))}
        </select>
        <select
          className="form-select form-select-sm"
          style={{ width: 130 }}
          defaultValue=""
          disabled={disabled}
          onChange={(e) => {
            if (e.target.value) run('fontName', e.target.value === 'Varsayılan' ? 'inherit' : e.target.value)
            e.target.value = ''
          }}>
          <option value="" disabled>
            Yazı tipi
          </option>
          {FONTS.map((f) => (
            <option key={f} value={f} style={{ fontFamily: f === 'Varsayılan' ? undefined : f }}>
              {f}
            </option>
          ))}
        </select>
        <select
          className="form-select form-select-sm"
          style={{ width: 110 }}
          defaultValue=""
          disabled={disabled}
          onChange={(e) => {
            if (e.target.value) run('fontSize', e.target.value)
            e.target.value = ''
          }}>
          <option value="" disabled>
            Boyut
          </option>
          {FONT_SIZES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <Sep />
        <Btn cmd="bold" icon="ri:bold" title="Kalın (Ctrl+B)" />
        <Btn cmd="italic" icon="ri:italic" title="Eğik (Ctrl+I)" />
        <Btn cmd="underline" icon="ri:underline" title="Altı çizili (Ctrl+U)" />
        <Btn cmd="strikeThrough" icon="ri:strikethrough" title="Üstü çizili" />
        <Btn icon="ri:font-size" title="SEÇİLİ METNİ BÜYÜK HARF YAP" onClick={() => changeCase('upper')} />
        <Btn icon="ri:font-size-2" title="seçili metni küçük harf yap" onClick={() => changeCase('lower')} />
        <Sep />
        <div className="position-relative">
          <Btn icon="ri:font-color" title="Yazı rengi" onClick={() => setPalette(palette === 'color' ? null : 'color')} />
          <Btn icon="ri:mark-pen-line" title="Vurgu (fosforlu kalem)" onClick={() => setPalette(palette === 'highlight' ? null : 'highlight')} />
          {palette && (
            <div
              className="position-absolute bg-body border rounded shadow-sm p-2 d-flex flex-wrap gap-1"
              style={{ top: '110%', left: 0, width: 176, zIndex: 5 }}>
              {(palette === 'color' ? TEXT_COLORS : HIGHLIGHTS).map((c) => (
                <button
                  key={c}
                  type="button"
                  title={c === 'transparent' ? 'Vurguyu kaldır' : c}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    run(palette === 'color' ? 'foreColor' : 'hiliteColor', c)
                    setPalette(null)
                  }}
                  className="border rounded"
                  style={{
                    width: 22,
                    height: 22,
                    background: c === 'transparent' ? 'repeating-linear-gradient(45deg,#fff,#fff 4px,#f03e3e 4px,#f03e3e 5px)' : c,
                  }}
                />
              ))}
            </div>
          )}
        </div>
        <Sep />
        <Btn cmd="insertUnorderedList" icon="ri:list-unordered" title="Madde işaretli liste" />
        <Btn cmd="insertOrderedList" icon="ri:list-ordered" title="Numaralı liste" />
        <Btn icon="ri:indent-decrease" title="Girintiyi azalt" onClick={() => run('outdent')} />
        <Btn icon="ri:indent-increase" title="Girintiyi artır" onClick={() => run('indent')} />
        <Sep />
        <Btn cmd="justifyLeft" icon="ri:align-left" title="Sola hizala" />
        <Btn cmd="justifyCenter" icon="ri:align-center" title="Ortala" />
        <Btn cmd="justifyRight" icon="ri:align-right" title="Sağa hizala" />
        <Sep />
        <Btn icon="ri:link" title="Bağlantı ekle" onClick={addLink} />
        <Btn icon="ri:separator" title="Yatay çizgi" onClick={() => run('insertHorizontalRule')} />
        <Btn icon="ri:format-clear" title="Biçimlendirmeyi temizle" onClick={() => run('removeFormat')} />
      </div>

      <div className="position-relative">
        {empty && (
          <div className="position-absolute text-muted pe-none" style={{ top: 16, left: 20 }}>
            {placeholder}
          </div>
        )}
        <div
          ref={ref}
          className="agenda-editor"
          contentEditable={!disabled}
          suppressContentEditableWarning
          onInput={emit}
          onBlur={onBlur}
          onKeyUp={refreshState}
          onMouseUp={refreshState}
          onClick={() => setPalette(null)}
          spellCheck
          style={{ minHeight: 520, padding: '14px 20px', outline: 'none', lineHeight: 1.6, fontSize: 15, overflowWrap: 'anywhere' }}
        />
      </div>
      <style>{`
        .agenda-editor h1 { font-size: 1.9rem; margin: .4em 0; }
        .agenda-editor h2 { font-size: 1.5rem; margin: .4em 0; }
        .agenda-editor h3 { font-size: 1.25rem; margin: .4em 0; }
        .agenda-editor p { margin: 0 0 .35em; }
        .agenda-editor blockquote { border-left: 4px solid var(--bs-primary); padding: .2em 1em; margin: .5em 0; color: var(--bs-secondary-color); }
        .agenda-editor ul, .agenda-editor ol { padding-left: 1.6em; margin-bottom: .4em; }
        .agenda-editor a { color: var(--bs-primary); text-decoration: underline; }
        .agenda-editor hr { margin: .8em 0; }
      `}</style>
    </div>
  )
}

export default RichEditor
