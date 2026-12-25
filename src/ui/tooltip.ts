/**
 * Custom Tidebreaker-themed geometric tooltip controller.
 * Lifts any native `title` attribute into `data-tip` so the OS/browser default
 * tooltip never appears, and renders a crisp neon-bordered floating card that
 * stays clamped inside the viewport and hides cleanly on touch/click/scroll.
 */
export function initGameTooltips(): () => void {
  const tipEl = document.createElement('div');
  tipEl.className = 'game-tooltip';
  tipEl.setAttribute('role', 'tooltip');
  tipEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tipEl);

  let activeTarget: HTMLElement | null = null;
  let visible = false;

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
    activeTarget = null;
    if (!visible) return;
    visible = false;
    tipEl.classList.remove('visible');
    tipEl.setAttribute('aria-hidden', 'true');
  };

  const positionTooltip = (anchor: HTMLElement): void => {
    const rect = anchor.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      hide();
      return;
    }

    const margin = 10;
    const gap = 9;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const tipRect = tipEl.getBoundingClientRect();

    let left = rect.left + rect.width * 0.5 - tipRect.width * 0.5;
    left = Math.max(margin, Math.min(vw - tipRect.width - margin, left));

    // Prefer placing above the target; flip below if too close to top viewport edge
    let top = rect.top - tipRect.height - gap;
    let placedBelow = false;
    if (top < margin) {
      top = rect.bottom + gap;
      placedBelow = true;
    }
    if (top + tipRect.height > vh - margin) {
      top = Math.max(margin, vh - tipRect.height - margin);
    }

    tipEl.dataset.placement = placedBelow ? 'bottom' : 'top';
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
    tipEl.textContent = text;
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

  const onPointerOver = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    const host = findTipHost(e.target);
    if (host) {
      if (host !== activeTarget) showFor(host);
    } else if (activeTarget) {
      hide();
    }
  };

  const onPointerOut = (e: PointerEvent): void => {
    if (!activeTarget) return;
    const nextHost = findTipHost(e.relatedTarget);
    if (nextHost === activeTarget) return;
    if (nextHost) {
      showFor(nextHost);
    } else {
      hide();
    }
  };

  const onFocusIn = (e: FocusEvent): void => {
    const host = findTipHost(e.target);
    if (host) showFor(host);
  };

  const onFocusOut = (): void => {
    hide();
  };

  const onPointerDown = (): void => {
    hide();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Escape') hide();
  };

  document.addEventListener('pointerover', onPointerOver, true);
  document.addEventListener('pointerout', onPointerOut, true);
  document.addEventListener('focusin', onFocusIn, true);
  document.addEventListener('focusout', onFocusOut, true);
  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('click', hide, true);
  document.addEventListener('touchstart', hide, { passive: true, capture: true });
  window.addEventListener('scroll', hide, { passive: true, capture: true });
  window.addEventListener('wheel', hide, { passive: true });
  window.addEventListener('blur', hide);
  window.addEventListener('resize', hide);
  window.addEventListener('keydown', onKeyDown);

  return () => {
    document.removeEventListener('pointerover', onPointerOver, true);
    document.removeEventListener('pointerout', onPointerOut, true);
    document.removeEventListener('focusin', onFocusIn, true);
    document.removeEventListener('focusout', onFocusOut, true);
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('click', hide, true);
    document.removeEventListener('touchstart', hide, true);
    window.removeEventListener('scroll', hide, true);
    window.removeEventListener('wheel', hide);
    window.removeEventListener('blur', hide);
    window.removeEventListener('resize', hide);
    window.removeEventListener('keydown', onKeyDown);
    tipEl.remove();
  };
}
