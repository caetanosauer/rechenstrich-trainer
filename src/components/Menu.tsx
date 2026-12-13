import { useEffect, useRef, useState } from 'react';

interface Item {
  id: string;
  label: string;
  icon: string;
}

/** Hamburger menu with the pages of the app. Closes on choice, outside tap or Escape. */
export function Menu({ items, current }: { items: readonly Item[]; current: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="menu" ref={box}>
      <button
        type="button"
        ref={button}
        className="menu-button"
        aria-label="Menü"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden>{open ? '✕' : '☰'}</span>
      </button>
      {open && (
        <nav>
          {items.map((x) => (
            <a
              key={x.id}
              href={`#${x.id}`}
              className={current === x.id ? 'on' : ''}
              aria-current={current === x.id ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              <span aria-hidden>{x.icon}</span> {x.label}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}
