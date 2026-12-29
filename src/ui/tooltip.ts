import { appendRichText } from './richText.ts';

const STYLE_ID = 'ps-tooltip-styles';

const TOOLTIP_STYLES = `
.game-tooltip {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 65;
  max-width: min(332px, calc(100vw - 20px));
  max-height: min(64dvh, 340px);
  overflow-y: auto;
  padding: 8px 11px 9px;
  border-radius: 2px;
  border: 1px solid var(--border);
  border-top: 2px solid var(--accent-bright, var(--accent));
  background: var(--surface-elevated, rgba(11, 32, 40, 0.97));
  color: var(--text);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.5;
  letter-spacing: 0.015em;
  white-space: normal;
  word-break: break-word;
  pointer-events: none;
  opacity: 0;
  transform: translateY(3px);
  transition: opacity 0.11s ease-out, transform 0.11s ease-out;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.72);
  backdrop-filter: none;
  clip-path: polygon(
    0 0,
    100% 0,
    100% calc(100% - 8px),
    calc(100% - 8px) 100%,
    0 100%
  );
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

.game-tooltip::after {
  content: '';
  position: absolute;
  left: var(--tip-notch-x, 14px);
  width: 14px;
  height: 2px;
  background: var(--accent-bright, var(--accent));
  transform: translateX(-50%);
  opacity: 0.85;
  pointer-events: none;
}

.game-tooltip[data-placement='top']::after {
  bottom: 0;
  top: auto;
}

.game-tooltip[data-placement='bottom']::after {
  top: 0;
  bottom: auto;
}

.game-tooltip[data-placement='left']::after,
.game-tooltip[data-placement='right']::after {
  display: none;
}

.game-tooltip[data-placement='bottom'] {
  transform: translateY(-3px);
}

.game-tooltip[data-placement='left'] {
  transform: translateX(3px);
}

.game-tooltip[data-placement='right'] {
  transform: translateX(-3px);
}

.game-tooltip.visible {
  opacity: 1;
  transform: translate(0, 0);
}

.game-tooltip-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--accent-bright, var(--accent));
  padding-bottom: 5px;
  margin-bottom: 5px;
  border-bottom: 1px solid var(--hairline, rgba(255, 255, 255, 0.16));
}

.game-tooltip-body {
  color: var(--text);
  font-size: 11.8px;
  line-height: 1.5;
}

.game-tooltip-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.game-tooltip-list li {
  position: relative;
  padding-left: 11px;
  color: var(--text);
  font-size: 11.8px;
  line-height: 1.48;
}

.game-tooltip-list li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0.54em;
  width: 4px;
  height: 4px;
  background: var(--accent);
}

.game-tooltip .num-val,
.game-tooltip .stat-val {
  font-family: var(--font-mono, ui-monospace, 'Cascadia Mono', Consolas, monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  color: var(--text);
  text-shadow: none;
}

.game-tooltip .kw {
  padding: 0;
  margin: 0 1px;
  border: none;
  border-bottom: 1px solid currentColor;
  border-radius: 0;
  background: transparent;
  font-weight: 700;
  line-height: 1.35;
}
`;

function ensureTooltipStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = TOOLTIP_STYLES;
  document.head.appendChild(style);
}

/**
 * Precision optical-caliper structured tooltip controller.
 * - Lifts native `title` attributes into `data-tip` so browser-default tooltips never appear.
 * - Renders structured rich text (`[关键词]` and `{数值}`) in a crisp 2px / chamfered frame.
 * - Clamps cleanly inside any desktop/mobile viewport with 4-way fallback and caliper notch tracking.
 */
export function initGameTooltips(): () => void {
  ensureTooltipStyles();

  const tipEl = document.createElement('div');
  tipEl.className = 'game-tooltip';
  tipEl.setAttribute('role', 'tooltip');
  tipEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tipEl);

  let activeTarget: HTMLElement | null = null;
  let pendingTarget: HTMLElement | null = null;
  let showTimer: ReturnType<typeof setTimeout> | null = null;
  let lastClickAt = 0;
  let visible = false;

  const clearPending = (): void => {
    pendingTarget = null;
    if (showTimer !== null) {
      clearTimeout(showTimer);
      showTimer = null;
    }
  };

  const liftNativeTitle = (el: HTMLElement): void => {
    const nativeTitle = el.getAttribute('title');
    if (nativeTitle !== null) {
      if (nativeTitle.trim().length > 0 && !el.hasAttribute('data-tip')) {
        el.setAttribute('data-tip', nativeTitle.trim());
      }
      el.removeAttribute('title');
    }
  };

  // Sweep any initial [title] nodes on startup
  document.querySelectorAll<HTMLElement>('[title]').forEach(liftNativeTitle);

  const hide = (): void => {
    clearPending();
    activeTarget = null;
    if (!visible) return;
    visible = false;
    tipEl.classList.remove('visible');
    tipEl.setAttribute('aria-hidden', 'true');
  };

  const renderStructuredTip = (rawText: string): void => {
    tipEl.textContent = '';

    // 1. Explicit newline or pipe-delimited segments
    const rawLines = rawText
      .split(/\n+|\s*[|｜]\s*/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    if (rawLines.length === 0) return;

    // 2. Single line containing legacy ` · ` separator: split into clean header + detail without middle dot
    if (rawLines.length === 1) {
      const single = rawLines[0];
      const dotIdx = single.indexOf(' · ');
      if (dotIdx > 0 && dotIdx <= 24) {
        const headText = single.slice(0, dotIdx).trim();
        const restText = single.slice(dotIdx + 3).trim();
        const subClauses = restText
          .split(/\s*·\s*|；/)
          .map((s) => s.trim())
          .filter((s) => s.length > 0);

        const head = document.createElement('div');
        head.className = 'game-tooltip-head';
        appendRichText(head, headText);
        tipEl.appendChild(head);

        if (subClauses.length > 1) {
          const list = document.createElement('ul');
          list.className = 'game-tooltip-list';
          for (const clause of subClauses) {
            const li = document.createElement('li');
            appendRichText(li, clause);
            list.appendChild(li);
          }
          tipEl.appendChild(list);
        } else if (restText.length > 0) {
          const body = document.createElement('div');
          body.className = 'game-tooltip-body';
          appendRichText(body, restText);
          tipEl.appendChild(body);
        }
        return;
      }

      const body = document.createElement('div');
      body.className = 'game-tooltip-body';
      appendRichText(body, single);
      tipEl.appendChild(body);
      return;
    }

    // Multiple structured lines: first line as crisp header, remaining as square-pipped rows
    const head = document.createElement('div');
    head.className = 'game-tooltip-head';
    appendRichText(head, rawLines[0]);
    tipEl.appendChild(head);

    if (rawLines.length === 2) {
      const body = document.createElement('div');
      body.className = 'game-tooltip-body';
      appendRichText(body, rawLines[1]);
      tipEl.appendChild(body);
      return;
    }

    const list = document.createElement('ul');
    list.className = 'game-tooltip-list';
    for (let i = 1; i < rawLines.length; i++) {
      const li = document.createElement('li');
      appendRichText(li, rawLines[i]);
      list.appendChild(li);
    }
    tipEl.appendChild(list);
  };

  const positionTooltip = (anchor: HTMLElement): void => {
    if (!anchor.isConnected) {
      hide();
      return;
    }
    const rect = anchor.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      hide();
      return;
    }

    const margin = 10;
    const gap = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const tipRect = tipEl.getBoundingClientRect();
    const tipW = tipRect.width;
    const tipH = tipRect.height;

    const anchorCenterX = rect.left + rect.width * 0.5;
    const anchorCenterY = rect.top + rect.height * 0.5;

    let placement: 'top' | 'bottom' | 'right' | 'left' = 'top';
    let left = Math.max(margin, Math.min(vw - tipW - margin, anchorCenterX - tipW * 0.5));
    let top = rect.top - tipH - gap;

    if (top < margin) {
      const bottomTop = rect.bottom + gap;
      if (bottomTop + tipH <= vh - margin) {
        placement = 'bottom';
        top = bottomTop;
      } else if (rect.right + gap + tipW <= vw - margin) {
        placement = 'right';
        left = rect.right + gap;
        top = Math.max(margin, Math.min(vh - tipH - margin, anchorCenterY - tipH * 0.5));
      } else if (rect.left - gap - tipW >= margin) {
        placement = 'left';
        left = rect.left - gap - tipW;
        top = Math.max(margin, Math.min(vh - tipH - margin, anchorCenterY - tipH * 0.5));
      } else {
        placement = rect.top >= vh - rect.bottom ? 'top' : 'bottom';
        top =
          placement === 'top'
            ? Math.max(margin, rect.top - tipH - gap)
            : Math.min(vh - tipH - margin, rect.bottom + gap);
      }
    }

    const notchX = Math.max(12, Math.min(tipW - 14, anchorCenterX - left));
    tipEl.dataset.placement = placement;
    tipEl.style.setProperty('--tip-notch-x', `${Math.round(notchX)}px`);
    tipEl.style.left = `${Math.round(left)}px`;
    tipEl.style.top = `${Math.round(top)}px`;
  };

  const showFor = (target: HTMLElement): void => {
    liftNativeTitle(target);
    const text = target.getAttribute('data-tip')?.trim();
    if (!text) {
      hide();
      return;
    }

    activeTarget = target;
    renderStructuredTip(text);
    if (!visible) {
      visible = true;
      tipEl.classList.add('visible');
      tipEl.setAttribute('aria-hidden', 'false');
    }
    positionTooltip(target);
  };

  const findTipHost = (node: EventTarget | null): HTMLElement | null => {
    if (!(node instanceof Element)) return null;
    const host = node.closest<HTMLElement>('[data-tip], [title]');
    if (!host) return null;
    liftNativeTitle(host);
    return host.hasAttribute('data-tip') ? host : null;
  };

  const scheduleShowFor = (target: HTMLElement): void => {
    if (visible && activeTarget === target) return;
    clearPending();
    pendingTarget = target;
    showTimer = setTimeout(() => {
      showTimer = null;
      if (pendingTarget === target && target.isConnected) {
        pendingTarget = null;
        showFor(target);
      }
    }, 220);
  };

  const onPointerOver = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    const host = findTipHost(e.target);
    if (host) {
      if (host !== activeTarget && host !== pendingTarget) {
        if (visible) hide();
        scheduleShowFor(host);
      }
    } else if (activeTarget || pendingTarget) {
      hide();
    }
  };

  const onPointerOut = (e: PointerEvent): void => {
    if (!activeTarget && !pendingTarget) return;
    const nextHost = findTipHost(e.relatedTarget);
    if (nextHost && (nextHost === activeTarget || nextHost === pendingTarget)) return;
    if (nextHost) {
      if (visible) hide();
      scheduleShowFor(nextHost);
    } else {
      hide();
    }
  };

  const onFocusIn = (e: FocusEvent): void => {
    if (performance.now() - lastClickAt < 380) return;
    const host = findTipHost(e.target);
    if (host) showFor(host);
  };

  const onFocusOut = (): void => {
    hide();
  };

  const onPointerDown = (): void => {
    lastClickAt = performance.now();
    hide();
  };

  const onClick = (): void => {
    lastClickAt = performance.now();
    hide();
  };

  const onKeyDown = (): void => {
    hide();
  };

  document.addEventListener('pointerover', onPointerOver, true);
  document.addEventListener('pointerout', onPointerOut, true);
  document.addEventListener('focusin', onFocusIn, true);
  document.addEventListener('focusout', onFocusOut, true);
  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('touchstart', hide, { passive: true, capture: true });
  window.addEventListener('scroll', hide, { passive: true, capture: true });
  window.addEventListener('wheel', hide, { passive: true });
  window.addEventListener('blur', hide);
  window.addEventListener('resize', hide);
  window.addEventListener('keydown', onKeyDown, true);

  return () => {
    clearPending();
    document.removeEventListener('pointerover', onPointerOver, true);
    document.removeEventListener('pointerout', onPointerOut, true);
    document.removeEventListener('focusin', onFocusIn, true);
    document.removeEventListener('focusout', onFocusOut, true);
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('touchstart', hide, true);
    window.removeEventListener('scroll', hide, true);
    window.removeEventListener('wheel', hide);
    window.removeEventListener('blur', hide);
    window.removeEventListener('resize', hide);
    window.removeEventListener('keydown', onKeyDown, true);
    tipEl.remove();
  };
}

export const initTooltips = initGameTooltips;
