import { useCallback, useEffect, useRef, useState } from 'react'
import { Delete } from 'lucide-react'
import { PIN_LENGTH, verifyPin } from '../core/pin'
import { hapticImpact, hapticTap, hapticWarn } from '../platform/haptics'
import { setBackInterceptor } from '../platform/native'
import { Button } from '../ui/primitives'
import { AccessScreen } from './AccessScreen'

const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']

export function LockScreen({ hash, salt, onUnlock, onForgotPin, resetError }: {
  hash: string
  salt: string
  onUnlock: () => void
  onForgotPin: () => void | Promise<void>
  resetError?: string | null
}) {
  const [pin, setPin] = useState('')
  const [check, setCheck] = useState<'idle' | 'checking' | 'incorrect' | 'failed'>('idle')
  const [confirmingReset, setConfirmingReset] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const resetHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (confirmingReset) resetHeading.current?.focus()
    else heading.current?.focus()
  }, [confirmingReset])

  useEffect(() => {
    if (pin.length !== PIN_LENGTH) return
    let active = true
    setCheck('checking')

    const finishCheck = (status: 'incorrect' | 'failed') => {
      if (!active) return
      hapticWarn()
      setCheck(status)
      setPin('')
    }

    void verifyPin(pin, salt, hash).then((ok) => {
      if (!active) return
      if (!ok) {
        finishCheck('incorrect')
        return
      }
      hapticImpact()
      onUnlock()
    }, () => finishCheck('failed'))

    return () => { active = false }
  }, [pin, salt, hash, onUnlock])

  const updatePin = useCallback((digit?: string) => {
    if (confirmingReset || check === 'checking') return
    hapticTap()
    setCheck('idle')
    setPin((value) => digit === undefined ? value.slice(0, -1) : (value + digit).slice(0, PIN_LENGTH))
  }, [check, confirmingReset])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return
      if (confirmingReset && event.key === 'Escape' && !leaving) {
        event.preventDefault()
        setConfirmingReset(false)
      } else if (!confirmingReset && (event.key === 'Backspace' || /^[0-9]$/.test(event.key))) {
        event.preventDefault()
        updatePin(event.key === 'Backspace' ? undefined : event.key)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirmingReset, leaving, updatePin])

  useEffect(() => {
    if (!confirmingReset) return
    setBackInterceptor(() => {
      if (!leaving) setConfirmingReset(false)
      return true
    })
    return () => setBackInterceptor(null)
  }, [confirmingReset, leaving])

  async function signOut() {
    if (leaving) return
    setLeaving(true)
    try {
      await onForgotPin()
    } catch {
      // The session store supplies the user-facing retry message.
    } finally {
      setLeaving(false)
    }
  }

  const checking = check === 'checking'
  const failure = check === 'failed' || check === 'incorrect'
  const message = check === 'failed' ? 'PIN doğrulanamadı. Yeniden dene.'
    : check === 'incorrect' ? 'PIN yanlış. Yeniden dene.'
    : checking ? 'PIN doğrulanıyor…' : 'Uygulamayı açmak için 4 haneli PIN’ini gir.'

  return (
    <AccessScreen title="Mizan kilitli" headingRef={heading}>
      {confirmingReset ? (
        <div className="space-y-4">
          <h2 ref={resetHeading} className="text-title font-semibold" tabIndex={-1}>PIN’ini mi unuttun?</h2>
          <p className="text-body text-muted">Çıkış yaptıktan sonra hesabınla yeniden giriş yapabilirsin.</p>
          {resetError && <p className="text-label text-negative" role="alert">{resetError}</p>}
          <div className="flex flex-wrap gap-2">
            <Button disabled={leaving} onClick={() => setConfirmingReset(false)}>Vazgeç</Button>
            <Button variant="danger" disabled={leaving} aria-busy={leaving} onClick={() => void signOut()}>
              {leaving ? 'Çıkış yapılıyor…' : 'Çıkış yap'}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p className={failure ? 'text-body text-negative' : 'text-body text-muted'} role="status">{message}</p>
          <div className="access-pin-indicators" aria-hidden="true">
            {Array.from({ length: PIN_LENGTH }, (_, index) => <span key={index} data-filled={index < pin.length} />)}
          </div>
          <p className="sr-only" aria-live="polite">{pin.length} / {PIN_LENGTH} hane girildi.</p>
          <div className="access-pin-keys" role="group" aria-label="PIN tuşları">
            {digits.map((digit) => (
              <Button key={digit} className="access-pin-key num" onClick={() => updatePin(digit)} disabled={checking}>
                {digit}
              </Button>
            ))}
            <Button className="access-pin-key" aria-label="Son haneyi sil" onClick={() => updatePin()} disabled={checking || !pin}>
              <Delete size={20} aria-hidden="true" />
            </Button>
          </div>
          <Button variant="ghost" disabled={checking} onClick={() => {
            setPin('')
            setCheck('idle')
            setConfirmingReset(true)
          }}>PIN’imi unuttum</Button>
        </>
      )}
    </AccessScreen>
  )
}
