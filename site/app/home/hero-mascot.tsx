"use client";

import { useEffect } from "react";
import { MascotArt } from "../mascot";
import { refreshStatus } from "../status";
import { useTaxado } from "../taxado";
import { Coast } from "./art";

/** O Polvo na praia, ou taxado quando a API percebe uma VPN. */
export default function HeroMascot() {
  const taxado = useTaxado();
  useEffect(() => {
    if (!taxado) void refreshStatus();
  }, [taxado]);
  return <MascotArt pose={taxado ? "taxado" : "parado"}><Coast /></MascotArt>;
}
