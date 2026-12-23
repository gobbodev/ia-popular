import css from "./project.module.css";

export default function InsidePolvo() {
  return (
    <div className={css.illustration} aria-hidden="true">
      <svg viewBox="0 0 420 342" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <defs>
          <clipPath id="polvo-lens"><circle r="73" /></clipPath>
        </defs>
        <path fill="var(--sun)" d="M98 105q2 14 14 16-12 2-14 16-2-14-14-16 12-2 14-16M296 173q2 10 10 12-8 1-10 12-2-11-10-12 8-2 10-12"/>
        <path stroke="var(--sun)" strokeWidth="6" d="m278 83 10-15m1 26 17-7"/>
        <g transform="translate(210 160)">
          <g className={css.glass}>
            <g transform="rotate(-40)">
              <path d="M-11 76h22v33h-22z" fill="var(--sun)" stroke="var(--ink)" strokeWidth="5"/>
              <rect x="-17" y="94" width="34" height="93" rx="16" fill="var(--accent)" stroke="var(--ink)" strokeWidth="6"/>
              <path d="M-13 113h26" stroke="var(--sun)" strokeWidth="7"/>
              <path d="M-8 127v34" stroke="#54c290" strokeWidth="4"/>
            </g>
            <circle r="83" fill="var(--accent)" stroke="var(--ink)" strokeWidth="6"/>
            <circle r="74" fill="#dcf9ed" stroke="var(--ink)" strokeWidth="3"/>
            <g clipPath="url(#polvo-lens)">
              <g className={css.board}>
                <g stroke="#2d9d87" strokeWidth="3">
                  <path d="M-9-21v-24l-15-15v-25m34 57v-34m18 54h17l15-15h28M24 10h30l12 12h25M8 26v22l17 17v25M-10 28v33M-26 10h-17l-20 20h-30M-26-9h-33"/>
                  <path d="M26-23l16-16v-14m-68 77-15 16v14m63-31 15 15h16m-76-61-15-15h-18" stroke="#1759ae"/>
                </g>
                <g fill="var(--sun)" stroke="var(--ink)" strokeWidth="2.5">
                  <circle cx="-58" cy="-9" r="5"/><circle cx="10" cy="-59" r="5"/>
                  <circle cx="42" cy="-42" r="5"/><circle cx="-10" cy="59" r="5"/>
                  <circle cx="49" cy="38" r="5"/><circle cx="-41" cy="50" r="5"/>
                </g>
                <g className={css.lights} fill="white">
                  <circle cx="-58" cy="-9" r="3.5"/><circle cx="42" cy="-42" r="3.5"/><circle cx="49" cy="38" r="3.5"/>
                </g>
                <rect x="-29" y="-29" width="58" height="58" rx="12" fill="var(--blue)" stroke="var(--ink)" strokeWidth="4"/>
                <path d="m-12-7-8 7 8 7m24-14 8 7-8 7m-9-19-6 24" stroke="white" strokeWidth="4.5"/>
              </g>
            </g>
            <path d="M-61-17a64 64 0 0 1 35-41m11-4 7-1" stroke="white" strokeWidth="6"/>
          </g>
        </g>
      </svg>
    </div>
  );
}
