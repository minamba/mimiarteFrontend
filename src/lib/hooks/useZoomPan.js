import { useCallback, useEffect, useRef, useState } from 'react';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const ZOOM_IDENTITY = { scale: 1, x: 0, y: 0 };

// Zoom « naturel » sur un élément : molette ou pincement vers le point visé, glisser pour se déplacer une fois zoomé,
// double-clic pour zoomer / revenir. Le contenu zoomé reçoit `style` (transform) ; l'élément cadre (`frameRef`) découpe.
export default function useZoomPan(frameRef, { max = 6, deps = [] } = {}) {
  const [view, setView] = useState(ZOOM_IDENTITY);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  const bound = useCallback((v) => {
    const el = frameRef.current;
    if (!el) return v;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const maxX = (w * v.scale - w) / 2;
    const maxY = (h * v.scale - h) / 2;
    return { scale: v.scale, x: clamp(v.x, -maxX, maxX), y: clamp(v.y, -maxY, maxY) };
  }, [frameRef]);

  const zoomAt = useCallback((next, clientX, clientY) => {
    const el = frameRef.current;
    if (!el) return;
    setView((v) => {
      const scale = clamp(next, 1, max);
      const r = el.getBoundingClientRect();
      const px = clientX - (r.left + r.width / 2);
      const py = clientY - (r.top + r.height / 2);
      const k = scale / v.scale;
      return bound({ scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
    });
  }, [frameRef, max, bound]);

  const reset = useCallback(() => setView(ZOOM_IDENTITY), []);

  // Retour à la vue entière quand le contenu change (autre œuvre, autre décor…).
  useEffect(reset, deps);   // eslint-disable-line react-hooks/exhaustive-deps

  // Molette : écouteur non passif (la page ne défile pas pendant le zoom).
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      zoomAt(viewRef.current.scale * Math.exp(-e.deltaY * 0.0018), e.clientX, e.clientY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  // Gestes : à brancher sur l'élément cadre (un autre glisser, ex. déplacer l'œuvre, peut s'en servir avant).
  const handlers = {
    onPointerDown: (e) => {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const pts = [...pointers.current.values()];
      if (pts.length === 2) {
        gesture.current = { kind: 'pinch', dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), scale: viewRef.current.scale };
      } else if (viewRef.current.scale > 1.01) {
        try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* pointeur déjà relâché */ }
        gesture.current = { kind: 'pan', x0: e.clientX, y0: e.clientY, start: viewRef.current };
      }
    },
    onPointerMove: (e) => {
      if (!pointers.current.has(e.pointerId)) return false;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const g = gesture.current;
      if (!g) return false;
      if (g.kind === 'pinch' && pointers.current.size === 2) {
        const [a, b] = [...pointers.current.values()];
        zoomAt(g.scale * (Math.hypot(a.x - b.x, a.y - b.y) / g.dist), (a.x + b.x) / 2, (a.y + b.y) / 2);
      } else if (g.kind === 'pan') {
        setView(bound({ scale: g.start.scale, x: g.start.x + e.clientX - g.x0, y: g.start.y + e.clientY - g.y0 }));
      }
      return true;
    },
    onPointerUp: (e) => {
      pointers.current.delete(e.pointerId);
      gesture.current = null;
    },
    onDoubleClick: (e) => (viewRef.current.scale > 1.01 ? reset() : zoomAt(2.5, e.clientX, e.clientY)),
  };

  return {
    view,
    zoomed: view.scale > 1.01,
    reset,
    handlers,
    style: { transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`, transformOrigin: 'center' },
  };
}
