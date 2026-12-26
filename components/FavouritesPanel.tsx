import React from 'react';
import { FavouriteCombo } from '../lib/favourites';
import { Icon } from './Icon';

interface FavouritesPanelProps {
  favourites: FavouriteCombo[];
  canSave: boolean;
  alreadySaved: boolean;
  onSave: () => void;
  onApply: (combo: FavouriteCombo) => void;
  onRemove: (combo: FavouriteCombo) => void;
}

/** Saved scene+outfit combos as one-tap chips (localStorage). */
export const FavouritesPanel: React.FC<FavouritesPanelProps> = ({
  favourites, canSave, alreadySaved, onSave, onApply, onRemove,
}) => (
  <section aria-label="Favourite scene and outfit combinations">
    <div className="fav-row">
      <span className="eyebrow" style={{ margin: 0 }}>
        <Icon name="heart" size={13} /> Favourites
      </span>
      <button
        type="button"
        className="btn-ghost"
        onClick={onSave}
        disabled={!canSave || alreadySaved}
        aria-label="Save current scene and outfit combination as a favourite"
      >
        {alreadySaved ? 'Saved' : 'Save this combo'}
      </button>
    </div>
    {favourites.length === 0 ? (
      <p className="hint">Save a scene + outfit you love and re-apply it in one tap. Stored only in this browser.</p>
    ) : (
      <div className="fav-list">
        {favourites.map((combo) => (
          <span key={`${combo.sceneKey}::${combo.outfitKey}`} className="fav-chip">
            <button type="button" onClick={() => onApply(combo)} aria-label={`Apply favourite: ${combo.label}`}>
              {combo.label}
            </button>
            <button
              type="button"
              className="remove"
              onClick={() => onRemove(combo)}
              aria-label={`Remove favourite: ${combo.label}`}
            >
              ✕
            </button>
          </span>
        ))}
      </div>
    )}
  </section>
);
