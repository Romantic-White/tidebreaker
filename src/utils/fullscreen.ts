interface FullscreenDocument extends Document {
  readonly webkitFullscreenEnabled?: boolean;
  readonly webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Returns true if the current browser exposes standard or WebKit Fullscreen API.
 * Gracefully returns false on iOS Safari where Fullscreen API is unavailable.
 */
export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  const el = document.documentElement as FullscreenElement | null;
  if (!el) return false;
  const hasRequest =
    typeof el.requestFullscreen === 'function' ||
    typeof el.webkitRequestFullscreen === 'function';
  if (!hasRequest) return false;
  if (doc.fullscreenEnabled === false || doc.webkitFullscreenEnabled === false) {
    return false;
  }
  return true;
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
}

export type FullscreenToggleResult = 'entered' | 'exited' | 'unsupported';

export async function toggleFullscreen(): Promise<FullscreenToggleResult> {
  if (typeof document === 'undefined') return 'unsupported';
  const doc = document as FullscreenDocument;
  const root = document.documentElement as FullscreenElement;

  try {
    if (isFullscreenActive()) {
      if (typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === 'function') {
        await doc.webkitExitFullscreen();
      }
      return 'exited';
    }

    if (typeof root.requestFullscreen === 'function') {
      await root.requestFullscreen({ navigationUI: 'hide' }).catch(() => root.requestFullscreen());
      return isFullscreenActive() ? 'entered' : 'unsupported';
    }
    if (typeof root.webkitRequestFullscreen === 'function') {
      await root.webkitRequestFullscreen();
      return isFullscreenActive() ? 'entered' : 'unsupported';
    }
    return 'unsupported';
  } catch {
    return isFullscreenActive() ? 'entered' : 'unsupported';
  }
}

export function onFullscreenChange(listener: (active: boolean) => void): () => void {
  if (typeof document === 'undefined') return () => {};
  const handler = (): void => {
    listener(isFullscreenActive());
  };
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
  return () => {
    document.removeEventListener('fullscreenchange', handler);
    document.removeEventListener('webkitfullscreenchange', handler);
  };
}

/**
 * Renders a crisp linear SVG expand (enter fullscreen) or compress (exit fullscreen) icon.
 */
export function renderFullscreenIcon(container: HTMLElement, active: boolean): void {
  container.textContent = '';
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.9');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute(
    'd',
    active
      ? 'M7.5 3.5V7.5H3.5M12.5 3.5V7.5H16.5M7.5 16.5V12.5H3.5M12.5 16.5V12.5H16.5'
      : 'M3.5 7.5V3.5H7.5M16.5 7.5V3.5H12.5M3.5 12.5V16.5H7.5M16.5 12.5V16.5H12.5',
  );
  svg.appendChild(path);
  container.appendChild(svg);
}
