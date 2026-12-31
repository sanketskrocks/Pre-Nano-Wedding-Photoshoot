import React from 'react';
import { Icon } from './Icon';

/** Slim studio top bar: brand left, honest free/no-key status right. */
export const Header: React.FC = () => (
  <header className="topbar">
    <div className="brand">
      <span className="brand-mark" aria-hidden="true">
        <Icon name="aperture" size={18} />
      </span>
      <span>
        <span className="brand-name">
          Pre-<em>Nano</em> Studio
        </span>
        <span className="brand-sub" style={{ display: 'block' }}>
          AI pre-wedding photoshoot
        </span>
      </span>
    </div>
    <div className="topbar-spacer" />
    <span className="pill hide-mobile">
      <span className="dot" aria-hidden="true" />
      Qwen Image Edit 2511 · face-matched
    </span>
    <span className="pill accent">100% free · no signup</span>
  </header>
);
