// Share card (carried over from the 2D game and the 3D rebuild): a 1080x1350
// PNG of your best freeze with the red outline, the title and your score.
import { shot } from './Stage'
import { G } from './engine'

export async function shareCard() {
  const W = 1080
  const H = 1350
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = '#0b0f14'
  g.fillRect(0, 0, W, H)
  const src = shot.canvas
  if (src) {
    // cover-crop the frame into a rounded window
    const bx = 40
    const by = 170
    const bw = 1000
    const bh = 960
    const s = Math.max(bw / src.width, bh / src.height)
    const sw = bw / s
    const sh = bh / s
    g.save()
    g.beginPath()
    if ((g as any).roundRect) (g as any).roundRect(bx, by, bw, bh, 40)
    else g.rect(bx, by, bw, bh)
    g.clip()
    g.drawImage(src, (src.width - sw) / 2, Math.max(0, (src.height - sh) * 0.35), sw, sh, bx, by, bw, bh)
    g.restore()
  }
  g.textAlign = 'center'
  g.lineJoin = 'round'
  g.font = 'italic 900 92px system-ui,-apple-system,Segoe UI,Roboto,sans-serif'
  g.lineWidth = 12
  g.strokeStyle = '#0b2a05'
  g.strokeText('CAN YOU STOP THIS?', W / 2, 125)
  g.fillStyle = '#8cf03c'
  g.fillText('CAN YOU STOP THIS?', W / 2, 125)
  g.font = '900 130px system-ui,-apple-system,Segoe UI,Roboto,sans-serif'
  g.lineWidth = 14
  g.strokeStyle = 'rgba(0,0,0,.6)'
  g.strokeText(G.bestPct + '%', W / 2, 1090)
  g.fillStyle = '#fff'
  g.fillText(G.bestPct + '%', W / 2, 1090)
  g.font = '700 38px system-ui,-apple-system,Segoe UI,Roboto,sans-serif'
  g.fillStyle = '#cfe0ff'
  g.fillText('Freeze Frame 3D · score ' + G.score.toLocaleString(), W / 2, 1220)
  g.fillText('orlandochaidez.com/arcade/freeze-frame-3d', W / 2, 1280)
  const blob: Blob | null = await new Promise((r) => c.toBlob(r, 'image/png'))
  if (!blob) return
  const file = new File([blob], 'freeze-frame-3d.png', { type: 'image/png' })
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text: `I froze it at ${G.bestPct}%. Can you stop this? orlandochaidez.com/arcade/freeze-frame-3d/` })
      return
    }
  } catch (e: any) {
    if (e && e.name === 'AbortError') return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'freeze-frame-3d.png'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
