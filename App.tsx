import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { InputPanel } from './components/InputPanel';
import { OutputPanel } from './components/OutputPanel';
import { MessageBox } from './components/MessageBox';
import { ImagePreviewModal } from './components/ImagePreviewModal';
import { UploadedImage, GeneratedImage, Message, SceneKey, OutfitKey } from './types';
import { generateSingleImageApi, hasApiKey } from './services/geminiService';
import { sceneOptions, outfitOptions } from './constants';
import { buildFramePrompt, pickPoses } from './lib/prompt';
import { createDemoImages } from './lib/demo';
import { composeContactSheet } from './lib/contactSheet';
import { contactSheetDownloadName } from './lib/filenames';

// Extend the Window interface to include lucide
declare global {
  interface Window {
    lucide: {
      createIcons: () => void;
    };
  }
}

const FRAME_COUNT = 4;

/** `?demo=1` opens the app in Demo mode with a sample set already loaded. */
function demoRequestedByUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('demo') === '1';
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
  // Without an API key the app starts in Demo mode so first-time visitors
  // see a working product instead of an error.
  const [demoMode, setDemoMode] = useState<boolean>(() => demoRequestedByUrl() || !hasApiKey);
  const demoSeeded = useRef(false);

  useEffect(() => {
    if (window.lucide) {
      window.lucide.createIcons();
    }
  });

  const showMessage = useCallback((text: string, type: Message['type']) => {
    setMessage({ text, type });
    // Cleared by the MessageBox component itself
  }, []);

  const runDemoSet = useCallback((sceneKey: SceneKey, outfitKey: OutfitKey) => {
    setGeneratedImages(createDemoImages(sceneOptions[sceneKey], outfitOptions[outfitKey], FRAME_COUNT));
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
    } else if (!hasApiKey) {
      showMessage('Demo mode off, but no Gemini API key is configured yet. See .env.example.', 'error');
    }
  };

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
      showMessage('Demo set ready — add a Gemini API key for real AI frames.', 'success');
      return;
    }

    if (!hasApiKey) {
      showMessage(
        'No Gemini API key configured. Copy .env.example to .env.local and set GEMINI_API_KEY, or switch on Demo mode.',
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
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = contactSheetDownloadName(sceneLabel);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objectUrl);
      showMessage('Contact sheet downloaded — all frames in one PNG.', 'success');
    } catch (error) {
      console.error('Contact sheet failed:', error);
      showMessage('Contact sheet could not be built. Try downloading frames individually.', 'error');
    } finally {
      setIsBuildingSheet(false);
    }
  }, [generatedImages, selectedScene, demoMode, showMessage]);

  return (
    <div className="min-h-screen p-4 sm:p-8">
      {message && <MessageBox message={message.text} type={message.type} onDismiss={() => setMessage(null)} />}
      {previewImageUrl && <ImagePreviewModal imageUrl={previewImageUrl} onClose={() => setPreviewImageUrl(null)} />}
      <div className="max-w-4xl mx-auto bg-white p-6 md:p-10 rounded-3xl shadow-2xl border border-pink-100">
        <Header />
        {!hasApiKey && !demoMode && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <strong>No Gemini API key configured.</strong> Copy <code>.env.example</code> to{' '}
            <code>.env.local</code>, set <code>GEMINI_API_KEY</code>, and restart the dev server — or{' '}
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
            hasApiKey={hasApiKey}
          />
          <OutputPanel
            images={generatedImages}
            onRegenerate={handleRegenerateSingleImage}
            onPreview={setPreviewImageUrl}
            isGenerating={isGenerating}
            demoMode={demoMode}
            onDownloadContactSheet={handleDownloadContactSheet}
            isBuildingSheet={isBuildingSheet}
          />
        </main>
      </div>
    </div>
  );
};

export default App;
