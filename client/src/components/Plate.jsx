const A = '#C84B31';
const I = '#231F20';
const shapes = {
  wallet: <g transform="rotate(-8 100 100)"><path d="M43 72L150 64l10 12v68H43z" fill="#D8C7B8" stroke={I} strokeWidth="1.8" /><rect x="39" y="76" width="120" height="69" fill="#E9DED1" stroke={I} strokeWidth="2" /><path d="M46 82h106v57H46z" fill="none" stroke={I} strokeOpacity=".52" strokeDasharray="2 2" /><path d="M39 94h120" stroke={I} strokeWidth="1.5" /><rect x="126" y="103" width="35" height="19" fill={A} stroke={I} strokeWidth="1.3" /><circle cx="136" cy="112.5" r="2.4" fill="#FAF6F0" /></g>,
  keys: <g transform="rotate(-22 100 100)"><circle cx="63" cy="90" r="19" fill="none" stroke={I} strokeWidth="2" /><path d="M59 104l21 19 55 6 4-9-10-9-7 6-8-8-8 5-15-9-19-18z" fill="#D8C7B8" stroke={I} strokeWidth="1.5" /><path d="M74 76h27l57 9v10l-10 8-8-8-8 6-9-7H98l-15 11-14-10z" fill="#FAF6F0" stroke={I} strokeWidth="1.8" /><circle cx="84" cy="87" r="4" fill={A} /></g>,
  watch: <g transform="rotate(-13 100 100)"><path d="M82 66l4-34h28l4 34m-36 68 4 34h28l4-34" fill="#D8C7B8" stroke={I} strokeWidth="1.8" /><path d="M90 36v25m20-25v25M90 139v25m20-25v25" stroke={I} strokeOpacity=".4" strokeDasharray="2 2" /><circle cx="100" cy="100" r="39" fill="#FAF6F0" stroke={I} strokeWidth="2" /><circle cx="100" cy="100" r="34" fill="none" stroke={I} strokeOpacity=".35" /><path d="M100 73v5m27 22h-5m-22 27v-5m-27-22h5m22 0V81m0 19 15 9m25-13h5v8h-5" stroke={I} strokeWidth="1.5" fill="none" /><circle cx="100" cy="100" r="3" fill={A} /></g>,
  phone: <><rect x="68" y="42" width="64" height="116" fill="none" stroke={I} strokeWidth="2" /><path d="M90 52h20" stroke={I} strokeWidth="2" /><circle cx="100" cy="144" r="5" fill={A} /></>,
  bag: <><rect x="52" y="78" width="96" height="76" fill="none" stroke={I} strokeWidth="2" /><path d="M76 78c0-30 48-30 48 0" stroke={I} strokeWidth="2" fill="none" /><rect x="92" y="108" width="16" height="12" fill={A} /></>,
  umbrella: <><path d="M32 100c0-44 136-44 136 0z" fill="none" stroke={I} strokeWidth="2" /><path d="M100 100v52c0 12-18 12-18 0" stroke={I} strokeWidth="2" fill="none" /><circle cx="100" cy="64" r="4" fill={A} /></>,
  glasses: <><circle cx="68" cy="102" r="24" fill="none" stroke={I} strokeWidth="2" /><circle cx="132" cy="102" r="24" fill="none" stroke={I} strokeWidth="2" /><path d="M92 102h16M44 96l-14-8M156 96l14-8" stroke={A} strokeWidth="2" /></>,
  laptop: <><rect x="48" y="64" width="104" height="66" fill="none" stroke={I} strokeWidth="2" /><path d="M30 138h140" stroke={I} strokeWidth="2" /><circle cx="100" cy="97" r="5" fill={A} /></>,
  headphones: <><path d="M54 120V100a46 46 0 0192 0v20" fill="none" stroke={I} strokeWidth="2" /><rect x="44" y="114" width="20" height="34" fill={A} /><rect x="136" y="114" width="20" height="34" fill="none" stroke={I} strokeWidth="2" /></>,
  jewelry: <><circle cx="100" cy="108" r="30" fill="none" stroke={I} strokeWidth="2" /><path d="M88 70l12-16 12 16z" fill={A} /></>,
  clothing: <><path d="M70 50l-36 24 16 24 14-8v62h72V90l14 8 16-24-36-24c-6 14-34 14-40 0z" fill="none" stroke={I} strokeWidth="2" /><circle cx="100" cy="90" r="4" fill={A} /></>,
  documents: <><rect x="58" y="42" width="84" height="112" fill="none" stroke={I} strokeWidth="2" /><path d="M72 72h56M72 90h56M72 108h34" stroke={I} strokeWidth="2" /><rect x="72" y="128" width="20" height="12" fill={A} /></>,
};
/** Lightweight SVG "evidence plate" used when a report has no photograph. */
export default function Plate({ category = 'other', label, className = '' }) {
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={label || `Illustration of a ${category}`} className={`report-plate ${className}`}>
      <path d="M30 48h140M30 74h140M30 100h140M30 126h140M30 152h140M48 30v140M74 30v140M100 30v140M126 30v140M152 30v140" stroke={I} strokeOpacity=".12" strokeWidth=".5" />
      <path d="M21 39V21h18m122 0h18v18M21 161v18h18m122 0h18v-18" fill="none" stroke={I} strokeOpacity=".48" strokeWidth=".65" />
      <path d="M21 100h8m142 0h8M100 21v8m0 142v8" stroke={A} strokeWidth=".85" />
      <g>{shapes[category] || <><rect x="64" y="64" width="72" height="72" fill="#FAF6F0" stroke={I} strokeWidth="2" /><circle cx="100" cy="100" r="6" fill={A} /></>}</g>
    </svg>
  );
}
