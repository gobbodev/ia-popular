"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";

export type Pose = "parado" | "falando" | "movimento" | "pensando" | "dormindo" | "acordando" | "taxado";

// Remounting the chat should not replay the entrance in the same tab.
const entranceKey = "polvo:taxado:entrada:v1";
let played = false;

function initialPhase(): "idle" | "loading" {
  if (played) return "idle";
  try {
    return window.sessionStorage.getItem(entranceKey) === "1" ? "idle" : "loading";
  } catch {
    return "loading";
  }
}

function TaxadoArt() {
  const [phase, setPhase] = useState<"loading" | "entrance" | "idle">(initialPhase);
  useEffect(() => {
    if (phase !== "entrance") return;
    const timer = window.setTimeout(() => {
      played = true;
      try {
        window.sessionStorage.setItem(entranceKey, "1");
      } catch {
        // The in-memory flag still covers navigation without storage.
      }
      setPhase("idle");
    }, 5600);
    return () => window.clearTimeout(timer);
  }, [phase]);
  return (
    <picture className="octopus">
      <source media="(prefers-reduced-motion: reduce)" srcSet="/mascote/polvo-taxado.svg" />
      <Image
        src={phase === "idle" ? "/mascote/polvo-taxado-goles.webp" : "/mascote/polvo-taxado.webp"}
        alt="Lula entra pela direita, expulsa o Polvo, finca a placa vermelha TAXADO e toma goles de cachaça atrás dela."
        width={570} height={465} loading="eager" unoptimized
        onLoad={() => { if (phase === "loading") setPhase("entrance"); }}
        onError={() => setPhase("idle")}
      />
    </picture>
  );
}

/** `children` fica atras do Polvo, como a paisagem da pagina inicial. */
export function MascotArt({ pose, take, onLoad, children }: {
  pose: Pose;
  /** Muda para tocar de novo a cena de acordar. */
  take?: string;
  onLoad?: () => void;
  children?: ReactNode;
}) {
  if (pose === "taxado") {
    return <div className="mascot" data-state="taxado">{children}<TaxadoArt /></div>;
  }
  const wake = pose === "acordando";
  const base = `/mascote/polvo-${pose}`;
  const still = wake || pose === "dormindo" ? base : "/mascote/polvo";
  const description = wake
    ? "Lula diz “Tá na hora de trabalhar, companheiro!” e arremessa uma picanha que acorda o Polvo."
    : "Polvo amarelo de chapéu de palha, Letícia tatuado acima da sobrancelha, um palhacinho tatuado num tentáculo e uma lata de BRAHSA.";

  return (
    <div className="mascot" data-state={pose}>
      {children}
      <picture className="octopus" key={wake ? take : pose}>
        <source media="(prefers-reduced-motion: reduce)" srcSet={`${still}.svg`} />
        <Image
          src={`${base}.webp${wake ? "?take=" + take : ""}`}
          alt={description}
          width={570}
          height={465}
          loading="eager"
          onLoad={onLoad}
          unoptimized
        />
      </picture>
    </div>
  );
}
