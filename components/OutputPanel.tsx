import React from 'react';
import { ImageGrid } from './ImageGrid';
import { Spinner } from './Spinner';
import { GeneratedImage } from '../types';
import { Icon } from './Icon';

interface OutputPanelProps {
  images: GeneratedImage[];
  onRegenerate: (id: number) => void;
  onPreview: (url: string) => void;
  isGenerating: boolean;
  demoMode: boolean;
  onDownloadContactSheet: () => void;
  isBuildingSheet: boolean;
  onViewPrompts: () => void;
  onDownloadBrief: () => void;
}

const Placeholder: React.FC<{ demoMode: boolean }> = ({ demoMode }) => (
  <div className="text-gray-500 text-center flex-grow flex flex-col justify-center items-center h-full">
    <Icon name="camera" className="mx-auto mb-2 h-10 w-10" />
    <p>
      {demoMode
        ? 'Your demo concept set will appear here — pick a scene and outfit, then generate.'
        : 'Your 4 AI generated images will appear here.'}
    </p>
  </div>
);

export const OutputPanel: React.FC<OutputPanelProps> = ({
  images,
  onRegenerate,
  onPreview,
  isGenerating,
  demoMode,
  onDownloadContactSheet,
  isBuildingSheet,
  onViewPrompts,
  onDownloadBrief,
}) => {
  const successCount = images.filter((img) => img.status === 'success' && img.url).length;

  return (
    <section
      aria-label="Generated photoshoot frames"
      className="flex min-h-[30rem] min-w-0 flex-col rounded-xl bg-gray-900 p-4 shadow-2xl sm:p-6 lg:min-h-0 lg:w-1/2"
    >
      <div className="flex items-center justify-center gap-3 mb-6">
        <h2 className="text-xl font-semibold text-white text-center">Output Results</h2>
        {demoMode && (
          <span className="rounded-full bg-pink-600 px-2.5 py-0.5 text-xs font-bold tracking-widest text-white">
            DEMO
          </span>
        )}
      </div>
      <div className="flex-grow flex flex-col">
        {images.length === 0 ? (
          <Placeholder demoMode={demoMode} />
        ) : (
          <ImageGrid
            images={images}
            onRegenerate={onRegenerate}
            onPreview={onPreview}
            isGenerating={isGenerating}
          />
        )}
      </div>
      {images.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          <button
            type="button"
            onClick={onViewPrompts}
            aria-label="View and copy the prompt behind each frame"
            className="flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 font-semibold text-gray-900 transition hover:bg-pink-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900"
          >
            <Icon name="scroll-text" className="h-4 w-4 shrink-0" />
            <span>View prompts</span>
          </button>
          <button
            type="button"
            onClick={onDownloadBrief}
            aria-label="Download concept brief for the photographer as a Markdown file"
            className="flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 font-semibold text-gray-900 transition hover:bg-pink-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900"
          >
            <Icon name="file-down" className="h-4 w-4 shrink-0" />
            <span>Concept brief (.md)</span>
          </button>
        </div>
      )}
      {successCount > 0 && (
        <button
          type="button"
          onClick={onDownloadContactSheet}
          disabled={isGenerating || isBuildingSheet}
          aria-label={`Download contact sheet with all ${successCount} frames in one PNG`}
          className="mt-3 w-full flex items-center justify-center gap-2 rounded-xl bg-pink-600 px-4 py-3 font-semibold text-white transition hover:bg-pink-500 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900"
        >
          {isBuildingSheet ? (
            <>
              <Spinner />
              <span>Building contact sheet...</span>
            </>
          ) : (
            <>
              <Icon name="layout-grid" className="h-4 w-4 shrink-0" />
              <span className="text-center">Download contact sheet (all {successCount} frames, one PNG)</span>
            </>
          )}
        </button>
      )}
    </section>
  );
};
