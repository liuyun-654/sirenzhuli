import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, Heart, Plus } from "lucide-react";
export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`card ${className}`}>{children}</section>;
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
  useEffect(() => {
    const opener = document.activeElement as HTMLElement;
    ref.current?.showModal();
    return () => {
      ref.current?.close();
      opener?.focus();
    };
  }, []);
  const close = () => (dirty ? setDiscard(true) : onClose());
  useEffect(() => {
    if (closeRequest) closeRequest.current = close;
  });
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="modal-head">
        <h2 id="modal-title">{discard ? "放弃未保存的修改？" : title}</h2>
        <button className="icon-button" aria-label="关闭弹窗" onClick={close}>
          <X />
        </button>
      </div>
      {discard ? (
        <>
          <p>本次输入不会保存。已有记录不受影响。</p>
          <div className="actions">
            <button autoFocus onClick={() => setDiscard(false)}>
              继续编辑
            </button>
            <button className="danger" onClick={onClose}>
              放弃修改
            </button>
          </div>
        </>
      ) : (
        children
      )}
    </dialog>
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
      aria-label={`活动圆环：${values.map((v) => Math.round(v * 100) + "%").join("，")}`}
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
