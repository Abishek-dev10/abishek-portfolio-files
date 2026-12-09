import { useCallback, useState } from 'react'
import Office3D from './Office3D'
import Office2D from './Office2D'

/** Hero visual: the 3D office, with the flat 2D version as a fallback when WebGL is unavailable. */
export default function Orb() {
  const [flat, setFlat] = useState(false)
  const fail = useCallback(() => setFlat(true), [])
  return flat ? <Office2D /> : <Office3D onFail={fail} />
}
