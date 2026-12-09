/* am.vibe theme: analog / 001
   Everything here is this theme's own: its pictures, film looks, camera art, stickers, words and print colours.
   A new theme = a new folder like this one (theme.js + theme.css + pictures). The app (app.js / app.css) stays the same.

   The app needs these ids inside the theme's scenes:
     welcome:    #welGo (the start button)
     lightTable: #dvPaper (with <canvas id="dvChrome">) inside the table
     envelope:   #prPaper > img#prImg, and #prDate (the date on the stamp)
*/
window.THEME = (() => {
const B = "themes/analog/";                        // this theme's folder

/* ---------- film lab: the four film looks (ported from prototypes/film_looks.py) ---------- */
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
function curveLUT(k){
  const s = x => 1/(1+Math.exp(-(x-.5)*k)), a = s(0), b = s(1), lut = new Float32Array(1024);
  for (let i=0;i<1024;i++) lut[i] = (s(i/1023)-a)/(b-a);
  return lut;
}
const C = {k75:curveLUT(7.5), k30:curveLUT(3.0), k34:curveLUT(3.4), k50:curveLUT(5.0)};
const cv = (lut,v) => lut[(clamp(v)*1023)|0];

function vignette(W, H){
  const V = new Float32Array(W*H);
  for (let y=0;y<H;y++) for (let x=0;x<W;x++){
    const d = Math.hypot((x-W/2)/(W/2),(y-H/2)/(H/2))/Math.SQRT2;
    V[y*W+x] = Math.pow(d,2.4);
  }
  return V;
}
function grain(n){
  const G = new Float32Array(n);
  for (let i=0;i<n;i+=2){
    const u = Math.random()||1e-6, v = Math.random();
    const r = Math.sqrt(-2*Math.log(u));
    G[i] = r*Math.cos(6.2832*v); G[i+1] = r*Math.sin(6.2832*v);
  }
  return G;
}

function hueSat(r,g,b){
  const mx = Math.max(r,g,b), mn = Math.min(r,g,b), d = mx-mn+1e-6;
  let h = mx===r ? ((g-b)/d)%6 : mx===g ? (b-r)/d+2 : (r-g)/d+4;
  h *= 60; if (h<0) h += 360;
  return [h, d/(mx+1e-6), mx];
}
function skinW(r,g,b){
  const [h,s,v] = hueSat(r,g,b);
  const lobe = Math.max(Math.exp(-(((h-20)/18)**2)), Math.exp(-(((h-355)/16)**2)), Math.exp(-(((h+5)/16)**2)));
  return lobe * clamp((s-.12)/.15) * clamp((v-.2)/.2);
}

const glowCanvas = document.createElement("canvas"), glowCache = {};
function glowMap(hi, w, h){                       // a soft blur of the highlights (cinema's halation)
  let c = glowCache[w + "x" + h];
  if (!c) {
    const small = document.createElement("canvas"), big = document.createElement("canvas"); small.width = big.width = w; small.height = big.height = h;
    const sctx = small.getContext("2d");
    c = glowCache[w + "x" + h] = {small, sctx, id: sctx.createImageData(w, h), big, b: big.getContext("2d", {willReadFrequently:true})};
  }
  const {small, sctx, id, big, b} = c, sw = Math.max(1, Math.round(w/14)), sh = Math.max(1, Math.round(h/14));
  for (let i=0;i<w*h;i++){ const v = hi[i]*255; id.data[i*4]=v; id.data[i*4+1]=v; id.data[i*4+2]=v; id.data[i*4+3]=255; }
  sctx.putImageData(id,0,0);
  glowCanvas.width = sw; glowCanvas.height = sh;
  const g = glowCanvas.getContext("2d"); g.imageSmoothingQuality = "high";
  g.drawImage(small,0,0,sw,sh);
  b.imageSmoothingQuality = "high";
  b.drawImage(glowCanvas,0,0,w,h);
  const out = b.getImageData(0,0,w,h).data, res = new Float32Array(w*h);
  for (let i=0;i<w*h;i++) res[i] = out[i*4]/255;
  return res;
}

// the film look for one picture: develop(imageData, filmId, vignette, noise, grainOffset) -> new imageData
function develop(src, id, VIG, NOISE, GOFF = 0){
  const W = src.width, H = src.height;
  const s = src.data, out = new ImageData(W,H), o = out.data, N = NOISE.length;
  const lum = (r,g,b) => r*.30+g*.59+b*.11;
  let hi = null;
  if (id === "cinema") hi = new Float32Array(W*H);
  const tmp = id === "cinema" ? new Float32Array(W*H*3) : null;

  for (let i=0,p=0;i<W*H;i++,p+=4){
    let r = s[p]/255, g = s[p+1]/255, b = s[p+2]/255;
    const vg = VIG[i], n = NOISE[(i+GOFF)%N];
    if (id === "mono"){
      let v = r*.36+g*.54+b*.10;
      v = cv(C.k75, Math.pow(v,.95));
      v = v*(1-.32*vg) + n*.035;
      v = .02 + clamp(v)*.96;
      r = g = b = v;
    } else if (id === "clear"){
      r = .035+cv(C.k30,r)*.95; g = .035+cv(C.k30,g)*.95; b = .035+cv(C.k30,b)*.95;
      const f = 1-.15*vg, gr = n*.015;
      r = r*f+gr; g = g*f+gr; b = b*f+gr;
    } else if (id === "golden"){
      const sk = skinW(r,g,b), h = hueSat(r,g,b)[0];
      const red = Math.exp(-(((h-5)/14)**2))+Math.exp(-(((h-365)/14)**2));
      let R = r*1.01+.015, G = g+.012, B = b*.90;
      const l = lum(R,G,B), sat = .95-.18*red;
      R = l+(R-l)*sat; G = l+(G-l)*sat; B = l+(B-l)*sat;
      R = .05+cv(C.k34,R)*.92; G = .05+cv(C.k34,G)*.92; B = .05+cv(C.k34,B)*.92;
      const wR = R+.045, wG = G*.955+.028, wB = B*.83, m = sk*.35;
      R = wR*(1-m)+R*m; G = wG*(1-m)+G*m; B = wB*(1-m)+B*m;
      const f = 1-.25*vg, gr = n*.022;
      r = R*f+gr; g = G*f+gr; b = B*f+gr;
    } else if (id === "cinema"){
      const sk = skinW(r,g,b);
      let R = r*.80, G = g*.97+.01, B = b*1.22+.05;
      const l0 = lum(R,G,B);
      R = l0+(R-l0)*.85; G = l0+(G-l0)*.85; B = l0+(B-l0)*.85;
      const m = sk*.85;
      R = R*(1-m)+r*.95*m; G = G*(1-m)+g*.97*m; B = B*(1-m)+b*.97*m;
      R = cv(C.k50,R); G = cv(C.k50,G); B = cv(C.k50,B);
      const l = lum(R,G,B), sh = clamp(1-l*2.2)*(1-sk);
      R += sh*-.03; G += sh*.06; B += sh*.09;
      hi[i] = clamp((l-.72)/.28);
      tmp[i*3]=R; tmp[i*3+1]=G; tmp[i*3+2]=B;
      continue;
    }
    o[p] = clamp(r)*255; o[p+1] = clamp(g)*255; o[p+2] = clamp(b)*255; o[p+3] = 255;
  }
  if (id === "cinema"){
    const glow = glowMap(hi, W, H);
    for (let i=0,p=0;i<W*H;i++,p+=4){
      const gl = glow[i], f = 1-.36*VIG[i], gr = NOISE[(i+GOFF)%N]*.03;
      o[p]   = clamp((tmp[i*3]  +gl*.30)*f+gr)*255;
      o[p+1] = clamp((tmp[i*3+1]+gl*.06)*f+gr)*255;
      o[p+2] = clamp((tmp[i*3+2])*f+gr)*255;
      o[p+3] = 255;
    }
  }
  return out;
}

/* ---------- the camera body: two pieces of art, traced in px of the 3072-wide images ----------
   landscape for strip of 4 (and hero's big photo), portrait for grid of 4 (and hero's three small).
   GLASS = the viewfinder glass (inside the silver bevel), LEATHER = where the film canisters sit. */
const CAMS = {
  landscape: {file:"camera-landscape", H:2264, CX:1536, BODY:[22,12,3056,2250], BEZ_W:1896,
    GLASS:{l:674, t:350, r:2399, b:1644, poly:[[810,350],[2263,350],[2399,476],[2399,1546],[2300,1644],[775,1644],[674,1540],[674,476]]},
    LEATHER:{t:1765, b:2125}},
  portrait:  {file:"camera-portrait", H:2002, CX:1534, BODY:[56,0,3015,1967], BEZ_W:1252,   // top 150px and 110px of leather trimmed so the glass can be bigger on phones
    GLASS:{l:991, t:224, r:2077, b:1469, poly:[[1104,224],[1963,224],[2077,338],[2077,1356],[1963,1469],[1106,1469],[991,1355],[991,338]]},
    LEATHER:{t:1570, b:1845}}
};

return {
  id: "analog", label: "analog / 001", base: B,
  films: [
    {id:"mono",   name:"mono",   iso:400, type:"b&w",         img: B + "roll-mono.webp"},
    {id:"clear",  name:"clear",  iso:400, type:"true colour", img: B + "roll-clear.webp"},
    {id:"golden", name:"golden", iso:200, type:"warm colour", img: B + "roll-golden.webp"},
    {id:"cinema", name:"cinema", iso:800, type:"cool colour", img: B + "roll-cinema.webp"}
  ],
  lab: {develop, vignette, grain},
  // the canister on the light table and the envelope, labelled with the roll's film
  devCanister: id => B + (id === "mono" ? "dev-canister.webp" : "dev-canister-" + id + ".webp"),
  camera: {width: 3072, phoneBezel: 1896, glassInset: 18, filmSpan: 1020, sizes: [1024, 2048, 3072], bodies: CAMS},
  // the picture of each print shape on "choose your print" (black and white, and colour when picked)
  prints: {strip: B + "print-strip.webp", grid: B + "print-grid.webp", hero: B + "print-hero.webp",
           stripColour: B + "print-strip-color.webp", gridColour: B + "print-grid-color.webp", heroColour: B + "print-hero-color.webp"},
  stickers: {
    path: n => B + "stk-" + n + ".webp",
    film: ["mono-400","golden-200","slr","rolleiflex","brown-camera"], flowers: ["hydrangea","babys-breath","wisteria","lilies","autumn-leaf-1"],
    desk: ["binder-clip","paperclip","tape-group","matcha","black-coffee"], labels: ["memories","develop","print","ticket","spade-stamp","spade-seal","tree-stamp","hotel-028"], boys: ["boba","bento","bao"],
    tabs: ["all", "film", "flowers", "desk", "labels", "boys"], allOrder: ["desk", "flowers", "film", "labels", "boys"]
  },
  // how the saved 4x6 is drawn around the photos
  print: {paper: "#0b0a09", film: "#171310", holes: "rgba(236,228,210,.88)", brand: "#fff", caption: "#e8e2d6", date: "#ff9a3c", dateGlow: "rgba(255,140,40,.75)"},
  copy: {
    // every word the booth shows lives here, so a theme can say things its own way. "\n" starts a new line.
    // the scrolling BETA band at the top
    tickerItems: ["BETA", "AM.VIBE ANALOG", "TELL ME WHAT YOU THINK"], tickerTap: "TAP TO LEAVE FEEDBACK",
    // the three steps
    tabShoot: "01 shoot", tabCustomize: "02 customize", tabDevelop: "03 develop",
    // choose your print
    pickTitle: "choose your print",
    layoutStrip: "strip of 4", layoutStripSub: "classic booth strips\n2 strips per 4\u00d76 \u00b7 cut in half",
    layoutGrid: "grid of 4", layoutGridSub: "four portraits\nfull 4\u00d76 \u00b7 print 2 to share",
    layoutHero: "hero + 3", layoutHeroSub: "one big + three small\nfull 4\u00d76 \u00b7 print 2 to share",
    // 01 shoot
    camSelfie: "selfie", camBack: "back", uploadLink: "upload 4 photos",
    camOffTitle: "camera is off", camOffMsg: "am.vibe needs your camera to take photos. Turn it on, then tap try again.",
    camOffTry: "try again", camOffUpload: "upload 4 photos", photosPrivate: "your photos always stay on your device",
    noCamTitle: "No camera found", noCamOk: "Got it",
    // 02 customize
    customizeHint: "tap a photo to move it\nor add stickers & a caption",
    btnAdjust: "move & zoom", btnStickers: "stickers", btnCaption: "caption", btnFilm: "film",
    readyToDevelop: "ready to develop", reshootLink: "reshoot",
    adjustTitle: "move & zoom", adjustHint: "tap a photo, then drag to move it", zoomLabel: "zoom", resetLink: "reset",
    stickersTitle: "stickers", captionTitle: "caption", filmTitle: "film",
    reshootTitle: "reshoot?", reshootMsg: "your 4 photos and edits will be cleared.", reshootKeep: "keep photos", reshootGo: "reshoot",
    // 03 develop
    envelopeLine: "a little piece of today",
    printReady: "your memories are ready", printFull: "full 4\u00d76", printSingle: "single strip",
    downloadLink: "download", makeAnotherLink: "make another",
    againTitle: "make another?", againMsg: "this roll will be cleared. save or share it first if you want to keep it.",
    againCancel: "cancel", againGo: "make another",
    guestbookTitle: "guestbook",
    // the rest
    caption: "imperfectly preserved",
    loadFilm: "load your film", loadFilmFirst: "load your film first", bandIdle: "film:",
    tapToActivate: "tap to activate camera", rollFull: "your roll is full.", makeItYours: "let\u2019s make it yours",
    rollWaiting: "your roll is in 02 customize", newRollShoot: "tap shoot to start a new one", newRollUpload: "tap upload to start a new one",
    // {words} in braces are filled in by the app
    camPaused: "camera paused, tap to turn it back on", camOffRetry: "camera is off, tap to try again",
    noCamera: "no camera found", tapToUpload: "tap to upload 4 photos",
    uploadMore: "{n} of 4 loaded, upload {left} more",
    pickedTooMany: "you picked {picked}, so the first 4 are used", pickedOnlyFits: "you picked {picked}, only {left} more fit",
    pickedOnlyFitsOne: "you picked {picked}, only 1 more fits",
    shootFirst: "shoot your roll first", updated: "updated to v{v}",
    pickPrint: "pick your print", startWith: "start with {print}",
    adjustPhoto: "photo {n}{both} · drag to move · pinch or slide to zoom", bothStrips: " (both strips)",
    filmHint: "tap a film to redevelop your 4 photos", filmDeveloping: "developing in {film}…", filmDeveloped: "developed in {film}",
    filmFailed: "that film couldn’t be developed, try again", developFailed: "those photos couldn’t be developed, please shoot again",
    stickersMax: "{max} stickers max, remove one to add another",
    stickersCount: "{n} of {max} stickers · drag to move · red dot to resize & turn", stickersHint: "tap to add · up to {max} stickers",
    printFailed: "couldn’t make your print, please try again",
    savePrint: "save your print", savedToast: "saved, it’s in your downloads", sharedToast: "all done, enjoy your print",
    savedBtn: "saved ✓", doneBtn: "done ✓", printTip: "tip: print 2 copies so everyone gets one",
    shareLink: "share to socials", sharePreparing: "getting it ready\u2026", shareReady: "ready, tap share to socials again", shareFailed: "couldn\u2019t make that one, please try again",
    newRollTitle: "start a new roll?", newRollMsg: "your last roll is still in 02 customize. it will be cleared, so save or share it first if you want to keep it.",
    newRollGo: "start new roll", newRollCancel: "cancel"
  },
  // shared to socials: the print sits on this picture (portrait, so it fills a tall phone). Size and layout are the app's, the same for every theme. Leave it out for a plain dark background.
  shareBackground: B + "walnut-m.webp",
  // shown before the first screen appears (so it all appears together), and fetched quietly afterwards
  bootPictures: n => [innerWidth >= 700 ? "walnut" : "walnut-m", "print-strip", "print-grid", "print-hero", "print-strip-color", "print-grid-color", "print-hero-color",
                      "stk-binder-clip", "stk-spade-stamp", "stk-mono-400", "stk-golden-200", "wel-coffee", "wel-camera"].map(f => B + f + ".webp"),
  warmPictures: ["roll-mono", "roll-clear", "roll-golden", "roll-cinema", "sh-shoot", "sh-upload", "sh-lever", "sh-dial", "sh-socket", "plate-3slice"].map(f => B + f + ".webp"),

  /* ---------- scenes: the theme's own markup, placed into the app's empty slots ---------- */
  scenes: {
    welcome: `
      <div class="wel-stk" aria-hidden="true">
        <img class="clip" src="${B}stk-binder-clip.webp" alt=""><img class="stamp" src="${B}stk-spade-stamp.webp" alt="">
        <img class="can2" src="${B}stk-golden-200.webp" alt=""><img class="can" src="${B}stk-mono-400.webp" alt="">
        <img class="coffee" src="${B}wel-coffee.webp" alt=""><img class="slr" src="${B}wel-camera.webp" alt="">
      </div>
      <div class="wel-fan" aria-hidden="true"><img src="${B}print-strip.webp" alt=""><img src="${B}print-grid.webp" alt=""><img src="${B}print-hero.webp" alt=""></div>
      <h1 class="wel-t">analog</h1>
      <p class="wel-steps">shoot · customize · develop</p>
      <button type="button" class="dv-cta" id="welGo"><span>start</span></button>`,
    lightTable: `
      <img class="dv-decor negl" alt="" data-src="${B}dev-neg-long.webp">
      <div class="dv-lt"><img alt="" data-src="${B}dev-table.webp"><div class="dv-paper" id="dvPaper"><canvas id="dvChrome"></canvas></div></div>
      <img class="dv-decor can" alt="" data-src="${B}dev-canister.webp"><img class="dv-decor negs" alt="" data-src="${B}dev-neg-short.webp"><img class="dv-decor loupe" alt="" data-src="${B}dev-loupe.webp">`,
    envelope: `
      <img class="pr-decor negs2" alt="" data-src="${B}dev-neg-long.webp">
      <img class="pr-decor negs" alt="" data-src="${B}dev-neg-long.webp">
      <div class="pr-env back"><img alt="" data-src="${B}env-back.webp"></div>
      <div class="pr-paper" id="prPaper"><img id="prImg" alt="your print"></div>
      <div class="pr-env front"><img alt="" data-src="${B}env-front.webp">
        <div class="pr-label"><b>analog</b><small>am.vibe_</small><span data-copy="envelopeLine">a little piece of today</span></div>
        <div class="pr-stamp" aria-hidden="true"><b>DEVELOPED <svg viewBox="0 0 12 12"><path d="M1.8 6.4l3 3.1 5.6-7.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></b><small id="prDate"></small></div>
      </div>
      <img class="pr-decor can" alt="" data-src="${B}dev-canister.webp">
      <img class="pr-decor flower" alt="" data-src="${B}pr-babys-breath.webp">`
  }
};
})();
