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
function arm([x,y,r], segments, side, cups, base = gold, tattoo) {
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
  if (tattoo) art += tattoo.draw(points[tattoo.index]);
  return art + path(edge,"none",5.7);
}

// Anchor the ink to the same moving cross-section as the suckers.
function clownTattoo({at,angle,radius}) {
  const [x,y] = at(-.38);
  const pen = "#544038";
  return group(`translate(${x} ${y}) rotate(${round(angle*180/PI-90)}) scale(${radius/40})`, [
    path("M-9-6C-17-13-21-5-16-3C-22 1-16 7-10 4M9-6C17-13 21-5 16-3C22 1 16 7 10 4","#6b6560",1.8,pen),
    path("M-11-2C-11-16 11-16 11-2C11 16-11 16-11-2Z","#ffdf81",1.9,pen),
    path("M-10-9L-7-18L1-11Z","#c37348",1.8,pen),
    oval(-7,-18,1.8,1.8,pen),
    path("M-7-2L-5-7L-3-2L-5 0ZM3-2L5-7L7-2L5 0Z",pen),
    path("M-6 4Q0 10 6 4","none",2.2,pen),
    oval(0,.5,3.6,3.2,"#ba4831",1.2),
    path("M-7 12L0 15L7 12V18L0 15L-7 18Z",pen,1,pen),
  ].join(""));
}

function vascoTattoo({at,angle,radius}) {
  const [x,y] = at(-.375);
  const pen = "#644936", cream = "#ffdf8e";
  const shield = "M-23-49Q0-56 23-49C18-30 27-23 43-26C44 13 36 38 0 52C-36 38-44 13-43-26C-27-23-18-30-23-49Z";
  return group(`translate(${x} ${y}) rotate(${round(angle*180/PI)}) scale(${radius/116})`, [
    path(shield,pen,7,pen),
    path(shield,pen,3,cream),
    path("M-35 19L21-37Q26-24 43-26L-23 37Q-31 29-35 19Z",cream),
    // Caravela, com a cruz na vela maior.
    path("M0-44V-18","none",3,cream),
    path("M-14-31Q8-44 12-30Q2-32-11-25Z",cream,2,pen),
    path("M0-45L-12-40H0Z",cream),
    path("M-12-23Q23-39 19-11H-15Q-8-17-12-23Z",cream,3,pen),
    path("M-20-22Q-7-12-14 7L-28 12Q-16-5-20-22Z",cream,3,pen),
    path("M-16-15H24Q30 2 18 12Q12 4-16 12Q-8-1-16-15Z",cream,3,pen),
    path("M-2-11H12Q7-8 7-5Q10-5 13-9V4Q10 0 7 0Q7 3 12 6H-2Q3 3 3 0Q0 0-3 4V-9Q0-5 3-5Q3-8-2-11Z","#ba4831"),
    path("M-14 12Q-4 12 11 9L20 3L13 20Q-9 30-14 12Z","#c37348",3,pen),
    path("M-10 17L14 13M-20 25Q-15 29-9 25Q-3 30 3 25Q9 29 15 24","none",2.5,pen),
    path("M-17 28Q-12 31-7 28Q-2 32 4 28Q10 31 15 27","none",2.6,cream),
  ].join(""));
}

// Custom condensed lettering keeps the can legible without a system font.
const letters = [
  "M0 0H10Q18 0 18 8V10Q18 14 14 15Q19 16 19 21V23Q19 31 11 31H0ZM7 6V13H9Q12 13 12 9Q12 6 9 6ZM7 18V25H9Q12 25 12 22Q12 18 9 18Z",
  "M0 0H10Q19 0 19 9Q19 16 15 18L20 31H12L8 20H7V31H0ZM7 6V14H9Q12 14 12 10Q12 6 9 6Z",
  "M0 31L6 0H15L21 31H14L13 25H8L7 31ZM9 19H12L10.5 8Z",
  "M0 0H7V12H12V0H19V31H12V19H7V31H0Z",
  "M21 10H13V8Q13 5 10.5 5Q8 5 8 8C8 13 21 12 21 22Q21 31 10 31Q0 31 0 22V20H8V23Q8 26 11 26Q14 26 14 23C14 18 0 19 0 9Q0 0 11 0Q21 0 21 9Z",
];
function can() {
  const label = [...letters,letters[2]].map((letter,i) =>
    group(`translate(${[0,21,42,65,86,109][i]} 0)`,path(letter,"white"))).join("");
  return [
    path("M-63-101L-72-83V87L-62 101Q0 113 62 101L72 87V-83L63-101Z","#e61e29",8),
    path("M35-94Q56-97 61-98L68-81V85L59 97L34 101Z","#a60f2b"),
    path("M-59-94L-65-82V78L-55 89L-45 90V-92Z","#ff5943"),
    path("M-62 91Q0 104 62 91V102Q0 116-62 102Z","#b4c9c2",5),
    path("M-64-107V-97C-46-81 45-81 64-97V-107Z","#b4c9c2",5),
    oval(0,-106,65,13,light,6),oval(0,-106,49,7,"#9aaea7"),
    oval(-22,-106,15,5,ink),oval(3,-108,14,5,light,3),
    path("M-65-28Q0-20 65-48M-65 31Q0 39 65 12","none",4,"#ffce65"),
    // Center the 130 x 31 wordmark between the gold curves before tilting it.
    group("translate(0 -2.6) skewY(-8) scale(.93 1.12) translate(-65 -15.5)",`<g fill-rule="evenodd" aria-label="BRAHSA">${label}</g>`),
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

// Keep the neck of the bubble fixed to the lips throughout the breath.
function sleepBubble(phase) {
  const size = .27 + .73*(1+cos(phase))*.5;
  const tilt = -6 + 5*sin(phase);
  const film = "M0-6C21-6 19-55 76-55A55 55 0 1 1 76 55C18 55 22 6 0 6Q-5 0 0-6Z";
  return group(`translate(421 274) rotate(${tilt}) scale(${size})`, [
    '<defs><radialGradient id="film" cx=".4" cy=".36" r=".64">' +
      '<stop stop-color="#edfcff" stop-opacity=".42"/><stop offset=".7" stop-color="#a1ebff" stop-opacity=".72"/>' +
      '<stop offset="1" stop-color="#54bceb" stop-opacity=".95"/></radialGradient></defs>',
    path(film,"url(#film)",3.5+1.4/size,"#143551"),
    path("M37-16Q47-38 69-39","none",10,"white"),
    oval(86,-38,5,5,"white"),
    path("M91 41Q109 34 115 18","none",6,"#dcfcff"),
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
      ],1,[4,9,14,19,25,36,44],gold,{index:10,draw:vascoTattoo}) + group("translate(627 183) rotate(8)",can())),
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
    ],-1,[7,14,21,27,35,43],gold,{index:14,draw:clownTattoo}),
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
      mouth(speech,thought>.28,asleep,shock) +
      (asleep && (state==="dormindo" || time<117/140) ? sleepBubble(t) : "")),
  ].join("");
  const marks = state==="movimento" ? group(`translate(${30*wave} 0)`,path("M50 66L46 48M71 56L69 27M99 55L111 37","none",8,light)) : "";
  const dots = state==="pensando" ? [0,1,2].map(i=>
    group(`translate(${513+i*22} ${90-i*25}) scale(${.72+.28*sin(2*t-i)})`,
      oval(0,0,7+i*3,7+i*3,light,4))).join("") : "";
  return group(`translate(${shift} ${lift*.55})`,layers)+dots+marks;
}

// Face adapted from the supplied drawing.
function guestHead(talk,nod,blink=0,sip=0) {
  const skin="#d6bca6",hair="#f5f4f2";
  return group(`rotate(${nod} 137 366) translate(-209 31) scale(.785)`,[
      path("M341 291C331 228 375 205 421 206C508 202 525 239 543 279Q579 252 584 295Q590 309 554 319Q566 356 540 396Q522 479 452 458C400 442 346 404 330 340Q284 332 282 319Q276 274 301 287Q327 297 341 291Z",skin,6),
      path("M334 309Q278 283 303 313L318 320M550 295Q580 275 568 300L555 307","none",4),
      path("M332 286Q350 261 357 235Q359 202 389 207L413 200Q411 172 449 188Q459 204 487 202Q511 218 517 232L539 264L523 256Q492 211 461 228Q413 203 378 232Q344 254 358 281Q343 299 358 307L344 315Z",hair,5),
      path("M357 267l-5-10m18-16-2-13m27-12 4 10m41-31 5 9m13 6-2 13m43 2 7 13m5 2 9 10","none",4),
      path("M352 312Q366 327 397 369Q433 335 487 354L518 351Q528 365 538 402Q524 456 478 441Q422 445 389 398Q353 385 352 312Z",hair),
      path("M412 264Q436 251 463 263M501 263Q517 249 533 265M423 312Q445 318 455 310","none",3.8),
      oval(436,293,12,12-10*blink,ink),oval(518,294,11,12-10*blink,ink),
      path("M462 316Q442 334 451 343M498 309Q514 333 502 347Q493 357 477 346L466 348M515 343L522 354","none",4),
      group(`translate(486 381) scale(${1-sip*.68} ${1+talk*.58-sip*.28}) translate(-486 -381)`,[
        path("M405 360Q422 351 454 359Q500 366 525 374L557 387Q580 424 492 421Q412 410 405 375Z","#f8b6ce",5),
        path(`M417 365Q472 378 514 375L541 395Q461 ${408+13*talk} 417 365Z`,ink,3),
        path("M431 372L449 376L458 382L446 381ZM456 377L475 378L471 386L465 385ZM483 378L503 378L502 384L489 386ZM507 378L516 380L526 388L513 386Z","#dad399"),
      ].join("")),
      path("M406 358Q421 341 446 351Q476 357 509 351Q532 351 527 373Q480 385 424 363","white",4),
      path("M364 324l2 9m11 8 6 5m-15 8-2 11m17-5-4 13m19-18-6 7m-5 18-2 8m14-14-3 12m6 7 4 6m5 4 3 7m11-1 9 7m7 5 7 4m3 8 5-2m8 4 10 2m17-4 10 2m7-8 3-3m-79-75 4 4m12 1 4 4m9-5 5 6m13-6 3 7m10-7 4 6m12-7 3 6m9-7 4 6m17 0 3 5m7 2 3 5","none",4),
    ].join(""));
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

// The leading edge touches the hat two frames before the steak rebounds.
function impact(t) {
  const age = (t*140-117)/10;
  if (age < 0 || age >= 1) return "";
  const pop = .42 + .47*ease(0,.2,age) - .43*ease(.2,.54,age);
  const flare = "M-116-7L-48-24L-83-93L-19-47L6-109L25-47L93-82L57-20L133 0L53 15L79 49L18 33L-8 64L-26 29L-92 51L-59 14Z";
  const flash = age < .54 ? group(`scale(${pop})`,
    `<g opacity="${1-ease(.27,.54,age)}">` +
    path(flare,"#ff9e29",5) + group("scale(.82)",path(flare,"#ffdf36")) +
    group("scale(.56)",path(flare,"#fffef3")) + "</g>") : "";
  const travel = 1-(1-age)**3;
  const sparks = [
    [-194,-65,1.05,gold], [205,-57,1.16,gold], [-127,-118,.62,"#428de7"],
    [122,-115,.68,"#428de7"], [-226,14,.57,light],
  ].map(([dx,dy,size,color]) => {
    const scale = size*ease(0,.25,age)*(1-ease(.56,1,age));
    const x = dx*(.21+.79*travel), y = dy*travel + 55*age*age;
    return group(`translate(${x} ${y}) scale(${scale}) rotate(${Math.sign(dx)*(95*age-20)})`,
      path("M0-28L8-9L28-5L12 8L16 28L-2 17L-21 26L-16 5L-30-10L-9-11Z",color,4));
  }).join("");
  return group(`translate(${1392+48*ease(0,.2,age)} 126)`,flash+sparks);
}

function wakeScene(t) {
  const e=(a,b)=>ease(a,b,t);
  const pan=e(.04,.21)-e(.636,.856);
  const follow=(e(.68,.81)-e(.875,.933));
  // Keys: pelvis, collar, back knee/ankle, front knee/ankle,
  // throwing elbow/grip and guiding elbow/fist. The release is at (501,163).
  const keys = [
    [.31, 275,415, 270,294, 227,493,207,565, 324,488,340,565, 195,388,302,349, 372,376,347,342],
    [.39, 251,422, 242,300, 211,492,207,565, 317,470,334,550, 155,379,218,331, 354,352,306,326],
    [.47, 221,408, 209,285, 200,487,207,565, 327,373,301,461, 94,343,72,254, 318,321,383,285],
    [.515,222,408, 205,285, 201,487,207,565, 327,364,318,450, 88,309,65,222, 328,304,402,286],
    [.565,263,430, 234,307, 217,493,207,565, 360,430,402,501, 113,282,98,192, 363,314,444,304],
    [.60, 307,441, 298,319, 238,495,207,565, 407,484,445,565, 179,264,208,170, 411,349,478,317],
    [.614,321,439, 330,315, 250,495,208,565, 422,485,445,565, 242,229,304,128, 431,365,426,407],
    [.627,344,431, 375,314, 268,494,213,560, 438,485,445,565, 342,202,408,113, 450,377,410,422],
    [.64, 360,426, 414,322, 284,493,220,549, 449,485,445,565, 424,234,501,163, 460,397,399,427],
    [.659,381,425, 461,341, 297,479,221,507, 462,487,445,565, 506,316,570,300, 485,423,417,444],
    [.69, 396,423, 494,366, 306,444,236,394, 469,483,445,565, 507,420,579,475, 486,452,420,454],
    [.74, 407,426, 514,373, 321,429,272,358, 467,487,445,565, 478,458,428,526, 511,460,452,488],
  ];
  let k=1;
  while(k<keys.length-1 && t>keys[k][0]) k++;
  const a=keys[k-1], b=keys[k];
  const u0=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));
  // Cubic Hermite tangents avoid a pause at every intermediate pose.
  const joints=a.map((p,i)=>{
    const prev=keys[Math.max(0,k-2)], next=keys[Math.min(keys.length-1,k+1)];
    const m=k===1?0:(b[i]-prev[i])*(b[0]-a[0])/(b[0]-prev[0]);
    const n=k===keys.length-1?0:(next[i]-p)*(b[0]-a[0])/(next[0]-a[0]);
    return p+(b[i]-p)*u0*u0*(3-2*u0)+u0*(1-u0)*(m*(1-u0)-n*u0);
  });
  const [,hx,hy,cx,cy,bk,by0,ba,bt,fk,fy,fa,ft,ex,ey,x,y,gx,gy,wx,wy]=joints;
  const coat="#918586", shade="#655e66", skin="#d6bca6";
  const limb=(d,w,color)=>path(d,"none",w+9,ink)+path(d,"none",w,color);
  const shoe=(x,y,angle)=>group(`translate(${x} ${y}) rotate(${angle})`,
    path("M-22-9L13-9Q19-1 37 2Q51 6 47 20L-23 20Z","#302d35",5)+path("M-20 13H44","none",3,"#746f75"));
  const leg=(x0,y0,kx,ky,ax,ay,color,angle)=>
    limb(`M${x0} ${y0}L${kx} ${ky}L${ax} ${ay}`,43,color)+shoe(ax,ay,angle);
  const legs=oval(330,591,210,10,"#15372725")+
    leg(hx-24,hy,bk,by0,ba,bt,shade,68*e(.61,.7))+
    leg(hx+24,hy,fk,fy,fa,ft,"#817781",22*(e(.39,.5)-e(.5,.59)));
  const angle=Math.atan2(cx-hx,hy-cy), deg=angle*180/PI;
  const reach=45-13*e(.39,.5)+15*e(.56,.625)-24*e(.63,.69);
  const sleeve=(side,elx,ely,handX,handY,color)=>{
    const sx=cx+side*reach*cos(angle)-18*sin(angle), sy=cy+side*reach*sin(angle)+18*cos(angle);
    const tilt=Math.atan2(handY-ely,handX-elx)*180/PI;
    const release=side<0 && t>=.644;
    const palm=release
      ? path("M-15-12L-7-13Q3-29 11-25Q15-22 7-14L34-14Q42-14 38-7L43-6Q49-4 44 2L40 4Q44 9 36 12L29 12Q30 18 19 18L-15 12Z",skin,4)+
        path("M38-7H17M40 4L17 2M29 12L14 10","none",3)
      : path("M-15-11Q-8-24 6-20Q23-19 21-7Q28 2 19 9Q17 21 3 19L-15 12Z",skin,4)+
        path("M21-6L10-7M19 7L9 5","none",3);
    return limb(`M${sx} ${sy}L${elx} ${ely}L${handX} ${handY}`,36,color)+
      group(`translate(${handX} ${handY}) rotate(${tilt+(release?30*e(.644,.669):0)})`,
        path("M-28-17H-15V17H-28Z","white",4)+
        palm);
  };
  const turn=18+16*e(.38,.51)-47*e(.585,.66);
  const torso=group(`translate(${hx} ${hy}) rotate(${deg})`,
    path("M-59 10Q-55-38-63-92Q-68-130-23-137H22Q63-132 63-92Q69-42 59 10Q8 24-59 10Z",coat,5)+
    group(`translate(${turn} 0)`,
      path("M-29-132H27L4-40Z","white",4)+path("M-11-119H11L6-105L13-61L3-44L-7-61L-5-105Z","#ea3724",3)+
      path("M-29-128L-37-99L-23-96L-31-86L4-40L22-87L15-95L25-101L24-119","none",4)+oval(3,-19,4,4,ink)));
  const face=group(`translate(${cx+10+37*e(.63,.71)} ${cy-54+13*e(.64,.7)}) rotate(${deg*.4}) scale(.59) translate(-137 -280)`,guestHead(t<.49?.5+.5*sin(97*t):0,0));
  const guide=sleeve(1,gx,gy,wx,wy,"#756c74");
  const pitch=sleeve(-1,ex,ey,x,y,coat);
  const player=legs+guide+torso+face+pitch;
  const speech=t>.195&&t<.52?path("M70 9H685Q718 9 718 44V95Q718 116 692 116H345L297 146L301 116H70Q40 116 40 87V40Q40 9 70 9Z","#fffdf0",5)+
    '<text x="380" y="51" font-family="Arial" font-weight="bold" text-anchor="middle" font-size="41">Tá na hora de trabalhar,<tspan x="380" y="96">companheiro!</tspan></text>':"";
  // The steak outruns the wrist immediately but keeps the same arc and contact point.
  const flight=Math.min(1,Math.max(0,(t-.64)/.21)),v=Math.max(0,(t-.85)/.15);
  const u=flight+.58*flight*(1-flight)**3;
  const bx=t<.64?x:501+948*u-340*v;
  const by=t<.64?y:163-97*u-118*u*(1-u)+700*v*v-140*v;
  const streaks=flight>0 && flight<1 ? group(
    `translate(${bx} ${by}) rotate(${Math.atan2(236*u-215,948)*180/PI}) scale(${.64+.34*u})`,
    `<g opacity="${e(.659,.69)*(1-e(.814,.846))}">`+
    path("M-99-22l-68 3m59 16-107 4m122 17-51 2","none",6,"#1d4d89")+"</g>") : "";
  const meat=group(`translate(${bx} ${by}) rotate(${-12+720*u-370*v}) scale(${.64+.34*u})`,picanha());
  // Fingers wrap over the lower edge until the wrist opens.
  const grip=t<.64?group(`translate(${x} ${y}) rotate(-12) translate(0 ${18*e(.623,.64)})`,
    path("M-22 18Q-25 10-19 9Q-13 8-12 15Q-13 6-7 6Q-1 5 0 14Q0 6 6 6Q11 6 12 15Q15 9 20 12Q26 17 20 25Q7 36-13 29Q-22 26-22 18Z",skin,3)+
    path("M-12 15L-10 21M0 14V22M12 15L11 21","none",2.6)):"";
  const shock=e(.85,.9)-e(.94,1), sleep=1-e(.85,.89);
  const squash=.06*(e(117/140,.85)-e(.85,.88));
  // Compress around the planted tentacles, then spring into the existing jump.
  const pol=group(`translate(1190 ${65-51*shock}) scale(.88) translate(380 530) scale(${1+squash*.5} ${1-squash}) translate(-380 -530)`,
    octopus("acordando",t,sleep,shock)+(t<.84?snores(12*t):""));
  return group(`translate(380 ${310+11*follow}) scale(${1-.08*follow}) translate(${-1520+1140*pan} -310)`,player+pol+streaks+meat+grip+impact(t))+speech;
}

// The bottle's local origin is the lip. Rotate the grip and the glass together.
function bottle() {
  return [
    path("M-14 0H14L18 64C20 83 46 82 47 109L49 216Q50 235 34 237H-34Q-50 235-49 216L-47 109C-46 82-20 83-18 64Z","#e2f2e8",5),
    path("M-12 40L-15 70Q-17 80-32 90L-42 106H42L30 91Q10 78 13 65L10 40Z","#bcdbd5"),
    path("M-43 193H43L42 220Q0 232-42 220Z","#adc8bf"),
    path("M-17 4H17V19H-17Z","#f5c245",4),
    path("M-16 29H16L17 52H-17Z","#fffbdf",3),
    path("M-45 111Q0 123 45 111L47 204Q0 218-47 204Z","#fff7de",3),
    path("M-45 120Q0 134 45 120V134Q0 148-45 134ZM-46 187Q0 196 46 187V202Q0 214-46 202Z","#f1ba31"),
    path("M-46 151L46 134V164L-46 181Z","#a62228",2),
    oval(0,158,28,30,"#e7ad30",2),oval(0,158,23,25,"#8d1722",2),
    path("M-15 162Q-3 143 14 148Q2 168-15 162Z","#ffcf44"),
    path("M-9 61L-10 72M-31 98L-35 106M-36 204V216","none",6,"white"),
    path("M-8 8H9","none",3,light),
  ].join("");
}

// Frame numbers below refer to the 20 fps entrance. The idle loop has no entrance.
const entranceFrames = 112;
const idleFrames = 120;
function taxedScene(frame) {
  const f=Math.min(entranceFrames,Math.round(frame));
  const t=Math.max(0,frame-entranceFrames)/idleFrames;
  const e=(a,b)=>ease(a,b,f);
  const skin="#dfbfa6", coat="#948889", shade="#695f67";
  const walk=Math.min(1,Math.max(0,(f-5)/36));
  // Four shorter steps take him behind the planted post.
  const cross=Math.min(1,Math.max(0,(f-81)/28));
  const stride=(walk+cross)*4*PI;
  const closeUp=e(81,112);
  const walking=1-e(36,41);
  const wind=e(39,45)-e(45,49);
  const shove=e(45,50)-e(52,61);
  const lift=e(57,67)-e(67,72);
  const plant=e(67,72)-e(72,79);
  const release=e(75,86);
  const sip=ease(.12,.28,t)-ease(.43,.585,t);
  const gulp=sip*(.5-.5*cos(t*PI*36));
  const blink=ease(.69,.71,t)-ease(.71,.73,t);
  const breath=3*sin(4*PI*t);
  const x=-286+493*walk;
  const bodyX=x+334*cross;
  const bob=-11*sin(stride)**2+12*wind+17*plant-7*lift+breath;
  const lean=26*shove-17*wind+9*plant;
  const hip=364+bob;
  const top=194+bob;
  const suit=(d,width,color=coat)=>path(d,"none",width+10)+path(d,"none",width,color);
  const ground=oval(bodyX,570,144,16,"#17392c26");
  function leg(side) {
    const swing=-side*sin(stride);
    // The supporting shoe stays planted while the other advances.
    const step=(walk+cross)*4;
    const phase=step%1;
    const strideX=1-2*phase+(swing>0 ? 4*(ease(0,1,phase)-phase) : 0);
    const toe=side*((493-159*e(76,81))/8)*(Math.floor(step)%2 ? -strideX : strideX);
    const up=36*Math.max(0,swing);
    const knee=side*36+toe*.32+up*1.15+12*plant;
    return suit(`M${side*35} ${hip-12}L${knee} ${466-up*.62+bob*.4}L${toe} ${541-up}`,56,side<0?shade:"#81767a")+
      group(`translate(${toe} ${542-up}) rotate(${-10*swing*walking})`,[
        path("M-30-15L29-15L35 0Q67 0 67 22H-31Z","#302f37",6),
        path("M-30 15H65M32 7L45 6","none",3,"#797780"),
        path("M-30-22L-32-6H31L29-22",side<0?shade:"#81767a",4),
      ].join(""));
  }
  const trunk=group(`translate(${lean} ${top}) skewX(${-lean*.30})`,[
    path("M-80 22Q-70-8-30-14L53-12Q103 4 100 70L109 179Q55 198 20 177Q-4 201-103 183L-95 91Z",coat,6),
    path("M-33 0L24 133L55-4Z","white",5),
    path("M-5 8L30 7L22 33L39 93L24 124L9 92L13 33Z","#db2b20",4),
    path("M-52 1L-73 41L-38 48L-53 64L24 142L-28 4ZM56 0L83 35L64 47L77 62L24 142L46 1Z","#b6aaaa",5),
    path("M-87 127L-41 134L-44 146L-90 139Z",shade,4),
    oval(23,155,5,5,ink),
  ].join(""));
  const tilt=-13*sip-3*gulp+4*shove-4*wind+2*sin(4*PI*t);
  const head=group(`translate(${lean} ${top}) rotate(${tilt}) scale(.86) translate(-137 -366)`,
    guestHead(shove,0,Math.max(blink,ease(.78,1,sip)),sip));

  // The near edge stays in the palm as the board turns toward the viewer.
  const face=e(56,66);
  const drop=e(67,72);
  const handX=119+10*sin(stride)*walking-25*wind+116*shove+35*face;
  const handY=271+9*sin(stride)*walking+8*wind-93*lift+44*drop;
  const width=37+143*face;
  const rotation=-9*(1-face)+5*wind+7*shove-4*lift;
  const board=group(`translate(${handX} ${handY}) rotate(${rotation}) translate(${width} 0)`,[
    path("M-13 40H13V239L0 254L-13 239Z","#b17b48",6),
    path("M-5 72V240","none",4,"#edb973"),
    path(`M${-width} -59H${width}V67H${-width}Z`,"#84191d",7),
    path(`M${-width} -65H${width}V57H${-width}Z`,"#d5202b",6),
    path(`M${-width+9} -55H${width-9}V47H${-width+9}Z`,"none",3,"#fff1d9"),
    group(`scale(${-width/180} 1)`,
      `<text opacity="${ease(.25,.8,face)}" x="4" y="21" font-family="Arial Black,Arial,sans-serif" font-size="66" font-weight="900" text-anchor="middle" fill="white" stroke="white" stroke-width="2">TAXADO</text>`),
  ].join(""));
  const hx=handX*(1-release)+release*84;
  const hy=handY*(1-release)+release*(top+126);
  const right=suit(`M${lean+73} ${top+45}L${111+60*shove+3*release} ${handY+44-44*shove-26*release}L${hx-9} ${hy}`,49);
  const grip=group(`translate(${hx} ${hy}) rotate(${rotation+70*release})`,[
    path("M-28-17H-8V19H-28Z","white",4),
    path("M-17-16Q-5-35 11-22Q22-17 14-9Q26-1 15 6Q22 23 1 24Q-27 24-17-16Z",skin,5),
    path("M14-9H1M15 6H2","none",3.5),
  ].join(""));

  // The near arm brings the bottle across the chest and tips it at the mouth.
  const a=tilt*PI/180;
  const lipX=lean+.86*(39*cos(a)+29*sin(a));
  const lipY=top+.86*(39*sin(a)-29*cos(a));
  const arc=sin(PI*sip);
  const tipX=lipX*sip+(-110-11*sin(stride)*walking-22*closeUp)*(1-sip)+40*arc;
  const tipY=lipY*sip+(top+89-184*e(78,101))*(1-sip)+10*arc;
  const angle=6+9*closeUp*(1-sip)-111*sip-6*gulp+7*sin(stride)*walking;
  const rad=angle*PI/180;
  const wristX=tipX-.71*(44*cos(rad)+117*sin(rad));
  const wristY=tipY+.71*(117*cos(rad)-44*sin(rad));
  const near=suit(`M${lean-69} ${top+46}Q${-153+110*sip} ${top+96+97*sip+38*closeUp*(1-sip)} ${wristX} ${wristY}`,52);
  const drink=group(`translate(${tipX} ${tipY}) rotate(${angle}) scale(.71)`,[
    oval(-44,119,35,33,skin,5),bottle(),
    group("scale(-1 1)",path("M59 142C48 156 20 153 23 139L33 135C12 142 7 129 18 122C0 120 5 106 17 105C7 102 12 89 23 89L50 87Q80 91 66 132Z",skin,5)+
      path("M17 105L45 103M18 122L48 119M32 135L52 132","none",3.8)),
  ].join(""));
  const figure=group(`translate(${bodyX} 0)`,leg(-1)+leg(1)+right+trunk+head+near+drink);
  const post=group(`translate(${x} 0)`,board);
  const fingers=group(`translate(${bodyX} 0)`,grip);
  const man=figure+(f<81 ? post+fingers : fingers+post);
  const dust=f>=72?group("translate(541 571)",[
    oval(0,3,102,12,"#17392c22"),
    path("M-69 4L-43-7L-21-5L-13-16L5-10L18-16L40-5L60 3Z","#bb8244",4),
    path("M-36-6L-53-26M27-6L40-31M35-6L55-19","none",6,"#448446"),
    ...[-1,1].map(side=>{
      const u=(f-72)/13;
      return u<1?group(`translate(${side*(32+99*u)} ${-9-70*sin(PI*u)}) scale(${1-u})`,
        oval(0,0,12,8,"#9e673a",3)+oval(25,17,6,5,"#b88752",3)):"";
    }),
  ].join("")):"";
  const fly=Math.max(0,(f-48)/13);
  const size=.88-.41*e(7,37);
  const targetX=375+190*e(8,39)+490*fly;
  const pol=f<62?group(`translate(${760-targetX} ${563-166*sin(PI*fly)}) rotate(${-fly*62}) scale(${size}) translate(-380 -576)`,
    octopus("acordando",frame/58,0,e(39,48))):"";
  const pop=f>=48&&f<55?group(`translate(443 284) scale(${1-e(50,55)})`,
    path("M-45-22L-12-20L3-69L14-20L66-44L31 0L62 29L13 21L1 54L-12 20L-50 30L-25 0Z","#ffcf32",4)+oval(0,0,24,19,"white")):"";
  // Reverse the guest's blocking only. Keep both labels readable.
  const zoom=1+.61*closeUp;
  const camera=`translate(380 0) scale(${-zoom} ${zoom}) translate(${-380-161*closeUp} 0)`;
  return pol+group(camera,ground+man+dust+pop);
}

function draw(state,time) {
  let art;
  if (state==="taxado") {
    art = taxedScene(time*(entranceFrames+idleFrames));
  } else if (state==="acordando") {
    art = wakeScene(time);
  } else {
    const sleeping = state==="dormindo";
    art = octopus(state,time,sleeping?1:0,0) + (sleeping ? snores(time*PI*2) : "");
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="620" viewBox="0 0 760 620" stroke-linejoin="round" stroke-linecap="round">${art}</svg>`;
}

await writeFile(new URL("polvo.svg",output),draw("parado",0));
await writeFile(new URL("polvo-dormindo.svg",output),draw("dormindo",0));
await writeFile(new URL("polvo-acordando.svg",output),draw("acordando",.32));
await writeFile(new URL("polvo-taxado.svg",output),draw("taxado",entranceFrames/(entranceFrames+idleFrames)));
// A arte é chapada: com paleta de até 256 cores e WebP sem perda, o arquivo fica
// menor e mais fiel ao desenho do que o WebP com perda.
async function encodeWebp(frames,options) {
  const pixels = await Promise.all(frames.map(frame=>sharp(frame).ensureAlpha().raw().toBuffer()));
  const raw = {width:570,height:465*frames.length,channels:4};
  const palette = await sharp(Buffer.concat(pixels),{raw,limitInputPixels:false})
    .png({palette:true,quality:80,dither:0,effort:10}).toBuffer();
  const reduced = await sharp(palette,{limitInputPixels:false}).ensureAlpha().raw().toBuffer();
  return sharp(reduced,{animated:true,limitInputPixels:false,raw:{...raw,pageHeight:465}})
    .webp({...options,lossless:true,quality:100,effort:4}).toBuffer();
}

// Keep all poses. Accelerate after the line, then ease back at impact.
// 4 + 2 transition frames at 30 ms, 42 action frames at 20 ms.
function wakeDelay(i) {
  if (i < 73 || i >= 121) return 40;
  if (i < 77 || i >= 119) return 30;
  return 20;
}
if (!process.argv.includes("--static")) {
  for (const [state,count] of Object.entries({parado:40,falando:28,movimento:64,pensando:40,dormindo:32,acordando:140,taxado:entranceFrames+idleFrames})) {
    if (process.argv.includes("--taxado") && state!=="taxado") continue;
    if (process.argv.includes("--wake") && state!=="acordando") continue;
    const frames = [], delay = [];

    for (let i=0;i<count;i++) {
      const ms = state==="taxado" ? (i<entranceFrames ? 50 : 70) : state==="acordando" ? wakeDelay(i) : state==="movimento" ? 40 : 80;
      const time = i/count;
      delay.push(ms);
      const svg = Buffer.from(draw(state,time));
      frames.push(await sharp(svg,{density:144}).resize(570,465).png().toBuffer());
    }
    // Full preview and separate looping drinks so only the drinks repeat.
    if (state==="taxado") {
      const drinks = await sharp(frames.slice(entranceFrames),{join:{animated:true}})
        .gif({loop:0,delay:delay.slice(entranceFrames),keepDuplicateFrames:true,dither:.2,effort:4}).toBuffer();
      await writeFile(new URL("polvo-taxado-goles.gif",output),drinks);
      const clips = [["taxado",0,entranceFrames,1],["taxado-goles",entranceFrames,count,0]];
      for (const [name,start,end,loop] of clips) {
        const data = await encodeWebp(frames.slice(start,end),{loop,delay:delay.slice(start,end)});
        await writeFile(new URL("polvo-"+name+".webp",output),data);
      }
    }
    const sequence = sharp(frames,{join:{animated:true}});
    const options = {loop:state==="acordando" ? 1 : 0,delay};
    const webp = state==='taxado' ? null : await encodeWebp(frames,options);
    const gif = await sequence.gif({...options,keepDuplicateFrames:true,dither:.2,effort:4}).toBuffer();
    for (const [ext,data] of Object.entries({gif,webp})) {
      if (!data) continue;
      const {pages,pageHeight,width,loop} = await sharp(data,{animated:true}).metadata();
      if (pages!==count || (loop??1)!==options.loop) throw Error(`Invalid animation: ${state} ${ext}, ${pages} frames, loop ${loop}`);
      await writeFile(new URL("polvo-"+state+"."+ext,output),data);
      console.log(state,ext,pages,width,pageHeight,data.length);
    }
  }
}
