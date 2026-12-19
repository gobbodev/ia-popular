// Run from site with node scripts/render-mascot.mjs. Every export uses this rig.
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const output = new URL("../public/mascote/", import.meta.url);
const ink = "#100e0d", gold = "#ffd34d", light = "#fff5cb", orange = "#e7ab39";
const { sin, cos, PI } = Math;
const round = n => Math.round(n * 10) / 10;
const path = (d, fill = "none", w = 0, stroke = ink) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const oval = (x,y,rx,ry,fill,w = 0) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${ink}" stroke-width="${w}"/>`;
const group = (transform, content) => `<g transform="${transform}">${content}</g>`;

// Each arm follows cubic segments. Offset both sides along the local normal,
// tapering from the mantle to the curl. Cups follow the tangent of the arm.
// Each cup is tied to a fixed sample on a cubic in the rest pose.
// Bending or stretching the arm must never change the sample or count.
const steps = 22;
function arm([x,y,r], segments, side, cups, base = gold) {
  const points = [];
  for (const [a,b,c,d,u,v,end] of segments) {
    for (let i = points.length ? 1 : 0; i <= steps; i++) {
      const t = i / steps, s = 1-t;
      const X = s**3*x+3*s*s*t*a+3*s*t*t*c+t**3*u;
      const Y = s**3*y+3*s*s*t*b+3*s*t*t*d+t**3*v;
      const dx = s*s*(a-x)+2*s*t*(c-a)+t*t*(u-c);
      const dy = s*s*(b-y)+2*s*t*(d-b)+t*t*(v-d);
      const angle = Math.atan2(dy,dx);
      const radius = r*s + end*t;
      const at = offset => [
        round(X-sin(angle)*radius*offset*side),
        round(Y+cos(angle)*radius*offset*side),
      ];
      points.push({angle,radius,at});
    }
    x = u; y = v; r = end;
  }
  const strip = (start, end, from=0, to=points.length) => {
    const span = points.slice(from,to);
    return "M"+span.map(p=>p.at(start)).concat(span.reverse().map(p=>p.at(end))).join("L")+"Z";
  };
  const edge = strip(-1,1);
  let art = path(edge,base) + path(strip(.24,1), "#ffb463", 2.7);
  for (const index of cups) {
    const {at,radius,angle} = points[index];
    const [cx,cy] = at(.6);
    const size = round(radius*.285);
    art += group(`translate(${cx} ${cy}) rotate(${round(angle*180/PI)})`,
      oval(0,0,size*1.12,size*.78,"#ffe7ae",2.6)+path(`M${-size*.42} 1q${size*.4} ${-size*.6} ${size*.84} -1`,"none",2));
  }
  return art + path(edge,"none",5.7);
}

// This old-school flash follows the curve of the flank as the belly moves.
function tattoo() {
  return group("translate(280 388) rotate(12) scale(.64)", [
    path("M-31 43L0 52L32 40L26 58L0 54L-24 60Z", "#ed4931",4),
    path("M-23-24C-53-49-65-11-49-10C-67 2-51 21-32 13M22-25C53-49 65-11 49-10C67 2 51 21 32 13", "#365783",5),
    path("M-33-9C-36-48 30-57 33-10C36 26 18 47 1 47C-18 47-35 26-33-9Z", "#ffea83",5),
    path("M-34-30L-22-60L2-39Z", "#e73728",4),
    oval(-23,-61,6,6,light,3),
    path("M-24-8L-16-25L-7-8L-16 5ZM7-8L16-25L24-8L16 5Z",ink),
    oval(-14,-8,3,4,light),oval(14,-8,3,4,light),
    path("M-22 13Q0 27 23 12Q6 51-22 13Z","#e73728",4),
    oval(0,4,11,10,"#f33726",4),oval(-3,1,3,3,light),
    path("M-47 27l8 9m-15 1l9 3m90-18-7 11m16-3-8 6","none",4),
  ].join(""));
}

// Custom condensed lettering keeps the can legible without a system font.
const letters = [
  "M0 0H10Q18 0 18 8V10Q18 14 14 15Q19 16 19 21V23Q19 31 11 31H0ZM7 6V13H9Q12 13 12 9Q12 6 9 6ZM7 18V25H9Q12 25 12 22Q12 18 9 18Z",
  "M0 0H10Q19 0 19 9Q19 16 15 18L20 31H12L8 20H7V31H0ZM7 6V14H9Q12 14 12 10Q12 6 9 6Z",
  "M0 31L6 0H15L21 31H14L13 25H8L7 31ZM9 19H12L10.5 8Z",
  "M0 0H7V12H12V0H19V31H12V19H7V31H0Z",
  "M0 31V0H8L12 16L16 0H24V31H17V15L14 26H10L7 15V31Z",
];
function can() {
  const label = [...letters,letters[2]].map((letter,i) =>
    group(`translate(${[0,21,42,65,86,112][i]} 0)`,path(letter,"white"))).join("");
  return [
    path("M-63-101L-72-83V87L-62 101Q0 113 62 101L72 87V-83L63-101Z","#e61e29",8),
    path("M35-94Q56-97 61-98L68-81V85L59 97L34 101Z","#a60f2b"),
    path("M-59-94L-65-82V78L-55 89L-45 90V-92Z","#ff5943"),
    path("M-62 91Q0 104 62 91V102Q0 116-62 102Z","#b4c9c2",5),
    path("M-64-107V-97C-46-81 45-81 64-97V-107Z","#b4c9c2",5),
    oval(0,-106,65,13,light,6),oval(0,-106,49,7,"#9aaea7"),
    oval(-22,-106,15,5,ink),oval(3,-108,14,5,light,3),
    path("M-65-28Q0-20 65-48M-65 31Q0 39 65 12","none",4,"#ffce65"),
    group("translate(-64 -21) skewY(-8) scale(.96 1.12)",`<g fill-rule="evenodd" aria-label="BRAHMA">${label}</g>`),
    path("M-18-60L-9-54L-3-67L5-55L16-64L12-47L-14-44Z","#ffd666"),
    path("M-56-80V-54M-56-46V-42","none",5,"#ffd2a3"),
    oval(46,-67,4,6,light),oval(35,-57,2,3,light),
    // The end of the holding arm reappears in front, below the wordmark.
    path("M74 29C47 44 14 43-16 44C-39 46-41 61-21 70C16 88 75 80 89 52Q92 28 74 29Z",gold,7),
    path("M-25 60Q58 78 85 38Q80 88-12 72Z",orange),
  ].join("");
}

// Loose ink contours, dot eyes and uneven teeth echo the supplied drawing.
function eye(x,y,scale,open,look,shock) {
  return group(`translate(${x} ${y}) scale(${scale} 1)`, [
    path("M-24 26Q-4 35 17 26","none",3.4),
    open < .3 ? path("M-27 1Q-2 19 26-1","none",5.5) :
      group(`translate(${-look*10} ${-look*9}) scale(1 ${open})`,
        oval(0,0,17+shock*7,18+shock*9,ink)),
  ].join(""));
}

function mouth(speech,thinking,asleep,shock) {
  if (asleep || shock>.25) {
    const size = 1+1.3*shock;
    return group(`translate(417 274) scale(${size})`,oval(0,0,19,15,"#efa9bb",4)+oval(2,0,10,8,ink));
  }
  if (thinking) return path("M369 292Q397 267 431 279Q459 285 478 277","none",6)
    + path("M393 303Q410 293 425 296","none",4);
  return group(`translate(418 273) scale(${1-.22*speech} ${1+speech*.45}) translate(-418 -273)`,[
    path("M333 236C354 239 386 257 424 256C471 255 512 247 521 266C533 303 469 320 401 306Q340 295 333 264Q328 243 333 236Z","#f6b2ca",5.8),
    path(`M347 244C382 266 468 254 500 269Q428 ${309+23*speech} 347 244Z`,ink,4),
    path("M358 251L377 258L381 266L367 261ZM382 259L397 262L401 270L385 267ZM403 262L427 262L422 273L407 272ZM438 263L457 263L461 271L443 274ZM462 264L477 265L485 271L469 272Z","#e3dba3"),
    path("M319 252Q320 231 343 227M361 302Q396 320 419 315","none",3.5),
  ].join(""));
}

function hat(bounce) {
  return group(`translate(0 ${-bounce*26}) rotate(${-5+8*bounce} 318 100)`,[
    path("M186 108Q197 54 248 25Q275 16 348 24C403 37 418 61 441 111Z","#f5d99c",6),
    path("M201 76Q322 45 427 79L442 111Q302 83 190 112Z","#1c191e",5),
    path("M225 59l22-12 8 4 17-8m56 3 9-5 15 8 6-4 17 9M287 35l9-4 10 4","none",3,"#af8754"),
    path("M175 168C98 153 78 104 183 94Q312 74 463 106C526 121 552 149 484 171Q470 126 349 121Q213 111 175 168Z","#bc915b",6),
    path("M122 126C129 95 234 83 324 90Q507 97 515 145Q423 109 315 109Q198 105 122 126Z","#f8dfa2",4),
    path("M155 133l9 13m4-15 9 9m293-4-6 7m19-5-6 10","none",3,"#85633b"),
  ].join(""));
}

function belly(lift,shock) {
  return group(`translate(0 ${lift*.35-10*shock})`,[
    path("M210 332C167 404 300 501 433 478C536 461 585 383 501 304L416 312L248 305Z",gold),
    path("M210 332C167 404 300 501 433 478C536 461 585 383 501 304","none",6.5),
    path("M244 408Q309 478 440 461Q313 504 244 408Z",orange),
    tattoo(),
    path("M301 340Q319 355 365 355M325 357l12 4M444 404q-19 14-29-3m16 10 9-3M487 357q22 15 23 35","none",4.4),
  ].join(""));
}

function leticia() {
  // Hand lettering keeps the accent and heart consistent in every export.
  const script = "M4 9C-3-1 19-10 14 5L6 21Q3 28 0 23Q1 20 8 22Q14 26 21 22" +
    "M20 19Q32 17 29 11C25 7 15 21 22 24Q28 27 36 17" +
    "M43 0L35 20Q33 31 47 17M34 9L47 8" +
    "M51 11L47 21Q46 29 57 19M52 6L58 0" +
    "M70 14C72 7 60 9 58 20Q58 29 74 19" +
    "M79 11L74 22Q74 29 85 17M81 5L82 4" +
    "M99 13C93 3 81 21 87 24Q92 28 101 11L97 22Q97 27 106 20";
  return group("translate(288 133) rotate(-2)", `<g aria-label="Letícia">${path(script,"none",3.7,"#282236")}${path("M119 21C97 5 115 1 119 10C125-1 140 7 119 21Z","#d83035",2.5)}</g>`);
}

function head(open,thought,tilt,lift,asleep,shock) {
  const dome = "M217 362Q171 307 166 252Q143 174 186 112Q247 74 305 78Q393 74 482 140Q497 167 507 201C559 251 528 280 504 308Q486 345 439 374L330 399Z";
  return group(`translate(0 ${lift}) rotate(${tilt} 359 354)`,[
    path(dome,gold,6.8),
    hat(shock),
    leticia(),
    group("translate(0 33)",[
    eye(355,181,1,open,thought+shock,shock),
    eye(467,183,.9,open,thought+shock,shock),
    group(`translate(0 ${12-thought*6-shock*8})`,
      path(asleep?"M318 152Q353 166 381 150":"M315 140Q333 125 357 129Q375 128 383 139","none",4.7)),
    group(`translate(0 ${-shock*20}) rotate(${-thought*19} 456 135)`,
      path(asleep?"M440 151Q463 162 487 152":"M437 145Q463 122 487 144","none",4.5)),
    path("M392 212Q389 223 382 226M478 218Q491 230 487 238M321 291l6 7m5 0 4 6","none",3.6),
    ].join("")),
  ].join(""));
}

function octopus(state,time,sleep,shock) {
  const t = time*PI*2;
  const sway = state==="movimento" ? sin(t) : 0;
  const wave = state==="movimento" ? sin(2*t) : sin(t)*.08;
  const thought = state==="pensando" ? Math.min(1,(1-cos(t))*1.15) : 0;
  const speech = state==="falando" ? (.5-.5*cos(5*t))*(.78+.22*sin(2*t)) : 0;
  const asleep = sleep>.45;
  const open = shock>.1 ? 1 : asleep ? 0 : Math.max(.06,Math.min(1,Math.abs(time-.68)*22-.19));
  const lift = (4+sleep*18)-7*(1-cos(t))*.5;
  const shift = 5*sway;
  const angle = (-9*sleep)-6*thought+4*sway;
  const layers = [
    // Two lateral curls, seen behind the lifted arms.
    arm([289,348,52],[
      [193,325,153,407,77,388,24],
      [18,373,20,306,65,304,14],
      [99,302+6*sin(t),94,352,70,342,4],
    ],1,[6,13,19,24,30,37,43],"#edb83b"),
    arm([443,361,52],[
      [541,339,568,442,669,417,25],
      [728,405,748,330,713,324,14],
      [691,321,674,346,696,360+6*cos(t),4],
    ],-1,[6,13,19,23,29,35,42],"#edb83b"),
    // Raised arm. The tip leads the wave and the elbow follows.
    arm([281,343,52],[
      [185,366,126+12*wave,307,116+20*wave,226+sleep*51,34],
      [109+28*wave,166+sleep*55,49+31*wave,163+sleep*68,66+31*wave,110+sleep*80,19],
      [79+31*wave,68+sleep*80,143+31*wave,95+sleep*80,115+31*wave,131+sleep*80,5],
    ],1,[6,13,19,25,33,41,47,54]),
    group(`rotate(${-5*sway+sin(t)+sleep*7} 449 344)`,
      arm([422,352,52],[
        [543,392,674,350,683,260,32],
        [688,216,636,210,620,239,13],
      ],1,[4,9,14,19,25,36,44]) + group("translate(627 183) rotate(8)",can())),
    head(open,thought,angle,lift,asleep,shock),
    // Low pair, then the two foreshortened foreground arms.
    arm([307,369,53],[
      [223,356,227,480,118,484,28],
      [40,504,23,447,51,432,14],
      [71,422,93,441,73,454+5*cos(t),4],
    ],-1,[7,14,19,23,29,37,45]),
    arm([417,377,56],[
      [513,333,523,511,627,533,26],
      [718,552,750,458,695,457,14],
      [665,457,661,494,687,490+5*sin(t),4],
    ],1,[6,12,17,21,25,30,35,41,46]),
    arm([310,372,48],[
      [283,443,318,532,229,557+6*sin(t),33],
      [154,578+6*sin(t),128,512,167,498,15],
      [197,486,206,521,183,524,4],
    ],-1,[7,14,21,27,35,43]),
    arm([405,371,48],[
      [432,435,387,524,464,559+6*cos(t),32],
      [535,593+6*cos(t),591,521,543,485,16],
      [508,458,481,506,519,512,4],
    ],1,[7,14,20,25,31,37,42,47]),
    // Webbing joins all four roots, leaving folds between the arms.
    path("M247 336Q290 305 322 307L376 307Q430 306 465 337L483 368Q460 398 458 421Q389 368 358 414Q319 369 254 411L231 360Z",gold),
    

    path("M252 430Q252 381 290 373M349 425Q360 399 373 428M460 428Q462 385 425 374","none",5.8),
    belly(lift,shock),
    group(`translate(0 ${lift}) rotate(${angle} 359 354) translate(0 30)`,
      mouth(speech,thought>.28,asleep,shock)),
  ].join("");
  const marks = state==="movimento" ? group(`translate(${30*wave} 0)`,path("M50 66L46 48M71 56L69 27M99 55L111 37","none",8,light)) : "";
  const dots = state==="pensando" ? [0,1,2].map(i=>
    group(`translate(${513+i*22} ${90-i*25}) scale(${.72+.28*sin(2*t-i)})`,
      oval(0,0,7+i*3,7+i*3,light,4))).join("") : "";
  return group(`translate(${shift} ${lift*.55})`,layers)+dots+marks;
}

// The guest is drawn from the supplied caricature. Hand, jaw and head
// move separately while the guest speaks after the Polvo wakes.
function guest(reach,talk,nod) {
  const skin = "#d6bca6", coat = "#918586", hair = "#f5f4f2";
  const handX = 212 + reach*64;
  const handY = 404 - reach*61;
  return [
    path("M32 572Q7 552 9 464C5 431 47 422 57 377L71 312L183 328Q235 342 245 398L258 580C223 601 90 609 32 572Z",coat,6),
    path("M114 350L186 354L227 591L169 591Z","white",5),
    path("M143 359Q128 404 155 417L153 455Q165 523 202 584L223 584Q211 490 171 416Q183 399 169 360Z","#ff130f",4),
    path("M153 416Q164 423 171 416M57 371Q59 390 104 420L97 453L163 582M192 352L216 384L202 403L244 562M24 500Q56 468 81 488","none",4),
    group(`rotate(${nod} 137 366) translate(-209 31) scale(.785)`,[
      path("M341 291C331 228 375 205 421 206C508 202 525 239 543 279Q579 252 584 295Q590 309 554 319Q566 356 540 396Q522 479 452 458C400 442 346 404 330 340Q284 332 282 319Q276 274 301 287Q327 297 341 291Z",skin,6),
      path("M334 309Q278 283 303 313L318 320M550 295Q580 275 568 300L555 307","none",4),
      path("M332 286Q350 261 357 235Q359 202 389 207L413 200Q411 172 449 188Q459 204 487 202Q511 218 517 232L539 264L523 256Q492 211 461 228Q413 203 378 232Q344 254 358 281Q343 299 358 307L344 315Z",hair,5),
      path("M357 267l-5-10m18-16-2-13m27-12 4 10m41-31 5 9m13 6-2 13m43 2 7 13m5 2 9 10","none",4),
      path("M352 312Q366 327 397 369Q433 335 487 354L518 351Q528 365 538 402Q524 456 478 441Q422 445 389 398Q353 385 352 312Z",hair),
      path("M412 264Q436 251 463 263M501 263Q517 249 533 265M423 312Q445 318 455 310","none",3.8),
      oval(436,293,12,12,ink),oval(518,294,11,12,ink),
      path("M462 316Q442 334 451 343M498 309Q514 333 502 347Q493 357 477 346L466 348M515 343L522 354","none",4),
      group(`translate(486 381) scale(1 ${1+talk*.58}) translate(-486 -381)`,[
        path("M405 360Q422 351 454 359Q500 366 525 374L557 387Q580 424 492 421Q412 410 405 375Z","#f8b6ce",5),
        path(`M417 365Q472 378 514 375L541 395Q461 ${408+13*talk} 417 365Z`,ink,3),
        path("M431 372L449 376L458 382L446 381ZM456 377L475 378L471 386L465 385ZM483 378L503 378L502 384L489 386ZM507 378L516 380L526 388L513 386Z","#dad399"),
      ].join("")),
      path("M406 358Q421 341 446 351Q476 357 509 351Q532 351 527 373Q480 385 424 363","white",4),
      path("M364 324l2 9m11 8 6 5m-15 8-2 11m17-5-4 13m19-18-6 7m-5 18-2 8m14-14-3 12m6 7 4 6m5 4 3 7m11-1 9 7m7 5 7 4m3 8 5-2m8 4 10 2m17-4 10 2m7-8 3-3m-79-75 4 4m12 1 4 4m9-5 5 6m13-6 3 7m10-7 4 6m12-7 3 6m9-7 4 6m17 0 3 5m7 2 3 5","none",4),
    ].join("")),
    path(`M52 479Q80 471 136 481L${handX-29} ${handY+13}Q${handX} ${handY+11} ${handX+20} ${handY+55}Q159 576 118 566L42 524`,coat,6),
    group(`translate(${handX} ${handY}) rotate(${(1-reach)*-21})`,[
      path("M-29 14L-4-6Q17-22 39-13L84-10Q104-4 91 6L47 12Q63 25 46 33Q47 46 32 48Q29 64 14 58L-1 51Z",skin,5),
      path("M46 33L25 30M32 48L14 43M47 12L22 15","none",4),
    ].join("")),
  ].join("");
}

function balloon() {
  return [
    path("M65 18Q22 22 24 67L25 109Q27 143 75 144L169 145L198 183L210 145L663 144Q723 145 722 99L722 60Q721 17 670 16Z","#fffdf2",6),
    '<g fill="#17130e" text-anchor="middle" font-family="Arial, sans-serif" font-weight="bold" font-size="39"><text x="373" y="67">E aí, companheiro, vamos</text><text x="373" y="117">acordar que a GPU tá ligando!</text></g>',
  ].join("");
}

function snores(t) {
  return [0,1,2].map(i=>group(
    `translate(${517+20*i} ${140-i*42+6*sin(t-i)}) rotate(-13) scale(${.7+i*.21})`,
    path("M-12-13H11L-12 14H12","none",12,ink)+
    path("M-12-13H11L-12 14H12","none",7,light)
  )).join("");
}

function ease(start,end,time) {
  const p = Math.max(0,Math.min(1,(time-start)/(end-start)));
  return p*p*(3-2*p);
}

// The fat cap, grill marks and cut face stay together as the steak spins.
function picanha() {
  return [
    path("M-83 7Q-80-35-35-41Q-6-45 25-33L80-6Q92 14 67 29Q19 54-44 48Q-82 42-83 7Z","#8e3b22",6),
    path("M-78 7Q-73 34-36 33Q26 39 78 4L76 17Q27 50-43 42Q-69 39-78 25Z","#ec7460"),
    path("M-83 3Q-85-33-48-45Q-11-58 43-31L79-10Q86 3 72 11Q34 34-38 31Q-77 30-83 3Z","#c95631",5),
    path("M-82 8Q-96-32-50-49Q-6-64 45-34L77-16Q87-8 82 0C37-17 2-37-34-28Q-64-21-71 7Z","#ffdfa0",5),
    path("M-51 5L-24-18M-23 15L9-12M14 12L36-6","none",8,"#75301d"),
    path("M-64-25Q-46-44-16-42M-7-42l7 1","none",5,"#fff8d4"),
  ].join("");
}

function throwPicanha(time) {
  const release = .15, impact = .30, exit = .46;
  if (time < .055 || time >= exit) return "";
  // A glimpse of a jacket cuff before the throw. The guest enters later.
  const windup = ease(.055,.09,time)-.32*ease(.09,.116,time);
  const push = ease(.116,release,time);
  const retract = ease(.16,.215,time);
  const handX = -128 + 188*windup + 82*push - 210*retract;
  const handY = 405+42*windup-87*push+48*retract;
  const hand = group(`translate(${handX} ${handY}) rotate(${-16*push+19*retract})`,[
    path("M-240 25L-41 20L-27 83L-238 142Z","#918586",6),
    path("M-56 20L-34 15L-15 78L-39 82Z","white",5),
    path("M-34 22Q-16 9-23-4Q-29-30-12-30Q-1-30 4 4L47 3Q65-1 65 9Q65 14 56 18Q68 20 57 31Q58 43 46 47Q30 65-15 72Z","#d6bca6",5),
    path("M56 18L29 22M57 31L32 36M46 47L26 51","none",4),
  ].join(""));
  let x = handX+7, y = handY-27, angle = -15, size=.69;
  let trail = "";
  if (time >= release && time < impact) {
    const u = (time-release)/(impact-release);
    x = 89 + 358*u;
    y = 320 - 132*u - 688*u*(1-u);
    angle = -15 + 360*u;
    size = .69+.31*u;
    const tangent = Math.atan2(1376*u-820,358)*180/PI;
    trail = group(`translate(${x} ${y}) rotate(${tangent}) scale(${size})`,
      path("M-97-22h-58m51 19h-92m110 20h-68","none",6,"#1d4d89"));
  } else if (time >= impact) {
    const u = (time-impact)/(exit-impact);
    x = 447-347*u;
    y = 188+530*u-1150*u*(1-u);
    angle = 345-510*u;
    size = 1-.24*u;
  }
  return hand+trail+group(`translate(${x} ${y}) rotate(${angle}) scale(${size})`,picanha());
}

function wakeScene(time) {
  const stage = ease(.01,.115,time)-ease(.918,1,time);
  const enter = ease(.477,.557,time)-ease(.908,.989,time);
  const asleep = 1-ease(.32,.37,time);
  const shock = ease(.336,.395,time)-ease(.43,.525,time);
  const squash = .09*(ease(.297,.32,time)-ease(.32,.36,time));
  const talking = time>=.55 && time<.91;
  const jaw = talking ? (.5-.5*cos((time-.55)*PI*70))*(.81+.19*cos(time*PI*24)) : 0;
  const action = group(
    `translate(${stage*270} ${stage*197-39*shock+392*squash}) scale(${1-.36*stage} ${(1-.36*stage)*(1-squash)})`,
    octopus("acordando",time,asleep,shock) + (time<.284 ? snores(time*PI*4) : ""));
  const hit = time>=.30 && time<.348 ?
    group(`translate(447 231) scale(${1+(time-.30)*6})`,[
      path("M-69-14l-32-27m23 42-42-9M68-23l20-32M83-5l36-17","none",14),
      path("M-69-14l-32-27m23 42-42-9M68-23l20-32M83-5l36-17","none",7,light),
    ].join("")) : "";
  return action + hit + throwPicanha(time) +
    (enter>0 ? group(`translate(${(enter-1)*330} 0)`, guest(.14+.08*sin(33*time),jaw,3*jaw-1)) : "") +
    (talking ? balloon() : "");
}

function draw(state,time) {
  let art;
  if (state==="acordando") {
    art = wakeScene(time);
  } else {
    const sleeping = state==="dormindo";
    art = octopus(state,time,sleeping?1:0,0) + (sleeping ? snores(time*PI*2) : "");
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="620" viewBox="0 0 760 620" stroke-linejoin="round" stroke-linecap="round">${art}</svg>`;
}

await writeFile(new URL("polvo.svg",output),draw("parado",0));
await writeFile(new URL("polvo-dormindo.svg",output),draw("dormindo",0));
await writeFile(new URL("polvo-acordando.svg",output),draw("acordando",.66));
if (!process.argv.includes("--static")) {
  for (const [state,count] of Object.entries({parado:40,falando:28,movimento:64,pensando:40,dormindo:32,acordando:150})) {
    const frames = [], delay = [];
    let elapsed = 0;
    for (let i=0;i<count;i++) {
      // 25 fps for the throw and landing, 12.5 fps during the dialogue.
      const ms = state==="acordando" ? (i < 100 ? 40 : 80) : state==="movimento" ? 40 : 80;
      const time = state==="acordando" ? elapsed/8000 : i/count;
      delay.push(ms);
      elapsed += ms;
      const svg = Buffer.from(draw(state,time));
      frames.push(await sharp(svg,{density:144}).resize(570,465).png().toBuffer());
    }
    const sequence = sharp(frames,{join:{animated:true}});
    const options = {loop:state==="acordando" ? 1 : 0,delay};
    const webp = await sequence.clone().webp({...options,quality:78,alphaQuality:80,effort:5}).toBuffer();
    const gif = await sequence.gif({...options,keepDuplicateFrames:true,dither:.2,effort:4}).toBuffer();
    for (const [ext,data] of Object.entries({gif,webp})) {
      const {pages,pageHeight,width,loop} = await sharp(data,{animated:true}).metadata();
      if (pages!==count || (loop??1)!==options.loop) throw Error(`Invalid animation: ${state} ${ext}, ${pages} frames, loop ${loop}`);
      await writeFile(new URL("polvo-"+state+"."+ext,output),data);
      console.log(state,ext,pages,width,pageHeight,data.length);
    }
  }
}
