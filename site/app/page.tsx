"use client";

import { useState } from "react";
import AdSlot from "./ad-slot";

import Story from "./story";
import Mascot from "./mascot";
import { BrandMark, Lettering, Promenade } from "./home-art";
import Link from "next/link";
import { Palettes, usePalette } from "./palettes";

const linkedIn = "https://www.linkedin.com/in/gobbodev/";
const repository = process.env.NEXT_PUBLIC_REPOSITORY_URL?.trim();

function ProjectLinks({ compact = false }: { compact?: boolean }) {
  const github = (
    <>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>
      </svg>
      {compact ? "GitHub" : "Código no GitHub"}
    </>
  );
  return (
    <div className={compact ? "project-shortcuts" : "project-links"}>
      {repository ? (
        <a href={repository} target="_blank" rel="noreferrer">{github}<span aria-hidden="true">↗</span></a>
      ) : (
        <div>{github}<small>Em breve</small></div>
      )}
      <a href={linkedIn} target="_blank" rel="noreferrer">
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <rect x="2" y="2" width="20" height="20" rx="3"/>
          <circle cx="7.2" cy="7.1" r="1.5" fill="white"/>
          <path fill="white" d="M6 10h2.5v8H6zm4.4 0h2.4v1.1a3 3 0 0 1 2.6-1.3c2.2 0 3.1 1.4 3.1 3.8V18h-2.6v-4.1c0-1.2-.3-1.9-1.4-1.9s-1.5.9-1.5 2V18h-2.6Z"/>
        </svg>
        {compact ? "LinkedIn" : "Gabriel Gobbo no LinkedIn"}
        <span aria-hidden="true">↗</span>
      </a>
    </div>
  );
}

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const theme = usePalette();
  return (
    <div className="site-root" data-theme={theme} id="inicio">
      <header className="shell topbar" onKeyDown={event => {
        if (event.key === "Escape") setMenuOpen(false);
      }}>
        <a className="brand" href="#inicio" onClick={() => setMenuOpen(false)} aria-label="IA popular, início">
          <BrandMark />IA popular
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
            <h1 id="title" aria-label="a IA do Polvo">
              <span className="sr-only">a IA do Po<del>l</del>vo</span>
              <Lettering />
            </h1>
            <p className="intro">Oito braços, uma latinha e muita conversa. O que você quer perguntar ao Polvo?</p>
            <div className="actions">
              <Link className="cta" href="/chat">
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

        <Story />
        <section className="shell spread project" aria-labelledby="project-title">
          <div>
            <p className="kicker"><span>05</span> Projeto e contato</p>
            <h2 id="project-title">Por trás <em>do Polvo.</em></h2>
            <p>O repositório reúne o código do site, os scripts de treino e as avaliações da IA. Quer trocar uma ideia sobre o projeto? Chame o Gabriel no LinkedIn.</p>
          </div>
          <ProjectLinks />
        </section>
      </main>
      <footer className="shell">
        <a href="#inicio" className="brand"><BrandMark />IA popular</a>
        <ProjectLinks compact />
        <a href="#inicio">Voltar ao topo ↑</a>
      </footer>
    </div>
  );
}
