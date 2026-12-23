import { scores } from "../score";
import css from "./memory-chart.module.css";

const steps = [[45,46], [169,78], [295,110], [419,142]] as const;

/** Queda do QI no jogo. `progress` e o numero de erros, ate o ultimo degrau. */
export function MemoryChart({ progress }: { progress: number }) {
  const score = scores[progress];
  return (
    <figure className={css.frame}>
      <figcaption>QI do Polvo <strong>{score} pontos</strong></figcaption>
      <svg className={css.chart} viewBox="0 0 490 190" role="img"
        aria-label={`QI do Polvo. Início em 100 pontos. Placar atual de ${score} pontos.`}>
        <defs>
          <linearGradient id="tide" x2="0" y2="1">
            <stop stopColor="var(--hill)" stopOpacity=".35" />
            <stop offset="1" stopColor="var(--hill)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M12 46H472M12 78H472M12 110H472M12 142H472" stroke="var(--line)" strokeDasharray="3 6"/>
        <path d="M45 46C112 46 106 78 169 78S232 110 295 110S356 142 419 142V176H45Z" fill="url(#tide)"/>
        <path d="M45 46C112 46 106 78 169 78S232 110 295 110S356 142 419 142" stroke="var(--blue)" strokeWidth="4" strokeDasharray="6 9" strokeLinecap="round" fill="none"/>
        {steps.map(([x,y],i) => (
          <g key={x} transform={`translate(${x} ${y})`} textAnchor="middle">
            <circle r="8" fill={i <= progress ? "var(--accent)" : "var(--panel)"} stroke="var(--accent)" strokeWidth="3"/>
            <text x={i===3?-20:0} y="-18" fontSize="26" fontWeight="800" fill="var(--ink)">{scores[i]}</text>
          </g>
        ))}
        <g transform="translate(419 142)">
          <path d="M0 0V-90" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round"/>
          <path d="M2-87Q17-94 32-87T63-88V-45Q48-38 32-45T2-45Z" fill="#00884a"/>
          <path d="M6-67L33-81L59-62L33-50Z" fill="#ffdf00"/>
          <circle cx="33" cy="-65" r="10.5" fill="#1746a5"/>
          <path d="M23-69Q34-68 42-59" fill="none" stroke="white" strokeWidth="2.4"/>
          <circle cy="-92" r="4" fill="var(--sun)" stroke="var(--ink)" strokeWidth="2"/>
        </g>
        <g className={css.marker} style={{transform: `translate(${steps[progress][0]}px, ${steps[progress][1]}px)`}}>
          <circle r="15" fill="var(--sun)" stroke="var(--ink)" strokeWidth="3"/>
          <path d="M-6 3Q0 11 6 3" stroke="#123b30" fill="none" strokeWidth="2.5" strokeLinecap="round"/>
          <circle cx="-5" cy="-3" r="2"/><circle cx="5" cy="-3" r="2"/>
        </g>
      </svg>
    </figure>
  );
}
