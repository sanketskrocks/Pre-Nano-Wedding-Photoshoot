
import React from 'react';
import { GeneratedImage } from '../types';
import { Spinner } from './Spinner';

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
      const safeTitle = image.title.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
      a.download = `pre-wedding-${safeTitle}.png`;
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
             <div className="relative group w-full h-full" onClick={() => onPreview(image.url!)}>
                <img src={image.url} alt={image.title} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-all duration-300 flex items-center justify-center cursor-pointer">
                    <i data-lucide="zoom-in" className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300"></i>
                </div>
            </div>
          )}
        </div>
      </div>
      <div className="flex space-x-2 mt-2 h-8">
        {image.status === 'success' && (
          <>
            <button
              onClick={handleDownload}
              className="bg-white text-gray-800 text-xs font-medium py-1 px-3 rounded-full hover:bg-gray-100 transition duration-200 flex items-center"
              disabled={isGenerating}
            >
              <i data-lucide="download" className="w-3 h-3 inline mr-1"></i> Download
            </button>
            <button
              onClick={() => onRegenerate(image.id)}
              className="bg-yellow-500 text-white text-xs font-medium py-1 px-3 rounded-full hover:bg-yellow-600 transition duration-200 flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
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