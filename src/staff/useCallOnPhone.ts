import { useEffect, useState } from 'react'
import { Track, type Room } from 'livekit-client'
import { getVoice } from './voice'

const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
const homeScreen = (navigator as Navigator & { standalone?: boolean }).standalone === true
const KEY = 'roze-iphone-tip'

/**
 * Keeps a call going on phones as far as a website can.
 *
 * iPhones play a call in the background only while the page has the microphone open (WebKit's
 * shouldOverrideBackgroundPlaybackRestriction). Muting leaves it open, so it only has to be turned on
 * once. Home Screen apps lose the microphone as soon as they are left (WebKit bugs 236509 and 239602),
 * so for those the only answer is to use the browser.
 */
export function useCallOnPhone(room: Room | undefined) {
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(KEY) !== null } catch { return false }
  })
  const mic = room?.localParticipant.getTrackPublication(Track.Source.Microphone)?.track

  // The screen locking by itself has the same effect as leaving, so keep it on during a call.
  const inCall = room !== undefined
  useEffect(() => {
    if (!inCall || !('wakeLock' in navigator) || !window.matchMedia('(pointer: coarse)').matches) return
    let lock: WakeLockSentinel | undefined
    let over = false
    const hold = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return
      try {
        const got = await navigator.wakeLock.request('screen')
        if (over) await got.release()
        else lock = got
      } catch { /* refused, for example in low power mode */ }
    }
    void hold()
    document.addEventListener('visibilitychange', hold) // it is let go whenever the page is left
    return () => { over = true; document.removeEventListener('visibilitychange', hold); void lock?.release() }
  }, [inCall])

  const tip = !apple || dismissed ? ''
    : homeScreen ? 'iPhones cut the sound when you leave a Home Screen app. To keep a call going in the background, join it from Safari instead.'
    : mic || !(getVoice().joinMuted || getVoice().pushToTalk) ? '' : 'To keep hearing the call when you leave this page, turn your microphone on once. You can mute it again straight after.'
  const dismiss = () => {
    try { localStorage.setItem(KEY, '1') } catch { /* shown again next time */ }
    setDismissed(true)
  }
  return { tip, dismiss }
}
