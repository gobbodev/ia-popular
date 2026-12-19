const paths = {
  back: "M20 12H4m7-7-7 7 7 7",
  send: "M12 20V4M5 11l7-7 7 7",
  stop: "M6 6h12v12H6z",
  reset: "M4 10a8.3 8.3 0 1 1 1.5 7M4 4v6h6",
  prompt: "M5 19 19 5M5 5h14v14",
  chat: "M21 11a9 8 0 0 1-12 7.6L3 21l1.5-6A9 8 0 1 1 21 11ZM8 11h.1m3.9 0h.1m3.9 0h.1",
  share: "M12 15V3M7 8l5-5 5 5M5 12H3v9h18v-9h-2",
  sleep: "M20.8 13.5A9 9 0 1 1 10.5 3.2q-2.5 12.8 10.3 10.3ZM17 3v6m-3-3h6",
  skip: "M5 5l10 7-10 7ZM19 5v14",
};

export function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
    fill={name === "stop" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

export const topics = [
  {
    title: "Quem é a tal da Letícia?",
    art: <>
      <path d="M19 32C14 28 1 19 4 10Q8 1 17 9Q24-2 31 7C37 15 27 25 19 32Z" fill="#f57376"/>
      <path d="M9 14q-1-3 3-4" stroke="#fff6dc" strokeWidth="3"/>
    </>,
  },
  {
    title: "Como foi acordar com uma picanha?",
    art: <g transform="rotate(-18 18 18)">
      <path d="M2 17Q5 1 19 7L32 17Q38 31 11 29Q1 27 2 17Z" fill="#a93b28"/>
      <path d="M2 17Q4 1 19 6L32 16Q38 25 12 25Q2 25 2 17Z" fill="#e98045"/>
      <path d="M3 19Q1 10 9 6Q17 1 32 16Q11 4 3 19Z" fill="#ffe192"/>
      <path d="M10 18l5-5m1 7 5-5m1 6 4-4"/>
    </g>,
  },
  {
    title: "Dá pra ganhar o hexa com oito braços?",
    art: <>
      <circle cx="18" cy="18" r="15" fill="#fff"/>
      <path d="M18 11l7 5-3 8h-8l-3-8ZM13 4l5 3 5-3M3 16l4-3-1-4M30 9l-1 4 4 3M7 28l5-1 1 5m10 0 1-5 5 1" fill="#184580"/>
      <path d="M18 7v4m-7 5-4-3m18 3 4-3m-15 11-2 3m10-3 2 3" strokeWidth="1.4"/>
    </>,
  },
];

export function Flag() {
  return <svg aria-hidden="true" width="28" height="27" viewBox="0 0 28 27">
    <path d="M3 26V2" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M4 3C12-3 18 8 27 3V19C18 24 12 13 4 19Z" fill="#00854b"/>
    <path d="M6 10l9-5 10 7-10 5Z" fill="#ffdd33"/>
    <circle cx="15.5" cy="11" r="4" fill="#194aba"/>
    <path d="M12 10q4 0 7 3" fill="none" stroke="white"/>
  </svg>;
}
