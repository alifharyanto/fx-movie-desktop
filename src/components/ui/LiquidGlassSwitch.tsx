import React, { useRef, useState } from 'react';
import { useSettingsStore } from '@/store/settingsStore';

interface LiquidGlassSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}

/**
 * Toggle Switch adaptif untuk Desktop:
 * - Saat Liquid Glass OFF: switch kapsul solid standar.
 * - Saat Liquid Glass ON: kapsul kaca dengan thumb yang membesar keluar melewati track saat ditahan/digeser horizontal!
 */
export function LiquidGlassSwitch({
  checked,
  onChange,
  disabled = false,
}: LiquidGlassSwitchProps) {
  const glassOn = useSettingsStore((s) => s.liquidGlassEnabled);
  const [dragging, setDragging] = useState(false);
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const startXRef = useRef(0);
  const startCheckedRef = useRef(checked);
  const movedRef = useRef(false);

  const ratio = dragRatio ?? (checked ? 1 : 0);
  const visualOn = ratio >= 0.5;

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startXRef.current = e.clientX;
    startCheckedRef.current = checked;
    movedRef.current = false;
    if (glassOn) setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging && !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const dx = e.clientX - startXRef.current;
    if (Math.abs(dx) > 3) movedRef.current = true;
    const base = startCheckedRef.current ? 1 : 0;
    const next = Math.max(0, Math.min(1, base + dx / 24));
    setDragRatio(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const finalTarget = movedRef.current ? (dragRatio ?? 0) >= 0.5 : !checked;
    setDragging(false);
    setDragRatio(null);
    if (finalTarget !== checked) onChange(finalTarget);
  };

  const isPopping = glassOn && dragging;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative flex h-7 w-13 shrink-0 items-center rounded-full p-0.5 transition-colors cursor-pointer disabled:opacity-50 select-none overflow-visible"
      style={{
        background: visualOn ? '#E50914' : 'rgba(120,120,128,0.45)',
      }}
    >
      <span
        className="pointer-events-none absolute top-1/2 rounded-full transition-all duration-150"
        style={{
          left: `calc(3px + ${ratio * 22}px)`,
          width: isPopping ? 34 : 24,
          height: isPopping ? 32 : 22,
          transform: `translate(${isPopping ? '-5px' : '0px'}, -50%)`,
          background: isPopping ? 'rgba(255,255,255,0.28)' : '#FFFFFF',
          backdropFilter: isPopping ? 'blur(10px) saturate(180%)' : undefined,
          WebkitBackdropFilter: isPopping ? 'blur(10px) saturate(180%)' : undefined,
          boxShadow: isPopping
            ? 'inset 0 0 12px rgba(255,255,255,0.65)'
            : 'none',
        }}
      />
    </button>
  );
}
