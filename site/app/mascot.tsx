"use client";

import { refreshStatus, type GpuStatus } from "./status";
import { useTaxado } from "./taxado";
import { Coast } from "./home-art";
import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";

export type Pose = "parado" | "falando" | "movimento" | "pensando" | "dormindo" | "acordando" | "taxado";

// The site only consumes status. The preview buttons never publish a start
// request. A host can dispatch a polvo:gpu-status event with detail {status}
// or supply a read-only SSE stream of the same JSON objects.
function watchGpu(change: (status: GpuStatus, previous?: GpuStatus) => void) {
  let previous: GpuStatus | undefined;
  function update(data: unknown) {
    if (!data || typeof data !== "object" || !("status" in data)) return;
    const { status } = data;
    if (status !== "idle" && status !== "starting" && status !== "ready" && status !== "error") return;
    if (status === previous) return;
    change(status, previous);
    previous = status;
  }
  const listener = (event: Event) => update((event as CustomEvent).detail);
  window.addEventListener("polvo:gpu-status", listener);
  const url = process.env.NEXT_PUBLIC_GPU_STATUS_URL;
  const stream = url ? new EventSource(url) : null;
  if (stream) {
    stream.onmessage = ({data}) => {
      try { update(JSON.parse(data)); } catch { /* Ignore non-JSON keepalives. */ }
    };
  }
  return () => {
    stream?.close();
    window.removeEventListener("polvo:gpu-status", listener);
  };
}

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
  take: string | number;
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

type Playback = { pose: Pose; take: number };
function select(current: Playback, pose: Pose): Playback {
  return { pose, take: current.take + Number(pose === "acordando") };
}

export default function Mascot() {
  const taxado = useTaxado();
  useEffect(() => {
    if (!taxado) void refreshStatus();
  }, [taxado]);
  const [{ pose, take }, setPlayback] = useState<Playback>({
    pose: "parado", take: 0,
  });
  useEffect(() => watchGpu((status, previous) => {
    setPlayback(current => {
      if (status === "idle" || status === "error") return select(current, "dormindo");
      if (status === "starting" && previous === "idle") return select(current, "acordando");
      // A quick ready message must not cut the one-shot animation short.
      if (status === "ready" && current.pose === "dormindo") return select(current, "parado");
      return current;
    });
  }), []);

  return <div className="mascot-frame"><MascotArt pose={taxado ? "taxado" : pose} take={take}><Coast /></MascotArt></div>;
}
