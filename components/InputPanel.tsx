import React from 'react';
import { ImageUploader } from './ImageUploader';
import { SceneSelector } from './ConceptSelector';
import { OutfitSelector } from './OutfitSelector';
import { Spinner } from './Spinner';
import { FavouritesPanel } from './FavouritesPanel';
import { ApiKeyPanel } from './ApiKeyPanel';
import { FavouriteCombo } from '../lib/favourites';
import { UploadedImage, SceneKey, OutfitKey, Message } from '../types';

interface InputPanelProps {
  onImageUpload: (image: UploadedImage | null) => void;
  selectedScene: SceneKey | '';
  onSceneChange: (value: SceneKey | '') => void;
  selectedOutfit: OutfitKey | '';
  onOutfitChange: (value: OutfitKey | '') => void;
  onGenerate: () => void;
  isGenerating: boolean;
  uploadedImage: UploadedImage | null;
  showMessage: (text: string, type: Message['type']) => void;
  demoMode: boolean;
  onDemoModeChange: (enabled: boolean) => void;
  hasApiKey: boolean;
  hasEnvKey: boolean;
  runtimeKeyMasked: string | null;
  onSaveApiKey: (key: string) => boolean;
  onClearApiKey: () => void;
  favourites: FavouriteCombo[];
  currentIsFavourite: boolean;
  onSaveFavourite: () => void;
  onApplyFavourite: (combo: FavouriteCombo) => void;
  onRemoveFavourite: (combo: FavouriteCombo) => void;
}

export const InputPanel: React.FC<InputPanelProps> = ({
  onImageUpload,
  selectedScene,
  onSceneChange,
  selectedOutfit,
  onOutfitChange,
  onGenerate,
  isGenerating,
  uploadedImage,
  showMessage,
  demoMode,
  onDemoModeChange,
  hasApiKey,
  hasEnvKey,
  runtimeKeyMasked,
  onSaveApiKey,
  onClearApiKey,
  favourites,
  currentIsFavourite,
  onSaveFavourite,
  onApplyFavourite,
  onRemoveFavourite,
}) => {
  // Demo mode needs no photo and no API key — just a scene and an outfit.
  const isReady = demoMode
    ? selectedScene !== '' && selectedOutfit !== ''
    : hasApiKey && uploadedImage !== null && selectedScene !== '' && selectedOutfit !== '';

  return (
    <div className="lg:w-1/2 space-y-6">
      <div className="flex items-center justify-between gap-4 rounded-xl border border-pink-200 bg-pink-50 px-4 py-3">
        <div>
          <p id="demoModeLabel" className="text-sm font-semibold text-gray-800">
            Demo mode
          </p>
          <p className="text-xs text-gray-500">
            {demoMode
              ? 'Placeholder concept cards — no API key or photo needed.'
              : hasApiKey
                ? 'Off: real AI generation with your Gemini API key.'
                : 'Off, and no API key yet — paste your free key below to generate.'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={demoMode}
          aria-labelledby="demoModeLabel"
          onClick={() => onDemoModeChange(!demoMode)}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 focus-visible:ring-offset-2 ${
            demoMode ? 'bg-pink-600' : 'bg-gray-300'
          }`}
        >
          <span
            className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
              demoMode ? 'left-[1.375rem]' : 'left-0.5'
            }`}
          />
        </button>
      </div>

      <ApiKeyPanel
        hasEnvKey={hasEnvKey}
        runtimeKeyMasked={runtimeKeyMasked}
        onSaveKey={onSaveApiKey}
        onClearKey={onClearApiKey}
      />

      <ImageUploader onImageUpload={onImageUpload} showMessage={showMessage} />
      <SceneSelector selectedScene={selectedScene} onSceneChange={onSceneChange} />
      <OutfitSelector selectedOutfit={selectedOutfit} onOutfitChange={onOutfitChange} />
      <FavouritesPanel
        favourites={favourites}
        canSave={selectedScene !== '' && selectedOutfit !== ''}
        alreadySaved={currentIsFavourite}
        onSave={onSaveFavourite}
        onApply={onApplyFavourite}
        onRemove={onRemoveFavourite}
      />
      <button
        type="button"
        onClick={onGenerate}
        aria-label={demoMode ? 'Generate demo concept set' : 'Generate four photoshoot variations'}
        className="w-full flex items-center justify-center bg-pink-600 text-white font-bold py-3 rounded-xl hover:bg-pink-700 transition duration-200 shadow-lg shadow-pink-200 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 focus-visible:ring-offset-2"
        disabled={!isReady || isGenerating}
      >
        {isGenerating ? (
          <>
            <Spinner />
            <span className="ml-3">Generating your cinematic photoshoot...</span>
          </>
        ) : demoMode ? (
          <span>Generate Demo Concept Set ✨</span>
        ) : (
          <span>Generate 4 Randomized Photoshoot Variations ✨</span>
        )}
      </button>
      {!isReady && (
        <p className="text-xs text-gray-500 text-center" aria-live="polite">
          {demoMode
            ? 'Pick a scene and an outfit to generate a demo set.'
            : !hasApiKey
              ? 'Paste your free Gemini API key above, then upload a photo and pick a scene and outfit.'
              : 'Upload a reference photo, then pick a scene and an outfit.'}
        </p>
      )}
    </div>
  );
};
