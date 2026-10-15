import assert from 'node:assert/strict'
import test from 'node:test'
import { passwordProblem } from '../src/lib/password-policy'
import {
  LOGIN_LOCK_MS, LOGIN_MAX_FAILURES_PER_EMAIL, LOGIN_MAX_FAILURES_PER_IP, REGISTER_MAX_PER_IP,
  allowRegistration, clientIp, loginLockMinutes, recordLoginFailure, recordLoginSuccess, resetAuthRateLimits,
} from '../src/lib/auth-rate-limit'

test('şifre kuralı: uzunluk, harf, rakam ve bcrypt sınırı', () => {
  assert.ok(passwordProblem('abc123'))
  assert.ok(passwordProblem('abcdefgh'))
  assert.ok(passwordProblem('12345678'))
  assert.equal(passwordProblem('şifre123'), null)
  assert.ok(passwordProblem('a1' + 'ğ'.repeat(40)))
})

test('aynı e-postaya 5 hatalı denemeden sonra 15 dakika kilit, süre dolunca açılır', () => {
  resetAuthRateLimits()
  const now = 1_000_000
  for (let i = 0; i < LOGIN_MAX_FAILURES_PER_EMAIL - 1; i++) recordLoginFailure('a@x.com', '1.1.1.1', now)
  assert.equal(loginLockMinutes('a@x.com', '1.1.1.1', now), 0)
  recordLoginFailure('a@x.com', '1.1.1.1', now)
  assert.equal(loginLockMinutes('a@x.com', '9.9.9.9', now), 15)
  assert.equal(loginLockMinutes('b@x.com', '9.9.9.9', now), 0)
  assert.equal(loginLockMinutes('a@x.com', '9.9.9.9', now + LOGIN_LOCK_MS + 1), 0)
})

test('başarılı giriş e-posta sayacını sıfırlar; IP sınırı farklı e-postaları da kapsar', () => {
  resetAuthRateLimits()
  const now = 2_000_000
  recordLoginFailure('c@x.com', '2.2.2.2', now)
  recordLoginSuccess('c@x.com')
  for (let i = 0; i < LOGIN_MAX_FAILURES_PER_EMAIL - 1; i++) recordLoginFailure('c@x.com', '3.3.3.3', now)
  assert.equal(loginLockMinutes('c@x.com', '4.4.4.4', now), 0)
  for (let i = 0; i < LOGIN_MAX_FAILURES_PER_IP; i++) recordLoginFailure(`u${i}@x.com`, '5.5.5.5', now)
  assert.ok(loginLockMinutes('yeni@x.com', '5.5.5.5', now) > 0)
})

test('kayıt IP başına saatte sınırlı; IP başlıklardan okunur', () => {
  resetAuthRateLimits()
  for (let i = 0; i < REGISTER_MAX_PER_IP; i++) assert.ok(allowRegistration('6.6.6.6', 0))
  assert.equal(allowRegistration('6.6.6.6', 0), false)
  assert.equal(clientIp(new Headers({ 'x-forwarded-for': '7.7.7.7, 10.0.0.1' })), '7.7.7.7')
  assert.equal(clientIp({ 'x-real-ip': '8.8.8.8' }), '8.8.8.8')
})
