import React, { useEffect, useRef } from 'react';
import { GeneratedImage } from '../types';

interface PromptModalProps {
  images: GeneratedImage[];
  demoMode: boolean;
  onCopy: (text: string, label: string) => void;
  onClose: () => void;
}

/**
 * Prompt transparency: view and copy the exact prompt behind every frame.
 * Works identically in Demo mode (demo frames carry the real prompt).
 */
export const PromptModal: React.FC<PromptModalProps> = ({ images, demoMode, onCopy, onClose }) => {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const withPrompts = images.filter((img) => img.prompt);

  useEffect(() => {
    closeButtonRef.current?.focus();
    if (window.lucide) {
      window.lucide.createIcons();
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'auto';
    };
  }, [onClose]);

  const copyAll = () => {
    const text = withPrompts.map((img) => `--- ${img.title} ---\n${img.prompt}`).join('\n\n');
    onCopy(text, 'All prompts');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="promptModalTitle"
      className="fixed inset-0 bg-black bg-opacity-70 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-2">
          <h2 id="promptModalTitle" className="text-lg font-bold text-gray-900">
            Frame prompts{demoMode ? ' (DEMO set)' : ''}
          </h2>
          <button
            type="button"
            ref={closeButtonRef}
            onClick={onClose}
            aria-label="Close prompt viewer"
            className="rounded-full text-gray-500 hover:text-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
          >
            <i data-lucide="x" className="w-6 h-6" aria-hidden="true"></i>
          </button>
        </div>
        <p className="text-sm text-gray-500 mb-4">
          The exact prompt behind each frame — shared set instructions lock scene, outfit and
          lighting; each frame adds its pose. Copy one, or all of them.
        </p>
        {withPrompts.length === 0 ? (
          <p className="text-sm text-gray-500">Generate a set first — prompts will appear here.</p>
        ) : (
          <>
            <button
              type="button"
              onClick={copyAll}
              aria-label="Copy all frame prompts"
              className="mb-4 rounded-full bg-pink-600 px-4 py-2 text-sm font-semibold text-white hover:bg-pink-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 focus-visible:ring-offset-2"
            >
              Copy all {withPrompts.length} prompts
            </button>
            <div className="space-y-5">
              {withPrompts.map((img) => (
                <section key={img.id} aria-label={`Prompt for ${img.title}`}>
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <h3 className="text-sm font-semibold text-gray-800">{img.title}</h3>
                    <button
                      type="button"
                      onClick={() => onCopy(img.prompt!, `Prompt for ${img.title}`)}
                      aria-label={`Copy prompt for ${img.title}`}
                      className="shrink-0 rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700 hover:bg-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
                    >
                      Copy
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={img.prompt!}
                    rows={7}
                    aria-label={`Prompt text for ${img.title}`}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs leading-relaxed text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
                  />
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
