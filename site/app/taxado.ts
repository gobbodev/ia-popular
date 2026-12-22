"use client";

import { useSyncExternalStore } from "react";
import { persistVpnTaxadoLock, readVpnTaxadoLock } from "./chat/history";

// Keep the scene active during this visit even if storage is unavailable.
let lockedThisVisit = false;
const changed = "polvo:vpn-detected";
const snapshot = () => lockedThisVisit || readVpnTaxadoLock();
const serverSnapshot = () => false;

export function markTaxado() {
  if (lockedThisVisit) return;
  lockedThisVisit = true;
  persistVpnTaxadoLock();
  window.dispatchEvent(new Event(changed));
}

function subscribe(update: () => void) {
  window.addEventListener(changed, update);
  window.addEventListener("storage", update);
  window.addEventListener("pageshow", update);
  return () => {
    window.removeEventListener(changed, update);
    window.removeEventListener("storage", update);
    window.removeEventListener("pageshow", update);
  };
}

export function useTaxado() {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
