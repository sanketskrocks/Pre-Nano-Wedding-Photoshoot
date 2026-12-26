import React from 'react';
import { FavouriteCombo } from '../lib/favourites';

interface FavouritesPanelProps {
  favourites: FavouriteCombo[];
  canSave: boolean;
  alreadySaved: boolean;
  onSave: () => void;
  onApply: (combo: FavouriteCombo) => void;
  onRemove: (combo: FavouriteCombo) => void;
}

/** Save/apply/remove favourite scene+outfit combinations (localStorage). */
export const FavouritesPanel: React.FC<FavouritesPanelProps> = ({
  favourites,
  canSave,
  alreadySaved,
  onSave,
  onApply,
  onRemove,
}) => (
  <section aria-label="Favourite scene and outfit combinations" className="rounded-xl border border-pink-200 bg-white px-4 py-3">
    <div className="flex items-center justify-between gap-3">
      <h3 className="text-sm font-semibold text-gray-800">Favourites</h3>
      <button
        type="button"
        onClick={onSave}
        disabled={!canSave || alreadySaved}
        aria-label="Save current scene and outfit combination as a favourite"
        className="rounded-full bg-pink-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-pink-700 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 focus-visible:ring-offset-2"
      >
        {alreadySaved ? 'Saved ♥' : 'Save this combo ♥'}
      </button>
    </div>
    {favourites.length === 0 ? (
      <p className="mt-2 text-xs text-gray-500">
        Pick a scene and outfit you love, save the combo, and re-apply it in one tap. Saved only in
        this browser.
      </p>
    ) : (
      <ul className="mt-3 space-y-2">
        {favourites.map((combo) => (
          <li key={`${combo.sceneKey}::${combo.outfitKey}`} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onApply(combo)}
              aria-label={`Apply favourite: ${combo.label}`}
              className="flex-grow rounded-lg bg-pink-50 px-3 py-2 text-left text-xs font-medium text-gray-800 hover:bg-pink-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
            >
              {combo.label}
            </button>
            <button
              type="button"
              onClick={() => onRemove(combo)}
              aria-label={`Remove favourite: ${combo.label}`}
              className="shrink-0 rounded-lg bg-gray-100 px-2.5 py-2 text-xs text-gray-600 hover:bg-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
    )}
  </section>
);
