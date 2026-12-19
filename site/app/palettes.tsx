"use client";

import { useSyncExternalStore } from "react";

const palettes = [
  { id: "bandeira", name: "Bandeira de Rua" },
  { id: "eletrica", name: "Azul de Arquibancada" },
  { id: "jornal", name: "Papel de Cordel" },
] as const;
type Palette = (typeof palettes)[number]["id"];
const DEFAULT_THEME: Palette = "bandeira";

function subscribe(update: () => void) {
  window.addEventListener("polvo:palette", update);
  return () => window.removeEventListener("polvo:palette", update);
}

let selected: Palette = DEFAULT_THEME;

export function usePalette() {
  return useSyncExternalStore(subscribe, () => selected, () => DEFAULT_THEME);
}

function setTheme(next: Palette) {
  selected = next;
  window.dispatchEvent(new Event("polvo:palette"));
}

export function Palettes() {
  const theme = usePalette();
  return (
    <div className="palettes" role="group" aria-label="Paletas de cores">
      {palettes.map(p => (
        <button key={p.id} type="button" title={p.name} aria-label={p.name}
          aria-pressed={theme === p.id} onClick={() => setTheme(p.id)}>
          <i className={p.id}/>
        </button>
      ))}
    </div>
  );
}
