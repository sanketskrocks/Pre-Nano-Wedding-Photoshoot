import React from 'react';
import { ImageUploader } from './ImageUploader';
import { SceneSelector } from './ConceptSelector';
import { OutfitSelector } from './OutfitSelector';
import { Spinner } from './Spinner';
import { FavouritesPanel } from './FavouritesPanel';
import { FavouriteCombo } from '../lib/favourites';
import { GenerationMode, SceneKey, OutfitKey, Message } from '../types';

interface InputPanelProps {
  onPhotoChange: (photo: Blob | null) => void;
  hasPhoto: boolean;
  selectedScene: SceneKey | '';
  onSceneChange: (value: SceneKey | '') => void;
  selectedOutfit: OutfitKey | '';
  onOutfitChange: (value: OutfitKey | '') => void;
  onGenerate: () => void;
  onCancel: () => void;
  isGenerating: boolean;
  progress: string | null;
  showMessage: (text: string, type: Message['type']) => void;
  mode: GenerationMode;
  onModeChange: (mode: GenerationMode) => void;
  consent: boolean;
  onConsentChange: (consent: boolean) => void;
  favourites: FavouriteCombo[];
  currentIsFavourite: boolean;
  onSaveFavourite: () => void;
  onApplyFavourite: (combo: FavouriteCombo) => void;
  onRemoveFavourite: (combo: FavouriteCombo) => void;
}

const MODES: Array<{ id: GenerationMode; label: string; hint: string }> = [
  {
    id: 'face',
    label: 'Face-matched (free)',
    hint: 'Your main face, matched by a free FLUX identity model (DreamO). No signup, key or payment.',
  },
  {
    id: 'concept',
    label: 'Concept only',
    hint: 'Free text-to-image. Faces are generic AI people — NOT matched to your photo.',
  },
  {
    id: 'preview',
    label: 'Instant preview',
    hint: 'Placeholder cards, instant. Explore scenes, outfits, downloads.',
  },
];

export const InputPanel: React.FC<InputPanelProps> = ({
  onPhotoChange,
  hasPhoto,
  selectedScene,
  onSceneChange,
  selectedOutfit,
  onOutfitChange,
  onGenerate,
  onCancel,
  isGenerating,
  progress,
  showMessage,
  mode,
  onModeChange,
  consent,
  onConsentChange,
  favourites,
  currentIsFavourite,
  onSaveFavourite,
  onApplyFavourite,
  onRemoveFavourite,
}) => {
  const sceneOutfitReady = selectedScene !== '' && selectedOutfit !== '';
  const isReady =
    mode === 'face' ? sceneOutfitReady && hasPhoto && consent : sceneOutfitReady;

  return (
    <div className="lg:w-1/2 space-y-6">
      <div className="rounded-xl border border-pink-200 bg-pink-50 px-4 py-3">
        <p id="modeLabel" className="text-sm font-semibold text-gray-800 mb-2">
          Generation mode — always free
        </p>
        <div role="radiogroup" aria-labelledby="modeLabel" className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
          {MODES.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={mode === option.id}
              onClick={() => onModeChange(option.id)}
              className={`rounded-lg border px-2 py-2 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 ${
                mode === option.id
                  ? 'border-pink-600 bg-pink-600 text-white'
                  : 'border-pink-200 bg-white text-gray-700 hover:border-pink-400'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-600" aria-live="polite">
          {MODES.find((option) => option.id === mode)?.hint}
        </p>
        {mode === 'face' && (
          <p className="mt-1 text-xs text-gray-600">
            Free GPU allowance is about 2 minutes per day per visitor, so a service
            can refuse mid-set — the app moves to the next free service for the
            remaining frames and keeps finished ones. Each frame takes under a
            minute or so; quota resets roughly 24 hours after first use.
          </p>
        )}
        {mode === 'concept' && (
          <p className="mt-1 text-xs text-gray-600">
            About 1 image every 45 seconds, small watermark, 432×768. Your photo is
            never uploaded in this mode.
          </p>
        )}
      </div>

      <ImageUploader onPhotoChange={onPhotoChange} showMessage={showMessage} optional={mode !== 'face'} />
      <SceneSelector selectedScene={selectedScene} onSceneChange={onSceneChange} />
      <OutfitSelector selectedOutfit={selectedOutfit} onOutfitChange={onOutfitChange} />
      <FavouritesPanel
        favourites={favourites}
        canSave={sceneOutfitReady}
        alreadySaved={currentIsFavourite}
        onSave={onSaveFavourite}
        onApply={onApplyFavourite}
        onRemove={onRemoveFavourite}
      />

      {mode === 'face' && (
        <label className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => onConsentChange(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-pink-600"
          />
          <span>
            I have permission to use this photo. I understand it will be{' '}
            <strong>uploaded to a free Hugging Face Space</strong> (DreamO by ByteDance, Qwen-Image-Edit-2511-Fast by linoyts, PuLID-FLUX / PuLID by yanze, or PhotoMaker V2 by TencentARC) only to
            generate my frames, the main face will be matched, and the partner in
            couple frames is AI-generated (the Qwen edit step can also keep the
            partner's face).
          </span>
        </label>
      )}

      <button
        type="button"
        onClick={onGenerate}
        aria-label={
          mode === 'face'
            ? 'Generate four face-matched photoshoot frames for free'
            : mode === 'concept'
              ? 'Generate four concept-only frames, faces not matched'
              : 'Generate instant preview placeholder set'
        }
        className="w-full flex items-center justify-center bg-pink-600 text-white font-bold py-3 rounded-xl hover:bg-pink-700 transition duration-200 shadow-lg shadow-pink-200 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 focus-visible:ring-offset-2"
        disabled={!isReady || isGenerating}
      >
        {isGenerating ? (
          <>
            <Spinner />
            <span className="ml-3">{progress ?? 'Generating…'}</span>
          </>
        ) : mode === 'face' ? (
          <span>Generate 4 Face-Matched Frames — Free ✨</span>
        ) : mode === 'concept' ? (
          <span>Generate 4 Concept Frames (faces not matched)</span>
        ) : (
          <span>Generate Instant Preview ✨</span>
        )}
      </button>
      {isGenerating && (
        <button
          type="button"
          onClick={onCancel}
          className="w-full rounded-xl border border-gray-300 bg-white py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
        >
          Cancel generation
        </button>
      )}
      {!isReady && !isGenerating && (
        <p className="text-xs text-gray-500 text-center" aria-live="polite">
          {mode === 'face'
            ? !hasPhoto
              ? 'Upload a clear photo, pick a scene and outfit, and tick the permission box.'
              : !sceneOutfitReady
                ? 'Pick a scene and an outfit.'
                : 'Tick the permission box to generate.'
            : 'Pick a scene and an outfit to generate.'}
        </p>
      )}
      {isGenerating && progress && (
        <p className="text-xs text-gray-500 text-center" aria-live="polite">
          {progress}
        </p>
      )}
    </div>
  );
};
