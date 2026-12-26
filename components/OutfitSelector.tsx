import React from 'react';
import { outfitOptions } from '../constants';
import { OutfitKey } from '../types';
import { outfitSwatch } from '../lib/sceneArt';

interface OutfitSelectorProps {
  selectedOutfit: OutfitKey | '';
  onOutfitChange: (value: OutfitKey | '') => void;
}

/** Outfit direction as selectable chips with a colour swatch. */
export const OutfitSelector: React.FC<OutfitSelectorProps> = ({ selectedOutfit, onOutfitChange }) => {
  const outfit = selectedOutfit ? outfitOptions[selectedOutfit] : null;
  return (
    <div>
      <div className="chip-grid" role="group" aria-label="Choose an outfit direction">
        {(Object.entries(outfitOptions) as Array<[OutfitKey, (typeof outfitOptions)[OutfitKey]]>).map(
          ([key, value]) => (
            <button
              key={key}
              type="button"
              className="chip"
              aria-pressed={selectedOutfit === key}
              aria-label={`Outfit: ${value.name}`}
              onClick={() => onOutfitChange(key)}
            >
              <span className="swatch" style={{ background: outfitSwatch(key) }} aria-hidden="true" />
              {value.name}
            </button>
          ),
        )}
      </div>
      {outfit ? (
        <div className="detail-box" aria-live="polite">
          {outfit.description.replace(/\*\*/g, '')}
        </div>
      ) : (
        <p className="hint">One outfit direction, kept identical across the whole set.</p>
      )}
    </div>
  );
};
