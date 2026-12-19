"use client";

import { Coast } from "./home-art";
import Image from "next/image";
import { useEffect, useState } from "react";

const states = [
  { id:"parado", name:"Parado", text:"Flutua de leve, respira e pisca." },
  { id:"falando", name:"Falando", text:"A boca se mexe em pequenos pulsos." },
  { id:"movimento", name:"Em movimento", text:"O polvo balança e acena com os tentáculos." },
  { id:"pensando", name:"Pensando", text:"Ele inclina a cabeça e segura a pose." },
  { id:"dormindo", name:"Dormindo", text:"De chapéu e barriga cheia, o Polvo tira uma soneca." },
  { id:"acordando", name:"Acordar", text:"O despertador dele é uma picanha voadora." },
] as const;

export type Pose = (typeof states)[number]["id"];
export type GpuStatus = "idle" | "starting" | "ready" | "error";

// The site only consumes status. The preview buttons never publish a start
// request. A host can dispatch a polvo:gpu-status event with detail {status}
// or supply a read-only SSE stream of the same JSON objects.
export function watchGpu(change: (status: GpuStatus, previous?: GpuStatus) => void) {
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

export function MascotArt({ pose, take, onLoad }: { pose: Pose; take: string | number; onLoad?: () => void }) {
  const wake = pose === "acordando";
  const base = `/mascote/polvo-${pose}`;
  const still = wake || pose === "dormindo" ? base : "/mascote/polvo";
  const description = wake
    ? "Uma picanha voa, bate no chapéu do Polvo e ele acorda assustado. Lula aparece e diz “E aí, companheiro, vamos acordar que a GPU tá ligando!”"
    : "Polvo amarelo de chapéu de palha, Letícia tatuado acima da sobrancelha, um palhaço na barriga e uma lata de Brahma.";

  return (
    <div className="mascot" data-state={pose}>
      <Coast />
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

type Playback = { pose: Pose; take: number; preview: boolean };
function select(current: Playback, pose: Pose, preview: boolean): Playback {
  return { pose, preview, take: current.take + Number(pose === "acordando") };
}

export default function Mascot() {
  const [{ pose, take, preview }, setPlayback] = useState<Playback>({
    pose: "parado", take: 0, preview: true,
  });
  useEffect(() => watchGpu((status, previous) => {
    setPlayback(current => {
      if (status === "idle" || status === "error") return select(current, "dormindo", false);
      if (status === "starting" && previous === "idle") return select(current, "acordando", false);
      // A quick ready message must not cut the one-shot animation short.
      if (status === "ready" && current.pose === "dormindo") return select(current, "parado", false);
      return current;
    });
  }), []);

  const active = states.find(s => s.id === pose) ?? states[0];
  const wake = pose === "acordando";
  const base = `/mascote/polvo-${pose}`;
  return (
    <div className="mascot-frame">
      <MascotArt pose={pose} take={take} />
      <div className="modes" role="group" aria-label="Prévia das animações do mascote">
        {states.map(s => (
          <button key={s.id} type="button" aria-pressed={pose === s.id}
            onClick={() => setPlayback(current => select(current, s.id, true))}>
            {s.name}
          </button>
        ))}
      </div>
      <p className="fine mascot-caption" aria-live="polite">
        <span>{wake && !preview ? "Uma picanha acordou o Polvo." : active.text}</span>
        <a href={`${base}.gif`} download><svg aria-hidden="true" viewBox="0 0 20 20" width="15" height="15" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 2v10m-4-4 4 4 4-4M3 13v4h14v-4"/></svg>Baixar GIF</a>
      </p>
    </div>
  );
}
