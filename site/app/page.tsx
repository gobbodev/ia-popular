import AdSlot from "./ad-slot";
import { Promenade } from "./home/art";
import Hero from "./home/hero";
import HomeMenu from "./home/menu";
import { Footer, Project } from "./home/project";
import section from "./home/section.module.css";
import Story from "./home/story";
import { ThemeRoot } from "./palettes";

export default function Home() {
  return (
    <ThemeRoot id="inicio">
      <a className={section.skip} href="#conteudo">Pular para o conteúdo</a>
      <HomeMenu />
      <main id="conteudo" tabIndex={-1}>
        <Hero />
        <Promenade />
        <AdSlot page="home" />
        <Story />
        <Project />
      </main>
      <Footer />
    </ThemeRoot>
  );
}
