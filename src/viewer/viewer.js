// Shows a saved copy of a link from Canvas: the page saved with Save page,
// or a file the server downloaded for it. Opened by the popup as
// viewer/viewer.html?ws=<workspace>&doc=<link id>[&copy=<id>][&url=<live url>][&title=<title>].
// The bytes come from the Canvas server, so it works without the site (and
// offline, with a local Canvas). Pages render in a sandboxed frame without
// scripts; links in them open the live web in a new tab.

const params = new URLSearchParams(location.search);
const workspace = params.get('ws') || null;
const linkId = Number(params.get('doc'));
const liveUrl = params.get('url') || '';
const linkTitle = params.get('title') || '';

const titleEl = document.getElementById('viewerTitle');
const metaEl = document.getElementById('viewerMeta');
const selectEl = document.getElementById('copySelect');
const liveLinkEl = document.getElementById('liveLink');
const stage = document.getElementById('stage');
const messageEl = document.getElementById('message');

let objectUrl = null;

function send(type, data) {
  return chrome.runtime.sendMessage({ type, data });
}

function showMessage(text) {
  stage.replaceChildren(messageEl);
  messageEl.textContent = text;
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

function describe(copy) {
  return [
    copy.savedAt ? `Saved ${formatDate(copy.savedAt)}` : 'Saved copy',
    hostOf(copy.sourceUrl || liveUrl) && `from ${hostOf(copy.sourceUrl || liveUrl)}`,
    copy.engine
  ].filter(Boolean).join(' · ');
}

// Links in the page open in a new tab: the frame has no top navigation.
function withBaseTarget(html) {
  const base = '<base target="_blank">';
  const head = html.match(/<head[^>]*>/i);
  return head ? html.replace(head[0], `${head[0]}${base}`) : `${base}${html}`;
}

function decodeBase64(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function show(copy) {
  metaEl.textContent = describe(copy);
  showMessage('Loading…');
  const response = await send('GET_SAVED_COPY', { workspace, documentId: copy.id });
  if (!response?.success) {
    showMessage(`The saved copy could not be read: ${response?.error || 'unknown error'}`);
    return;
  }
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = null;
  const type = (response.contentType || '').split(';')[0].trim().toLowerCase();

  if (response.text !== undefined && (type === 'text/html' || type === 'application/xhtml+xml')) {
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox');
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.title = copy.title;
    frame.srcdoc = withBaseTarget(response.text);
    stage.replaceChildren(frame);
    return;
  }

  const bytes = response.text !== undefined ? new TextEncoder().encode(response.text) : decodeBase64(response.base64);
  objectUrl = URL.createObjectURL(new Blob([bytes], { type: type || 'application/octet-stream' }));
  let element;
  if (type.startsWith('image/') && type !== 'image/svg+xml') {
    element = document.createElement('img');
    element.alt = copy.title;
  } else if (type.startsWith('video/') || type.startsWith('audio/')) {
    element = document.createElement(type.startsWith('video/') ? 'video' : 'audio');
    element.controls = true;
  } else if (type === 'application/pdf' || type.startsWith('text/')) {
    element = document.createElement('iframe');
    if (type !== 'application/pdf') element.setAttribute('sandbox', '');
  }
  if (!element) {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = copy.title;
    link.textContent = `Download ${copy.title}`;
    stage.replaceChildren(link);
    return;
  }
  element.src = objectUrl;
  stage.replaceChildren(element);
}

async function main() {
  if (liveUrl) {
    liveLinkEl.href = liveUrl;
    liveLinkEl.hidden = false;
  }
  titleEl.textContent = linkTitle || liveUrl || 'Saved copy';
  document.title = `Saved: ${linkTitle || hostOf(liveUrl) || 'copy'}`;
  if (!Number.isInteger(linkId) || linkId <= 0) {
    showMessage('No link document given.');
    return;
  }

  const response = await send('GET_SAVED_COPIES', { workspace, documentId: linkId });
  if (!response?.success) {
    showMessage(`Saved copies could not be listed: ${response?.error || 'unknown error'}`);
    return;
  }
  const copies = response.copies || [];
  if (copies.length === 0) {
    showMessage('This link has no saved copy yet. Use Save page in the Canvas popup.');
    return;
  }

  const wanted = Number(params.get('copy'));
  const first = copies.find(copy => copy.id === wanted) || copies[0];
  if (copies.length > 1) {
    for (const copy of copies) {
      const option = document.createElement('option');
      option.value = String(copy.id);
      option.textContent = copy.savedAt ? formatDate(copy.savedAt) : copy.title;
      selectEl.appendChild(option);
    }
    selectEl.value = String(first.id);
    selectEl.hidden = false;
    selectEl.addEventListener('change', () => {
      const copy = copies.find(c => String(c.id) === selectEl.value);
      if (copy) void show(copy);
    });
  }
  await show(first);
}

main().catch(error => showMessage(`Something went wrong: ${error.message}`));
