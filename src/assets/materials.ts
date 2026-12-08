// Texture + material library. Photo textures are CC0 from Poly Haven
// (bundled in public/assets/tex); small detail textures are drawn in code.
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import { useMemo } from 'react'

const base = import.meta.env.BASE_URL
export const assetUrl = (p: string) => `${base}assets/${p}`

const SETS = {
  asphalt: 'asphalt_02',
  cobble: 'cobblestone_floor_08',
  slates: 'castle_wall_slates',
  limestone: 'stone_wall',
  plaster: 'painted_plaster_wall',
  roof: 'clay_roof_tiles',
} as const
type SetKey = keyof typeof SETS

const TILE: Record<SetKey, number> = { asphalt: 5, cobble: 2.2, slates: 3.2, limestone: 2.6, plaster: 3.5, roof: 2.2 }

function urlsFor(k: SetKey) {
  const n = SETS[k]
  return [assetUrl(`tex/${n}_diff.jpg`), assetUrl(`tex/${n}_nor.jpg`), assetUrl(`tex/${n}_rough.jpg`)]
}

export const ALL_TEXTURE_URLS = (Object.keys(SETS) as SetKey[]).flatMap(urlsFor)

export const PLASTER_COLORS = ['#efe2c6', '#e9c48f', '#dc9a6c', '#f3ece0', '#d8b48c', '#e6cfa8', '#c9d2cc', '#e2ae9f', '#f0d89a', '#d4c2a8']

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export type TownMaterials = ReturnType<typeof useTownMaterials>

export function useTownMaterials(quality: 'low' | 'medium' | 'high') {
  const urls = useMemo(() => ALL_TEXTURE_URLS, [])
  const tex = useTexture(urls) as THREE.Texture[]
  return useMemo(() => {
    const keys = Object.keys(SETS) as SetKey[]
    const sets: Record<string, { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture }> = {}
    keys.forEach((k, i) => {
      const [d, n, r] = tex.slice(i * 3, i * 3 + 3)
      for (const t of [d, n, r]) {
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.repeat.set(1 / TILE[k], 1 / TILE[k])
        t.anisotropy = quality === 'low' ? 2 : 8
      }
      d.colorSpace = THREE.SRGBColorSpace
      sets[k] = { map: d, normalMap: n, roughnessMap: r }
    })
    const std = (k: SetKey, extra: THREE.MeshStandardMaterialParameters = {}) =>
      new THREE.MeshStandardMaterial({ ...sets[k], roughness: 1, normalScale: new THREE.Vector2(1, 1), ...extra })

    const plaster = PLASTER_COLORS.map((c) => std('plaster', { color: c, normalScale: new THREE.Vector2(0.6, 0.6) }))

    const louvre = canvasTex(64, 128, (g) => {
      g.fillStyle = '#fff'
      g.fillRect(0, 0, 64, 128)
      g.fillStyle = '#9a9a9a'
      for (let y = 6; y < 122; y += 7) g.fillRect(5, y, 54, 3)
      g.strokeStyle = '#7a7a7a'
      g.lineWidth = 5
      g.strokeRect(2.5, 2.5, 59, 123)
    })
    const railing = canvasTex(256, 128, (g) => {
      g.clearRect(0, 0, 256, 128)
      g.fillStyle = '#fff'
      g.fillRect(0, 0, 256, 9)
      g.fillRect(0, 118, 256, 10)
      for (let x = 4; x < 256; x += 21) g.fillRect(x, 0, 5, 128)
      g.lineWidth = 4
      g.strokeStyle = '#fff'
      for (let x = 14; x < 256; x += 42) {
        g.beginPath()
        g.arc(x + 10, 64, 12, 0, Math.PI * 2)
        g.stroke()
      }
    })
    const awning = canvasTex(128, 64, (g) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#ffffff' : '#d0d0d0'
        g.fillRect(i * 16, 0, 16, 64)
      }
      g.fillStyle = 'rgba(0,0,0,.18)'
      g.fillRect(0, 56, 128, 8)
    })
    const grass = canvasTex(256, 256, (g) => {
      g.fillStyle = '#7d8150'
      g.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 5000; i++) {
        const v = Math.random()
        g.fillStyle = v < 0.33 ? 'rgba(98,104,55,.55)' : v < 0.66 ? 'rgba(150,140,90,.45)' : 'rgba(70,80,40,.4)'
        g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 2 + Math.random() * 3)
      }
    })
    grass.wrapS = grass.wrapT = THREE.RepeatWrapping
    grass.repeat.set(1 / 6, 1 / 6)

    const m = {
      sets,
      asphalt: std('asphalt', { color: '#b9b9b9' }),
      cobble: std('cobble', { color: '#e6ddd0' }),
      sidewalk: std('cobble', { color: '#cfc4b4' }),
      slates: std('slates', { color: '#d8d0c4' }),
      limestone: std('limestone', { color: '#f1e8da' }),
      roof: std('roof', { color: '#e9b49a', normalScale: new THREE.Vector2(1.3, 1.3) }),
      plaster,
      trim: new THREE.MeshStandardMaterial({ color: '#efe6d4', roughness: 0.85 }),
      glass: new THREE.MeshStandardMaterial({ color: '#1b2630', metalness: 0.9, roughness: 0.07, envMapIntensity: 1.3 }),
      frame: new THREE.MeshStandardMaterial({ color: '#f2efe8', roughness: 0.6 }),
      shutter: new THREE.MeshStandardMaterial({ map: louvre, roughness: 0.7 }),
      railing: new THREE.MeshStandardMaterial({ color: '#1a1b1d', map: railing, alphaMap: railing, alphaTest: 0.5, metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide }),
      ironDark: new THREE.MeshStandardMaterial({ color: '#202225', metalness: 0.7, roughness: 0.45 }),
      wood: new THREE.MeshStandardMaterial({ color: '#4a2f1f', roughness: 0.75 }),
      awning: new THREE.MeshStandardMaterial({ map: awning, roughness: 0.9, side: THREE.DoubleSide }),
      grass: new THREE.MeshStandardMaterial({ map: grass, roughness: 1 }),
      concrete: new THREE.MeshStandardMaterial({ color: '#b8b2a8', roughness: 0.9, map: sets.limestone.roughnessMap }),
      steel: new THREE.MeshStandardMaterial({ color: '#7b8088', metalness: 0.85, roughness: 0.35 }),
      paintWhite: new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      foliage: new THREE.MeshStandardMaterial({ color: '#3f5a2c', roughness: 0.95 }),
      cypress: new THREE.MeshStandardMaterial({ color: '#2b3f24', roughness: 1 }),
      bark: new THREE.MeshStandardMaterial({ color: '#5b4a3a', roughness: 1 }),
      flowers: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }),
      water: new THREE.MeshStandardMaterial({ color: '#4d7f8c', metalness: 0.2, roughness: 0.05, envMapIntensity: 1.4 }),
    }
    return m
  }, [tex, quality])
}
