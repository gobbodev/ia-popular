"use client";

import { useId, useState, type ReactNode } from "react";

export default function Question({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <div className="question">
      <button type="button" aria-expanded={open} aria-controls={id}
        onClick={() => setOpen(value => !value)}>
        {title}
      </button>
      <div className="answer" id={id} inert={!open}>
        <div>{children}</div>
      </div>
    </div>
  );
}
