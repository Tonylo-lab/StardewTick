import { SOURCE_LABELS } from '../lib/api';
import type { Exchange } from '../types';

export const EXCHANGES: Exchange[] = ['binance', 'bybit', 'okx'];

/** Local artwork: no third-party requests when results or watchlists render. */
export function ExchangeBadge({ secid }: { secid: string }) {
  const [, venue] = secid.split(':');
  if (!EXCHANGES.includes(venue as Exchange)) return null;
  return <span className="exchange-badge" data-exchange={venue}>
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      {venue === 'binance' ? <><rect width="24" height="24" rx="3" fill="#181a20"/><path fill="#f3ba2f" d="m12 2 6 6-2.5 2.5L12 7l-3.5 3.5L6 8zm0 20-6-6 2.5-2.5L12 17l3.5-3.5L18 16zM2 12l2.5-2.5L7 12l-2.5 2.5zm15 0 2.5-2.5L22 12l-2.5 2.5zm-8 0 3-3 3 3-3 3z"/></> : venue === 'okx' ? <><rect width="24" height="24" fill="#fff"/><path fill="#111" d="M3 3h6v6H3zm12 0h6v6h-6zM9 9h6v6H9zm-6 6h6v6H3zm12 0h6v6h-6z"/></> : <><rect width="24" height="24" rx="3" fill="#17191d"/><text x="1" y="15.5" textLength="22" lengthAdjust="spacingAndGlyphs" fontFamily="Arial,sans-serif" fontWeight="bold" fontSize="10" fill="white">BYB<tspan fill="#f7a600">I</tspan>T</text></>}
    </svg>
    {SOURCE_LABELS[venue as Exchange]}
  </span>;
}
