// Webhook helper tests. Every failure mode is enumerated — these are the
// security guarantees the README advertises.

import { createHmac } from 'node:crypto'
import { constructEvent } from '../src/webhooks'
import {
  WebhookMalformedHeaderError,
  WebhookSignatureInvalidError,
  WebhookTimestampStaleError,
} from '../src/errors'

const SECRET = 'whsec_test_supersecret_never_in_examples'
const BODY = JSON.stringify({
  id: 'evt_test',
  type: 'payment_intent.succeeded',
  data: { object: { id: 'pi_test', amount: 999 } },
  livemode: false,
  created: 1746619200,
})
const NOW = 1746619200_000 // ms — matches the body's `created` for sanity
const T = Math.floor(NOW / 1000)

function sign(body: string | Buffer, secret: string, t: number): string {
  const payload = Buffer.concat([
    Buffer.from(`${t}.`),
    Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf8'),
  ])
  const hex = createHmac('sha256', secret).update(payload).digest('hex')
  return `t=${t},v1=${hex}`
}

describe('constructEvent — happy path', () => {
  test('valid signature + fresh timestamp → parsed event', () => {
    const header = sign(BODY, SECRET, T)
    const event = constructEvent(BODY, header, SECRET, { now: () => NOW })
    expect(event.id).toBe('evt_test')
    expect(event.type).toBe('payment_intent.succeeded')
    expect(event.data.object).toMatchObject({ id: 'pi_test', amount: 999 })
  })

  test('accepts rawBody as Buffer', () => {
    const buf = Buffer.from(BODY, 'utf8')
    const header = sign(buf, SECRET, T)
    const event = constructEvent(buf, header, SECRET, { now: () => NOW })
    expect(event.id).toBe('evt_test')
  })

  test('header field order does not matter (v1 before t)', () => {
    const hex = createHmac('sha256', SECRET).update(Buffer.from(`${T}.${BODY}`, 'utf8')).digest('hex')
    const event = constructEvent(BODY, `v1=${hex},t=${T}`, SECRET, { now: () => NOW })
    expect(event.id).toBe('evt_test')
  })
})

describe('constructEvent — malformed input', () => {
  test('empty header → WebhookMalformedHeaderError', () => {
    expect(() => constructEvent(BODY, '', SECRET)).toThrow(WebhookMalformedHeaderError)
  })

  test('missing `t` in header → WebhookMalformedHeaderError', () => {
    expect(() => constructEvent(BODY, 'v1=abc123', SECRET)).toThrow(WebhookMalformedHeaderError)
  })

  test('missing `v1` in header → WebhookMalformedHeaderError', () => {
    expect(() => constructEvent(BODY, `t=${T}`, SECRET)).toThrow(WebhookMalformedHeaderError)
  })

  test('non-numeric `t` → WebhookMalformedHeaderError', () => {
    expect(() => constructEvent(BODY, 't=oops,v1=abc', SECRET)).toThrow(WebhookMalformedHeaderError)
  })

  test('empty secret → WebhookMalformedHeaderError', () => {
    const header = sign(BODY, SECRET, T)
    expect(() => constructEvent(BODY, header, '')).toThrow(WebhookMalformedHeaderError)
  })

  test('null body → WebhookMalformedHeaderError', () => {
    expect(() =>
      constructEvent(null as unknown as string, 't=1,v1=abc', SECRET),
    ).toThrow(WebhookMalformedHeaderError)
  })

  test('non-JSON body that PASSES sig verification → WebhookMalformedHeaderError', () => {
    const badBody = 'not json at all'
    const header = sign(badBody, SECRET, T)
    expect(() => constructEvent(badBody, header, SECRET, { now: () => NOW })).toThrow(
      WebhookMalformedHeaderError,
    )
  })
})

describe('constructEvent — signature verification', () => {
  test('wrong secret → WebhookSignatureInvalidError', () => {
    const header = sign(BODY, 'whsec_wrong', T)
    expect(() => constructEvent(BODY, header, SECRET, { now: () => NOW })).toThrow(
      WebhookSignatureInvalidError,
    )
  })

  test('tampered body → WebhookSignatureInvalidError', () => {
    const tampered = BODY.replace('999', '99900')
    const header = sign(BODY, SECRET, T) // signature was for ORIGINAL body
    expect(() => constructEvent(tampered, header, SECRET, { now: () => NOW })).toThrow(
      WebhookSignatureInvalidError,
    )
  })

  test('signature with wrong length → WebhookSignatureInvalidError', () => {
    const header = `t=${T},v1=abc123` // too short to be sha256
    expect(() => constructEvent(BODY, header, SECRET, { now: () => NOW })).toThrow(
      WebhookSignatureInvalidError,
    )
  })

  test('signature with garbage hex → WebhookSignatureInvalidError', () => {
    const header = `t=${T},v1=zzz_not_hex_zzz`
    expect(() => constructEvent(BODY, header, SECRET, { now: () => NOW })).toThrow(
      WebhookSignatureInvalidError,
    )
  })
})

describe('constructEvent — timestamp tolerance', () => {
  test('within default 300s tolerance → OK', () => {
    const t = T - 200
    const header = sign(BODY, SECRET, t)
    const event = constructEvent(BODY, header, SECRET, { now: () => NOW })
    expect(event.id).toBe('evt_test')
  })

  test('beyond default 300s (stale) → WebhookTimestampStaleError', () => {
    const t = T - 400
    const header = sign(BODY, SECRET, t)
    expect(() => constructEvent(BODY, header, SECRET, { now: () => NOW })).toThrow(
      WebhookTimestampStaleError,
    )
  })

  test('future-dated beyond tolerance → WebhookTimestampStaleError (replay protection)', () => {
    const t = T + 400
    const header = sign(BODY, SECRET, t)
    expect(() => constructEvent(BODY, header, SECRET, { now: () => NOW })).toThrow(
      WebhookTimestampStaleError,
    )
  })

  test('tightened tolerance to 60s → 200s-old request rejected', () => {
    const t = T - 200
    const header = sign(BODY, SECRET, t)
    expect(() =>
      constructEvent(BODY, header, SECRET, { now: () => NOW, tolerance: 60 }),
    ).toThrow(WebhookTimestampStaleError)
  })

  test('expansion to 10000s tolerance → very old request accepted', () => {
    const t = T - 5000
    const header = sign(BODY, SECRET, t)
    const event = constructEvent(BODY, header, SECRET, { now: () => NOW, tolerance: 10000 })
    expect(event.id).toBe('evt_test')
  })
})
