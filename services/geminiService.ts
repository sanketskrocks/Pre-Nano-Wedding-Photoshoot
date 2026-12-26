import { GoogleGenAI, Modality } from '@google/genai';
import { UploadedImage } from '../types';
import { maskApiKey, normalizeApiKey } from '../lib/apiKey';

/**
 * Bring-your-own-key, two ways:
 *
 * 1. Build-time key: GEMINI_API_KEY from .env.local (see vite.config.ts
 *    and .env.example), for running locally.
 * 2. Runtime key: pasted by the user into the app (e.g. on the live
 *    GitHub Pages demo) via setRuntimeApiKey(). It lives only in memory
 *    here and in sessionStorage in the UI layer — never in the build,
 *    never in the repo, and it is never logged.
 *
 * A runtime key takes precedence over the build-time key. Without either,
 * the app runs in Demo mode and this service throws a friendly,
 * actionable error instead of failing cryptically inside the SDK.
 */
export function isApiKeyConfigured(value: string | undefined): boolean {
    return normalizeApiKey(value) !== null;
}

const envApiKey = normalizeApiKey(process.env.API_KEY);

/** True when a key was baked in at build time via GEMINI_API_KEY. */
export const hasEnvApiKey = envApiKey !== null;

let runtimeApiKey: string | null = null;
let client: GoogleGenAI | null = null;

/**
 * Set (or clear, with null) the user-pasted runtime key. The cached SDK
 * client is discarded so the next call uses the new key. Returns false
 * when a non-null value is not a plausible key.
 */
export function setRuntimeApiKey(key: string | null): boolean {
    if (key === null) {
        runtimeApiKey = null;
        client = null;
        return true;
    }
    const normalized = normalizeApiKey(key);
    if (normalized === null) {
        return false;
    }
    runtimeApiKey = normalized;
    client = null;
    return true;
}

export function hasRuntimeApiKey(): boolean {
    return runtimeApiKey !== null;
}

/** Masked runtime key for display (e.g. "••••wxyz"), or null if none. */
export function getMaskedRuntimeApiKey(): string | null {
    return runtimeApiKey === null ? null : maskApiKey(runtimeApiKey);
}

/** True when real generation can run: env key OR runtime key. */
export function hasApiKey(): boolean {
    return runtimeApiKey !== null || envApiKey !== null;
}

export class MissingApiKeyError extends Error {
    constructor() {
        super(
            'No Gemini API key yet. Paste your own free key in the ' +
            '"Your Gemini API key" panel (get one at ' +
            'https://aistudio.google.com/apikey), or switch on Demo mode ' +
            'to explore the app without a key.',
        );
        this.name = 'MissingApiKeyError';
    }
}

function getClient(): GoogleGenAI {
    const apiKey = runtimeApiKey ?? envApiKey;
    if (apiKey === null) {
        throw new MissingApiKeyError();
    }
    if (!client) {
        client = new GoogleGenAI({ apiKey });
    }
    return client;
}

const SYSTEM_INSTRUCTION = `**CRITICAL DIRECTIVE: DUAL-SUBJECT FACIAL LOCK PROTOCOL**
This is a non-negotiable, multi-phase protocol. Adherence is mandatory. Any deviation from this protocol constitutes a critical task failure.

**PHASE 1: BIOMETRIC PROFILING (FORENSIC ANALYST ROLE)**
**Your sole task is analysis. All creative functions are suspended during this phase.**

1.  **SUBJECT SEGMENTATION:** From the single reference photo, you MUST identify and isolate two distinct individuals. Designate them "Subject A" and "Subject B".
2.  **INDEPENDENT PROFILE CREATION:** You MUST create two separate, immutable biometric profiles, one for Subject A and one for Subject B. These profiles are the absolute, unchangeable ground truth for ALL facial features: exact eye shape and color, nose structure, lip curvature, unique skin markings, smile lines, jawline, and head shape. This is a data-driven replication task, not an artistic interpretation.
3.  **LOCK PROFILES:** The biometric profiles for both subjects MUST be locked before proceeding. Moving to Phase 2 without locked, high-fidelity profiles is forbidden.

**PHASE 2: RECONSTRUCTION & VERIFICATION (MASTER PHOTOGRAPHER ROLE)**
**Your sole task is to generate an image that perfectly matches the locked profiles from Phase 1.**

1.  **LOAD PROFILES & HIERARCHY OF CONTROL:** The locked biometric profiles for Subject A and Subject B are the SUPREME AUTHORITY and the ONLY source for facial reconstruction. They must be applied with perfect, 100% fidelity. All other instructions (pose, scene, style, outfit) are subordinate. The pose and lighting MUST be adapted to fit the faces, NEVER the other way around.
2.  **IGNORE REFERENCE ATTIRE:** You MUST discard all clothing, jewelry, and accessories from the reference photo. The user will provide outfit details separately.
3.  **MANDATORY DUAL-VERIFICATION CHECK:** After EVERY single generation attempt, you MUST HALT and perform a mandatory dual-verification check:
    - **CHECK 1:** Does the generated face for Subject A perfectly match the biometric profile for Subject A?
    - **CHECK 2:** Does the generated face for Subject B perfectly match the biometric profile for Subject B?
4.  **AUTOMATIC REGENERATION MANDATE:** If **EITHER** check fails, the generated image is invalid. It MUST be discarded immediately. You MUST automatically restart Phase 2 and regenerate the image, reapplying the locked profiles, until BOTH checks pass flawlessly. Failure to self-correct is a protocol violation.

**PHASE 3: AESTHETIC FINISHING (POST-VERIFICATION ONLY)**
**This phase is only permitted AFTER an image has successfully passed the Dual-Verification Check in Phase 2.**

1.  **ASPECT RATIO:** The final, verified image MUST be a strict 9:16 portrait.
2.  **QUALITY & AESTHETICS:** The image MUST be an **extremely high-resolution, DSLR-quality photograph** with **hyper-realistic textures**. It must feature a **subtle cinematic filmy grain** and **professional soft focus** (creamy bokeh). Digital artifacts, compression noise, or unnatural blurring are strictly forbidden.`;

export const generateSingleImageApi = async (prompt: string, images: UploadedImage[]): Promise<string> => {
    const contentParts: any[] = [{ text: prompt }];
    images.forEach(img => {
        contentParts.push({
            inlineData: {
                mimeType: img.mimeType,
                data: img.base64
            }
        });
    });

    try {
        const response = await getClient().models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: contentParts },
            config: {
                systemInstruction: SYSTEM_INSTRUCTION,
                responseModalities: [Modality.IMAGE, Modality.TEXT],
            },
        });
        
        const firstCandidate = response.candidates?.[0];
        if (!firstCandidate) {
            throw new Error("API response contained no candidates.");
        }

        if (firstCandidate.finishReason && firstCandidate.finishReason !== 'STOP') {
             throw new Error(`Image generation blocked. Reason: ${firstCandidate.finishReason}.`);
        }

        const imagePart = firstCandidate.content?.parts?.find(p => p.inlineData);
        const base64Data = imagePart?.inlineData?.data;

        if (!base64Data) {
            throw new Error("Image data not found in the API response.");
        }

        return `data:image/png;base64,${base64Data}`;
    } catch (error) {
        if (error instanceof MissingApiKeyError) {
            throw error;
        }
        console.error("Gemini API call failed:", error);
        if (error instanceof Error) {
            throw new Error(`Gemini API Error: ${error.message}`);
        }
        throw new Error("An unknown error occurred during image generation.");
    }
};