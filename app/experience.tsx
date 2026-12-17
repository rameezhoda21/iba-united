"use client";
import { useEffect, useRef, useState } from "react";
import { Palette, CheckCircle2 } from "lucide-react";

export const themes = {
  lights: "Home kit",
  paper: "Match programme",
  plan: "Blueprint",
};
type Theme = keyof typeof themes;
export function ThemePicker() {
  const [theme, set] = useState<Theme>("lights");
  useEffect(() => {
    const active = document.documentElement.dataset.theme;
    if (active && Object.hasOwn(themes, active)) set(active as Theme);
  }, []);
  return (
    <label className="theme-choice">
      <Palette size={17} />
      <select
        aria-label="Visual theme"
        value={theme}
        onChange={(event) => {
          const next = event.target.value as Theme;
          document.documentElement.dataset.theme = next;
          set(next);
          try {
            localStorage.setItem("iba.theme", next);
          } catch {
            /* Storage may be disabled. */
          }
        }}
      >
        {Object.entries(themes).map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Notice({ message }: { message: string }) {
  const [visible, set] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => set(false), 3000);
    return () => clearTimeout(timer);
  }, []);
  return visible ? (
    <div role="status" className="notice">
      <CheckCircle2 size={18} />
      {message}
    </div>
  ) : null;
}

export function Meter({
  value,
  total,
  label,
}: {
  value: number;
  total: number;
  label: string;
}) {
  const done = total > 0 && total === value;
  return (
    <div className="meter" data-done={done}>
      <div>
        {done && <CheckCircle2 size={15} />} {label}{" "}
        <b>
          {value} / {total}
        </b>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total || 1}
        aria-valuenow={value}
        aria-valuetext={total ? value + " of " + total : "No matches yet"}
      >
        <span
          style={{ transform: "scaleX(" + (total ? value / total : 0) + ")" }}
        />
      </div>
    </div>
  );
}

export function Sheet({
  close,
  children,
}: {
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="sheet"
      ref={ref}
      aria-labelledby="sheet-title"
      onCancel={close}
      onClick={(event) => {
        if (event.target === ref.current) close();
      }}
    >
      {children}
    </dialog>
  );
}
