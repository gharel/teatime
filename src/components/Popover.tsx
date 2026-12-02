import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

/**
 * Bouton qui ouvre un petit panneau (menu du profil, infos de la conversation).
 * Le panneau se ferme au clic en dehors, avec Échap, ou après le choix d’un lien
 * ou d’un élément marqué `data-close`.
 */
export function Popover({
  label,
  trigger,
  triggerClass = 'btn ghost sm icon-sm',
  className = '',
  children,
}: {
  label: string;
  trigger: ReactNode;
  triggerClass?: string;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape, true);
    };
  }, [open]);

  return (
    <div className={`popover ${className}`} ref={root}>
      <button
        ref={button}
        type="button"
        className={triggerClass}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={label}
        title={label}
        onClick={() => setOpen((o) => !o)}
      >
        {trigger}
      </button>
      {open && (
        <div
          id={id}
          className="popover-panel"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('a, [data-close]')) setOpen(false);
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}
