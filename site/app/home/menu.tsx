"use client";

import { useRef, useState } from "react";
import { Palettes } from "../palettes";
import { BrandLogo } from "./art";
import css from "./menu.module.css";
import section from "./section.module.css";

/** Cabecalho da pagina inicial. No celular, os links ficam atras do botao. */
export default function HomeMenu() {
  const [menuOpen, setMenuOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <header className={`${section.shell} ${css.bar}`} onKeyDown={event => {
      if (event.key !== "Escape" || !menuOpen) return;
      setMenuOpen(false);
      // O link com o foco some junto com o menu.
      toggle.current?.focus();
    }}>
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
          <a href="#inicio">Início</a>
          <a href="#inspiracao">Inspiração</a>
          <a href="#personagem">O Polvo</a>
          <a href="#evolucao">Jogo da memória</a>
          <a href="#experimento">Bastidores</a>
        </div>
      </nav>
      <Palettes />
    </header>
  );
}
