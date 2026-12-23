import Image from "next/image";
import css from "./art.module.css";

export function ChatIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 11a9 8.3 0 0 1-12 8l-6 2 1.6-5A9 8.3 0 1 1 21 11Z"/>
      <path d="M8 11h.1m4 0h.1m4 0h.1" strokeLinecap="round" strokeWidth="2.4"/>
    </svg>
  );
}

export function BrandLogo() {
  return <Image src="/ia-popular-logo.svg" width={147} height={56} alt="IA Popular" unoptimized />;
}

export function BrandMark() {
  return <Image src="/icon.svg" width={100} height={100} alt="" unoptimized />;
}

export function Lettering() {
  return (
    <svg viewBox="0 0 521 280" className={css.lettering} aria-hidden="true" fill="currentColor" fillRule="evenodd">
      <g transform="translate(7 13) rotate(-2 225 135)">
        {/* a IA do */}
        <g transform="translate(2 8) scale(0.89)">
          <path
            d="M64 65C52 38 6 57 1 92C-3 122 24 126 48 103C46 126 72 123 94 94L90 87C73 106 61 112 69 88L79 56Q81 47 67 49ZM54 72C47 100 18 119 25 92C28 76 50 55 54 72Z"
            fill="var(--blue)"
          />
          <g transform="translate(106 0)">
            {/* IA */}
            <path d="M7 4Q3 4 3 9L2 110Q2 115 7 115H39Q45 115 45 110L46 8Q46 4 42 4Z"/>
            <path d="M51 110L87 10Q89 4 95 4H138Q145 4 147 10L182 110Q183 115 177 115H143Q139 115 138 110L134 95H95L91 110Q90 115 85 115H55Q49 115 51 110ZM103 69H127L115 27Z"/>
            {/* Connected brush script */}
            <g fill="var(--blue)">
              <path d="M262 65C250 35 204 57 199 92C195 122 222 126 246 103C244 128 275 122 302 88L298 82C275 105 259 114 269 87L301 12Q299 3 279 8ZM252 72C245 100 216 119 223 92C226 76 248 55 252 72Z"/>
              <path d="M326 47C294 49 275 85 284 106C295 130 336 116 350 82Q365 84 381 69L378 61Q364 72 354 70C356 56 346 41 326 47ZM324 61Q322 76 337 80C325 110 295 116 307 82Q313 67 324 61Z"/>
            </g>
            <path d="M197 128Q264 110 371 121L365 128Q284 125 200 136Z" fill="var(--sun)"/>
            <g fill="var(--sun)" transform="translate(404 60) rotate(14)">
              <path d="M-8-8Q-16-34-8-43Q-1-48 3-42L0-8Z M9 0L29-27Q38-35 44-26Q48-21 43-17L16 6ZM19 17Q58 4 57 19Q55 28 20 25Z"/>
            </g>
          </g>
        </g>
        {/* Polvo */}
        <path d="M2 135Q2 131 8 131H62C98 131 109 150 106 178C104 204 87 220 61 220H44V255Q44 260 39 260H7Q2 260 2 255ZM44 161V191H53Q68 191 68 175Q68 160 53 161Z"/>
        <path id="round-o" d="M167 158C132 158 111 178 111 211C111 243 133 263 167 263C204 263 223 242 223 210C223 176 201 158 167 158ZM167 187C187 187 187 234 167 234C147 234 148 187 167 187Z"/>
        <path d="M232 139Q232 135 237 135H268Q273 135 273 139V256Q273 260 268 260H237Q232 260 232 256Z"/>
        <path d="M282 166Q280 161 286 161H319Q325 161 326 166L340 222L354 166Q355 161 361 161H390Q396 161 394 166L361 255Q359 260 354 260H322Q316 260 314 255Z"/>
        <use href="#round-o" x="281"/>
        <path d="M214 214Q248 186 298 177L292 183L297 185Q254 196 219 225L222 217Z" fill="var(--strike,var(--sun))"/>
      </g>
    </svg>
  );
}

export function Coast() {
  return (
    <svg viewBox="0 0 680 470" aria-hidden="true" className={css.coast}>
      <defs>
        <pattern id="screen" width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.15" fill="var(--sea)"/>
        </pattern>
        <clipPath id="shore">
          <path d="M15 257C48 95 231 16 422 52C605 87 697 186 641 326C598 429 459 444 295 446C162 448-4 405 15 257Z"/>
        </clipPath>
        <path id="leaf" d="M0 0Q-27-71-4-104C12-83 17-57 17-40L6-51L16-31Q14-14 0 0Z"/>
      </defs>
      <path d="M102 173Q181 47 360 39Q557 30 619 206L580 347L143 370Z" fill="var(--sky)"/>
      <circle cx="390" cy="201" r="177" fill="var(--sun)"/>
      <g clipPath="url(#shore)">
        <path d="M-3 275L50 240C80 227 85 232 102 206C130 164 143 180 164 162C200 124 227 142 278 218L438 277L516 178Q548 136 580 194C621 212 639 225 693 230V378H-3Z" fill="var(--ridge)"/>
        <path d="M-5 271C31 254 40 272 56 236C78 187 76 132 100 120C135 99 149 163 155 190C166 230 186 215 204 248Q229 266 241 277L285 314L-8 319Z" fill="var(--hill)"/>
        <path d="M104 123Q81 148 93 249L56 276Q113 244 135 277L187 290Q194 273 169 236L141 214Q118 159 104 123Z" fill="url(#screen)" opacity=".65"/>
        <path d="M382 279Q456 274 492 248C553 200 546 228 588 223C635 214 624 186 684 188V307H375Z" fill="var(--hill)"/>
        <path d="M0 283Q248 275 465 282T685 271V467H0Z" fill="var(--water)"/>
        <path d="M0 369Q82 304 252 358T678 303V470H0Z" fill="var(--sea)"/>
        <path d="M-4 369C81 314 170 364 266 373S518 363 681 307M32 380Q83 354 128 365M445 408Q605 381 655 332M27 310h74m-30 11h61m439-18h62m-85 19h58" fill="none" stroke="var(--bg)" strokeWidth="4" strokeLinecap="round"/>
        <path d="M-10 414Q202 370 380 411Q521 441 674 349V490H-10Z" fill="var(--sky)"/>
      </g>
      <g fill="none" stroke="var(--hill)" strokeWidth="2">
        <path d="M6 201L101 114H116L205 138M6 205L101 118H116L205 142"/>
        <path d="M47 165v10m-7 2h15v10H40Z" fill="var(--sun)"/>
      </g>
      <g fill="var(--leaf)">
        <g transform="translate(108 378) rotate(-47)">
          <use href="#leaf" transform="scale(.9 1.2)"/>
          <use href="#leaf" transform="rotate(-31) scale(.9 .91)"/>
          <use href="#leaf" transform="rotate(30) scale(1.1 1.22)"/>
        </g>
        <g transform="translate(565 371) rotate(32)">
          <use href="#leaf" transform="scale(1.2 1.52)"/>
          <use href="#leaf" transform="rotate(31) scale(.95 1.1)"/>
          <use href="#leaf" transform="rotate(-32) scale(.94 1.4)"/>
        </g>
      </g>
      <path d="M130 68q13-6 23 8q8-20 28-17m-7 34q12-6 19 4q3-10 13-11m338 5q16-6 22 9q11-15 25-9" stroke="var(--sea)" strokeWidth="4" fill="none" strokeLinecap="round"/>
      <path d="M600 123l5 16 15 6-15 5-5 17-5-17-15-5 15-6ZM37 211l4 10 10 4-10 4-4 11-4-11-11-4 11-4Z" fill="var(--sun)"/>
    </svg>
  );
}

export function Promenade() {
  return (
    <svg aria-hidden="true" className={css.promenade} width="100%" height="30">
      <defs>
        <pattern id="pavement" width="112" height="30" patternUnits="userSpaceOnUse">
          <path d="M0 10C20-3 37-3 56 10S92 23 112 10V20C92 33 75 33 56 20S20 7 0 20Z" fill="currentColor"/>
        </pattern>
      </defs>
      <rect width="100%" height="30" fill="url(#pavement)"/>
    </svg>
  );
}
