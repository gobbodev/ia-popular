import { MascotArt, type Pose } from "../mascot";
import { Icon } from "./art";
import css from "./chat.module.css";

const LABELS: Record<Pose, string> = {
  taxado: "Taxado",
  dormindo: "Descansando",
  acordando: "Acordando o Polvo…",
  pensando: "Pensando",
  falando: "Respondendo…",
  parado: "De olho no papo",
  movimento: "Meta atingida!",
};

/** O Polvo e o que ele esta fazendo. `label` troca o texto sem trocar a pose. */
export function Stage({ pose, take, label = LABELS[pose], onLoad }: {
  pose: Pose;
  take: string;
  label?: string;
  onLoad?: () => void;
}) {
  return (
    <section className={css.stage} aria-label="Polvo e placar" data-pose={pose}>
      <h1 className="sr-only">Papo com o Polvo</h1>
      <div className={css.art}>
        <MascotArt pose={pose} take={take} onLoad={onLoad} />
      </div>
      <p className={css.status} role="status">
        {pose === "dormindo" ? <Icon name="sleep" size={18} /> : <i />}
        {label}
      </p>
    </section>
  );
}
