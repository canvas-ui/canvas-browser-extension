// Saves the page the user is looking at as one self-contained HTML file with
// SingleFile (single-file-core), inside the tab, so the copy carries the
// user's own session: their login, their cookie-banner choice, and no bot
// wall. Injected by the service worker into every frame of the tab (child
// frames answer the top frame's frame-tree requests); the top frame runs
// globalThis.canvasCapturePage() and returns the HTML.
//
// Resources load with the page's fetch first. What the page's CORS rules
// refuse is fetched by the service worker (host permissions apply there) and
// handed back as base64.
import './in-page-only.js';
import * as singlefile from 'single-file-core/single-file.js';

const OPTIONS = {
  removeHiddenElements: true,
  removeUnusedStyles: true,
  removeUnusedFonts: true,
  removeFrames: false,
  compressHTML: true,
  compressCSS: false,
  loadDeferredImages: true,
  loadDeferredImagesMaxIdleTime: 1500,
  loadDeferredImagesNativeTimeout: true,
  removeAlternativeFonts: true,
  removeAlternativeMedias: true,
  removeAlternativeImages: true,
  groupDuplicateImages: true,
  maxSizeDuplicateImages: 512 * 1024,
  blockScripts: true,
  blockVideos: true,
  blockAudios: true,
  blockMixedContent: false,
  saveFavicon: true,
  insertMetaCSP: true,
  insertSingleFileComment: true,
  networkTimeout: 30000,
  maxResourceSizeEnabled: true,
  maxResourceSize: 50,
  acceptHeaders: {
    font: 'application/font-woff2;q=1.0,application/font-woff;q=0.9,*/*;q=0.8',
    image: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
    stylesheet: 'text/css,*/*;q=0.1',
    script: '*/*',
    document: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    video: 'video/webm,video/ogg,video/*;q=0.9,application/ogg;q=0.7,audio/*;q=0.6,*/*;q=0.5',
    audio: 'audio/webm,audio/ogg,audio/wav,audio/*;q=0.9,application/ogg;q=0.7,video/*;q=0.6,*/*;q=0.5'
  }
};

const pageFetch = globalThis.fetch.bind(globalThis);

function decodeBase64(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function backgroundFetch(url, init = {}) {
  const response = await chrome.runtime.sendMessage({ type: 'CAPTURE_FETCH', data: { url, headers: init.headers || {}, referrer: init.referrer || null } });
  if (!response?.success) throw new Error(response?.error || `Fetch failed: ${url}`);
  const headers = new Map(Object.entries(response.headers || {}));
  return {
    status: response.status,
    url: response.url || url,
    headers: { get: name => headers.get(String(name).toLowerCase()) ?? null },
    arrayBuffer: async () => decodeBase64(response.base64)
  };
}

// SingleFile reads { status, url, headers.get(), arrayBuffer() }.
async function captureFetch(url, init = {}) {
  try {
    const response = await pageFetch(url, { cache: 'force-cache', headers: init.headers, referrerPolicy: 'strict-origin-when-cross-origin' });
    if (response.status !== 0) return response;
  } catch {
    // CORS or network refusal in the page: the service worker tries.
  }
  return backgroundFetch(url, init);
}

if (globalThis.top === globalThis) {
  globalThis.canvasCapturePage = async () => {
    const page = await singlefile.getPageData({ ...OPTIONS, url: location.href }, { fetch: captureFetch, frameFetch: captureFetch });
    return { content: page.content, title: page.title || document.title, url: location.href };
  };
}
