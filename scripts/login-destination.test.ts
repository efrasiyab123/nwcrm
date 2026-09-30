import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_LOGIN_DESTINATION, loginDestination } from '../src/lib/login-destination'

test('login preserves the intended internal page and filters', () => {
  assert.equal(loginDestination('/property/list?filter=sale#list'), '/property/list?filter=sale#list')
  assert.equal(loginDestination('/panel/finans/sozlesmeler'), '/panel/finans/sozlesmeler')
})
test('login rejects external destinations and auth loops, including encoded paths', () => {
  for (const value of [undefined, '', 'https://example.com', '//example.com', '/\\example.com', '/%2fexample.com', '/%5cexample.com', '/auth/sign-in?redirectTo=/auth/sign-in', '/auth', '/%61uth/sign-in', '/api/auth/signout', '/a/../auth/sign-in', '/%zz', '/\n/example.com']) {
    assert.equal(loginDestination(value), DEFAULT_LOGIN_DESTINATION, String(value))
  }
})
