'use client'
import { Canvas, useLoader } from '@react-three/fiber'
import { DoubleSide, PlaneGeometry, TextureLoader, SRGBColorSpace, CanvasTexture } from 'three'
import { Suspense, useMemo, useState, useEffect } from 'react'
import { type Look, preview } from '@/lib/model'
import { filterFor } from './Mannequin'

function Scarf({ l, turn }: { l: Look; turn: number }) {
  const source = useLoader(TextureLoader, preview(l.work))
  // Match the flat pattern panel's cut (109,44)..(291,496) in the fashion plate.
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 364
    canvas.height = 904
    const ctx = canvas.getContext('2d')!
    ctx.scale(2, 2)
    ctx.fillStyle = '#f5eee3'
    ctx.fillRect(0, 0, 182, 452)
    ctx.save()
    ctx.translate(91 + l.x, 226 + l.y)
    ctx.rotate((l.angle * Math.PI) / 180)
    const image = source.image as HTMLImageElement
    const side = Math.min(image.width, image.height)
    const size = (460 * l.scale) / 100 / (l.repeat ? 2 : 1)
    const tiles = l.repeat ? Math.ceil(430 / size) : 0
    for (let x = -tiles; x <= tiles; x++)
      for (let y = -tiles; y <= tiles; y++) {
        ctx.drawImage(
          image,
          (image.width - side) / 2,
          (image.height - side) / 2,
          side,
          side,
          (x - 0.5) * size,
          (y - 0.5) * size,
          size,
          size,
        )
      }
    ctx.restore()
    for (const x of [0, 176])
      ctx.drawImage(image, 0, 0, image.width, image.height * 0.03, x, 0, 6, 452)
    for (const y of [0, 446])
      ctx.drawImage(image, 0, 0, image.width, image.height * 0.03, 0, y, 182, 6)
    const t = new CanvasTexture(canvas)
    t.colorSpace = SRGBColorSpace
    return t
  }, [source, l])
  useEffect(() => () => map.dispose(), [map])
  const surface = useMemo(() => {
    const g = new PlaneGeometry(1.65, 4, 85, 128)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i)
      p.setXYZ(
        i,
        x + 0.23 * Math.sin(y * 1.35),
        y + 0.16 * x * x,
        0.21 * Math.sin(8 * x + y) + 0.34 * Math.sin(1.55 * y) + 0.04 * Math.cos(23 * x - 2 * y),
      )
    }
    g.computeVertexNormals()
    return g
  }, [])
  return (
    <mesh rotation={[-0.14, (turn * Math.PI) / 180, -0.18]} geometry={surface}>
      <meshStandardMaterial
        side={DoubleSide}
        map={map}
        roughness={0.9}
        bumpMap={source}
        bumpScale={0.006}
      />
    </mesh>
  )
}
export default function Drape({ look }: { look: Look }) {
  const [turn, setTurn] = useState(0)
  return (
    <div className="drape">
      <div style={{ filter: filterFor[look.palette], height: '82%' }}>
        <Canvas frameloop="demand" camera={{ position: [0, 0, 6.3], fov: 42 }}>
          <ambientLight intensity={1.4} />
          <directionalLight position={[4, 6, 4]} intensity={2.7} />
          <Suspense fallback={null}>
            <Scarf l={look} turn={turn} />
          </Suspense>
        </Canvas>
      </div>
      <div className="row">
        <label>
          Rotate scarf
          <input
            type="range"
            min="-180"
            max="180"
            value={turn}
            onChange={(e) => setTurn(+e.target.value)}
          />
        </label>
        <button onClick={() => setTurn(0)}>Reset view</button>
      </div>
    </div>
  )
}
