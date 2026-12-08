export interface PresetArtInfo {
  id: string;
  title: string;
  subtitle: string;
}

export const PUZZLE_ART_PRESETS: PresetArtInfo[] = [
  { id: 'fuji-dawn', title: 'Phú Sĩ Bình Minh', subtitle: 'Núi Phú Sĩ & cổng Torii ven hồ' },
  { id: 'kyoto-pagoda', title: 'Phố Cổ Kyoto', subtitle: 'Chùa năm tầng & ánh đèn lồng chiều' },
  { id: 'sakura-river', title: 'Đường Hoa Anh Đào', subtitle: 'Cầu gỗ & kênh đào mùa xuân' },
  { id: 'coastal-train', title: 'Chuyến Tàu Mùa Hè', subtitle: 'Tàu ven biển Kamakura & mây trời' },
];

export function PresetArtwork({
  presetId,
  className = 'h-full w-full',
}: {
  presetId: string | null;
  className?: string;
}) {
  const id = presetId || 'fuji-dawn';

  if (id === 'kyoto-pagoda') {
    return (
      <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" className={className} aria-label="Phố Cổ Kyoto">
        <defs>
          <linearGradient id="kyotoSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1b2a4a" />
            <stop offset="52%" stopColor="#3c4f76" />
            <stop offset="85%" stopColor="#c47d64" />
            <stop offset="100%" stopColor="#e8b384" />
          </linearGradient>
          <radialGradient id="lanternGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffe599" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#ffe599" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="600" fill="url(#kyotoSky)" />
        {/* Crescent moon & stars */}
        <circle cx="150" cy="115" r="28" fill="#fdf3d0" />
        <circle cx="162" cy="108" r="24" fill="#1e2f50" />
        <circle cx="290" cy="80" r="2" fill="#fff8dc" opacity="0.8" />
        <circle cx="420" cy="64" r="1.8" fill="#fff8dc" opacity="0.7" />
        <circle cx="640" cy="95" r="2.2" fill="#fff8dc" opacity="0.8" />
        <circle cx="705" cy="145" r="1.5" fill="#fff8dc" opacity="0.6" />
        {/* Distant hills */}
        <path d="M0 430 Q180 350 380 400 T800 385 L800 600 L0 600 Z" fill="#29354d" />
        <path d="M0 470 Q240 415 510 455 T800 440 L800 600 L0 600 Z" fill="#1d2638" />
        {/* Five-story pagoda */}
        <g fill="#141a26">
          <rect x="466" y="132" width="4" height="58" />
          <polygon points="468,175 415,212 521,212" />
          <rect x="436" y="212" width="64" height="30" />
          <polygon points="468,225 402,262 534,262" />
          <rect x="428" y="262" width="80" height="32" />
          <polygon points="468,274 390,314 546,314" />
          <rect x="420" y="314" width="96" height="34" />
          <polygon points="468,328 378,370 558,370" />
          <rect x="412" y="370" width="112" height="38" />
          <polygon points="468,384 364,432 572,432" />
          <rect x="404" y="432" width="128" height="90" />
        </g>
        {/* Warm pagoda windows */}
        <g fill="#f6c76b" opacity="0.85">
          <rect x="461" y="220" width="14" height="14" rx="2" />
          <rect x="459" y="270" width="18" height="16" rx="2" />
          <rect x="457" y="324" width="22" height="16" rx="2" />
          <rect x="455" y="382" width="26" height="18" rx="2" />
        </g>
        {/* Traditional street houses left & right */}
        <path d="M0 455 L260 470 L260 600 L0 600 Z" fill="#121722" />
        <polygon points="0,455 275,470 250,440 0,425" fill="#1c2333" />
        <path d="M580 480 L800 455 L800 600 L580 600 Z" fill="#121722" />
        <polygon points="565,480 800,455 800,428 590,450" fill="#1c2333" />
        {/* Glowing stone street & lanterns */}
        <polygon points="240,600 390,485 515,485 620,600" fill="#232c3e" />
        <circle cx="242" cy="492" r="34" fill="url(#lanternGlow)" />
        <rect x="235" y="482" width="14" height="20" rx="5" fill="#f7b249" />
        <circle cx="592" cy="500" r="34" fill="url(#lanternGlow)" />
        <rect x="585" y="490" width="14" height="20" rx="5" fill="#f7b249" />
        <circle cx="145" cy="515" r="42" fill="url(#lanternGlow)" />
        <rect x="136" y="502" width="18" height="26" rx="6" fill="#ffca69" />
      </svg>
    );
  }

  if (id === 'sakura-river') {
    return (
      <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" className={className} aria-label="Đường Hoa Anh Đào">
        <defs>
          <linearGradient id="springSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d9edf6" />
            <stop offset="55%" stopColor="#f5eef3" />
            <stop offset="100%" stopColor="#fde6ea" />
          </linearGradient>
          <linearGradient id="canalWater" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#467c95" />
            <stop offset="55%" stopColor="#2c5d75" />
            <stop offset="100%" stopColor="#1b4357" />
          </linearGradient>
        </defs>
        <rect width="800" height="600" fill="url(#springSky)" />
        {/* Soft spring sun */}
        <circle cx="570" cy="145" r="56" fill="#fff7ec" opacity="0.92" />
        {/* Distant hills */}
        <path d="M0 340 Q210 275 430 325 T800 305 L800 410 L0 410 Z" fill="#9eb9c9" />
        {/* River canal */}
        <rect x="0" y="370" width="800" height="230" fill="url(#canalWater)" />
        {/* Water reflection streaks */}
        <g fill="#f8d8e1" opacity="0.35">
          <rect x="120" y="420" width="140" height="4" rx="2" />
          <rect x="330" y="455" width="190" height="5" rx="2" />
          <rect x="520" y="505" width="160" height="4" rx="2" />
          <rect x="210" y="535" width="220" height="5" rx="2" />
        </g>
        {/* Stone embankments */}
        <polygon points="0,355 280,385 170,600 0,600" fill="#5b6670" />
        <polygon points="800,350 530,385 650,600 800,600" fill="#525d66" />
        {/* Arched red wooden bridge */}
        <path d="M235 405 Q400 330 565 405 L565 430 Q400 356 235 430 Z" fill="#b84240" />
        <path d="M250 385 Q400 315 550 385" fill="none" stroke="#9e3332" strokeWidth="7" />
        <line x1="310" y1="364" x2="310" y2="395" stroke="#9e3332" strokeWidth="5" />
        <line x1="400" y1="348" x2="400" y2="378" stroke="#9e3332" strokeWidth="5" />
        <line x1="490" y1="364" x2="490" y2="395" stroke="#9e3332" strokeWidth="5" />
        {/* Sakura trunks & lush pink canopy */}
        <path d="M60 440 Q95 310 155 215" fill="none" stroke="#4d3839" strokeWidth="18" strokeLinecap="round" />
        <path d="M745 435 Q690 295 620 205" fill="none" stroke="#4d3839" strokeWidth="18" strokeLinecap="round" />
        <g fill="#f3a8bc">
          <circle cx="95" cy="170" r="88" />
          <circle cx="195" cy="145" r="76" />
          <circle cx="285" cy="175" r="62" />
          <circle cx="695" cy="160" r="90" />
          <circle cx="595" cy="140" r="72" />
        </g>
        <g fill="#fad0dc">
          <circle cx="140" cy="140" r="64" />
          <circle cx="245" cy="148" r="50" />
          <circle cx="645" cy="130" r="62" />
          <circle cx="740" cy="185" r="56" />
        </g>
        {/* Drifting petals */}
        <g fill="#fde3eb">
          <ellipse cx="360" cy="245" rx="7" ry="4" transform="rotate(-22 360 245)" />
          <ellipse cx="455" cy="210" rx="6" ry="3.5" transform="rotate(18 455 210)" />
          <ellipse cx="415" cy="290" rx="6" ry="3.5" transform="rotate(-12 415 290)" />
          <ellipse cx="320" cy="468" rx="8" ry="3.5" />
          <ellipse cx="470" cy="515" rx="7" ry="3" />
          <ellipse cx="535" cy="442" rx="7" ry="3" />
        </g>
      </svg>
    );
  }

  if (id === 'coastal-train') {
    return (
      <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" className={className} aria-label="Chuyến Tàu Mùa Hè">
        <defs>
          <linearGradient id="summerSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1b6c80" />
            <stop offset="52%" stopColor="#5aa4b8" />
            <stop offset="100%" stopColor="#d7eef2" />
          </linearGradient>
          <linearGradient id="oceanBlue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#185b74" />
            <stop offset="55%" stopColor="#267b96" />
            <stop offset="100%" stopColor="#4da3b8" />
          </linearGradient>
        </defs>
        <rect width="800" height="600" fill="url(#summerSky)" />
        {/* Towering summer cumulus clouds */}
        <g fill="#ffffff" opacity="0.94">
          <circle cx="560" cy="245" r="65" />
          <circle cx="630" cy="215" r="82" />
          <circle cx="715" cy="250" r="70" />
          <circle cx="495" cy="275" r="52" />
          <circle cx="170" cy="235" r="46" />
          <circle cx="225" cy="222" r="58" />
          <circle cx="285" cy="248" r="42" />
        </g>
        {/* Distant Enoshima island */}
        <path d="M90 355 Q150 315 230 355 Z" fill="#467d92" />
        {/* Sparkling Pacific ocean */}
        <rect x="0" y="352" width="800" height="128" fill="url(#oceanBlue)" />
        <g fill="#ffffff" opacity="0.5">
          <rect x="140" y="376" width="85" height="3" rx="1.5" />
          <rect x="360" y="392" width="120" height="3" rx="1.5" />
          <rect x="570" y="372" width="95" height="3" rx="1.5" />
          <rect x="240" y="422" width="140" height="3.5" rx="1.5" />
          <rect x="490" y="438" width="110" height="3" rx="1.5" />
        </g>
        {/* Coastal road & sea wall */}
        <rect x="0" y="468" width="800" height="132" fill="#2c353d" />
        <rect x="0" y="460" width="800" height="14" fill="#d9dfe4" />
        {/* Classic green-cream Enoden train */}
        <g>
          <rect x="150" y="388" width="490" height="82" rx="12" fill="#23644c" />
          <rect x="150" y="422" width="490" height="22" fill="#f3dfa2" />
          <g fill="#dff1f6">
            <rect x="176" y="400" width="52" height="28" rx="4" />
            <rect x="244" y="400" width="52" height="28" rx="4" />
            <rect x="312" y="400" width="52" height="28" rx="4" />
            <rect x="394" y="400" width="52" height="28" rx="4" />
            <rect x="462" y="400" width="52" height="28" rx="4" />
            <rect x="530" y="400" width="52" height="28" rx="4" />
          </g>
          {/* Overhead power wire */}
          <line x1="0" y1="342" x2="800" y2="342" stroke="#1d2830" strokeWidth="2" />
          <line x1="368" y1="388" x2="386" y2="342" stroke="#1d2830" strokeWidth="3" />
          <line x1="404" y1="388" x2="386" y2="342" stroke="#1d2830" strokeWidth="3" />
        </g>
        {/* Yellow/black railway crossing bar foreground */}
        <rect x="655" y="290" width="12" height="275" fill="#1f252b" />
        <rect x="647" y="314" width="28" height="28" rx="4" fill="#e6b83c" />
        <circle cx="655" cy="328" r="4.5" fill="#c4242a" />
        <circle cx="667" cy="328" r="4.5" fill="#c4242a" />
        <rect x="465" y="514" width="205" height="10" rx="3" fill="#e6b83c" />
        <rect x="500" y="514" width="24" height="10" fill="#1f252b" />
        <rect x="556" y="514" width="24" height="10" fill="#1f252b" />
        <rect x="612" y="514" width="24" height="10" fill="#1f252b" />
      </svg>
    );
  }

  // Default: fuji-dawn (Phú Sĩ Bình Minh — Aizome teal + soft dawn woodblock print)
  return (
    <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" className={className} aria-label="Phú Sĩ Bình Minh">
      <defs>
        <linearGradient id="fujiSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#164e63" />
          <stop offset="46%" stopColor="#2a7b8f" />
          <stop offset="78%" stopColor="#d9c6b6" />
          <stop offset="100%" stopColor="#f3d4b8" />
        </linearGradient>
        <linearGradient id="fujiLake" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#215e73" />
          <stop offset="100%" stopColor="#123645" />
        </linearGradient>
      </defs>
      <rect width="800" height="600" fill="url(#fujiSky)" />
      {/* Dawn Sun */}
      <circle cx="565" cy="185" r="56" fill="#e05a47" opacity="0.92" />
      {/* Morning clouds */}
      <g fill="#f8efe6" opacity="0.45">
        <rect x="85" y="135" width="180" height="14" rx="7" />
        <rect x="125" y="156" width="120" height="10" rx="5" />
        <rect x="520" y="122" width="190" height="12" rx="6" />
      </g>
      {/* Mount Fuji silhouette */}
      <path d="M95 415 Q265 340 355 182 L445 182 Q535 340 705 415 Z" fill="#1c3f52" />
      {/* Snow cap */}
      <path
        d="M355 182 L445 182 L488 262 L456 244 L434 272 L404 246 L378 274 L350 246 L312 262 Z"
        fill="#f7fafc"
      />
      {/* Morning mist band */}
      <rect x="0" y="384" width="800" height="36" fill="#eef5f7" opacity="0.42" />
      {/* Calm Lake */}
      <rect x="0" y="408" width="800" height="192" fill="url(#fujiLake)" />
      {/* Inverted Fuji reflection */}
      <path d="M225 412 L575 412 L435 555 L365 555 Z" fill="#164255" opacity="0.55" />
      <g fill="#f4d8bf" opacity="0.35">
        <rect x="505" y="445" width="120" height="4" rx="2" />
        <rect x="525" y="468" width="82" height="3.5" rx="2" />
        <rect x="275" y="495" width="170" height="3" rx="1.5" />
        <rect x="330" y="535" width="130" height="3" rx="1.5" />
      </g>
      {/* Vermilion Torii gate on the left water edge */}
      <g fill="#b8382c">
        <path d="M128 364 Q212 378 296 364 L292 378 Q212 390 132 378 Z" />
        <rect x="148" y="396" width="128" height="10" rx="2" />
        <rect x="166" y="378" width="12" height="132" />
        <rect x="246" y="378" width="12" height="132" />
        <rect x="206" y="378" width="12" height="24" />
      </g>
      {/* Pine shore silhouette foreground */}
      <path d="M0 532 Q110 510 215 548 L215 600 L0 600 Z" fill="#0e2631" />
      <path d="M580 545 Q700 500 800 525 L800 600 L580 600 Z" fill="#0e2631" />
    </svg>
  );
}
