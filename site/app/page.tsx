"use client";

import { useState } from "react";
import AdSlot from "./ad-slot";
import MemoryGame from "./memory-game";
import Story from "./story";
import Mascot from "./mascot";
import { BrandMark, Lettering, Promenade } from "./home-art";
import Link from "next/link";
import { Palettes, usePalette } from "./palettes";

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const theme = usePalette();
  return (
    <div className="site-root" data-theme={theme} id="inicio">
      <header className="shell topbar" onKeyDown={event => {
        if (event.key === "Escape") setMenuOpen(false);
      }}>
        <a className="brand" href="#inicio" onClick={() => setMenuOpen(false)} aria-label="Lab do Polvo, início">
          <BrandMark />Lab do Polvo
        </a>
        <button type="button" className="menu-toggle" aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
          aria-expanded={menuOpen} aria-controls="links" onClick={() => setMenuOpen(!menuOpen)}>
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d={menuOpen ? "M5 5L19 19M19 5L5 19" : "M3 6H21M3 12H21M3 18H21"}/>
          </svg>
        </button>
        <nav id="links" aria-label="Navegação" onClick={() => setMenuOpen(false)}>
          <a href="#inicio">Início</a>
          <a href="#evolucao">Jogar</a>
          <Link href="/chat">Chat</Link>
          <a href="#inspiracao">Inspiração</a>
          <a href="#personagem">O Polvo</a>
          <a href="#experimento">Bastidores</a>
        </nav>
        <Palettes />
      </header>

      <main>
        <section className="shell hero" aria-labelledby="title">
          <div className="hero-copy">
            <p className="kicker">
              <svg aria-hidden="true" viewBox="0 0 30 21" width="24" height="17">
                <rect width="30" height="21" rx="3" fill="#008951"/>
                <path d="M2 10.5L15 2L28 10.5L15 19Z" fill="#ffda36"/>
                <circle cx="15" cy="10.5" r="5" fill="#224db7"/>
                <path d="M10 9q6 0 9 4" fill="none" stroke="#fff" strokeWidth="1.2"/>
              </svg>
              Feito no Brasil
            </p>
            <h1 id="title" aria-label="IA do Polvo">
              <span className="sr-only">IA do Po<del>l</del>vo</span>
              <Lettering />
            </h1>
            <p className="intro">Oito braços, uma latinha e uma missão. Ajude o Polvo a sair dos 100 pontos de QI e chegar aos 83.</p>
            <div className="actions">
              <a className="cta" href="#evolucao">Jogar agora
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 4v16m-7-7 7 7 7-7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                </svg>
              </a>
              <Link className="chat-link" href="/chat">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 11a9 8.3 0 0 1-12 8l-6 2 1.6-5A9 8.3 0 1 1 21 11Z"/>
                  <path d="M8 11h.1m4 0h.1m4 0h.1" strokeLinecap="round" strokeWidth="2.4"/>
                </svg>
                Falar com o Polvo
              </Link>
            </div>
          </div>
          <Mascot />
        </section>
        <Promenade />
        <AdSlot page="home" />
        <MemoryGame />
        <Story />
      </main>
      <footer className="shell">
        <a href="#inicio" className="brand"><BrandMark />Lab do Polvo</a>
        <a href="#inicio">Voltar ao topo ↑</a>
      </footer>
    </div>
  );
}
