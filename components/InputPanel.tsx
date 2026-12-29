import React from 'react';
import { ImageUploader } from './ImageUploader';
import { SceneSelector } from './ConceptSelector';
import { OutfitSelector } from './OutfitSelector';
import { Spinner } from './Spinner';
import { FavouritesPanel } from './FavouritesPanel';
import { FavouriteCombo } from '../lib/favourites';
import { CoupleType, GenerationMode, SceneKey, OutfitKey, Message } from '../types';
import { COUPLE_OPTIONS, coupleLabel } from '../lib/prompt';
import { sceneOptions, outfitOptions } from '../constants';
import { sceneTitle } from '../lib/sceneArt';
import { Icon } from './Icon';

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
  couple: CoupleType;
  onCoupleChange: (couple: CoupleType) => void;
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
    label: 'Face-matched',
    hint: 'Your faces, matched by free image-edit models (FireRed first, then FLUX.2). No signup, key or payment. Free GPU allowance is about 2 minutes/day per visitor — if a service refuses mid-set, the next free service finishes the remaining frames and finished ones are kept.',
  },
  {
    id: 'concept',
    label: 'Concept only',
    hint: 'Free text-to-image, about 1 image every 45 seconds, small watermark. Faces are generic AI people — NOT matched to your photo, which is never uploaded.',
  },
  {
    id: 'preview',
    label: 'Preview',
    hint: 'Instant placeholder cards. Explore scenes, outfits, prompts and downloads with no generation.',
  },
];

/** Left control rail: mode, reference, presets, outfits, sticky composer. */
export const InputPanel: React.FC<InputPanelProps> = ({
  onPhotoChange, hasPhoto, selectedScene, onSceneChange, selectedOutfit, onOutfitChange,
  onGenerate, onCancel, isGenerating, progress, showMessage, mode, onModeChange,
  couple, onCoupleChange, consent, onConsentChange, favourites, currentIsFavourite, onSaveFavourite,
  onApplyFavourite, onRemoveFavourite,
}) => {
  const sceneOutfitReady = selectedScene !== '' && selectedOutfit !== '';
  const isReady = mode === 'face' ? sceneOutfitReady && hasPhoto && consent : sceneOutfitReady;

  return (
    <div>
      <section className="section" aria-label="Generation mode">
        <p className="eyebrow" id="modeLabel">
          <Icon name="wand" size={13} /> Engine · always free
        </p>
        <div className="segmented" role="radiogroup" aria-labelledby="modeLabel">
          {MODES.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={mode === option.id}
              onClick={() => onModeChange(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="hint" aria-live="polite">
          {MODES.find((option) => option.id === mode)?.hint}
        </p>
      </section>

      <section className="section" aria-label="Your reference photo">
        <p className={`eyebrow${hasPhoto ? ' done' : ''}`}>
          <span className="step">{hasPhoto ? <Icon name="check" size={11} /> : '1'}</span>
          Reference photo{mode !== 'face' ? ' · optional' : ''}
        </p>
        <ImageUploader onPhotoChange={onPhotoChange} showMessage={showMessage} optional={mode !== 'face'} />
      </section>


      <section className="section" aria-label="Who is in the photo">
        <p className="eyebrow" id="coupleLabel">
          <Icon name="heart" size={13} /> Who is in the photo?
        </p>
        <div className="segmented couple-seg" role="radiogroup" aria-labelledby="coupleLabel">
          {COUPLE_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={couple === option.id}
              onClick={() => onCoupleChange(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="hint">Stated by you, sent to every model — so nobody's gender presentation is guessed or flipped.</p>
      </section>

      <section className="section" aria-label="Scene presets">
        <p className={`eyebrow${selectedScene ? ' done' : ''}`}>
          <span className="step">{selectedScene ? <Icon name="check" size={11} /> : '2'}</span>
          Scene preset
        </p>
        <SceneSelector selectedScene={selectedScene} onSceneChange={onSceneChange} />
      </section>

      <section className="section" aria-label="Outfit direction">
        <p className={`eyebrow${selectedOutfit ? ' done' : ''}`}>
          <span className="step">{selectedOutfit ? <Icon name="check" size={11} /> : '3'}</span>
          Outfit
        </p>
        <OutfitSelector selectedOutfit={selectedOutfit} onOutfitChange={onOutfitChange} />
      </section>

      <section className="section">
        <FavouritesPanel
          favourites={favourites}
          canSave={sceneOutfitReady}
          alreadySaved={currentIsFavourite}
          onSave={onSaveFavourite}
          onApply={onApplyFavourite}
          onRemove={onRemoveFavourite}
        />
      </section>

      {mode === 'face' && (
        <section className="section" aria-label="Photo permission">
          <label className="consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => onConsentChange(event.target.checked)}
            />
            <span>
              I have permission to use this photo. It will be{' '}
              <strong>uploaded to a free Hugging Face Space</strong> (FireRed-Image-Edit
              by prithivMLmods, FLUX.2 [klein] by Black Forest Labs, DreamO by ByteDance,
              Qwen-Image-Edit by linoyts, PuLID by yanze, or PhotoMaker V2 by
              TencentARC) only to generate my frames. The FireRed/Qwen edit steps work
              from the whole photo and can keep both faces, best-effort — never
              guaranteed; other steps match the main face and generate the partner.
            </span>
          </label>
        </section>
      )}

      <div className="composer">
        <div className="composer-card">
          <div className="composer-summary" aria-label="Current generation setup">
            <span className="tag">{mode === 'face' ? 'Face-matched · 9:16 ×4' : mode === 'concept' ? 'Concept · 9:16 ×4' : 'Preview ×4'}</span>
            {selectedScene && <span className="tag">{sceneTitle(sceneOptions[selectedScene].description)}</span>}
            {selectedOutfit && <span className="tag">{outfitOptions[selectedOutfit].name}</span>}
            <span className="tag">{coupleLabel(couple)}</span>
            <span>Free</span>
          </div>
          <button
            type="button"
            className="btn-generate"
            onClick={onGenerate}
            disabled={!isReady || isGenerating}
            aria-label={
              mode === 'face'
                ? 'Generate four face-matched photoshoot frames for free'
                : mode === 'concept'
                  ? 'Generate four concept-only frames, faces not matched'
                  : 'Generate instant preview placeholder set'
            }
          >
            {isGenerating ? (
              <>
                <Spinner />
                <span>Generating…</span>
              </>
            ) : (
              <>
                <Icon name="sparkles" size={18} />
                <span>
                  {mode === 'face'
                    ? 'Generate 4 frames'
                    : mode === 'concept'
                      ? 'Generate concept frames'
                      : 'Generate preview'}
                </span>
              </>
            )}
          </button>
          {isGenerating && (
            <button type="button" className="btn-cancel" onClick={onCancel}>
              Cancel generation
            </button>
          )}
          {isGenerating && progress ? (
            <p className="progress-line" aria-live="polite">{progress}</p>
          ) : !isReady ? (
            <p className="composer-note" aria-live="polite">
              {mode === 'face'
                ? !hasPhoto
                  ? 'Add a clear photo, pick a scene and outfit, tick permission.'
                  : !sceneOutfitReady
                    ? 'Pick a scene preset and an outfit.'
                    : 'Tick the permission box to generate.'
                : 'Pick a scene preset and an outfit to generate.'}
            </p>
          ) : (
            <p className="composer-note">
              <Icon name="shield" size={12} /> No signup · no key · no payment
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
