import React from 'react';
import { ImageGrid } from './ImageGrid';
import { Spinner } from './Spinner';
import { GeneratedImage, GenerationMode } from '../types';
import { Icon } from './Icon';
import { sceneArt } from '../lib/sceneArt';

export interface HistoryItem {
  id: string;
  url: string;
  label: string;
}

interface OutputPanelProps {
  images: GeneratedImage[];
  onRegenerate: (id: number) => void;
  onPreview: (url: string) => void;
  isGenerating: boolean;
  mode: GenerationMode;
  onDownloadContactSheet: () => void;
  isBuildingSheet: boolean;
  onViewPrompts: () => void;
  onDownloadBrief: () => void;
  history: HistoryItem[];
}

const GHOSTS: Array<[string, string]> = [
  ['haldiMorning', '85mm · close'],
  ['sangeetNight', '50mm · action'],
  ['mountainSunset', '35mm · wide'],
  ['kyotoCherry', '70mm · intimate'],
];

const EmptyCanvas: React.FC<{ mode: GenerationMode }> = ({ mode }) => (
  <div className="empty">
    <div className="empty-ghosts" aria-hidden="true">
      {GHOSTS.map(([key, label]) => (
        <div key={key} className="ghost" style={{ background: sceneArt(key).background }}>
          <span>{label}</span>
        </div>
      ))}
    </div>
    <h3>
      Your shoot, <em>directed like a film set.</em>
    </h3>
    <p>
      {mode === 'preview'
        ? 'An instant preview card will appear here — pick a scene preset and outfit, then generate.'
        : mode === 'concept'
          ? 'One concept frame will appear here. Faces are generic AI people, not matched to your photo.'
          : 'One quality face-matched frame will appear here — both faces from your photo, free. Regenerate for another shot.'}
    </p>
    <div className="steps">
      <div className="step-card">
        <span className="n">01</span>
        <h4>Add one photo</h4>
        <p>Clear and front-facing. The largest face becomes the identity lock.</p>
      </div>
      <div className="step-card">
        <span className="n">02</span>
        <h4>Pick scene + outfit</h4>
        <p>24 presets from Haldi morning to Kyoto blossom, light locked per scene.</p>
      </div>
      <div className="step-card">
        <span className="n">03</span>
        <h4>Generate free</h4>
        <p>Qwen Image Edit 2511, one quality frame at a time. No signup, no key, no payment — ever.</p>
      </div>
    </div>
  </div>
);

/** Canvas: gallery-first results, toolbar actions, history strip. */
export const OutputPanel: React.FC<OutputPanelProps> = ({
  images, onRegenerate, onPreview, isGenerating, mode,
  onDownloadContactSheet, isBuildingSheet, onViewPrompts, onDownloadBrief, history,
}) => {
  const successCount = images.filter((img) => img.status === 'success' && img.url).length;
  const hasSet = images.length > 0;
  return (
    <section aria-label="Generated photoshoot frames">
      <div className="canvas-head">
        <div>
          <h1 className="canvas-title">
            One photo. <em>One cinematic frame.</em>
          </h1>
          <p className="canvas-sub">
            {mode === 'face'
              ? 'Face-matched pre-wedding frame with photographer-grade prompts — real skin, real light, your faces. Regenerate for another shot.'
              : mode === 'concept'
                ? 'Concept-only frame for mood and styling. Faces are generic AI people, not matched.'
                : 'Instant preview placeholder — switch to Face-matched for a real frame, free.'}
          </p>
        </div>
        {hasSet && (
          <div className="canvas-actions">
            <button
              type="button"
              className="btn"
              onClick={onViewPrompts}
              aria-label="View and copy the prompt behind each frame"
            >
              <Icon name="scroll-text" size={15} /> Prompts
            </button>
            <button
              type="button"
              className="btn"
              onClick={onDownloadBrief}
              aria-label="Download concept brief for the photographer as a Markdown file"
            >
              <Icon name="file-down" size={15} /> Brief
            </button>
            {successCount > 0 && (
              <button
                type="button"
                className="btn primary"
                onClick={onDownloadContactSheet}
                disabled={isGenerating || isBuildingSheet}
                aria-label={`Download contact sheet with all ${successCount} frames in one PNG`}
              >
                {isBuildingSheet ? <Spinner /> : <Icon name="layout-grid" size={15} />}
                Contact sheet
              </button>
            )}
          </div>
        )}
      </div>

      {hasSet ? (
        <ImageGrid images={images} onRegenerate={onRegenerate} onPreview={onPreview} isGenerating={isGenerating} />
      ) : (
        <EmptyCanvas mode={mode} />
      )}

      {history.length > 0 && (
        <div className="history">
          <p className="eyebrow">
            <Icon name="layers" size={13} /> Earlier frames this session
          </p>
          <div className="history-row">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                className="history-item"
                onClick={() => onPreview(item.url)}
                aria-label={`Preview earlier frame: ${item.label}`}
              >
                <img src={item.url} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="canvas-foot">
        100% free — no signup, no key, no payment. Face matching by one free
        quality engine, Qwen-Image-Edit-2511-Fast on Hugging Face: it edits
        from your whole photo aiming for an exact replica of both faces,
        best-effort, about 2 free frames per visitor per day. Concept-only frames by
        Pollinations: faces not matched. Preview cards are placeholders, never
        presented as generations.
      </p>
    </section>
  );
};
