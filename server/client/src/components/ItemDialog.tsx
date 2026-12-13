import { useEffect, useRef, type ReactNode } from "react";

interface Props {
  section: string;
  busy: boolean;
  onClose: () => void;
  children: ReactNode;
}

export default function ItemDialog({ section, busy, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog ref={dialog} className="item-dialog" aria-labelledby="item-heading"
      onCancel={event => {
        event.preventDefault();
        if (!busy) onClose();
      }}>
      <header>
        <span className="eyebrow">{section}</span>
        <button type="button" className="ghost-button" aria-label="Fermer" disabled={busy} onClick={onClose}>
          <i className="fa-solid fa-xmark" aria-hidden="true" />
        </button>
      </header>
      {children}
    </dialog>
  );
}
