import { sign } from 'node:crypto'

const { MIZAN_ASC_KEY, MIZAN_ASC_KEY_ID, MIZAN_ASC_ISSUER_ID } = process.env
const profileName = 'Mizan App Store 20261123'
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')

async function fetchProfile() {
  const now = Math.floor(Date.now() / 1000)
  const header = encode({ alg: 'ES256', kid: MIZAN_ASC_KEY_ID, typ: 'JWT' })
  const claims = encode({ iss: MIZAN_ASC_ISSUER_ID, iat: now, exp: now + 300, aud: 'appstoreconnect-v1' })
  const unsigned = `${header}.${claims}`
  const signature = sign('sha256', Buffer.from(unsigned), {
    key: MIZAN_ASC_KEY,
    dsaEncoding: 'ieee-p1363',
  }).toString('base64url')

  const url = new URL('https://api.appstoreconnect.apple.com/v1/profiles')
  url.searchParams.set('filter[name]', profileName)
  url.searchParams.set('filter[profileType]', 'IOS_APP_STORE')
  url.searchParams.set('filter[profileState]', 'ACTIVE')
  url.searchParams.set('fields[profiles]', 'name,profileType,profileState,profileContent')
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${unsigned}.${signature}` },
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error(`Apple profile lookup returned HTTP ${response.status}`)
  const { data } = await response.json()
  const matches = data.filter(({ attributes }) => attributes.name === profileName &&
    attributes.profileState === 'ACTIVE' && attributes.profileType === 'IOS_APP_STORE')
  if (matches.length !== 1 || !matches[0].attributes.profileContent) {
    throw new Error('Apple did not return a unique active Mizan App Store profile')
  }
  process.stdout.write(matches[0].attributes.profileContent)
}

fetchProfile().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
