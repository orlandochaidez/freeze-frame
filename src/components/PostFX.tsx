// Post-processing per quality preset: ambient occlusion (N8AO), subtle bloom
// for the neon accents, SMAA, vignette and ACES filmic tone mapping.
import { EffectComposer, Bloom, N8AO, SMAA, Vignette, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import type { Quality } from '../game/store'

export function PostFX({ quality }: { quality: Quality }) {
  if (quality === 'low') return null
  if (quality === 'medium')
    return (
      <EffectComposer multisampling={4} enableNormalPass={false}>
        <Bloom intensity={0.5} luminanceThreshold={1.0} luminanceSmoothing={0.2} mipmapBlur />
        <Vignette offset={0.3} darkness={0.45} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    )
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO aoRadius={1.6} distanceFalloff={0.6} intensity={2.2} quality="medium" halfRes />
      <SMAA />
      <Bloom intensity={0.6} luminanceThreshold={1.0} luminanceSmoothing={0.2} mipmapBlur />
      <Vignette offset={0.3} darkness={0.45} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}
