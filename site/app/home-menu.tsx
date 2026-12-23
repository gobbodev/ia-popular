"use client";

import { useState } from "react";
import { BrandLogo } from "./home-art";
import { Palettes } from "./palettes";

/** Cabecalho da pagina inicial. No celular, os links ficam atras do botao. */
export default function HomeMenu() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="shell topbar" onKeyDown={event => {
      if (event.key === "Escape") setMenuOpen(false);
    }}>
      <a className="brand" href="#inicio" onClick={() => setMenuOpen(false)} aria-label="IA Popular, início">
        <BrandLogo />
      </a>
      <button type="button" className="menu-toggle" aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
        aria-expanded={menuOpen} aria-controls="links" onClick={() => setMenuOpen(!menuOpen)}>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d={menuOpen ? "M5 5L19 19M19 5L5 19" : "M3 6H21M3 12H21M3 18H21"}/>
        </svg>
      </button>
      <nav id="links" aria-label="Navegação" onClick={() => setMenuOpen(false)}>
        <div className="nav-links">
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
