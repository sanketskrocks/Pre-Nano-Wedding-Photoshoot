
import React from 'react';
import { GeneratedImage } from '../types';
import { Spinner } from './Spinner';
import { frameDownloadName } from '../lib/filenames';
import { triggerDownload } from '../lib/download';
import { Icon } from './Icon';

interface ImageCardProps {
  image: GeneratedImage;
  onRegenerate: (id: number) => void;
  onPreview: (url: string) => void;
  isGenerating: boolean;
}

export const ImageCard: React.FC<ImageCardProps> = ({ image, onRegenerate, onPreview, isGenerating }) => {
  
  const handleDownload = () => {
    if (image.url) {
      triggerDownload(image.url, frameDownloadName(image.title));
    }
  };

  return (
    <div className="flex min-w-0 flex-col items-center">
      <h4 className="mb-2 min-h-10 w-full break-words px-1 text-center text-[13px] font-medium leading-snug text-gray-300 sm:text-sm">{image.title}</h4>
      <div className="w-full" style={{ aspectRatio: '9 / 16' }}>
        <div className="w-full h-full bg-gray-800 rounded-lg overflow-hidden flex items-center justify-center relative">
          {image.status === 'loading' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-gray-400">
              <Spinner />
              <p className="mt-2 text-center text-pink-300 text-xs" aria-live="polite">
                {image.statusText ?? 'Generating...'}
              </p>
            </div>
          )}
          {image.status === 'error' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-3 text-center">
              <p className="text-red-300 text-xs leading-relaxed">
                {image.error ?? 'Generation failed.'}
              </p>
              <button
                type="button"
                onClick={() => onRegenerate(image.id)}
                aria-label={`Retry frame: ${image.title}`}
                className="rounded-full bg-yellow-500 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-yellow-600 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300"
                disabled={isGenerating}
              >
                Retry frame
              </button>
            </div>
          )}
          {image.url && image.status === 'success' && (
             <button
                type="button"
                className="relative group block w-full h-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
                onClick={() => onPreview(image.url!)}
                aria-label={`Preview frame: ${image.title}`}
             >
                <img src={image.url} alt={image.title} className="w-full h-full object-cover" />
                <span className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 group-focus-visible:bg-opacity-40 transition-all duration-300 flex items-center justify-center" aria-hidden="true">
                    <Icon name="zoom-in" className="h-8 w-8 text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100" />
                </span>
            </button>
          )}
        </div>
      </div>
      <div className="mt-2 flex w-full flex-col gap-2 min-[420px]:flex-row">
        {image.status === 'success' && (
          <>
            <button
              type="button"
              onClick={handleDownload}
              aria-label={`Download frame: ${image.title}`}
              className="flex min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-white px-2 py-1.5 text-[11px] font-medium text-gray-800 transition duration-200 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 sm:px-3 sm:text-xs"
              disabled={isGenerating}
            >
              <Icon name="download" className="mr-1 h-3 w-3 shrink-0" /> Download
            </button>
            <button
              type="button"
              onClick={() => onRegenerate(image.id)}
              aria-label={`Regenerate frame: ${image.title}`}
              className="flex min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-yellow-500 px-2 py-1.5 text-[11px] font-medium text-white transition duration-200 hover:bg-yellow-600 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 sm:px-3 sm:text-xs"
              disabled={isGenerating}
            >
              <Icon name="rotate-ccw" className="mr-1 h-3 w-3 shrink-0" /> Regenerate
            </button>
          </>
        )}
      </div>
    </div>
  );
};