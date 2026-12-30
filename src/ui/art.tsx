import { memo } from 'react'

/** Local, static vector contours. No animation loop, shaders, or background repaint. */
export const LightWave=memo(function LightWave(){
  return <svg aria-hidden="true" className="light-wave" viewBox="0 0 400 195" preserveAspectRatio="none" fill="none">
    <defs>
      <linearGradient id="wave-edge" x1="0" y1="160" x2="399" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset=".29" stopColor="#8399ff" stopOpacity="0"/><stop offset=".55" stopColor="#a5acff"/>
        <stop offset=".73" stopColor="#e2caff"/><stop offset=".84" stopColor="#fff"/><stop offset="1" stopColor="#77fff2"/>
      </linearGradient>
      <linearGradient id="wave-fill" x1="270" y1="17" x2="299" y2="137" gradientUnits="userSpaceOnUse">
        <stop stopColor="#8afaff" stopOpacity=".86"/><stop offset=".42" stopColor="#9b9dff" stopOpacity=".4"/>
        <stop offset=".85" stopColor="#af86ff" stopOpacity="0"/>
      </linearGradient>
      <linearGradient id="wave-under" x1="222" y1="147" x2="398" y2="52" gradientUnits="userSpaceOnUse">
        <stop stopColor="#7f84ff" stopOpacity="0"/><stop offset=".48" stopColor="#e4aaff"/>
        <stop offset="1" stopColor="#6ddafa"/>
      </linearGradient>
      <radialGradient id="wave-glow">
        <stop stopColor="#dbd1ff" stopOpacity=".38"/><stop offset="1" stopColor="#b8aaff" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id="wave-ribbon" x1="200" y1="100" x2="404" y2="66" gradientUnits="userSpaceOnUse">
        <stop stopColor="#adbaff" stopOpacity="0"/><stop offset=".4" stopColor="#d0b2ff" stopOpacity=".17"/>
        <stop offset=".71" stopColor="#d8f4ff" stopOpacity=".35"/><stop offset="1" stopColor="#6cf7ff" stopOpacity=".15"/>
      </linearGradient>
    </defs>
    <path d="M -18 180 C 211 35 229 178 343 69 S 400 12 490 5 L 440 239 L -18 232 Z" fill="url(#wave-fill)"/>
    <ellipse cx="328" cy="80" rx="73" ry="23" transform="rotate(-31 328 80)" fill="url(#wave-glow)"/>
    <path d="M173 105 C262 164 300 43 359 86 Q392 110 421 93 Q397 133 349 89 C301 49 254 162 173 105Z"
      fill="url(#wave-ribbon)"/>
    {Array.from({length:22},(_,i)=><path key={i}
      d={`M 12 ${156+i*.95} C 212 ${37+i*1.3} ${242-i*1.5} ${179-i*.95} 343 ${69+i*2} S 415 ${6+i*3.1} 476 7`}
      stroke="url(#wave-edge)" strokeWidth={i===0?1.7:.68} opacity={i===0?.93:.64-i*.025}/>)}
    {Array.from({length:15},(_,i)=><path key={i}
      d={`M 95 100 C 231 ${173+i*1.4} 260 ${36+i*1.4} 333 ${80+i*.68} S 408 ${126-i*2.6} 467 41`}
      stroke="url(#wave-under)" strokeWidth={i===0?1.15:.65} opacity={.65-i*.039}/>)}
    <g fill="white" transform="translate(-20 3)">
      <path d="M301 42Q302 49 308 50Q302 51 301 58Q300 51 294 50Q300 49 301 42Z" opacity=".92"/>
      <path d="M327 26Q327 30 331 30Q327 31 327 35Q326 31 323 30Q326 30 327 26Z" opacity=".65"/>
      <circle cx="266" cy="65" r="1.2"/><circle cx="335" cy="62" r="1"/><circle cx="278" cy="36" r=".8"/>
    </g>
  </svg>
})

export function EmptyReceipt(){
  return <svg width="96" height="74" viewBox="0 0 96 74" fill="none" aria-hidden="true">
    <rect x="9" y="14" width="46" height="50" rx="10" transform="rotate(-10 9 14)" fill="var(--accent)" opacity=".13"/>
    <g transform="rotate(9 56 41)">
      <path d="M33 17Q33 9 41 9H67Q75 9 75 17V63L68 58L61 63L54 58L47 63L40 58L33 63Z" fill="var(--surface-hi)" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round"/>
      <path d="M43 24L48 30L53 24M43 30H53M43 34H53M48 30V38M44 46H62" stroke="var(--accent)" strokeWidth="2.3" strokeLinecap="round"/>
    </g>
    <circle cx="72" cy="51" r="12" fill="var(--mint)"/><path d="M67 51L71 55L77 48" stroke="var(--surface)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M18 29V39M13 34H23M84 12V18M81 15H87" stroke="var(--accent)" strokeWidth="2.3" strokeLinecap="round"/>
  </svg>
}

export const Planet=memo(function Planet(){
  return <svg className="planet" viewBox="0 0 170 148" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="orb" fx=".38" fy=".1" cx=".4" cy=".25" r=".8">
        <stop stopColor="#fff"/><stop offset=".23" stopColor="#9cffe7"/><stop offset=".64" stopColor="#44cbbe"/><stop offset="1" stopColor="#3989bc"/>
      </radialGradient>
      <linearGradient id="orbit" x1="0" x2=".86" y1="1" y2="0"><stop stopColor="#67efca" stopOpacity=".1"/><stop offset=".43" stopColor="#b2fff1"/><stop offset="1" stopColor="#6fdbff"/></linearGradient>
    </defs>
    <circle cx="85" cy="72" r="55" stroke="#6affdd" strokeOpacity=".16" strokeDasharray="2 6"/>
    <ellipse cx="85" cy="76" rx="76" ry="19" stroke="url(#orbit)" strokeWidth="1.5" transform="rotate(-30 85 76)"/>
    <circle cx="85" cy="72" r="40" fill="url(#orb)"/>
    <path d="M19 114C38 141 177 37 151 38C152 53 38 120 19 114Z" fill="url(#orbit)" stroke="url(#orbit)" strokeWidth="2" strokeLinejoin="round"/>
    <path d="M41 12Q42 24 53 25Q42 26 41 38Q40 26 29 25Q40 24 41 12M137 88Q138 95 145 96Q138 97 137 104Q136 97 129 96Q136 95 137 88" fill="#d4fffa"/>
    <circle cx="131" cy="29" r="4.2" fill="url(#orb)"/><circle cx="73" cy="130" r="2" fill="#9eeddc"/>
  </svg>
})
