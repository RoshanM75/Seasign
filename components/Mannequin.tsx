'use client'
import { useId } from 'react'
import { preview, type Look } from '@/lib/model'

export const filterFor = {
  Original: 'none',
  Sunset: 'hue-rotate(65deg)',
  Ocean: 'hue-rotate(185deg)',
  Mono: 'grayscale(1)',
}

// Layered fashion plates in a shared 400 × 540 frame. Each panel samples the
// same cloth coordinates, with its own grain direction and fold lighting.
export function Mannequin({ look: l }: { look: Look }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const fill = (s: string) => 'url(#' + id + s + ')'
  const side = l.view === 'Side',
    back = l.view === 'Back',
    scarf = l.garment === 'Scarf',
    long = ['Dress', 'Kebaya'].includes(l.garment)
  const width = side ? 0.67 : l.body === 'Full' ? 1.16 : l.body === 'Lean' ? 0.88 : 1
  const size = (460 * l.scale) / 100
  const pitch = l.repeat ? size / 2 : size * 4
  const tile = l.repeat ? pitch : size
  const shirt = side
    ? 'M166 137Q127 144 117 198L106 366Q197 383 303 362L275 269Q309 227 265 169L235 134Z'
    : 'M164 132L100 158Q76 168 73 206L47 344L102 354L122 239L114 347Q200 364 286 347L278 239L298 354L353 344L327 206Q324 168 300 158L236 132Z'
  const blouse =
    'M164 132L117 150Q70 142 62 223L53 290Q46 338 62 346L94 346L122 223L133 279L106 328Q200 373 294 328L267 279L278 223L306 346L338 346Q354 338 347 290L338 223Q330 142 283 150L236 132Q200 187 164 132Z'
  const torso =
    l.garment === 'Blouse' && !side
      ? blouse
      : long
        ? side
          ? 'M161 139Q111 150 125 241L77 547H340L266 266Q310 222 263 165L235 133Z'
          : 'M163 134L100 158Q76 168 73 206L47 344L102 354L122 229L123 273L56 547H344L277 273L278 229L298 354L353 344L327 206Q324 168 300 158L237 134Z'
        : shirt
  function panel(path: string, grain = 'cloth', shade = 'light', edge?: string) {
    const mask = 'cut' + path.replace(/[^0-9]/g, '').slice(0, 18)
    return (
      <g>
        <clipPath id={id + mask}>
          <path d={path} />
        </clipPath>
        <path d={path} fill="#f5eee3" />
        <path d={path} fill={fill(grain)} filter={fill('fold')} clipPath={fill(mask)} />
        <path d={path} fill={fill(shade)} stroke="#30221a55" strokeWidth="1.1" />
        {edge && (
          <>
            <path d={edge} stroke={fill('trim')} strokeWidth="6" fill="none" />
            <path d={edge} stroke="#fff9" strokeDasharray="2 2" fill="none" />
          </>
        )}
      </g>
    )
  }
  return (
    <svg
      className="plate"
      viewBox="0 0 400 540"
      role="img"
      aria-label={l.view + ' view of ' + l.garment + ' · visual estimate'}
    >
      <defs>
        {['cloth', 'turn', 'wrap'].map((name, i) => (
          <pattern
            key={name}
            id={id + name}
            patternUnits="userSpaceOnUse"
            width={pitch}
            height={pitch}
            patternTransform={`translate(${200 + l.x} ${270 + l.y}) rotate(${l.angle + [0, 14, 84][i]}) skewX(${[0, -6, 8][i]}) translate(${-tile / 2} ${-tile / 2})`}
          >
            <image
              href={preview(l.work)}
              preserveAspectRatio="xMidYMid slice"
              width={tile}
              height={tile}
              style={{ filter: filterFor[l.palette] }}
            />
          </pattern>
        ))}
        <pattern id={id + 'trim'} width="50" height="3" patternUnits="userSpaceOnUse">
          <image
            href={preview(l.work)}
            width="100"
            height="100"
            style={{ filter: filterFor[l.palette] }}
          />
        </pattern>
        <filter id={id + 'fold'} x="0%" y="0%" width="100%" height="100%">
          <feTurbulence baseFrequency=".026 .005" numOctaves="2" seed="5" result="noise" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="4"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
        <linearGradient id={id + 'skin'}>
          <stop stopColor="#ad6749" />
          <stop offset=".43" stopColor="#d58e67" />
          <stop offset="1" stopColor="#975438" />
        </linearGradient>
        <linearGradient id={id + 'light'}>
          <stop stopColor="#150f09" stopOpacity=".34" />
          <stop offset=".24" stopColor="white" stopOpacity=".14" />
          <stop offset=".31" stopOpacity=".14" />
          <stop offset=".49" stopColor="white" stopOpacity=".13" />
          <stop offset=".72" stopOpacity=".21" />
          <stop offset=".87" stopColor="white" stopOpacity=".09" />
          <stop offset="1" stopOpacity=".33" />
        </linearGradient>
        <linearGradient id={id + 'crease'} x1="0" x2=".18" y1="0" y2="1">
          <stop stopOpacity=".55" />
          <stop offset=".3" stopOpacity=".01" />
          <stop offset=".55" stopOpacity=".3" />
          <stop offset=".75" stopColor="#fff" stopOpacity=".13" />
          <stop offset="1" stopOpacity=".5" />
        </linearGradient>
      </defs>
      {l.view === 'Flat' ? (
        panel('M109 44H291V496H109Z', 'cloth', 'light', 'M112 44V493H288V44H112Z')
      ) : (
        <>
          <g transform={`translate(200 0) scale(${width} 1) translate(-200 0)`}>
            <path fill="#42382c" d="M118 310H282L308 540H209L200 401L191 540H92Z" />
            {!side && (
              <path
                fill={fill('skin')}
                d="M60 321L47 447Q53 478 64 472L93 322M340 321L353 447Q347 478 336 472L307 322"
              />
            )}
            <path fill={fill('skin')} d="M177 88L171 144L146 166L200 226L254 166L229 144L223 88Z" />
            <path d="M177 95L177 119L210 134L223 94Z" opacity=".2" />
            {scarf ? (
              <>
                <path d={shirt} fill="#fff9ed" />
                <path d={shirt} fill={fill('light')} />
              </>
            ) : (
              panel(torso)
            )}
            {!scarf && !back && !side && (
              <g fill="none" stroke="#fff9">
                <path
                  d={
                    l.garment === 'Kebaya'
                      ? 'M164 132L215 209L204 548M236 132L197 179'
                      : 'M164 132Q200 204 236 132M200 167V350'
                  }
                />
                {[202, 233, 264, 295, 326].map((y) => (
                  <circle key={y} cx="200" cy={y} r="2.5" fill="#fff8" />
                ))}
              </g>
            )}
            {scarf &&
              back &&
              panel(
                'M119 150Q200 112 281 150L261 216Q210 251 131 215Z',
                'wrap',
                'crease',
                'M123 150L134 213Q210 248 258 214L278 150',
              )}
            {scarf && !back && (
              <>
                <path d="M147 155L114 370L209 405L252 167Z" opacity=".22" />
                {panel(
                  'M150 137Q125 239 102 363L181 391Q191 299 218 156Z',
                  'turn',
                  'light',
                  'M150 142Q125 239 105 361L178 387',
                )}
                {panel(
                  'M204 138Q170 252 201 446L282 419Q240 237 249 145Z',
                  'cloth',
                  'light',
                  'M246 150Q237 237 278 417L204 442',
                )}
                {panel(
                  'M151 121Q134 125 121 166Q144 204 212 207Q261 190 271 143L240 119Q202 162 151 121Z',
                  'wrap',
                  'crease',
                  'M124 166Q144 201 212 204Q261 187 268 143',
                )}
                {panel(
                  'M145 119Q173 146 250 118Q232 170 147 178L133 150Z',
                  'turn',
                  'crease',
                  'M147 175Q230 167 248 119',
                )}
              </>
            )}
            {side && (
              <>
                {!scarf ? (
                  panel('M149 166Q190 141 212 176L232 344L163 350L135 217Z', 'turn')
                ) : (
                  <path d="M149 166Q190 141 212 176L232 344L163 350L135 217Z" fill="#ede5d7" />
                )}
                <path d="M169 348L184 445Q207 493 210 459L223 346Z" fill={fill('skin')} />
              </>
            )}
          </g>
          <g transform={side ? 'translate(4 0)' : ''}>
            <ellipse fill="#241f1e" cx={side ? 190 : 200} cy="65" rx="45" ry="52" />
            <circle fill="#241f1e" cx={side ? 144 : 200} cy={side ? 79 : 38} r="24" />
            {!back && (
              <>
                <path
                  fill={fill('skin')}
                  d={
                    side
                      ? 'M179 56L227 47L237 79L246 90L237 94Q233 128 216 120L183 100Z'
                      : 'M164 61Q196 58 216 36L236 65Q235 112 200 125Q165 112 164 61Z'
                  }
                />
                <path
                  fill="none"
                  stroke="#582e24"
                  strokeWidth="2"
                  strokeLinecap="round"
                  d={
                    side
                      ? 'M222 73L231 72M228 101L235 100'
                      : 'M174 74Q181 71 190 74M210 74Q219 71 226 74M200 78L196 92L201 93M192 104Q200 107 208 104'
                  }
                />
                <circle cx={side ? 181 : 164} cy="87" r="5" fill="#e5bb71" />
              </>
            )}
          </g>
        </>
      )}
    </svg>
  )
}
