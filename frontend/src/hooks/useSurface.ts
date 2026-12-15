import { useEffect, useLayoutEffect } from 'react';
import { useThemeStore } from '../stores/theme.store';
import { useReducedTransparency } from './useNarrow';

/** Synchronise portal surfaces as well as the app root. The pointer layer only runs on controls. */
export function useSurface(reduceMotion: boolean) {
  const clarity = useThemeStore((s) => s.clarity);
  const solid = useThemeStore((s) => s.reduceTransparency);
  const systemSolid = useReducedTransparency();
  const opaque = solid || systemSolid;
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.reduceTransparency = String(opaque);
    root.style.setProperty('--clarity', String(clarity / 100));
  }, [opaque, clarity]);
  useEffect(() => {
    if (opaque || reduceMotion) return;
    const update = (event: PointerEvent) => {
      if (event.type === 'pointermove' && event.pointerType === 'touch') return;
      const el =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>(
              '.lens, .lf-tab, .lf-link, .ant-btn-primary, .ant-btn-default, .preset-group button, .ant-segmented-item, .ant-radio-button-wrapper',
            )
          : null;
      if (!el || el.hasAttribute('disabled')) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${Math.round(event.clientX - r.left)}px`);
      el.style.setProperty('--my', `${Math.round(event.clientY - r.top)}px`);
    };
    document.addEventListener('pointermove', update, { passive: true });
    document.addEventListener('pointerdown', update, { passive: true });
    return () => {
      document.removeEventListener('pointermove', update);
      document.removeEventListener('pointerdown', update);
    };
  }, [opaque, reduceMotion]);
}
