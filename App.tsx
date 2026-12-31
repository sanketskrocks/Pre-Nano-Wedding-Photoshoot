import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { InputPanel } from './components/InputPanel';
import { OutputPanel, type HistoryItem } from './components/OutputPanel';
import { MessageBox } from './components/MessageBox';
import { ImagePreviewModal } from './components/ImagePreviewModal';
import { PromptModal } from './components/PromptModal';
import { CoupleType, GeneratedImage, GenerationMode, Message, SceneKey, OutfitKey } from './types';
import { generateFaceMatchedImages } from './services/identityService';
import { generateConceptImage } from './services/freeImageService';
import { sceneOptions, outfitOptions } from './constants';
import { buildFrameBrief, buildFramePrompt, frameCaption, pickPoseAt } from './lib/prompt';
import { createPreviewImages } from './lib/demo';
import { frameSeeds, runSequentialQueue } from './lib/pollinations';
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

/** One quality frame at a time (v0.9.8): Qwen charges ~60s GPU/frame
 * against ~120s/day free allowance — regenerate for another frame. */
const FRAME_COUNT = 1;

/** `?demo=1` / `?preview=1` opens instant preview with a sample set. */
function previewRequestedByUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('demo') === '1' || params.get('preview') === '1';
}

function revokeBlobUrl(url: string | null | undefined): void {
  if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
}

interface SetSnapshot {
  sceneKey: SceneKey;
  outfitKey: OutfitKey;
  mode: GenerationMode;
  couple: CoupleType;
}

const App: React.FC = () => {
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [consent, setConsent] = useState<boolean>(false);
  const [couple, setCouple] = useState<CoupleType>('woman-man');
  const [selectedScene, setSelectedScene] = useState<SceneKey | ''>('haldiMorning');
  const [selectedOutfit, setSelectedOutfit] = useState<OutfitKey | ''>('haldiYellow');
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [isBuildingSheet, setIsBuildingSheet] = useState<boolean>(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [showPrompts, setShowPrompts] = useState<boolean>(false);
  // Face-matched is the default: exact main face, free, no key/signup/payment.
  const [mode, setMode] = useState<GenerationMode>(() =>
    previewRequestedByUrl() ? 'preview' : 'face',
  );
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
  const [lastSet, setLastSet] = useState<SetSnapshot | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const historyRef = useRef<HistoryItem[]>([]);
  historyRef.current = history;
  const previewSeeded = useRef(false);
  /** Next shot-plan index: each generate/regenerate takes the next shot. */
  const shotIndexRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const imagesRef = useRef<GeneratedImage[]>([]);
  imagesRef.current = generatedImages;

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVOURITES_STORAGE_KEY, serializeFavourites(favourites));
    } catch {
      // Storage unavailable — favourites simply won't persist.
    }
  }, [favourites]);

  const showMessage = useCallback((text: string, type: Message['type']) => {
    setMessage({ text, type });
  }, []);

  const replaceImages = useCallback((next: GeneratedImage[]) => {
    imagesRef.current.forEach((img) => {
      if (!next.some((n) => n.url === img.url) && !historyRef.current.some((h) => h.url === img.url)) revokeBlobUrl(img.url);
    });
    setGeneratedImages(next);
  }, []);

  /** Keep finished frames in a session history strip (newest first). */
  const snapshotHistory = useCallback((frames: GeneratedImage[]) => {
    const items = frames
      .filter((f) => f.status === 'success' && f.url)
      .map((f) => ({ id: `${f.url}-${f.id}`, url: f.url!, label: f.title }));
    if (items.length === 0) return;
    setHistory((prev) => {
      const seen = new Set(prev.map((h) => h.url));
      return [...items.filter((i) => !seen.has(i.url)), ...prev].slice(0, 16);
    });
  }, []);

  const updateImage = useCallback((id: number, patch: Partial<GeneratedImage>) => {
    setGeneratedImages((prev) =>
      prev.map((img) => {
        if (img.id !== id) return img;
        if (patch.url !== undefined && patch.url !== img.url) revokeBlobUrl(img.url);
        return { ...img, ...patch };
      }),
    );
  }, []);

  const runPreviewSet = useCallback(
    (sceneKey: SceneKey, outfitKey: OutfitKey) => {
      snapshotHistory(imagesRef.current);
      replaceImages(createPreviewImages(sceneOptions[sceneKey], outfitOptions[outfitKey], FRAME_COUNT));
      setLastSet({ sceneKey, outfitKey, mode: 'preview', couple });
    },
    [replaceImages, snapshotHistory, couple],
  );

  useEffect(() => {
    if (!previewSeeded.current && previewRequestedByUrl()) {
      previewSeeded.current = true;
      const sceneKey = Object.keys(sceneOptions)[0] as SceneKey;
      const outfitKey = Object.keys(outfitOptions)[0] as OutfitKey;
      setSelectedScene(sceneKey);
      setSelectedOutfit(outfitKey);
      runPreviewSet(sceneKey, outfitKey);
    }
  }, [runPreviewSet]);

  const handleModeChange = (next: GenerationMode) => {
    setMode(next);
    if (next === 'face') {
      showMessage('Face-matched mode: your main face, free — no signup, key or payment.', 'info');
    } else if (next === 'concept') {
      showMessage('Concept-only mode: faces are generic AI people, NOT matched to your photo.', 'info');
    } else {
      showMessage('Instant preview: placeholder concept cards, no generation.', 'info');
    }
  };

  const handleCancel = useCallback(() => {
    abortRef.current?.abort(new Error('Cancelled by user'));
  }, []);

  /** One face-matched frame: Qwen Image Edit 2511 only. */
  const generateFaceSet = useCallback(
    async (sceneKey: SceneKey, outfitKey: OutfitKey, signal: AbortSignal) => {
      if (!photo) throw new Error('Upload a clear photo first — the largest face will be matched.');
      const scene = sceneOptions[sceneKey];
      const outfit = outfitOptions[outfitKey];
      const shotIndex = shotIndexRef.current;
      shotIndexRef.current += 1;
      const poses = [pickPoseAt(scene, shotIndex)];
      const framePrompts = poses.map((pose) =>
        buildFramePrompt(scene, outfit, pose.description, shotIndex, 'identity', couple),
      );
      const frameBriefs = poses.map((pose) =>
        buildFrameBrief(scene, outfit, pose.description, shotIndex, couple),
      );
      const seed = Math.floor(Math.random() * 1_000_000_000);
      const initial: GeneratedImage[] = poses.map((pose, i) => ({
        id: i + 1,
        url: null,
        title: `${shotIndex + 1}. ${frameCaption(pose.description, shotIndex)}`,
        prompt: framePrompts[i],
        status: 'loading',
        statusText: 'Queued — waiting for the free face-matching service…',
        progress: 5,
        seed,
      }));
      snapshotHistory(imagesRef.current);
      replaceImages(initial);
      setLastSet({ sceneKey, outfitKey, mode: 'face', couple });
      setProgress('Matching your faces on the free GPU — one quality frame…');

      try {
        const { frames, providerLabels, partialError } = await generateFaceMatchedImages({
          photo,
          framePrompts,
          frameBriefs,
          couple,
          seed,
          onProgress: ({ message: progressMessage, frameIndex, percent }) => {
            setProgress(progressMessage);
            setGeneratedImages((prev) =>
              prev.map((img, i) =>
                img.status === 'loading' && (frameIndex === undefined || frameIndex === i)
                  ? { ...img, statusText: progressMessage, progress: percent ?? img.progress }
                  : img,
              ),
            );
          },
          onFrame: (frameIndex, frame) => {
            updateImage(frameIndex + 1, {
              url: frame.url,
              status: 'success',
              statusText: undefined,
              progress: 100,
              error: undefined,
            });
          },
          signal,
        });
        const results = initial.map((img, i) =>
          frames[i]
            ? { ...img, url: frames[i]!.url, status: 'success' as const, statusText: undefined, progress: 100 }
            : {
                ...img,
                status: 'error' as const,
                statusText: undefined,
                error:
                  partialError ??
                  'This frame was not returned. Retry it when the free GPU quota resets.',
              },
        );
        replaceImages(results);
        if (partialError) {
          showMessage(partialError, 'error');
        } else {
          showMessage(
            `Your frame is ready via ${providerLabels.join(' + ')} — ` +
              'edited from your whole photo, both faces best-effort exact replica; ' +
              'check the likeness, regenerate for another shot (about 2 free frames/day).',
            'success',
          );
        }
      } catch (error) {
        if (signal.aborted) throw error;
        const errorMessage = error instanceof Error ? error.message : 'Face-matched generation failed.';
        replaceImages(
          initial.map((img) => ({ ...img, status: 'error' as const, statusText: undefined, error: errorMessage })),
        );
        showMessage(errorMessage, 'error');
      }
    },
    [photo, couple, replaceImages, showMessage, updateImage, snapshotHistory],
  );

  /** Concept-only set: sequential Pollinations queue, faces NOT matched. */
  const generateConceptSet = useCallback(
    async (sceneKey: SceneKey, outfitKey: OutfitKey, signal: AbortSignal) => {
      const scene = sceneOptions[sceneKey];
      const outfit = outfitOptions[outfitKey];
      const shotIndex = shotIndexRef.current;
      shotIndexRef.current += 1;
      const poses = [pickPoseAt(scene, shotIndex)];
      const seeds = frameSeeds(Math.floor(Math.random() * 1_000_000_000), FRAME_COUNT);
      const initial: GeneratedImage[] = poses.map((pose, i) => ({
        id: i + 1,
        url: null,
        title: `${shotIndex + 1}. ${frameCaption(pose.description, shotIndex)}`,
        prompt: buildFramePrompt(scene, outfit, pose.description, i, 'concept', couple),
        status: 'loading',
        statusText: 'Queued — waiting in the free queue…',
        progress: 5,
        seed: seeds[i],
      }));
      snapshotHistory(imagesRef.current);
      replaceImages(initial);
      setLastSet({ sceneKey, outfitKey, mode: 'concept', couple });

      await runSequentialQueue(
        initial,
        async (frame, index) => {
          setProgress('Generating one concept frame — free generator allows about 1 image every 45s, please wait…');
          try {
            const { url } = await generateConceptImage(
              frame.prompt!,
              frame.seed!,
              (secondsLeft) => {
                const text = `Free limit: next frame in ${secondsLeft}s (about 1 image every 45s)…`;
                setProgress(text);
                updateImage(frame.id, { statusText: text, progress: 20 });
              },
              signal,
            );
            updateImage(frame.id, { url, status: 'success', statusText: undefined, progress: 100, error: undefined });
            return url;
          } catch (error) {
            if (signal.aborted) throw error;
            const errorMessage = error instanceof Error ? error.message : 'Generation failed.';
            updateImage(frame.id, { status: 'error', statusText: undefined, error: errorMessage });
            throw error;
          }
        },
        { shouldStop: () => signal.aborted },
      );
      if (!signal.aborted) {
        showMessage('Concept frame ready — reminder: faces are generic AI people, not matched to your photo.', 'success');
      }
    },
    [replaceImages, updateImage, showMessage, snapshotHistory],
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
    if (mode === 'preview') {
      runPreviewSet(selectedScene, selectedOutfit);
      showMessage('Instant preview ready — switch to Face-matched for a real frame, free.', 'success');
      return;
    }
    if (mode === 'face' && !photo) {
      showMessage('Upload a clear photo first — the largest, clearest face will be matched.', 'error');
      return;
    }
    if (mode === 'face' && !consent) {
      showMessage('Tick the permission box so your photo can be uploaded to the free face-matching service.', 'error');
      return;
    }

    document.getElementById('canvas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const controller = new AbortController();
    abortRef.current = controller;
    setIsGenerating(true);
    setProgress(mode === 'face' ? 'Matching your faces — one quality frame…' : 'Starting free concept queue…');
    try {
      if (mode === 'face') await generateFaceSet(selectedScene, selectedOutfit, controller.signal);
      else await generateConceptSet(selectedScene, selectedOutfit, controller.signal);
    } catch (error) {
      if (controller.signal.aborted) {
        showMessage('Generation cancelled.', 'info');
        setGeneratedImages((prev) =>
          prev.map((img) =>
            img.status === 'loading'
              ? { ...img, status: 'error' as const, statusText: undefined, error: 'Cancelled. Retry this frame when ready.' }
              : img,
          ),
        );
      } else {
        showMessage(error instanceof Error ? error.message : 'Generation failed.', 'error');
      }
    } finally {
      abortRef.current = null;
      setIsGenerating(false);
      setProgress(null);
    }
  }, [selectedScene, selectedOutfit, mode, photo, consent, runPreviewSet, generateFaceSet, generateConceptSet, showMessage]);

  const handleRegenerateSingleImage = useCallback(
    async (id: number) => {
      const frame = imagesRef.current.find((img) => img.id === id);
      if (!frame) return;
      const setMode = lastSet?.mode ?? mode;

      if (setMode === 'preview') {
        if (selectedScene && selectedOutfit) {
          const fresh = createPreviewImages(sceneOptions[selectedScene], outfitOptions[selectedOutfit], FRAME_COUNT);
          updateImage(id, { ...fresh[id - 1], id });
        }
        return;
      }
      if (!frame.prompt) {
        showMessage('Cannot regenerate: no prompt found.', 'error');
        return;
      }
      if (setMode === 'face' && (!photo || !consent)) {
        showMessage('Upload your photo and tick the permission box to regenerate face-matched frames.', 'error');
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setIsGenerating(true);
      const seed = Math.floor(Math.random() * 1_000_000_000);
      // Regenerate = another shot: next pose/framing in the shot plan.
      const shotIndex = shotIndexRef.current;
      shotIndexRef.current += 1;
      const regenScene0 = lastSet ? sceneOptions[lastSet.sceneKey] : selectedScene ? sceneOptions[selectedScene] : null;
      const regenOutfit0 = lastSet ? outfitOptions[lastSet.outfitKey] : selectedOutfit ? outfitOptions[selectedOutfit] : null;
      const regenPose = regenScene0 ? pickPoseAt(regenScene0, shotIndex) : null;
      const regenPrompt =
        regenScene0 && regenOutfit0 && regenPose
          ? buildFramePrompt(regenScene0, regenOutfit0, regenPose.description, shotIndex, setMode === 'face' ? 'identity' : 'concept', lastSet?.couple ?? couple)
          : frame.prompt;
      updateImage(id, {
        status: 'loading', url: null, error: undefined, seed,
        title: regenPose ? `${shotIndex + 1}. ${frameCaption(regenPose.description, shotIndex)}` : frame.title,
        prompt: regenPrompt,
        statusText: 'Queued — generating another frame…', progress: 5,
      });
      try {
        if (setMode === 'face') {
          setProgress('Generating another face-matched frame…');
          const regenCouple = lastSet?.couple ?? couple;
          const { frames } = await generateFaceMatchedImages({
            photo: photo!,
            framePrompts: [regenPrompt],
            frameBriefs: regenScene0 && regenOutfit0 && regenPose ? [buildFrameBrief(regenScene0, regenOutfit0, regenPose.description, shotIndex, regenCouple)] : undefined,
            couple: regenCouple,
            seed,
            onProgress: ({ message: progressMessage, percent }) => {
              setProgress(progressMessage);
              updateImage(id, { statusText: progressMessage, progress: percent });
            },
            signal: controller.signal,
          });
          if (!frames[0]) throw new Error('This frame was not returned. Please retry.');
          updateImage(id, { url: frames[0].url, status: 'success', statusText: undefined, progress: 100 });
        } else {
          setProgress('Generating another concept frame…');
          const { url } = await generateConceptImage(
            regenPrompt,
            seed,
            (secondsLeft) => updateImage(id, { statusText: `Free limit: retry in ${secondsLeft}s…` }),
            controller.signal,
          );
          updateImage(id, { url, status: 'success', statusText: undefined, progress: 100 });
        }
        showMessage('New frame ready — earlier frames stay in the history strip below.', 'success');
      } catch (error) {
        const errorMessage = controller.signal.aborted
          ? 'Cancelled. Retry this frame when ready.'
          : error instanceof Error
            ? error.message
            : 'Regeneration failed.';
        updateImage(id, { status: 'error', statusText: undefined, error: errorMessage });
        showMessage(errorMessage, controller.signal.aborted ? 'info' : 'error');
      } finally {
        abortRef.current = null;
        setIsGenerating(false);
        setProgress(null);
      }
    },
    [lastSet, mode, selectedScene, selectedOutfit, photo, consent, couple, updateImage, showMessage],
  );

  const handleDownloadContactSheet = useCallback(async () => {
    const frames = generatedImages
      .filter((img) => img.status === 'success' && img.url)
      .map((img) => ({ url: img.url!, title: img.title }));
    if (frames.length === 0) {
      showMessage('Generate a frame first, then download the contact sheet.', 'error');
      return;
    }
    setIsBuildingSheet(true);
    try {
      const sceneLabel = selectedScene ? sceneOptions[selectedScene].description : 'Pre-Wedding Concepts';
      const suffix =
        (lastSet?.mode ?? mode) === 'preview'
          ? ' (PREVIEW)'
          : (lastSet?.mode ?? mode) === 'concept'
            ? ' (CONCEPT ONLY — faces not matched)'
            : '';
      const blob = await composeContactSheet(frames, `${sceneLabel}${suffix}`);
      downloadBlob(blob, contactSheetDownloadName(sceneLabel));
      showMessage(
        frames.length === generatedImages.length
          ? `Contact sheet downloaded — all ${frames.length} frames in one PNG.`
          : `Contact sheet downloaded — ${frames.length} of ${generatedImages.length} frames (the rest did not finish).`,
        'success',
      );
    } catch (error) {
      console.error('Contact sheet failed:', error);
      showMessage(
        'Contact sheet could not be built (a frame may be cross-origin). Try downloading frames individually.',
        'error',
      );
    } finally {
      setIsBuildingSheet(false);
    }
  }, [generatedImages, selectedScene, lastSet, mode, showMessage]);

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
    const set =
      lastSet ??
      (selectedScene && selectedOutfit ? { sceneKey: selectedScene, outfitKey: selectedOutfit, mode, couple } : null);
    if (!set) {
      showMessage('Pick a scene and outfit first, then download the brief.', 'error');
      return;
    }
    const scene = sceneOptions[set.sceneKey];
    const brief = buildConceptBrief({
      scene,
      outfit: outfitOptions[set.outfitKey],
      frames: generatedImages.map((img) => ({ title: img.title, prompt: img.prompt })),
      previewMode: set.mode === 'preview',
      faceMatched: set.mode === 'face',
      date: new Date().toISOString().slice(0, 10),
    });
    const blob = new Blob([brief], { type: 'text/markdown;charset=utf-8' });
    downloadBlob(blob, conceptBriefDownloadName(scene.description));
    showMessage('Concept brief downloaded — share it with your photographer.', 'success');
  }, [lastSet, selectedScene, selectedOutfit, mode, generatedImages, showMessage]);

  return (
    <div className="shell">
      {message && <MessageBox message={message.text} type={message.type} onDismiss={() => setMessage(null)} />}
      {previewImageUrl && <ImagePreviewModal imageUrl={previewImageUrl} onClose={() => setPreviewImageUrl(null)} />}
      {showPrompts && (
        <PromptModal
          images={generatedImages}
          previewMode={(lastSet?.mode ?? mode) === 'preview'}
          onCopy={handleCopyPrompt}
          onClose={() => setShowPrompts(false)}
        />
      )}
      <Header />
      <main className="studio">
        <aside className="rail" aria-label="Generation controls">
          <InputPanel
            onPhotoChange={setPhoto}
            hasPhoto={photo !== null}
            selectedScene={selectedScene}
            onSceneChange={setSelectedScene}
            selectedOutfit={selectedOutfit}
            onOutfitChange={setSelectedOutfit}
            onGenerate={handleGeneratePhotoshoot}
            onCancel={handleCancel}
            isGenerating={isGenerating}
            progress={progress}
            showMessage={showMessage}
            mode={mode}
            onModeChange={handleModeChange}
            couple={couple}
            onCoupleChange={setCouple}
            consent={consent}
            onConsentChange={setConsent}
            favourites={favourites}
            currentIsFavourite={
              selectedScene !== '' && selectedOutfit !== '' && isFavourite(favourites, selectedScene, selectedOutfit)
            }
            onSaveFavourite={handleSaveFavourite}
            onApplyFavourite={handleApplyFavourite}
            onRemoveFavourite={handleRemoveFavourite}
          />
        </aside>
        <div className="canvas" id="canvas">
          <OutputPanel
            images={generatedImages}
            onRegenerate={handleRegenerateSingleImage}
            onPreview={setPreviewImageUrl}
            isGenerating={isGenerating}
            mode={lastSet?.mode ?? mode}
            onDownloadContactSheet={handleDownloadContactSheet}
            isBuildingSheet={isBuildingSheet}
            onViewPrompts={() => setShowPrompts(true)}
            onDownloadBrief={handleDownloadBrief}
            history={history}
          />
        </div>
      </main>
    </div>
  );
};

export default App;
