// Share card (carried over from the 2D game): a 1080x1350 image of the
// impact moment with the "CAN YOU STOP THIS?" title, grade and score.
import type { Result } from './store'
import { GRADE_COLORS } from './scoring'

export const snapshot = { url: '' as string }

export async function shareCard(res: Result, challengeName: string) {
  const W = 1080
  const H = 1350
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = '#0b0f14'
  g.fillRect(0, 0, W, H)
  if (snapshot.url) {
    const img = new Image()
    img.src = snapshot.url
    await new Promise((r) => {
      img.onload = r
      img.onerror = r
    })
    const s = Math.max(W / img.width, H / img.height)
    g.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s)
  }
  const grd = g.createLinearGradient(0, H * 0.55, 0, H)
  grd.addColorStop(0, 'rgba(0,0,0,0)')
  grd.addColorStop(1, 'rgba(0,0,0,.75)')
  g.fillStyle = grd
  g.fillRect(0, 0, W, H)
  g.textAlign = 'center'
  g.lineJoin = 'round'
  g.font = 'italic 900 96px system-ui,-apple-system,Segoe UI,Roboto,sans-serif'
  g.lineWidth = 12
  g.strokeStyle = '#0b2a05'
  g.strokeText('CAN YOU STOP THIS?', W / 2, 140)
  g.fillStyle = '#8cf03c'
  g.fillText('CAN YOU STOP THIS?', W / 2, 140)
  g.font = 'italic 900 150px system-ui,-apple-system,Segoe UI,Roboto,sans-serif'
  g.lineWidth = 14
  g.strokeStyle = 'rgba(0,0,0,.6)'
  const label = res.success ? res.grade : 'MISSED IT'
  g.strokeText(label, W / 2, 1060)
  g.fillStyle = GRADE_COLORS[res.grade]
  g.fillText(label, W / 2, 1060)
  g.font = '800 54px system-ui,-apple-system,Segoe UI,Roboto,sans-serif'
  g.fillStyle = '#fff'
  g.fillText(res.success ? `${res.score.toLocaleString()} pts · ${challengeName}` : challengeName, W / 2, 1150)
  g.font = '700 36px system-ui,-apple-system,Segoe UI,Roboto,sans-serif'
  g.fillStyle = '#cfe0ff'
  g.fillText('Freeze Frame · orlandochaidez.com/arcade/freeze-frame', W / 2, 1270)
  const blob: Blob | null = await new Promise((r) => c.toBlob(r, 'image/png'))
  if (!blob) return
  const file = new File([blob], 'freeze-frame.png', { type: 'image/png' })
  const text = res.success ? `I stopped it (${res.grade}, ${res.score} pts). Can you stop this?` : 'I could not stop it. Can you?'
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text: text + ' orlandochaidez.com/arcade/freeze-frame/' })
      return
    }
  } catch {
    /* user cancelled */
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'freeze-frame.png'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
