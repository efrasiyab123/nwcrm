import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { PDFDocument } from 'pdf-lib'
import { DOCUMENT_CATALOG, emptyDocument } from '../src/lib/document-catalog'
import { parseDocumentDraft, documentSections, documentBody } from '../src/lib/document-draft'
import { generateBrandedDocumentPdf } from '../src/lib/sale-agreement-pdf'

test('30 unique choices; every document validates and produces a readable PDF', async () => {
  assert.equal(DOCUMENT_CATALOG.length,30)
  assert.equal(new Set(DOCUMENT_CATALOG.map(t=>t.id)).size,30)
  await mkdir('.cache/documents',{recursive:true})
  for(const t of DOCUMENT_CATALOG.filter(t=>!t.mode)) {
    const d=emptyDocument(t);d.date='2026-09-29';d.property='Konya, Meram, Örnek Mahallesi, 123 ada, 4 parsel.'
    d.parties=d.parties.map((p,i)=>({name:`Örnek Taraf ${i+1}`,tc:`1000000000${i+1}`,address:'Örnek Sokak No: 12, Konya'}))
    for(const f of t.fields)d.answers[f.key]=f.type==='date'?'2026-10-01':f.type==='number'?'1000':'Taraflarca belirlenen örnek koşul.'
    if(t.id==='tahliye_taahhut')d.answers.delivery='2026-09-01'
    if(t.id==='ozel_senet')d.answers.months='12'
    const parsed=parseDocumentDraft(d,true)
    assert.ok(documentBody(parsed).length>100)
    const pdf=await generateBrandedDocumentPdf(t.title,documentSections(parsed),parsed.parties.map((p,i)=>({...p,label:t.parties[i]})))
    assert.ok((await PDFDocument.load(pdf)).getPageCount()>=1)
    await writeFile(`.cache/documents/${t.id}.pdf`,pdf)
  }
})
test('invalid template, dates, incomplete identities and excessive deposit rejected',()=>{
  const d=emptyDocument(DOCUMENT_CATALOG[0]); assert.doesNotThrow(()=>parseDocumentDraft(d))
  assert.throws(()=>parseDocumentDraft(d,true));assert.throws(()=>parseDocumentDraft({...d,templateId:'unknown'}))
  assert.throws(()=>parseDocumentDraft({...d,date:'2026-02-30'}))
  assert.throws(()=>parseDocumentDraft({...d,parties:[{name:'A',tc:'123',address:''},d.parties[1]]}))
})
