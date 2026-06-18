import Link from 'next/link';

interface LogoProps {
  href?: string;
  className?: string;
  width?: number;
}

/**
 * OrderSlice logo — pizza slice icon + wordmark.
 * The icon is a stylised pizza wedge: a downward-pointing triangle with
 * a curved crust at the top and three pepperoni circles.  The name
 * "OrderSlice" literally means "order a slice (of pizza)", so the icon
 * IS the product.  All colours use CSS custom properties so the logo
 * adapts correctly to light, dark, and high-contrast themes.
 */
export default function Logo({ href = '/dashboard', className = '', width = 148 }: LogoProps) {
  const svg = (
    <svg
      viewBox="0 0 290 52"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      style={{ height: 'auto' }}
      aria-label="OrderSlice"
      role="img"
    >
      {/* ── Icon block ── */}
      {/* Rounded square in brand red */}
      <rect width="52" height="52" rx="12" fill="var(--color-primary)" />

      {/* Pizza slice body – wedge pointing down, crust at top */}
      <path d="M 8 21 Q 26 11 44 21 L 26 44 Z" fill="white" />

      {/* Crust edge – slightly thicker arc to emphasise the bread rim */}
      <path
        d="M 8 21 Q 26 11 44 21"
        stroke="white"
        strokeWidth="4.5"
        fill="none"
        strokeLinecap="round"
        strokeOpacity={0.35}
      />

      {/* Pepperoni – three circles on the white slice face */}
      <circle cx="20" cy="29" r="3"   fill="var(--color-primary)" fillOpacity={0.75} />
      <circle cx="32" cy="29" r="3"   fill="var(--color-primary)" fillOpacity={0.75} />
      <circle cx="26" cy="23" r="2.3" fill="var(--color-primary)" fillOpacity={0.65} />

      {/* ── Wordmark ── */}
      <text
        x="66"
        y="34"
        fontFamily="'Inter', 'Helvetica Neue', Arial, sans-serif"
        fontSize="26"
        fontWeight="600"
        letterSpacing="-0.5"
        fill="currentColor"
      >
        order
        <tspan fill="var(--color-primary)" fontWeight="800">slice</tspan>
      </text>
    </svg>
  );

  if (!href) return <span className={`text-foreground ${className}`}>{svg}</span>;

  return (
    <Link
      href={href}
      className={`inline-flex select-none text-foreground transition-opacity hover:opacity-85 active:scale-95 ${className}`}
    >
      {svg}
    </Link>
  );
}
