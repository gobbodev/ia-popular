"use client";

import { useId, useState, type ReactNode } from "react";
import css from "./question.module.css";

export default function Question({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <div className={css.question}>
      <button type="button" aria-expanded={open} aria-controls={id}
        onClick={() => setOpen(value => !value)}>
        {title}
      </button>
      <div className={css.answer} id={id} inert={!open}>
        <div>{children}</div>
      </div>
    </div>
  );
}
