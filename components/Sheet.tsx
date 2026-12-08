"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A button that opens a bottom sheet (native <dialog>, so Escape, focus and the
 * back gesture behave). Following a link inside the sheet closes it.
 */
export function Sheet({
  label,
  title,
  icon,
  className,
  children,
}: {
  label: string;
  title: string;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onClose = () => {
      setOpen(false);
      document.documentElement.classList.remove("sheet-open");
    };
    d.addEventListener("close", onClose);
    return () => d.removeEventListener("close", onClose);
  }, []);

  const show = () => {
    const d = ref.current;
    if (!d) return;
    d.showModal();
    setOpen(true);
    document.documentElement.classList.add("sheet-open");
    // Bring the current item into view inside long lists.
    d.querySelector<HTMLElement>("[aria-current='page'], .active")?.scrollIntoView({ block: "center" });
  };

  return (
    <>
      <button type="button" className={className} onClick={show} aria-haspopup="dialog" aria-expanded={open}>
        {icon}
        <span>{label}</span>
      </button>
      <dialog
        ref={ref}
        className="sheet"
        aria-label={title}
        onClick={(e) => {
          // Backdrop tap (the dialog itself, not its content) or any link closes the sheet.
          const target = e.target as HTMLElement;
          if (target === e.currentTarget || target.closest("a")) ref.current?.close();
        }}
      >
        <div className="sheet-inner">
          <div className="sheet-head">
            <span className="sheet-grip" aria-hidden />
            <strong>{title}</strong>
            <button type="button" className="icon-btn" aria-label="Close" onClick={() => ref.current?.close()}>
              ✕
            </button>
          </div>
          <div className="sheet-body">{children}</div>
        </div>
      </dialog>
    </>
  );
}
