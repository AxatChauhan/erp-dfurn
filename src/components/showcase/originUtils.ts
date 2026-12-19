export interface TriggerOrigin {
  x: number;
  y: number;
  width: number;
  height: number;
  productId?: string;
  timestamp: number;
}

export interface ClampedOriginVars {
  '--ox-pct': string;
  '--oy-pct': string;
  '--odx': string;
  '--ody': string;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function captureTriggerOrigin(
  el?: HTMLElement | null,
  productId?: string
): TriggerOrigin | null {
  if (!el || typeof el.getBoundingClientRect !== 'function') return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return {
    x: r.left + r.width / 2,
    y: r.top + r.height / 2,
    width: r.width,
    height: r.height,
    productId,
    timestamp: Date.now(),
  };
}

/**
 * Computes clamped transform-origin percentages and offset vectors so modals,
 * drawers, and destination pages expand smoothly from the clicked trigger
 * without jarring cross-screen flight or overflow.
 */
export function computeClampedOriginVars(
  origin: TriggerOrigin | null,
  viewport: { width: number; height: number },
  target: 'dialog' | 'drawer' | 'page'
): ClampedOriginVars {
  if (!origin || viewport.width <= 0 || viewport.height <= 0) {
    return {
      '--ox-pct': '50%',
      '--oy-pct': '50%',
      '--odx': '0px',
      '--ody': target === 'drawer' ? '0px' : '6px',
    };
  }

  const vx = clamp((origin.x / viewport.width) * 100, 8, 92);
  const vy = clamp((origin.y / viewport.height) * 100, 8, 92);

  const centerX = target === 'drawer' ? viewport.width - Math.min(448, viewport.width) / 2 : viewport.width / 2;
  const centerY = viewport.height / 2;

  const maxOffset = target === 'drawer' ? 40 : 56;
  const rawDx = (origin.x - centerX) * 0.14;
  const rawDy = (origin.y - centerY) * 0.14;

  const dx = Math.round(clamp(rawDx, -maxOffset, maxOffset));
  const dy = Math.round(clamp(rawDy, -maxOffset, maxOffset));

  return {
    '--ox-pct': `${vx.toFixed(1)}%`,
    '--oy-pct': `${vy.toFixed(1)}%`,
    '--odx': `${dx}px`,
    '--ody': `${dy}px`,
  };
}
