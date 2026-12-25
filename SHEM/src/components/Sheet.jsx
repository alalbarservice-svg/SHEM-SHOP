import { useEffect, useId, useRef } from "react";
import { X } from "@phosphor-icons/react";

// Bottom sheet on phones, centred window from 900px. Native <dialog>: focus stays inside, Escape closes,
// and focus returns to the button that opened it.
export function Sheet({ open, onClose, title, he = true, children }) {
  const dialog = useRef(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const node = dialog.current;
    if (!node.open) node.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      if (node.open) node.close();
    };
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby={titleId}
      onClose={() => open && onClose()}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && (
        <div className="sheet-body">
          <div className="sheet-heading">
            <h2 id={titleId}>{title}</h2>
            <button
              type="button"
              className="icon-button"
              aria-label={he ? "סגירה" : "Close"}
              onClick={onClose}
            >
              <X />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
