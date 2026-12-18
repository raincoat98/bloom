import { useLayoutEffect, useRef, type ReactNode } from 'react';

interface SheetDialogProps {
  labelledBy: string;
  describedBy?: string;
  alert?: boolean;
  onDismiss: () => void;
  children: ReactNode;
}

export default function SheetDialog({ labelledBy, describedBy, alert, onDismiss, children }: SheetDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const dragStart = useRef(0);
  const backdropPress = useRef(false);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="sheet-dialog"
      role={alert ? 'alertdialog' : undefined}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onDismiss();
      }}
      onPointerDown={(event) => { backdropPress.current = event.target === event.currentTarget; }}
      onClick={(event) => {
        if (backdropPress.current && event.target === event.currentTarget) onDismiss();
      }}
    >
      <div
        className="sheet-grip"
        aria-hidden="true"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragStart.current = event.clientY;
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const offset = Math.max(0, event.clientY - dragStart.current);
          ref.current!.style.transform = `translateY(${offset}px)`;
        }}
        onPointerUp={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId) && event.clientY - dragStart.current > 72) onDismiss();
        }}
        onLostPointerCapture={() => ref.current?.style.removeProperty('transform')}
      />
      <div className="sheet-content">{children}</div>
    </dialog>
  );
}
