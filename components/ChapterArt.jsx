'use client';
import {useId} from 'react';

// Original editorial vector illustrations, not photographs or provider portfolios.
export default function ChapterArt({index}){
 const id=useId();
 const palette=[
 ['#203c3b','#0e2425','#7bccc0','#d4e6d8'],
 ['#b0a18a','#534b41','#e4c9a0','#f1e4d0'],
 ['#9a7252','#30271f','#e6bd8d','#e0c5a3'],
 ['#a8a59a','#454941','#ded8c6','#6e8172'],
 ['#3d5154','#142327','#e2bd74','#c8d4cf'],
 ['#778b81','#263d38','#b9d1bc','#e0d5b9']
 ][index];
 const [a,b,c,d]=palette, g=id+'g',p=id+'p',s=id+'s',w=id+'w';
 const line={fill:'none',stroke:c,strokeWidth:1.6,strokeLinejoin:'round',strokeLinecap:'round'};
 return <svg viewBox="0 0 720 520" preserveAspectRatio="xMidYMid slice" role="presentation" aria-hidden="true">
  <defs>
   <linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop stopColor={a}/><stop offset="1" stopColor={b}/></linearGradient>
   <pattern id={p} width="34" height="34" patternUnits="userSpaceOnUse"><path d="M34 0H0V34" stroke={d} strokeOpacity=".13" fill="none"/></pattern>
   <linearGradient id={s} x1="0" y1="0" x2="0" y2="1"><stop stopColor={d}/><stop offset="1" stopColor={a}/></linearGradient>
   <pattern id={w} width="18" height="18" patternUnits="userSpaceOnUse"><path d="M3 0V18M12 0V18" stroke={b} strokeOpacity=".25"/></pattern>
  </defs>
  <path fill={'url(#'+g+')'} d="M0 0H720V520H0Z"/>
  <path fill={'url(#'+p+')'} d="M0 0H720V520H0Z"/>
  {index===0&&<>
    <g transform="translate(68 55) rotate(-7 285 200)" {...line}>
      <rect width="570" height="400" rx="5" fill={b} strokeOpacity=".8"/>
      <path d="M35 30H535V365H35z M35 170H535 M350 30V170 M210 170V365 M350 245H535 M350 170V245" strokeWidth="4"/>
      <path d="M64 58h240v83H64z M77 68h102v62H77z M187 68h102v62H187z M375 53h132v85H375z M60 197h120v126H60z M235 195h95v150H235z M375 267h127v75H375z" strokeOpacity=".8"/>
      <path d="M60 156h105M188 156h124M366 156h150 M46 350h150 M224 350h112 M365 350h156 M20 30V365 M35 382H535" strokeDasharray="4 5"/>
      <circle cx="440" cy="96" r="25"/><circle cx="280" cy="266" r="27"/>
      <path d="M101 170v35a35 35 0 0035-35M210 275h40a40 40 0 00-40-40"/>
    </g><g transform="translate(525 335) rotate(-35)"><rect width="152" height="13" rx="5" fill={d}/><path d="M152 0l23 6.5-23 6.5z" fill={c}/></g>
  </>}
  {index===1&&<>
    <path d="M0 425 720 365V520H0Z" fill={b}/>
    <path d="M120 415V85H620V345L480 380V185H265V403Z" fill={d} opacity=".64"/>
    <path d="M120 85 235 23H720L620 85Z" fill={c}/>
    <path d="M620 85 720 25V355L620 345Z" fill={a}/>
    <path d="M265 403V185H480V380Z" fill={b}/>
    <g fill={c} stroke={b} strokeWidth="1.5">{Array.from({length:8},(_,i)=><path key={i} d={'M'+(180+i*38)+' '+(438-i*27)+'h172v20l-66 30h-106Z'} />)}</g>
    <g {...line} stroke={d} strokeOpacity=".9"><path d="M102 90V430M90 90H125M90 430H125M140 65H590M140 52V77M590 52V77"/><path d="M330 98V181M410 98V181M490 98V181" strokeDasharray="5 7"/></g>
  </>}
  {index===2&&<>
    <path d="M0 420 720 355V520H0Z" fill={b}/>
    <rect x="62" y="56" width="596" height="348" rx="5" fill={c}/>
    {[0,1,2,3].map(i=><g key={i} transform={'translate('+(76+i*144)+' 70)'}><rect width="138" height="318" rx="3" fill={'url(#'+s+')'} stroke={b} strokeWidth="2"/><rect width="138" height="318" fill={'url(#'+w+')'}/><rect x={i%2===0?118:12} y="132" width="5" height="50" rx="2" fill={b}/></g>)}
    <path d="M62 404H658V418H62Z" fill={b}/><path d="M42 56H679V42H42Z" fill={d}/>
    <g transform="translate(280 340)"><ellipse cx="115" cy="104" rx="135" ry="21" fill={b} opacity=".6"/><path d="M5 35Q0 8 35 8H195Q230 8 225 35V83H5Z" fill={d}/><path d="M15 48H215V82H15Z" fill={c}/><path d="M20 80V106M210 80V106" stroke={b} strokeWidth="7"/></g>
  </>}
  {index===3&&<>
    <g transform="translate(46 90) rotate(-12 170 160)"><rect x="0" y="0" width="290" height="326" rx="5" fill={d}/><g stroke={a} strokeWidth="3" opacity=".7" fill="none"><path d="M-5 30Q80 130 155 80T295 130M-10 180Q70 110 170 195T310 230M-10 255Q65 290 200 230L300 310"/></g></g>
    <g transform="translate(280 38) rotate(9 145 200)"><rect width="275" height="355" rx="5" fill="#84654d"/>{Array.from({length:15},(_,i)=><path key={i} d={'M'+(i*19)+' 0Q'+(i*19+12)+' 140 '+(i*19)+' 355'} stroke={b} strokeOpacity=".5" strokeWidth="2" fill="none"/>)}</g>
    <g transform="translate(412 210) rotate(15 105 110)"><rect width="210" height="232" rx="5" fill={a}/><rect x="11" y="11" width="188" height="210" rx="2" fill={'url(#'+p+')'}/><path d="M0 0H210V232H0Z" stroke={d} strokeOpacity=".7" fill="none"/></g>
    <circle cx="172" cy="391" r="68" fill={b} stroke={c} strokeWidth="5"/><circle cx="172" cy="391" r="49" fill={c}/><circle cx="172" cy="391" r="31" fill={a}/>
  </>}
  {index===4&&<>
    <g transform="translate(85 95) rotate(-9 270 170)">
      <ellipse cx="265" cy="320" rx="250" ry="25" fill={b} opacity=".6"/>
      <path d="M20 45Q20 20 48 20H360Q395 20 405 55V123Q395 143 360 143H260L236 179H155L130 145H48Q20 145 20 115Z" fill={c} stroke={b} strokeWidth="4"/>
      <path d="M150 137H263L235 272Q235 291 210 291H157Q135 291 140 270Z" fill={b} stroke={d} strokeWidth="2"/>
      <path d="M132 283H252V330H106V305Z" fill={c} stroke={b} strokeWidth="4"/>
      <rect x="376" y="60" width="74" height="55" rx="7" fill={b}/><path d="M450 76H535L561 87 535 99H450Z" fill={d}/>
      <path d="M63 46H143M63 62H143M63 78H143M63 94H143" stroke={b} strokeWidth="6" strokeLinecap="round"/>
      <circle cx="303" cy="81" r="29" fill={b}/><circle cx="303" cy="81" r="14" fill={d}/>
    </g>
  </>}
  {index===5&&<>
    <path d="M0 425 720 365V520H0Z" fill={b}/>
    <g transform="translate(35 135)">
      <path d="M15 0H430V247H15Z" fill={d}/><path d="M430 60H540L620 155V247H430Z" fill={c}/>
      <path d="M458 80H526L585 151H458Z" fill={b}/><path d="M37 32H408V198H37Z" fill={a} stroke={b} strokeWidth="3"/>
      <path d="M37 198H408M160 32V198M284 32V198" stroke={b} strokeWidth="2"/>
      <path d="M0 247H635V267H0Z" fill={b}/>{[124,510].map(x=><g key={x}><circle cx={x} cy="259" r="47" fill={b} stroke={a} strokeWidth="4"/><circle cx={x} cy="259" r="22" fill={d}/></g>)}
      <path d="M596 208h25v18h-25Z" fill={d}/>
    </g><g {...line} stroke={d} opacity=".65"><path d="M35 77H410M85 97H350M180 57H470" strokeDasharray="10 13"/></g>
  </>}
  <rect x="20" y="20" width="680" height="480" rx="6" fill="none" stroke={d} strokeOpacity=".25"/>
 </svg>;
}
