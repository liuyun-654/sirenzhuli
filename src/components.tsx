import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, Heart, Plus } from "lucide-react";
import { useDragSheet, useSwipeRow } from "./gestures";
export function Card({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <section className={`card ${className}`} style={style}>
      {children}
    </section>
  );
}
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Empty({
  text,
  action,
  onClick,
}: {
  text: string;
  action?: string;
  onClick?: () => void;
}) {
  return (
    <div className="empty">
      <Heart size={28} />
      <p>{text}</p>
      {action && (
        <button className="text-button" onClick={onClick}>
          <Plus size={16} />
          {action}
        </button>
      )}
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
  dirty = false,
  closeRequest,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  dirty?: boolean;
  closeRequest?: { current: (() => void) | null };
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [discard, setDiscard] = useState(false);
  const [closing, setClosing] = useState(false);

  const close = () => (dirty ? setDiscard(true) : animateClose());

  const animateClose = () => {
    setClosing(true);
    setTimeout(() => {
      ref.current?.close();
      onClose();
    }, 250);
  };

  const sheet = useDragSheet({ onDismiss: animateClose });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement;
    ref.current?.showModal();
    return () => {
      ref.current?.close();
      opener?.focus();
    };
  }, []);

  useEffect(() => {
    if (closeRequest) closeRequest.current = close;
  });

  return (
    <dialog
      ref={ref}
      className={`sheet ${closing ? "closing" : ""}`}
      style={{
        transform: sheet.dragging ? `translateY(${sheet.dragY}px)` : undefined,
      }}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div
        className="sheet-handle"
        {...sheet.handlers}
        style={{ touchAction: "none" }}
      />
      <div className="modal-head">
        <h2 id="modal-title">{discard ? "?????????" : title}</h2>
        <button className="icon-button" aria-label="????" onClick={close}>
          <X />
        </button>
      </div>
      {discard ? (
        <>
          <p>??????????????????</p>
          <div className="actions">
            <button autoFocus onClick={() => setDiscard(false)}>
              ????
            </button>
            <button className="danger" onClick={onClose}>
              ????
            </button>
          </div>
        </>
      ) : (
        children
      )}
    </dialog>
  );
}
export function SwipeableRow({
  children,
  onDelete,
  deleteLabel = "??",
}: {
  children: ReactNode;
  onDelete: () => void;
  deleteLabel?: string;
}) {
  const row = useSwipeRow();
  return (
    <div className={`swipe-row ${row.swiping ? "swiping" : ""}`}>
      <div className="swipe-actions">
        <button
          onClick={() => {
            row.close();
            onDelete();
          }}
        >
          {deleteLabel}
        </button>
      </div>
      <div
        className="swipe-row-content"
        style={{ transform: `translateX(${row.offset}px)` }}
        {...row.handlers}
      >
        {children}
      </div>
    </div>
  );
}
export function Rings({
  values,
  size = 220,
}: {
  values: number[];
  size?: number;
}) {
  const colors = ["#fa315d", "#93df27", "#25cddd"];
  return (
    <svg
      className="rings"
      width={size}
      height={size}
      viewBox="0 0 220 220"
      role="img"
      aria-label={`????:${values.map((v) => Math.round(v * 100) + "%").join(",")}`}
    >
      <g transform="rotate(-90 110 110)">
        {values.map((v, i) => {
          const r = 91 - i * 24;
          const c = 2 * Math.PI * r;
          return (
            <g key={i}>
              <circle
                cx="110"
                cy="110"
                r={r}
                stroke={colors[i]}
                strokeOpacity=".17"
                strokeWidth="19"
                fill="none"
              />
              <circle
                cx="110"
                cy="110"
                r={r}
                stroke={colors[i]}
                strokeWidth="19"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${Math.min(Math.max(v, 0), 1) * c} ${c}`}
              />
            </g>
          );
        })}
      </g>
      <path
        d="m103 100 10 10-10 10m10-10H94"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
