import type { ElementType } from '../contracts'

export function Instrument({type}: { type: ElementType }) {
  const metal = 'url(#metal)'
  const glass = 'url(#glass)'
  const violet = type === 'singlePhoton'
  const color = violet ? '#b495ff' : '#ff616a'
  return <svg viewBox="0 0 64 54" width="54" height="46" aria-hidden>
    <ellipse cx="30" cy="47" rx="19" ry="4" fill="#060911" opacity=".55"/>
    <path d="M17 43h26v4Q30 53 17 47Z" fill="#536073"/>
    <ellipse cx="30" cy="43" rx="13" ry="4" fill={metal}/>
    <path d="M26 23h8v20q-4 3-8 0Z" fill={metal}/>
    {type==='laser'||violet ? <g>
      <path d="M6 20Q5 6 16 6l25 8-7 21-24-8q-4-1-4-7" fill="url(#case)"/>
      <path d="M25 9q-10 5-7 20l5 2q-3-15 7-20" fill={color}/>
      <ellipse cx="38" cy="25" rx="9" ry="11" transform="rotate(18 38 25)" fill="#131821" stroke="#798296" strokeWidth="2"/>
      <circle cx="39" cy="25" r="5" fill={color}/>
      <path d="M39 25l24 8" stroke={color} strokeWidth="4" strokeDasharray={violet?'2 6':undefined} strokeLinecap="round"/>
      <circle cx="39" cy="25" r="2" fill="white"/>
    </g> : type==='cubeSplitter' ? <g stroke="#95ebff" strokeLinejoin="round">
      <path d="M12 11 31 4 49 11 49 31 31 39 12 31Z" fill={glass}/>
      <path d="M12 11 31 19 49 11M31 19v20" fill="none"/>
      <path d="M12 11h37v20H12Z" fill="#387ee0" opacity=".5"/>
    </g> : type==='plateSplitter' ? <g>
      <path d="M15 5 46 15 46 40 15 30Z" fill={glass} stroke="#99fff3" strokeWidth="2"/>
      <path d="M18 27 32 12M26 32 42 15" stroke="white" opacity=".6" strokeWidth="2"/>
      <path d="M14 27 47 37v5L14 32Z" fill={metal}/>
    </g> : <g transform="rotate(-16 30 21)">
      <ellipse cx="34" cy="21" rx="16" ry="18" fill={metal}/>
      <ellipse cx="28" cy="21" rx="15" ry="18" fill="#222731" stroke="#93a1b5"/>
      <ellipse cx="28" cy="21" rx="12" ry="15" fill={type==='mirror'? 'url(#silver)':type==='phasePlate'?'#9068d9':'#101520'} stroke="#48556c"/>
      {type==='detector' ? <><circle cx="28" cy="21" r="8" stroke="#f8b057" fill="#713919"/><circle cx="28" cy="21" r="4" fill="#ffbf70"/></> :
      type==='phasePlate'? <path d="M18 21q5-17 10 0t10 0" fill="none" stroke="#f6dbff" strokeWidth="2"/> :
      <path d="M18 23 34 9M21 29 39 15" stroke="white" strokeWidth="2"/>}
    </g>}
  </svg>
}

export function Materials(){
  return <svg width="0" height="0" style={{position:'absolute'}} aria-hidden>
    <defs>
      {Object.entries({
        metal:['#4b5363','#e5eaf2','#8a97aa','#313948'],
        case:['#525e74','#8d99a8','#3a4253','#161a23'],
        glass:['#c9ffff','#65dfea','#2176b5','#16466e'],
        silver:['#97c7eb','#ffffff','#b0d7fa','#6586ad'],
      }).map(([id,colors])=><linearGradient key={id} id={id} x2={id==='case'?'.2':'1'} y2={id==='metal'?'0':'1'}>
        {colors.map((c,i)=><stop key={c} offset={i/3} stopColor={c}/>)}
      </linearGradient>)}
    </defs>
  </svg>
}
