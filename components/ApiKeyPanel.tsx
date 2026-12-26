import React, { useState } from 'react';
import { isValidApiKey } from '../lib/apiKey';

interface ApiKeyPanelProps {
  /** A key was baked in at build time via GEMINI_API_KEY (.env.local). */
  hasEnvKey: boolean;
  /** Masked runtime key (e.g. "••••wxyz") when one is active, else null. */
  runtimeKeyMasked: string | null;
  /** Save a pasted key for this tab session. Returns false if rejected. */
  onSaveKey: (key: string) => boolean;
  onClearKey: () => void;
}

/**
 * Bring-your-own-key panel: paste a free Gemini API key to generate real
 * frames on the live demo. The key is kept in sessionStorage only (this
 * browser tab), is never logged, and is sent nowhere except Google's
 * Gemini API.
 */
export const ApiKeyPanel: React.FC<ApiKeyPanelProps> = ({
  hasEnvKey,
  runtimeKeyMasked,
  onSaveKey,
  onClearKey,
}) => {
  const [draft, setDraft] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    if (!isValidApiKey(draft)) {
      setError('That does not look like an API key — paste the key exactly as Google gave it, with no spaces.');
      return;
    }
    if (onSaveKey(draft)) {
      setDraft('');
      setShowKey(false);
      setError(null);
    } else {
      setError('That key could not be saved. Check it and try again.');
    }
  };

  return (
    <section
      aria-labelledby="apiKeyPanelLabel"
      className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 space-y-3"
    >
      <div>
        <p id="apiKeyPanelLabel" className="text-sm font-semibold text-gray-800">
          Your Gemini API key (free)
        </p>
        <p className="text-xs text-gray-600 mt-1">
          Paste your own key to generate real AI frames here.{' '}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-pink-700 underline underline-offset-2 hover:text-pink-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 rounded"
          >
            Get a free key
          </a>{' '}
          from Google AI Studio.
        </p>
      </div>

      {hasEnvKey && (
        <p className="text-xs text-gray-600" role="status">
          A key is already configured via environment (<code>.env</code>) — real generation is ready.
          Pasting a key here overrides it for this session only.
        </p>
      )}

      {runtimeKeyMasked ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-green-800" role="status">
            Key active (session only) <span className="font-mono">{runtimeKeyMasked}</span>
          </p>
          <button
            type="button"
            onClick={onClearKey}
            className="text-xs font-semibold text-red-700 underline underline-offset-2 hover:text-red-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded"
          >
            Clear key
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <label htmlFor="geminiApiKeyInput" className="sr-only">
            Gemini API key
          </label>
          <div className="flex gap-2">
            <input
              id="geminiApiKeyInput"
              type={showKey ? 'text' : 'password'}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') handleSave();
              }}
              placeholder="Paste your Gemini API key"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={error !== null}
              aria-describedby={error ? 'geminiApiKeyError' : undefined}
              className="min-w-0 flex-1 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-pressed={showKey}
              className="shrink-0 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
            >
              {showKey ? 'Hide' : 'Show'}
            </button>
          </div>
          {error && (
            <p id="geminiApiKeyError" role="alert" className="text-xs font-medium text-red-700">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={draft.trim().length === 0}
            className="w-full rounded-lg bg-amber-500 px-3 py-2 text-sm font-bold text-white shadow hover:bg-amber-600 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
          >
            Save for this session
          </button>
        </div>
      )}

      <ul className="list-disc pl-4 text-xs text-gray-600 space-y-1">
        <li>
          Your key stays in <strong>this browser tab session only</strong> (sessionStorage) and is
          cleared when you close the tab. It is never stored permanently.
        </li>
        <li>It is sent nowhere except Google&rsquo;s Gemini API, directly from your browser.</li>
        <li>
          Never share your key with anyone, and only paste it on sites you trust — anyone with the
          key can use your quota.
        </li>
      </ul>
    </section>
  );
};
