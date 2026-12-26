/**
 * Safe browser downloads that never navigate the app away.
 *
 * The anchor is given a download filename and rel="noopener", clicked,
 * then removed. Object URLs are revoked only after a delay: revoking
 * synchronously right after click() can cancel the download (or, in
 * embedded webviews that navigate to the blob, leave a blank page).
 */

const REVOKE_DELAY_MS = 10_000;

export function triggerDownload(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  try {
    a.click();
  } finally {
    a.remove();
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  try {
    triggerDownload(objectUrl, filename);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), REVOKE_DELAY_MS);
  }
}
