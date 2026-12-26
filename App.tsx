import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { InputPanel } from './components/InputPanel';
import { OutputPanel } from './components/OutputPanel';
import { MessageBox } from './components/MessageBox';
import { ImagePreviewModal } from './components/ImagePreviewModal';
import { PromptModal } from './components/PromptModal';
import { UploadedImage, GeneratedImage, Message, SceneKey, OutfitKey } from './types';
import {
  generateSingleImageApi,
  hasApiKey,
  hasEnvApiKey,
  setRuntimeApiKey,
  getMaskedRuntimeApiKey,
} from './services/geminiService';
import {
  API_KEY_SESSION_STORAGE_KEY,
  normalizeApiKey,
  parseStoredApiKey,
} from './lib/apiKey';
import { sceneOptions, outfitOptions } from './constants';
import { buildFramePrompt, pickPoses } from './lib/prompt';
import { createDemoImages } from './lib/demo';
import { composeContactSheet } from './lib/contactSheet';
import { conceptBriefDownloadName, contactSheetDownloadName } from './lib/filenames';
import {
  addFavourite,
  isFavourite,
  parseFavourites,
  removeFavourite,
  serializeFavourites,
  FAVOURITES_STORAGE_KEY,
  type FavouriteCombo,
} from './lib/favourites';
import { buildConceptBrief } from './lib/brief';
import { downloadBlob } from './lib/download';

const FRAME_COUNT = 4;

/** `?demo=1` opens the app in Demo mode with a sample set already loaded. */
function demoRequestedByUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('demo') === '1';
}

/**
 * Read a runtime API key saved earlier in this tab session. The key is
 * kept in sessionStorage only — cleared when the tab closes, never in
 * localStorage. Returns the key or null; never log the value.
 */
function readStoredApiKey(): string | null {
  try {
    return parseStoredApiKey(window.sessionStorage.getItem(API_KEY_SESSION_STORAGE_KEY));
  } catch {
    return null;
  }
}

const App: React.FC = () => {
  const [uploadedImage, setUploadedImage] = useState<UploadedImage | null>(null);
  const [selectedScene, setSelectedScene] = useState<SceneKey | ''>('');
  const [selectedOutfit, setSelectedOutfit] = useState<OutfitKey | ''>('');
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isBuildingSheet, setIsBuildingSheet] = useState<boolean>(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [showPrompts, setShowPrompts] = useState<boolean>(false);
  const [favourites, setFavourites] = useState<FavouriteCombo[]>(() => {
    try {
      return parseFavourites(
        window.localStorage.getItem(FAVOURITES_STORAGE_KEY),
        Object.keys(sceneOptions),
        Object.keys(outfitOptions),
      );
    } catch {
      return [];
    }
  });
  // Snapshot of the set currently on screen, so briefs/prompts stay correct
  // even if the selectors change afterwards.
  const [lastSet, setLastSet] = useState<{ sceneKey: SceneKey; outfitKey: OutfitKey; demoMode: boolean } | null>(null);
  // Runtime (pasted) API key, restored from this tab's sessionStorage.
  // Only the masked form is kept in state for display.
  const [runtimeKeyMasked, setRuntimeKeyMasked] = useState<string | null>(null);
  // Without an API key the app starts in Demo mode so first-time visitors
  // see a working product instead of an error.
  const [demoMode, setDemoMode] = useState<boolean>(
    () => demoRequestedByUrl() || !(hasEnvApiKey || readStoredApiKey() !== null),
  );
  const hasKey = hasEnvApiKey || runtimeKeyMasked !== null;
  const demoSeeded = useRef(false);

  // Activate a key saved earlier in this tab session, if any.
  useEffect(() => {
    const stored = readStoredApiKey();
    if (stored !== null && setRuntimeApiKey(stored)) {
      setRuntimeKeyMasked(getMaskedRuntimeApiKey());
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVOURITES_STORAGE_KEY, serializeFavourites(favourites));
    } catch {
      // Storage unavailable (private mode) — favourites simply won't persist.
    }
  }, [favourites]);

  const showMessage = useCallback((text: string, type: Message['type']) => {
    setMessage({ text, type });
    // Cleared by the MessageBox component itself
  }, []);

  const runDemoSet = useCallback((sceneKey: SceneKey, outfitKey: OutfitKey) => {
    setGeneratedImages(createDemoImages(sceneOptions[sceneKey], outfitOptions[outfitKey], FRAME_COUNT));
    setLastSet({ sceneKey, outfitKey, demoMode: true });
  }, []);

  // Seed a sample demo set when arriving via ?demo=1.
  useEffect(() => {
    if (!demoSeeded.current && demoRequestedByUrl()) {
      demoSeeded.current = true;
      const sceneKey = Object.keys(sceneOptions)[0] as SceneKey;
      const outfitKey = Object.keys(outfitOptions)[0] as OutfitKey;
      setSelectedScene(sceneKey);
      setSelectedOutfit(outfitKey);
      runDemoSet(sceneKey, outfitKey);
    }
  }, [runDemoSet]);

  const handleDemoModeChange = (enabled: boolean) => {
    setDemoMode(enabled);
    if (enabled) {
      showMessage('Demo mode on — placeholder concept cards, no API key needed.', 'info');
    } else if (!hasApiKey()) {
      showMessage(
        'Demo mode off — paste your free Gemini API key in the panel below to generate real frames.',
        'error',
      );
    }
  };

  const handleSaveApiKey = useCallback(
    (key: string): boolean => {
      const normalized = normalizeApiKey(key);
      if (normalized === null || !setRuntimeApiKey(normalized)) {
        showMessage('That does not look like a valid API key. Paste it exactly as Google gave it.', 'error');
        return false;
      }
      try {
        // Session only: cleared when the tab closes. Never localStorage.
        window.sessionStorage.setItem(API_KEY_SESSION_STORAGE_KEY, normalized);
      } catch {
        // Storage unavailable — the key still works until the page reloads.
      }
      setRuntimeKeyMasked(getMaskedRuntimeApiKey());
      setDemoMode(false);
      showMessage('API key active for this session — Demo mode off. Upload a photo and generate real frames.', 'success');
      return true;
    },
    [showMessage],
  );

  const handleClearApiKey = useCallback(() => {
    setRuntimeApiKey(null);
    try {
      window.sessionStorage.removeItem(API_KEY_SESSION_STORAGE_KEY);
    } catch {
      // Nothing to clear if storage is unavailable.
    }
    setRuntimeKeyMasked(null);
    if (hasEnvApiKey) {
      showMessage('Session key cleared — the environment key is still active.', 'info');
    } else {
      setDemoMode(true);
      showMessage('API key cleared. Back in Demo mode — paste a key any time to generate real frames.', 'info');
    }
  }, [showMessage]);

  const processSingleGeneration = useCallback(
    async (imageState: GeneratedImage): Promise<GeneratedImage> => {
      try {
        if (!uploadedImage) throw new Error('Reference image is missing.');
        const imageUrl = await generateSingleImageApi(imageState.prompt!, [uploadedImage]);
        showMessage(`Variation ${imageState.id} generated!`, 'success');
        return { ...imageState, url: imageUrl, status: 'success' };
      } catch (error) {
        console.error(`Generation failed for image ${imageState.id}:`, error);
        const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
        showMessage(`Variation ${imageState.id} failed: ${errorMessage}`, 'error');
        return { ...imageState, status: 'error' };
      }
    },
    [uploadedImage, showMessage],
  );

  const handleGeneratePhotoshoot = useCallback(async () => {
    if (!selectedScene) {
      showMessage('Please select a scene.', 'error');
      return;
    }
    if (!selectedOutfit) {
      showMessage('Please select an outfit.', 'error');
      return;
    }

    if (demoMode) {
      runDemoSet(selectedScene, selectedOutfit);
      showMessage('Demo set ready — paste your free Gemini API key in the panel for real AI frames.', 'success');
      return;
    }

    if (!hasApiKey()) {
      showMessage(
        'No Gemini API key yet. Paste your free key in the "Your Gemini API key" panel, or switch on Demo mode.',
        'error',
      );
      return;
    }
    if (!uploadedImage) {
      showMessage('Please upload a reference photo.', 'error');
      return;
    }

    setIsGenerating(true);
    const scene = sceneOptions[selectedScene];
    const outfit = outfitOptions[selectedOutfit];
    const initialImages: GeneratedImage[] = pickPoses(scene, FRAME_COUNT).map((pose, i) => ({
      id: i + 1,
      url: null,
      title: `${i + 1}. ${pose.title}`,
      prompt: buildFramePrompt(scene, outfit, pose.description),
      status: 'loading',
    }));
    setGeneratedImages(initialImages);
    setLastSet({ sceneKey: selectedScene, outfitKey: selectedOutfit, demoMode: false });

    const results = await Promise.all(initialImages.map((imageState) => processSingleGeneration(imageState)));
    setGeneratedImages(results);
    setIsGenerating(false);
  }, [selectedScene, selectedOutfit, uploadedImage, demoMode, runDemoSet, processSingleGeneration, showMessage]);

  const handleRegenerateSingleImage = useCallback(
    async (id: number) => {
      if (demoMode) {
        if (selectedScene && selectedOutfit) {
          const fresh = createDemoImages(sceneOptions[selectedScene], outfitOptions[selectedOutfit], FRAME_COUNT);
          setGeneratedImages((prev) => prev.map((img) => (img.id === id ? fresh[id - 1] : img)));
        }
        return;
      }
      const imageToRegen = generatedImages.find((img) => img.id === id);
      if (!imageToRegen || !imageToRegen.prompt) {
        showMessage('Cannot regenerate: no prompt found.', 'error');
        return;
      }
      setIsGenerating(true);
      setGeneratedImages((prev) => prev.map((img) => (img.id === id ? { ...img, status: 'loading', url: null } : img)));
      const result = await processSingleGeneration(imageToRegen);
      setGeneratedImages((prev) => prev.map((img) => (img.id === id ? result : img)));
      setIsGenerating(false);
    },
    [demoMode, selectedScene, selectedOutfit, generatedImages, processSingleGeneration, showMessage],
  );

  const handleDownloadContactSheet = useCallback(async () => {
    const frames = generatedImages
      .filter((img) => img.status === 'success' && img.url)
      .map((img) => ({ url: img.url!, title: img.title }));
    if (frames.length === 0) {
      showMessage('Generate a set first, then download the contact sheet.', 'error');
      return;
    }
    setIsBuildingSheet(true);
    try {
      const sceneLabel = selectedScene ? sceneOptions[selectedScene].description : 'Pre-Wedding Concepts';
      const blob = await composeContactSheet(frames, demoMode ? `${sceneLabel} (DEMO)` : sceneLabel);
      downloadBlob(blob, contactSheetDownloadName(sceneLabel));
      showMessage('Contact sheet downloaded — all frames in one PNG.', 'success');
    } catch (error) {
      console.error('Contact sheet failed:', error);
      showMessage('Contact sheet could not be built. Try downloading frames individually.', 'error');
    } finally {
      setIsBuildingSheet(false);
    }
  }, [generatedImages, selectedScene, demoMode, showMessage]);

  const handleSaveFavourite = useCallback(() => {
    if (!selectedScene || !selectedOutfit) return;
    const label = `${sceneOptions[selectedScene].description.split(':')[0]} × ${outfitOptions[selectedOutfit].name}`;
    setFavourites((prev) =>
      addFavourite(prev, { sceneKey: selectedScene, outfitKey: selectedOutfit, label, createdAt: Date.now() }),
    );
    showMessage('Favourite combo saved in this browser.', 'success');
  }, [selectedScene, selectedOutfit, showMessage]);

  const handleApplyFavourite = useCallback(
    (combo: FavouriteCombo) => {
      setSelectedScene(combo.sceneKey);
      setSelectedOutfit(combo.outfitKey);
      showMessage(`Applied favourite: ${combo.label}`, 'info');
    },
    [showMessage],
  );

  const handleRemoveFavourite = useCallback((combo: FavouriteCombo) => {
    setFavourites((prev) => removeFavourite(prev, combo.sceneKey, combo.outfitKey));
  }, []);

  const handleCopyPrompt = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showMessage(`${label} copied to clipboard.`, 'success');
      } catch {
        showMessage('Copy failed — select the prompt text and copy it manually.', 'error');
      }
    },
    [showMessage],
  );

  const handleDownloadBrief = useCallback(() => {
    const set = lastSet ?? (selectedScene && selectedOutfit
      ? { sceneKey: selectedScene, outfitKey: selectedOutfit, demoMode }
      : null);
    if (!set) {
      showMessage('Pick a scene and outfit first, then download the brief.', 'error');
      return;
    }
    const scene = sceneOptions[set.sceneKey];
    const brief = buildConceptBrief({
      scene,
      outfit: outfitOptions[set.outfitKey],
      frames: generatedImages.map((img) => ({ title: img.title, prompt: img.prompt })),
      demoMode: set.demoMode,
      date: new Date().toISOString().slice(0, 10),
    });
    const blob = new Blob([brief], { type: 'text/markdown;charset=utf-8' });
    downloadBlob(blob, conceptBriefDownloadName(scene.description));
    showMessage('Concept brief downloaded — share it with your photographer.', 'success');
  }, [lastSet, selectedScene, selectedOutfit, demoMode, generatedImages, showMessage]);

  return (
    <div className="min-h-screen p-4 sm:p-8">
      {message && <MessageBox message={message.text} type={message.type} onDismiss={() => setMessage(null)} />}
      {previewImageUrl && <ImagePreviewModal imageUrl={previewImageUrl} onClose={() => setPreviewImageUrl(null)} />}
      {showPrompts && (
        <PromptModal
          images={generatedImages}
          demoMode={lastSet?.demoMode ?? demoMode}
          onCopy={handleCopyPrompt}
          onClose={() => setShowPrompts(false)}
        />
      )}
      <div className="max-w-4xl mx-auto bg-white p-6 md:p-10 rounded-3xl shadow-2xl border border-pink-100">
        <Header />
        {!hasKey && !demoMode && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <strong>No Gemini API key yet.</strong> Paste your own free key in the{' '}
            <strong>Your Gemini API key</strong> panel below (it stays in this tab session only),
            or{' '}
            <button
              type="button"
              onClick={() => handleDemoModeChange(true)}
              className="font-semibold underline underline-offset-2 hover:text-amber-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded"
            >
              explore in Demo mode
            </button>{' '}
            with placeholder concept cards, no key needed.
          </div>
        )}
        <main className="flex flex-col lg:flex-row gap-8">
          <InputPanel
            onImageUpload={setUploadedImage}
            selectedScene={selectedScene}
            onSceneChange={setSelectedScene}
            selectedOutfit={selectedOutfit}
            onOutfitChange={setSelectedOutfit}
            onGenerate={handleGeneratePhotoshoot}
            isGenerating={isGenerating}
            uploadedImage={uploadedImage}
            showMessage={showMessage}
            demoMode={demoMode}
            onDemoModeChange={handleDemoModeChange}
            hasApiKey={hasKey}
            hasEnvKey={hasEnvApiKey}
            runtimeKeyMasked={runtimeKeyMasked}
            onSaveApiKey={handleSaveApiKey}
            onClearApiKey={handleClearApiKey}
            favourites={favourites}
            currentIsFavourite={
              selectedScene !== '' && selectedOutfit !== '' && isFavourite(favourites, selectedScene, selectedOutfit)
            }
            onSaveFavourite={handleSaveFavourite}
            onApplyFavourite={handleApplyFavourite}
            onRemoveFavourite={handleRemoveFavourite}
          />
          <OutputPanel
            images={generatedImages}
            onRegenerate={handleRegenerateSingleImage}
            onPreview={setPreviewImageUrl}
            isGenerating={isGenerating}
            demoMode={demoMode}
            onDownloadContactSheet={handleDownloadContactSheet}
            isBuildingSheet={isBuildingSheet}
            onViewPrompts={() => setShowPrompts(true)}
            onDownloadBrief={handleDownloadBrief}
          />
        </main>
      </div>
    </div>
  );
};

export default App;
