import { BrandLogo } from "./art";
import InsidePolvo from "./project-art";
import css from "./project.module.css";
import section from "./section.module.css";

const linkedIn = "https://www.linkedin.com/in/gobbodev/";
const repository = process.env.NEXT_PUBLIC_REPOSITORY_URL?.trim();

function ProjectLinks() {
  const github = (
    <>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>
      </svg>
      Código no GitHub
    </>
  );
  return (
    <div className={css.links}>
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
        Gabriel Gobbo no LinkedIn
        <span aria-hidden="true">↗</span>
      </a>
    </div>
  );
}

export function Project() {
  return (
    <section className={`${section.shell} ${section.spread} ${css.project}`} aria-labelledby="project-title">
      <div>
        <p className={section.kicker}><span>05</span> Projeto e contato</p>
        <h2 id="project-title">Por trás <em>do Polvo.</em></h2>
        <p className={section.text}>O repositório reúne o código do site, os scripts de treino e as avaliações da IA. Quer trocar uma ideia sobre o projeto? Chame o Gabriel no LinkedIn.</p>
      </div>
      <InsidePolvo />
      <ProjectLinks />
    </section>
  );
}

export function Footer() {
  return (
    <footer className={css.band}>
      <svg className={css.wave} width="100%" height="12" aria-hidden="true">
        <defs>
          <pattern id="footer-wave" width="88" height="12" patternUnits="userSpaceOnUse">
            <path d="M0 6Q22 -5 44 6T88 6V12H0Z" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="12" fill="url(#footer-wave)" />
      </svg>
      <div className={`${section.shell} ${css.footer}`}>
        <a href="#inicio" className={css.brand}><BrandLogo /></a>
        <a href="#inicio" className={css.top} aria-label="Voltar ao topo">
          Voltar ao topo
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20V4m-7 7 7-7 7 7" />
          </svg>
        </a>
      </div>
    </footer>
  );
}
