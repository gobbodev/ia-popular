import ClipPlayer from "./clip-player";
import MemoryGame from "./memory-game";
import Question from "./question";
import section from "./section.module.css";
import css from "./story.module.css";

const clip = "aDZblHQFNfE";

export default function Story() {
  return (
    <>
      <section id="inspiracao" className={`${section.shell} ${section.spread}`}>
        <div>
          <p className={section.kicker}><span>01</span> A inspiração</p>
          <h2>Do povo <em>pro Polvo.</em></h2>
          <p className={section.text}>A inspiração veio de um vídeo do presidente Lula na coletiva do G20. A gente colocou um “L” no meio do povo e a ideia ganhou oito braços.</p>
          <div className={css.sources}>
            <a href={`https://www.youtube.com/shorts/${clip}`} target="_blank" rel="noreferrer">Ver trecho no YouTube ↗</a>
            <a href="https://www.youtube.com/watch?v=DKdKYHdMUOo" target="_blank" rel="noreferrer">Coletiva completa · Canal Gov ↗</a>
          </div>
        </div>
        <ClipPlayer clip={clip} />
      </section>
      <section id="personagem" className={`${section.shell} ${section.spread} ${section.top}`}>
        <div className={css.profile}>
          <p className={section.kicker}><span>02</span> Ficha do personagem</p>
          <h2>Quem é <em>esse cara?</em></h2>
          <p className={section.text}>Ele mora no fundo do mar, dorme de chapéu e guarda um segredo bem em cima da sobrancelha.</p>
        </div>
        <div>
          <Question title="Quem é Letícia?">
            <p>O amor da vida do Polvo. Ela pediu uma prova de amor. Ele levou ao pé da letra e voltou com o nome tatuado na testa.</p>
          </Question>
          <Question title="E o palhacinho no tentáculo?">
            <p>O tatuador pediu pra ele escolher um braço. Foi a parte mais demorada.</p>
          </Question>
          <Question title="Pra que time o Polvo torce?">
            <p>Pro Vasco da Gama! Um tentáculo tem o escudo, outro tem o palhacinho e os outros seis ficam livres pra comemorar o gol.</p>
          </Question>
          <Question title="Como se acorda um polvo?">
            <p>Com uma picanha certeira no chapéu. Mande a primeira mensagem no chat pra ver o susto.</p>
          </Question>
        </div>
      </section>
      <MemoryGame />
      <section id="experimento" className={`${section.shell} ${section.spread}`} aria-labelledby="test-title">
        <div>
          <p className={section.kicker}><span>04</span> Bastidores · Avaliação técnica</p>
          <h2 id="test-title">O que mudou <em>com o treino?</em></h2>
          <p className={section.compact}>Pra ensinar o Polvo a falar desse jeito, usamos QLoRA. O treino ajustou só um adaptador LoRA, que depois incorporamos ao modelo original. No chat, ele responde <span className={css.highlights}><em>sem system prompt</em> e <em>sem skills</em>.</span></p>
        </div>
        <div className={css.comparison}>
          <div aria-label="Três versões em comparação"><b>A</b> vs. <b>B</b> vs. <b>C</b></div>
          <strong>Uma pergunta, três versões</strong>
          <p>A é o modelo original. B recebe um <em>system prompt</em> para imitar o jeito do Polvo. C é o Polvo treinado. Avaliamos os acertos e o jeito de falar separadamente.</p>
          <small>Resultados ainda não publicados</small>
        </div>
      </section>
    </>
  );
}
