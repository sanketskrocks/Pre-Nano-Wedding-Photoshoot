import React, { useState, useCallback } from 'react';
import { Message } from '../types';
import { Spinner } from './Spinner';
import { Icon } from './Icon';

interface ImageUploaderProps {
  /** The selected photo file, or null. Kept in memory only until generate. */
  onPhotoChange: (photo: Blob | null) => void;
  showMessage: (text: string, type: Message['type']) => void;
  /** In concept/preview modes the photo is optional and never uploaded. */
  optional: boolean;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({ onPhotoChange, showMessage, optional }) => {
  const [preview, setPreview] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const processFile = useCallback(
    (file: File | null) => {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showMessage('Please upload a valid image file.', 'error');
        return;
      }
      setIsProcessing(true);
      try {
        setPreview((previous) => {
          if (previous) URL.revokeObjectURL(previous);
          return URL.createObjectURL(file);
        });
        onPhotoChange(file);
      } catch (error) {
        console.error('Failed to process image:', error);
        showMessage('Failed to process image.', 'error');
        onPhotoChange(null);
      } finally {
        setIsProcessing(false);
      }
    },
    [onPhotoChange, showMessage],
  );

  const removePhoto = () => {
    setPreview((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
    onPhotoChange(null);
  };

  const borderStyle = isDraggingOver ? 'border-pink-600 bg-pink-100' : 'border-pink-500 hover:bg-pink-50';

  return (
    <div className="bg-pink-50 p-6 rounded-xl shadow-inner border border-pink-200">
      <h2 className="text-xl font-semibold text-gray-800 mb-4">
        1. Your Photo {optional ? '(optional in this mode)' : '(face will be matched)'}
      </h2>
      <label
        htmlFor="imageUpload"
        className={`upload-area text-pink-600 group w-full relative cursor-pointer flex items-center justify-center p-2 h-28 border-2 border-dashed rounded-xl transition-colors focus-within:ring-2 focus-within:ring-pink-500 focus-within:ring-offset-2 ${borderStyle}`}
        onDragOver={(e) => e.preventDefault()}
        onDragEnter={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDraggingOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingOver(false);
          processFile(e.dataTransfer.files?.[0] ?? null);
        }}
      >
        <input
          type="file"
          id="imageUpload"
          accept="image/*"
          onChange={(event) => processFile(event.target.files?.[0] ?? null)}
          className="sr-only"
          disabled={isProcessing}
          aria-label="Upload a clear photo — the largest, clearest face will be matched"
        />
        {preview && !isProcessing && (
          <img src={preview} alt="Your uploaded reference" className="w-full h-full object-cover rounded-lg" />
        )}
        {!preview && !isProcessing && (
          <div className="text-center">
            <Icon name="image-plus" className="mx-auto mb-1 h-6 w-6" />
            <p className="text-sm font-medium group-hover:underline">Upload Photo</p>
          </div>
        )}
        {isProcessing && <Spinner />}
      </label>
      {preview && (
        <button
          type="button"
          onClick={removePhoto}
          className="mt-2 text-xs font-medium text-pink-700 underline underline-offset-2 hover:text-pink-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 rounded"
        >
          Remove photo
        </button>
      )}
      <p className="text-sm text-pink-600 mt-2 text-center">
        {optional ? (
          <>
            Optional inspiration only in this mode — <strong>your photo is not uploaded
            anywhere</strong> and faces in the frames will <strong>not</strong> match it.
          </>
        ) : (
          <>
            Use a clear, front-facing photo. The <strong>largest, clearest face</strong> is
            matched exactly; in a couple photo the partner is AI-generated. Only upload
            photos of people who agreed to this.
          </>
        )}
      </p>
    </div>
  );
};
