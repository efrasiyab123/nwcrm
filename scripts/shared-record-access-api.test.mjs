import assert from 'node:assert/strict'
import { Client } from 'pg'
import { hash } from 'bcryptjs'
// Dedicated local fixture database only. Never reads DATABASE_URL or production credentials.
const base = 'http://localhost:3002',
  suffix = Date.now()
let cookies = {}
async function req(path, body, method = body ? 'POST' : 'GET', headers = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      cookie: Object.entries(cookies)
        .map(([k, v]) => `${k}=${v}`)
        .join('; '),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
    signal: AbortSignal.timeout(90000),
  })
  const text = await response.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    data = text.slice(0, 200)
  }
  return { status: response.status, data }
}
async function ok(path, body, method) {
  const r = await req(path, body, method)
  assert.ok(r.status >= 200 && r.status < 300, `${path}: ${r.status} ${JSON.stringify(r.data)}`)
  return r.data
}
async function login(email) {
  cookies = {}
  const csrf = await fetch(base + '/api/auth/csrf')
  for (const c of csrf.headers.getSetCookie()) {
    const [pair] = c.split(';')
    const i = pair.indexOf('=')
    cookies[pair.slice(0, i)] = pair.slice(i + 1)
  }
  const token = (await csrf.json()).csrfToken
  const r = await fetch(base + '/api/auth/callback/credentials', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      cookie: Object.entries(cookies)
        .map(([k, v]) => `${k}=${v}`)
        .join('; '),
    },
    body: new URLSearchParams({ csrfToken: token, email, password: 'LocalDemo!2026', json: 'true' }),
  })
  for (const c of r.headers.getSetCookie()) {
    const [pair] = c.split(';')
    const i = pair.indexOf('=')
    cookies[pair.slice(0, i)] = pair.slice(i + 1)
  }
  assert.equal((await ok('/api/auth/session')).user.email, email)
}

const db = new Client({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:55432/postgres' })
await db.connect()
try {
  const owner = `access-owner-${suffix}`, viewer = `access-viewer-${suffix}`
  const ownerEmail = `${owner}@example.test`, viewerEmail = `${viewer}@example.test`
  const propertyId = `access-property-${suffix}`, customerId = `access-customer-${suffix}`
  const password = await hash('LocalDemo!2026', 10)
  for (const [id, email] of [[owner, ownerEmail], [viewer, viewerEmail]]) {
    await db.query('INSERT INTO "User" (id,email,"passwordHash",role,"isActive","updatedAt") VALUES ($1,$2,$3,\'User\',true,NOW())', [id,email,password])
  }
  await db.query('INSERT INTO "Customer" (id,"adSoyad",telefon,email,"advisorId","updatedAt") VALUES ($1,$2,$3,\'test@example.test\',$4,NOW())', [customerId, 'Shared customer '+suffix, '05'+String(suffix).slice(-9), owner])
  // A new member initially has no relationship to either record.
  await db.query('INSERT INTO "Property" (id,title,type,"propertyType",status,currency,"uploadedById","portfolioAdvisorId","updatedAt") VALUES ($1,$2,\'Sale\',\'Daire\',\'Active\',\'TRY\',$3,$3,NOW())', [propertyId,'Shared property '+suffix,owner])
  assert.equal((await req('/api/properties')).status, 401)
  await login(viewerEmail)
  for (const role of ['User','Danisman','Asistan','Ekspertiz','Muhasebe','CustomRole']) {
    await db.query('UPDATE "User" SET role=$1 WHERE id=$2', [role,viewer])
    assert.ok((await ok('/api/properties')).some(p => p.id === propertyId), role+' listing visibility')
    assert.ok((await ok('/api/customers')).some(c => c.id === customerId), role+' customer visibility')
    assert.equal((await req('/api/properties/'+propertyId)).status, 200, role)
    assert.equal((await req('/api/customers/'+customerId)).status, 200, role)
  }
  // An old, empty per-user policy must not suppress shared reading.
  const oldPolicy = (await db.query('SELECT data FROM "CrmAccessPolicy" WHERE id=\'office\'')).rows[0]?.data
  await db.query('INSERT INTO "CrmAccessPolicy" (id,data,"updatedAt") VALUES (\'office\',$1,NOW()) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data', [JSON.stringify({roleTemplates:{},perUser:{[viewer]:[]}})])
  assert.ok((await ok('/api/properties')).some(p => p.id === propertyId))
  assert.ok((await ok('/api/customers')).some(c => c.id === customerId))
  assert.equal((await req('/api/properties/'+propertyId,{name:'Blocked'},'PUT')).status,403)
  await db.query('DELETE FROM "CrmAccessPolicy" WHERE id=\'office\'')
  if (oldPolicy) await db.query('INSERT INTO "CrmAccessPolicy" (id,data,"updatedAt") VALUES (\'office\',$1,NOW())',[JSON.stringify(oldPolicy)])
  await db.query('UPDATE "User" SET role=\'User\' WHERE id=$1',[viewer])
  // Assignment must not transfer the uploader's editing rights.
  await db.query('UPDATE "Property" SET "portfolioAdvisorId"=$1 WHERE id=$2',[viewer,propertyId])
  for (const [method,body] of [['PUT',{name:'Blocked'}],['DELETE',null],['PATCH',{action:'mark_sold',archiveReason:'OWNER_WITHDREW'}],['PATCH',{action:'restore_from_archive'}],['PATCH',{action:'hard_delete'}]]) {
    assert.equal((await req('/api/properties/'+propertyId,body,method)).status,403,method+JSON.stringify(body))
  }
  assert.equal((await req('/property/edit/'+propertyId)).status,403)
  const beforeAssistant = await ok('/api/properties/'+propertyId)
  const assistantDenied = await req('/api/crm/assistant/workspace', { action:'property', requestId:`blocked-${suffix}`, id:propertyId, version:beforeAssistant.updatedAt, fields:{price:12345} })
  assert.equal(assistantDenied.status,400)
  assert.match(assistantDenied.data.error,/erişim yok/)
  assert.equal((await ok('/api/properties/'+propertyId)).price,beforeAssistant.price)
  assert.equal((await req('/api/customers/'+customerId,{adSoyad:'Blocked'},'PATCH')).status,403)
  // Check rendered page bodies without the request helper's 200-character truncation.
  for (const path of ['/property/list','/property/grid','/property/details/'+propertyId+'?view=internal','/customers/list-view','/customers/details?id='+customerId]) {
    const r = await fetch(base+path,{headers:{cookie:Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join('; ')},signal:AbortSignal.timeout(120000)})
    assert.equal(r.status,200,path)
    const html = await r.text()
    assert.ok(html.includes(path.startsWith('/property')?'Shared property '+suffix:'Shared customer '+suffix),path+' record shown')
    if (path.startsWith('/property')) assert.ok(!html.includes('href="/property/edit/'+propertyId+'"'),path+' edit hidden')
  }
  const workspace = await ok('/api/crm/workspace')
  assert.ok(workspace.properties.some(p=>p.id===propertyId))
  assert.ok(workspace.customers.some(c=>c.id===customerId))
  console.log('PASS every active role and empty custom policy can browse; non-uploader cannot mutate or see edit controls')
  await db.query('UPDATE "User" SET "isActive"=false WHERE id=$1',[viewer])
  assert.equal((await req('/api/properties')).status,401)
  await db.query('UPDATE "User" SET "isActive"=true WHERE id=$1',[viewer])
  await login(ownerEmail)
  await ok('/api/properties/'+propertyId,{name:'Owner edited',ownerCustomerId:'demo-customer'},'PUT')
  assert.equal((await ok('/api/properties/'+propertyId)).title,'Owner edited')
  const ownerProperty = await ok('/api/properties/'+propertyId)
  const assistantEdited = await ok('/api/crm/assistant/workspace',{action:'property',requestId:`owner-edit-${suffix}`,id:propertyId,version:ownerProperty.updatedAt,fields:{price:12345}})
  assert.equal((await ok('/api/properties/'+propertyId)).price,12345)
  await ok('/api/crm/assistant/workspace',{action:'undo',requestId:`owner-undo-${suffix}`,logId:assistantEdited.id})
  assert.equal((await ok('/api/properties/'+propertyId)).price,ownerProperty.price)
  const created = await ok('/api/properties',{name:'New listing',uploadedById:viewer,portfolioAdvisorId:viewer,ownerCustomerId:customerId})
  assert.equal(created.property.uploadedById,owner)
  assert.equal(created.property.portfolioAdvisorId,owner)
  await ok('/api/properties/'+created.property.id,null,'DELETE')
  await ok('/api/properties/'+created.property.id,{action:'restore_from_archive'},'PATCH')
  await ok('/api/properties/'+created.property.id,{action:'hard_delete'},'PATCH')
  console.log('PASS uploader can edit/archive/restore/delete and ownership cannot be forged on creation')
  await login(viewerEmail)
  for (const role of ['Broker','Admin','Manager']) {
    await db.query('UPDATE "User" SET role=$1 WHERE id=$2',[role,viewer])
    await ok('/api/properties/'+propertyId,{name:role+' edited'},'PUT')
    assert.equal((await ok('/api/properties/'+propertyId)).title,role+' edited')
  }
  console.log('PASS manager/admin/broker retain editing access; inactive sessions blocked')
  console.log('ALL SHARED ACCESS CHECKS PASSED')
} finally { await db.end() }
