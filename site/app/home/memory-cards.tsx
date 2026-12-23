import Image from "next/image";
import type { Card } from "./memory-rules";

export function CardArt({ card }: { card: Card }) {
  if (card === "Polvo") {
    return <Image src="/mascote/polvo.svg" width={100} height={82} alt="" unoptimized />;
  }
  if (card === "Chapéu") {
    return (
      <svg viewBox="0 0 120 90" aria-hidden="true" fill="#f8de9d" stroke="#19161b" strokeWidth="3">
        <g transform="rotate(-12 60 45)">
          <ellipse cx="60" cy="60" rx="54" ry="15" fill="#c59861"/>
          <path d="M23 54Q30 15 49 11L74 12Q91 19 96 55Z"/>
          <path d="M26 40Q60 32 93 41L96 55L24 54Z" fill="#19161b"/>
          <path d="M6 59Q8 44 60 46T114 59Q60 53 6 59Z"/>
          <path d="M39 29l9-7 6 3 7-4m6 4 4-2 9 6" stroke="#b4884e" strokeWidth="2" fill="none"/>
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 90" aria-hidden="true">
      <rect x="7" y="9" width="106" height="72" rx="8" fill="#00844c"/>
      <path d="M15 45L60 15L105 45L60 75Z" fill="#ffdf00"/>
      <circle cx="60" cy="45" r="17" fill="#1845a8"/>
      <path d="M43 40q21 0 31 14" fill="none" stroke="white" strokeWidth="4"/>
    </svg>
  );
}
