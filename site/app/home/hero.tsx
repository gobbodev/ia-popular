import Link from "next/link";
import { Lettering } from "./art";
import HeroMascot from "./hero-mascot";
import css from "./hero.module.css";
import section from "./section.module.css";

export default function Hero() {
  return (
    <section className={`${section.shell} ${css.hero}`} aria-labelledby="title">
      <div className={css.copy}>
        <p className={section.kicker}>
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
        <p className={css.intro}>Oito braços, uma latinha e muita conversa. O que você quer perguntar ao Polvo?</p>
        <div className={css.actions}>
          <Link className={css.cta} href="/chat">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 11a9 8.3 0 0 1-12 8l-6 2 1.6-5A9 8.3 0 1 1 21 11Z"/>
              <path d="M8 11h.1m4 0h.1m4 0h.1" strokeLinecap="round" strokeWidth="2.4"/>
            </svg>
            Falar com o Polvo
          </Link>
        </div>
      </div>
      <div className={css.mascot}><HeroMascot /></div>
    </section>
  );
}
