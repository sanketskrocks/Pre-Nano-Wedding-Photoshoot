
import React from 'react';
import { GeneratedImage } from '../types';
import { Spinner } from './Spinner';
import { frameDownloadName } from '../lib/filenames';

interface ImageCardProps {
  image: GeneratedImage;
  onRegenerate: (id: number) => void;
  onPreview: (url: string) => void;
  isGenerating: boolean;
}

export const ImageCard: React.FC<ImageCardProps> = ({ image, onRegenerate, onPreview, isGenerating }) => {
  
  const handleDownload = () => {
    if (image.url) {
      const a = document.createElement('a');
      a.href = image.url;
      a.download = frameDownloadName(image.title);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  return (
    <div className="flex flex-col items-center">
      <h4 className="text-sm font-medium text-gray-300 mb-2 text-center h-10">{image.title}</h4>
      <div className="w-full" style={{ aspectRatio: '9 / 16' }}>
        <div className="w-full h-full bg-gray-800 rounded-lg overflow-hidden flex items-center justify-center relative">
          {image.status === 'loading' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-400">
              <Spinner />
              <p className="mt-2 text-pink-300 text-xs">Generating...</p>
            </div>
          )}
          {image.status === 'error' && (
            <div className="absolute inset-0 flex items-center justify-center text-red-400 p-2 text-center text-sm">
              Generation Failed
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
                    <i data-lucide="zoom-in" className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-300"></i>
                </span>
            </button>
          )}
        </div>
      </div>
      <div className="flex space-x-2 mt-2 h-8">
        {image.status === 'success' && (
          <>
            <button
              type="button"
              onClick={handleDownload}
              aria-label={`Download frame: ${image.title}`}
              className="bg-white text-gray-800 text-xs font-medium py-1 px-3 rounded-full hover:bg-gray-100 transition duration-200 flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
              disabled={isGenerating}
            >
              <i data-lucide="download" className="w-3 h-3 inline mr-1"></i> Download
            </button>
            <button
              type="button"
              onClick={() => onRegenerate(image.id)}
              aria-label={`Regenerate frame: ${image.title}`}
              className="bg-yellow-500 text-white text-xs font-medium py-1 px-3 rounded-full hover:bg-yellow-600 transition duration-200 flex items-center disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300"
              disabled={isGenerating}
            >
              <i data-lucide="rotate-ccw" className="w-3 h-3 inline mr-1"></i> Regenerate
            </button>
          </>
        )}
      </div>
    </div>
  );
};