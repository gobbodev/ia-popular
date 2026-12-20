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
  return useSyncExternalStore(subscribe, () => DEFAULT_THEME, () => DEFAULT_THEME);
}

function setTheme(next: Palette) {
  if (selected === next) return;
  selected = next;
  window.dispatchEvent(new Event("polvo:palette"));
}

const SHOW_THEMES = false;
export function Palettes() {
  return SHOW_THEMES ? <PaletteButtons /> : null;
}
function PaletteButtons() {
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

export function PaletteCycle({ className }: { className?: string }) {
  const theme = usePalette();
  if (!SHOW_THEMES) return null;
  const idx = palettes.findIndex(p => p.id === theme);
  const current = palettes[idx >= 0 ? idx : 0];
  const next = palettes[(idx + 1) % palettes.length];
  return (
    <button
      type="button"
      className={className}
      title={`Tema: ${current.name} (toque para ${next.name})`}
      aria-label={`Trocar tema para ${next.name}`}
      onClick={() => setTheme(next.id)}
    >
      <i className={current.id} />
    </button>
  );
}
