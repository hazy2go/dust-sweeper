/**
 * The mark: a teller's rubber date stamp. Ring text "JUST SWEEP IT" around a
 * bar that reads SWEPT, with the date set below. Inked through an SVG
 * displacement filter so edges break the way rubber on paper does.
 */
export function Stamp({
  size = 120,
  date = 'DEC 08 2026',
  word = 'SWEPT',
  inked = true,
  className,
  title = 'Just Sweep It',
}: {
  size?: number;
  date?: string;
  word?: string;
  inked?: boolean;
  className?: string;
  title?: string;
}) {
  const id = `stamp-${word.toLowerCase()}-${size}`;
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <path id={`${id}-ring`} d="M100,100 m-72,0 a72,72 0 1,1 144,0 a72,72 0 1,1 -144,0" />
        {inked && (
          <filter id={`${id}-ink`} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="d" />
            <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="1" seed="3" result="blot" />
            <feColorMatrix in="blot" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.7" result="mask" />
            <feComposite in="d" in2="mask" operator="in" />
          </filter>
        )}
      </defs>
      <g filter={inked ? `url(#${id}-ink)` : undefined} fill="currentColor" stroke="currentColor">
        <circle cx="100" cy="100" r="94" fill="none" strokeWidth="6" />
        <circle cx="100" cy="100" r="58" fill="none" strokeWidth="2.5" />
        <text
          fontFamily="var(--font-archivo), sans-serif"
          fontSize="19"
          fontWeight="800"
          letterSpacing="5.2"
          stroke="none"
          style={{ fontStretch: '75%' }}
        >
          <textPath href={`#${id}-ring`} startOffset="0">
            JUST SWEEP IT · JUST SWEEP IT ·
          </textPath>
        </text>
        <rect x="30" y="84" width="140" height="32" stroke="none" />
        <text
          x="100"
          y="109"
          textAnchor="middle"
          fontFamily="var(--font-archivo), sans-serif"
          fontSize="26"
          fontWeight="900"
          letterSpacing="4"
          fill="var(--stamp-knock, #fff)"
          stroke="none"
          style={{ fontStretch: '70%' }}
        >
          {word}
        </text>
        <text
          x="100"
          y="140"
          textAnchor="middle"
          fontFamily="var(--font-martian), monospace"
          fontSize="11"
          fontWeight="600"
          letterSpacing="1"
          stroke="none"
        >
          {date}
        </text>
      </g>
    </svg>
  );
}
