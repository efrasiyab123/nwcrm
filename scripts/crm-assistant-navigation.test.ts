import test from 'node:test'
import assert from 'node:assert/strict'
import { navigationCommand, customerNavigation, safeAssistantDestination } from '../src/lib/crm-assistant-navigation'
test('Turkish page and named customer commands route without a model', () => {
  assert.equal(navigationCommand('müşteri listesini aç')?.page?.href, '/customers/list-view')
  assert.equal(navigationCommand('Takvimi açar mısın?')?.page?.href, '/pages/calendar')
  assert.equal(navigationCommand('Ahmet müşterisini bul')?.customerQuery, 'ahmet')
  assert.equal(navigationCommand('Ahmet Bey müşterisini aç')?.customerQuery, 'ahmet')
  for (const message of ['Ahmet müşterisini sil', 'Antalyada ev arayan müşterileri bul', 'takvimi aç ve toplantı ekle']) assert.equal(navigationCommand(message), null)
})
test('only a unique accessible customer can open automatically', () => {
  const rows = [{ id: 'one', adSoyad: 'Ahmet' }, { id: 'two', adSoyad: 'Ahmet' }]
  assert.equal(customerNavigation(rows.slice(0, 1), 1).navigateTo, '/customers/details?id=one')
  assert.equal(customerNavigation(rows, 2).navigateTo, undefined)
  assert.equal(customerNavigation([], 0).navigateTo, undefined)
})
test('navigation rejects external and executable destinations', () => {
  for (const value of ['javascript:alert(1)', '//evil.com', 'https://evil.com', '/api/customers', '/customers/details?id=x&redirect=evil']) assert.equal(safeAssistantDestination(value), false)
  assert.equal(safeAssistantDestination('/customers/details?id=one'), true)
})
