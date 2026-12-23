"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Palettes } from "../palettes";
import { BrandLogo, ChatIcon } from "./art";
import css from "./menu.module.css";
import section from "./section.module.css";

const destinations = [
  ["inicio", "Início"],
  ["inspiracao", "Inspiração"],
  ["personagem", "O Polvo"],
  ["evolucao", "Jogo da memória"],
  ["experimento", "Bastidores"],
] as const;

/** Cabecalho da pagina inicial. No celular, os links ficam atras do botao. */
export default function HomeMenu() {
  const [menuOpen, setMenuOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const [compact, setCompact] = useState(false);
  const [current, setCurrent] = useState("inicio");

  useEffect(() => {
    const sections = destinations.slice(1).map(([id]) => document.getElementById(id));
    const project = document.querySelector('section[aria-labelledby="project-title"]');
    function update() {
      const line = Math.max(110, window.innerHeight * 0.25);
      const active = sections.findLast(section => section && section.getBoundingClientRect().top <= line);
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
      setCurrent(atEnd || (project && project.getBoundingClientRect().top <= line) ? "" : active?.id ?? "inicio");
      setCompact(window.scrollY > 16);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <header className={css.dock} data-compact={compact} onKeyDown={event => {
      if (event.key !== "Escape" || !menuOpen) return;
      setMenuOpen(false);
      // O link com o foco some junto com o menu.
      toggle.current?.focus();
    }}>
      <div className={css.surface}>
        <div className={`${section.shell} ${css.bar}`}>
          <a className={css.brand} href="#inicio" onClick={() => setMenuOpen(false)} aria-label="IA Popular, início">
            <BrandLogo />
          </a>
          <button ref={toggle} type="button" className={css.toggle} aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuOpen} aria-controls="links" onClick={() => setMenuOpen(!menuOpen)}>
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d={menuOpen ? "M5 5L19 19M19 5L5 19" : "M3 6H21M3 12H21M3 18H21"}/>
            </svg>
          </button>
          <nav id="links" className={css.nav} aria-label="Navegação" onClick={() => setMenuOpen(false)}>
            <div className={css.links}>
              {destinations.map(([id, label]) => (
                <a key={id} href={`#${id}`} aria-current={current === id ? "location" : undefined}>{label}</a>
              ))}
            </div>
          </nav>
          <Link href="/chat" className={css.chat} aria-label="Abrir chat do Polvo" title="Abrir chat do Polvo">
            <ChatIcon size={23} />
          </Link>
          <Palettes />
        </div>
      </div>
    </header>
  );
}
