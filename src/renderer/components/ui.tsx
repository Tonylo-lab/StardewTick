import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { sfx } from '../lib/sound';

import coin from '../assets/img/icon-coin.png';
import star from '../assets/img/icon-star.png';
import starEmpty from '../assets/img/icon-star-empty.png';
import bell from '../assets/img/icon-bell.png';
import gear from '../assets/img/icon-gear.png';
import glass from '../assets/img/icon-glass.png';
import x from '../assets/img/icon-x.png';
import pin from '../assets/img/icon-pin.png';
import scroll from '../assets/img/icon-scroll.png';
import logo from '../assets/img/logo.png';

const ICONS = { coin, star, starEmpty, bell, gear, glass, x, pin, scroll, logo };
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 16, className = '' }: { name: IconName; size?: number; className?: string }) {
  return <img className={`px-icon ${className}`} src={ICONS[name]} width={size} height={size} alt="" draggable={false} />;
}

export function Panel({
  title,
  extra,
  className = '',
  children,
}: {
  title?: ReactNode;
  extra?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || extra) && (
        <header className="panel-head">
          <h2 className="panel-title">{title}</h2>
          {extra && <div className="panel-extra">{extra}</div>}
        </header>
      )}
      <div className="panel-body">{children}</div>
    </section>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'orange' | 'paper' | 'red';
  active?: boolean;
  small?: boolean;
  silent?: boolean;
};

export function PixelButton({ variant = 'orange', active, small, silent, className = '', onClick, ...rest }: BtnProps) {
  return (
    <button
      type="button"
      {...rest}
      className={`px-btn px-btn-${variant} ${active ? 'is-active' : ''} ${small ? 'is-small' : ''} ${className}`}
      onClick={(e) => {
        if (!silent) sfx.click();
        onClick?.(e);
      }}
    />
  );
}

export function Tabs<T extends string>({
  value,
  options,
  onChange,
  className = '',
}: {
  value: T;
  options: Array<{ value: T; label: ReactNode; title?: string }>;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={`px-tabs ${className}`} role="tablist">
      {options.map((o) => (
        <PixelButton
          key={o.value}
          small
          role="tab"
          aria-selected={o.value === value}
          title={o.title}
          variant={o.value === value ? 'orange' : 'paper'}
          active={o.value === value}
          silent
          onClick={() => {
            if (o.value !== value) sfx.select();
            onChange(o.value);
          }}
        >
          {o.label}
        </PixelButton>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
