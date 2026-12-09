/* am.vibe app: the booth itself, the same for every theme. The theme (themes/<name>/theme.js) is loaded first as window.THEME. */
{
const VERSION = "0.10.31";
if (/iPhone|Android.+Mobile|Mobile.+Firefox/i.test(navigator.userAgent)) document.documentElement.classList.add("ph");
const T = window.THEME;                            // the theme: pictures, film looks, camera art, stickers, words (themes/<name>/theme.js)
const FILMS = T.films;
// the theme's words: C("key") or C("key", {n: 2}) fills {n}; a missing key shows the key, so it's easy to spot
const C = (k, v) => String(T.copy[k] ?? k).replace(/\{(\w+)\}/g, (m, x) => v && x in v ? v[x] : m);
/* words in the page itself: an element marked data-copy="key" shows the theme's words for that key ("\n" = new line).
   A theme that leaves a key out keeps the page's own words, so nothing ever shows blank. */
const esc = t => t.replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const applyCopy = () => document.querySelectorAll("[data-copy]").forEach(el => { const k = el.dataset.copy; if (k in T.copy) el.innerHTML = esc(C(k)).replace(/\n/g, "<br>"); });
if (Array.isArray(T.copy.tickerItems)) {            // the scrolling band: the theme's items, then the feedback link, repeated so it loops
  const sep = "&nbsp;&nbsp;\u2726&nbsp;&nbsp;", one = T.copy.tickerItems.map(esc).join(sep) + sep + `<u>${esc(C("tickerTap"))}</u>` + sep;
  document.querySelectorAll("#fbBtn .track > span").forEach(sp => sp.innerHTML = one.repeat(3));
}
let film = "", filmLoaded = true;   // filmLoaded: a roll starts with no film in the camera; tapping a film loads it and turns the camera on
try { film = localStorage.getItem("amvibe.film") || ""; } catch (e) {}
if (!FILMS.some(f => f.id === film)) film = FILMS[0].id;   // the last film belongs to another theme (or none yet): this theme's first film
if (!FILMS.some(f => f.id === film)) film = "mono";

const $ = id => document.getElementById(id);
// the theme's scenes go into the app's empty slots before anything else looks for them
document.querySelectorAll("[data-slot]").forEach(el => { el.innerHTML = T.scenes[el.dataset.slot] || ""; });
applyCopy();                                         // after the scenes, so words inside them can come from the theme too
document.querySelectorAll("img[data-pic]").forEach(im => { im.src = T.prints[im.dataset.pic]; });
$("rollNo").textContent = T.label; $("dvCap").placeholder = C("caption"); $("prSave").firstChild.textContent = C("savePrint"); $("dvFilmInfo").textContent = C("filmHint"); $("bandLeft").textContent = C("bandIdle");
const vf = $("vf"), ctx = vf.getContext("2d", {willReadFrequently:true});
const W = vf.width, H = vf.height;

/* ---------- film looks: the theme's lab ---------- */
const {develop: filmLook, vignette, grain} = T.lab;
const VIGV = vignette(W, H), NOISEV = grain(W * H);
let GOFF = 0;                                        // grain offset: moves every viewfinder frame, like real film
const develop = (src, id, VIG = VIGV, NOISE = NOISEV) => filmLook(src, id, VIG, NOISE, GOFF);

/* ---------- viewfinder ---------- */
let source = null;
function loadSource(img){
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d", {willReadFrequently:true});
  const s = Math.max(W/img.width, H/img.height);
  const w = img.width*s, h = img.height*s;
  x.drawImage(img,(W-w)/2,(H-h)/2,w,h);
  source = x.getImageData(0,0,W,H);
  render();
}
function render(){ if (source) ctx.putImageData(develop(source, film),0,0); }
const sample = new Image();
sample.onload = () => loadSource(sample);
sample.src = (() => { const c = document.createElement("canvas"); c.width = 480; c.height = 315;   // plain black until the camera opens
  const g = c.getContext("2d"); g.fillStyle = "#020303"; g.fillRect(0, 0, 480, 315); return c.toDataURL(); })();

/* ---------- film picker ---------- */
const rollsEl = $("rolls");
rollsEl.innerHTML = FILMS.map(f =>
  `<button class="roll" type="button" data-id="${f.id}" aria-pressed="${f.id===film}" aria-label="${f.name} ${f.iso}">
     <img src="${f.img}" alt="" loading="lazy">
     <b>${f.name}:${f.iso}</b>
   </button>`).join("");
function setFilm(id){
  film = id;
  try { localStorage.setItem("amvibe.film", id); } catch (e) {}
  const f = FILMS.find(x => x.id === id);
  rollsEl.querySelectorAll(".roll").forEach(b => b.setAttribute("aria-pressed", b.dataset.id === id));
  $("bandFilm").textContent = `${f.name}:${f.iso}`;
  if (!source) return;
  const sc = $("screen");
  sc.classList.add("loading");
  setTimeout(() => { render(); sc.classList.remove("loading"); }, 170);
}
rollsEl.addEventListener("click", e => {
  const b = e.target.closest(".roll");
  if (!b || busy) return;
  if (!filmLoaded) {                                   // the first film of a roll: load it, then the camera wakes up
    filmLoaded = true; document.body.classList.remove("nofilm"); setFilm(b.dataset.id); loadSound();
    if (navigator.vibrate) try { navigator.vibrate(15); } catch (x) {}
    $("idle").innerHTML = `<span class="b">${C("tapToActivate")}</span>`; camOn(); return;
  }
  setFilm(b.dataset.id);
});
function nofilmView(){                               // no film yet: camera off, black viewfinder, films pulsing
  filmLoaded = false; document.body.classList.add("nofilm"); camOff();
  rollsEl.querySelectorAll(".roll").forEach(r => r.setAttribute("aria-pressed", "false")); $("bandFilm").textContent = "";
  screen.classList.remove("done"); $("idle").innerHTML = `<span class="b">${C("loadFilm")}</span>`;
}
let nudgeT = 0;
function nudgeFilm(){                                // shoot (or the viewfinder) tapped before a film is loaded
  rollsEl.classList.remove("wiggle"); void rollsEl.offsetWidth; rollsEl.classList.add("wiggle");
  if (navigator.vibrate) try { navigator.vibrate([10, 40, 10]); } catch (x) {}
  $("idle").innerHTML = `<span class="b">${C("loadFilmFirst")}</span>`;
  clearTimeout(nudgeT); nudgeT = setTimeout(() => { if (!filmLoaded) $("idle").innerHTML = `<span class="b">${C("loadFilm")}</span>`; }, 1800);
}

/* ---------- live camera (same logic as am.go) ---------- */
const screen = $("screen"), video = $("video");
const UA = navigator.userAgent;
const DESK = !/iphone|ipad|ipod|android/i.test(UA) && !(navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const ANDROID = /android/i.test(UA);
if (DESK) document.documentElement.classList.add("desk");
let stream = null, facing = "user", live = false, raf = 0;
try { facing = localStorage.getItem("am_facing") || "user"; } catch (e) {}
if (DESK) facing = "user";
function applyFacing(){ document.querySelectorAll("#flipBtn button").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === facing)); }
applyFacing();
const camC = document.createElement("canvas"); camC.width = W; camC.height = H;
const camX = camC.getContext("2d", {willReadFrequently:true});
let lastT = 0;
function frame(t){
  raf = requestAnimationFrame(frame);
  if (!live || video.readyState < 2 || t - lastT < 45) return;       // ~20 frames a second keeps phones cool
  lastT = t;
  const vw = video.videoWidth, vh = video.videoHeight; if (!vw) return;
  const sc = Math.max(W / vw, H / vh), dw = vw * sc, dh = vh * sc;
  camX.save();
  if (facing === "user") { camX.translate(W, 0); camX.scale(-1, 1); }   // selfie: mirrored, like a mirror
  camX.drawImage(video, (W - dw) / 2, (H - dh) / 2, dw, dh);
  camX.restore();
  source = camX.getImageData(0, 0, W, H);
  GOFF = (Math.random() * W * H) | 0;                                    // grain moves like real film
  ctx.putImageData(develop(source, film), 0, 0);
}
let noCam = false;                                   // this device has no camera: the viewfinder becomes the way to upload
async function camOn(){
  if (screen.classList.contains("done")) { screen.classList.remove("done"); $("idle").innerHTML = `<span class="b">${C("tapToActivate")}</span>`; }
  if (stream) return true;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { camBlocked(); return false; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:facing, width:{ideal:1920}, height:{ideal:1440}}, audio:false});
    video.srcObject = stream; await video.play();
    live = true; screen.classList.add("live"); screen.setAttribute("aria-label", "Viewfinder, live camera");
    // if iOS (or another app, or a screen recording) takes the camera away, reset so one tap brings it back
    const s0 = stream;
    stream.getVideoTracks().forEach(t => { t.onended = () => { if (stream === s0) { camOff(); $("idle").innerHTML = `<span class="b">${C("camPaused")}</span>`; } }; });
    if (!raf) raf = requestAnimationFrame(frame);
    return true;
  } catch (e) {
    stream = null; live = false;
    const n = e && e.name;
    if (n === "NotFoundError" || n === "OverconstrainedError" || n === "DevicesNotFoundError") {
      noCam = true; document.body.classList.add("nocam"); $("shutter").setAttribute("aria-label", "Upload 4 photos");
      $("idle").innerHTML = `<span class="a">${C("noCamera")}</span><span class="b">${C("tapToUpload")}</span>`;
    } else camBlocked();
    return false;
  }
}
function camOff(){
  if (stream) stream.getVideoTracks().forEach(t => t.onended = null);
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  video.srcObject = null; live = false; screen.classList.remove("live");
  loadSource(sample);                // the viewfinder goes black: never a frozen last frame while the camera is off
  screen.setAttribute("aria-label", "Viewfinder. Tap to open the camera");
}
async function torch(on){
  try { const t = stream && stream.getVideoTracks()[0]; if (!t || !t.getCapabilities || !t.getCapabilities().torch) return false;
    await t.applyConstraints({advanced:[{torch:on}]}); return true; } catch (e) { return false; }
}
function camBlocked(){
  const ios = /iphone|ipad|ipod/i.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const app = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  let st;
  if (app && ios) st = ["Open the <b>Settings</b> app", "Tap <b>Apps</b> › <b>Safari</b> › <b>Camera</b>", "Choose <b>Allow</b>, then come back and tap try again"];
  else if (app) st = ["Press and hold the <b>am.vibe</b> icon › <b>App info</b>", "Tap <b>Permissions</b> › <b>Camera</b>", "Choose <b>Allow</b>, then tap try again"];
  else if (ios && /CriOS/.test(UA)) st = ["Open the <b>Settings</b> app", "Tap <b>Apps</b> › <b>Chrome</b>", "Turn on <b>Camera</b>, then tap try again"];
  else if (ios && /FxiOS/.test(UA)) st = ["Open the <b>Settings</b> app", "Tap <b>Apps</b> › <b>Firefox</b>", "Turn on <b>Camera</b>, then tap try again"];
  else if (ios) st = ["Tap <b>aA</b> (or &#9776;) next to the address bar", "Tap <b>Website Settings</b>", "Set <b>Camera</b> to <b>Allow</b>, then tap try again"];
  else if (ANDROID) st = ["Tap the <b>&#128274;</b> left of the address", "Tap <b>Permissions</b> › <b>Camera</b>", "Choose <b>Allow</b>, then tap try again"];
  else st = ["Click the <b>camera</b> or <b>&#128274;</b> icon in the address bar", "Choose <b>Allow</b> for the camera", "Then click try again"];
  $("cbSteps").innerHTML = st.map((t, i) => `<li>${i + 1}&nbsp; ${t}</li>`).join("");
  $("cb").hidden = false; tally("err-cam-blocked");
  $("idle").innerHTML = `<span class="b">${C("camOffRetry")}</span>`;
}
$("cbTry").onclick = async () => { $("cb").hidden = true; await camOn(); };
$("cbUp").onclick = () => { $("cb").hidden = true; $("upIn").click(); };
$("cbX").onclick = () => { $("cb").hidden = true; };
document.querySelectorAll("#flipBtn button").forEach(b => b.addEventListener("click", async e => {
  e.stopPropagation();
  if (busy || b.dataset.f === facing) return;
  facing = b.dataset.f; try { localStorage.setItem("am_facing", facing); } catch (er) {}
  applyFacing(); if (stream) { camOff(); await camOn(); }
}));
$("upBtn").addEventListener("click", e => e.stopPropagation());
/* a finished roll is waiting in 02 customize: a new roll would clear it, so ask first (the same "make another?" as 03 develop) */
function rollWaiting(){ if (!DV) return; screen.classList.add("done");
  $("idle").innerHTML = `<span class="a">${C("rollWaiting")}</span><span class="b">${noCam ? C("newRollUpload") : C("newRollShoot")}</span>`; }
let newNext = "";                                    // what they tapped: "upload" or "shoot", carried on once they say yes
function askNew(next){ if (!DV || busy) return false;
  if (DV.kept) { dvClear(); RESET_ROLL(); return false; }   // already saved or shared: nothing to lose, so go straight ahead
  newNext = next; dvCloseAll(); $("bsNew").classList.add("open"); dvMode = "new"; return true; }
$("bsNewGo").addEventListener("click", () => {        // clear the waiting roll, then do what they tapped (inside this tap, so the photo picker may open)
  const next = newNext; newNext = ""; dvCloseAll(); dvClear(); RESET_ROLL(); tally("new-roll-from-booth");
  if (next === "upload" || (next === "shoot" && noCam)) $("upIn").click(); else if (next === "shoot") roll();
});
$("upIn").addEventListener("click", e => { if (e.isTrusted && DV && askNew("upload")) e.preventDefault(); });
const openCam = () => { if (!filmLoaded) { nudgeFilm(); return; } if (DV && askNew(noCam ? "upload" : "shoot")) return; if (noCam) { if (!busy) $("upIn").click(); return; } if (!busy && !live) camOn(); };
screen.addEventListener("click", openCam);
screen.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openCam(); } });
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && !busy) camOff();
  // back on screen: if the camera was already allowed, turn it straight back on
  else if (document.visibilityState === "visible" && !stream && navigator.permissions && navigator.permissions.query)
    navigator.permissions.query({name:"camera"}).then(p => { if (p.state === "granted" && !stream && !document.body.matches(".picking,.welcome,.developing,.printing,.nofilm")) camOn(); }).catch(() => {});
});
// camera already allowed before? open it straight away
if (navigator.permissions && navigator.permissions.query) {
  navigator.permissions.query({name:"camera"}).then(p => { if (p.state === "granted" && !document.body.matches(".picking,.welcome,.developing,.printing,.nofilm")) camOn(); }).catch(() => {});
}

/* ---------- the roll: 4 photos, kept full size for the develop page ---------- */
const SHOTS = [];                                   // full-resolution photos, as taken (no film look yet)
const SHOTP = [];                                   // shape of the viewfinder picture when each photo was taken (width / height)
function grab(){
  const vw = video.videoWidth, vh = video.videoHeight;
  const c = document.createElement("canvas"); c.width = vw; c.height = vh;
  const x = c.getContext("2d");
  if (facing === "user") { x.translate(vw, 0); x.scale(-1, 1); }
  x.drawImage(video, 0, 0, vw, vh);
  return c.toDataURL("image/jpeg", .95);
}
/* ---------- sound (same engine as am.go) ---------- */
let ac = null, muted = false;
try { muted = localStorage.getItem("am_mute") === "1"; } catch (e) {}
function audio(){
  if (muted) return null;
  try {
    if (!ac){ const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); }
    if (ac.state === "suspended") ac.resume();
  } catch (e) { return null; }
  return ac;
}
function noise(a,t,dur,freq,q,gain){
  const len = Math.ceil(a.sampleRate*dur), buf = a.createBuffer(1,len,a.sampleRate), d = buf.getChannelData(0);
  for (let i=0;i<len;i++) d[i] = (Math.random()*2-1)*Math.pow(1-i/len,3);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
  const g = a.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination); src.start(t);
}
function thump(a,t,f0,f1,dur,gain){        // low body knock (mirror hitting its stop)
  const o = a.createOscillator(), g = a.createGain(); o.type = "sine";
  o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f1,t+dur);
  g.gain.setValueAtTime(gain,t); g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t+dur+.01);
}
/* Olympus OM-style SLR shutter, made from scratch (no recording):
   release tick, mirror up, first + second curtain, mirror return, a faint metal ring,
   then the film-advance lever ratcheting back. Short, crisp and soft, like the OM's damped mirror. */
function snapSound(){
  const a = audio(); if (!a) return; const t = a.currentTime+.01;
  noise(a,t,.012,6200,2,.45);                                  // release button tick
  thump(a,t+.008,190,70,.045,.32); noise(a,t+.008,.05,900,.8,.75);   // mirror up
  noise(a,t+.022,.02,4300,3,1.0);                              // first curtain opens
  noise(a,t+.052,.022,3500,3,.85);                             // second curtain closes
  thump(a,t+.078,150,60,.04,.22); noise(a,t+.078,.04,1150,1,.5);     // mirror returns (damped)
  const r = a.createOscillator(), rg = a.createGain(); r.type = "triangle"; r.frequency.value = 2650;
  rg.gain.setValueAtTime(.025,t+.03); rg.gain.exponentialRampToValueAtTime(.0008,t+.16);
  r.connect(rg).connect(a.destination); r.start(t+.03); r.stop(t+.17);   // faint metal ring
  for (let k=0; k<9; k++) noise(a,t+.32+k*.028,.008,2400+k*40,4,.32-k*.015);   // advance lever ratchet
  noise(a,t+.58,.016,1700,2,.4);                               // lever snaps home
}
function loadSound(){                       // a canister drops in, the film winds onto the spool, the back clicks shut
  const a = audio(); if (!a) return; const t = a.currentTime + .01;
  noise(a, t, .02, 1800, 2, .5); thump(a, t + .01, 160, 70, .05, .25);
  for (let k = 0; k < 6; k++) noise(a, t + .18 + k * .06, .01, 2600 - k * 80, 4, .3);
  noise(a, t + .6, .015, 1500, 2, .5); thump(a, t + .6, 140, 60, .04, .2);
}
function beep(){
  const a = audio(); if (!a) return; const t = a.currentTime+.01, o = a.createOscillator(), g = a.createGain();
  o.type = "sine"; o.frequency.value = 880; g.gain.setValueAtTime(.08,t); g.gain.exponentialRampToValueAtTime(.001,t+.12);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t+.13);
}

/* ---------- shutter: one tap runs the whole roll, like a real booth ---------- */
let busy = false, shots = 0;
const wait = ms => new Promise(r => setTimeout(r, ms));
function press(){
  const sh = $("shutter"); sh.classList.remove("pop"); sh.classList.add("down");
  if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {}
  setTimeout(() => { sh.classList.remove("down"); void sh.offsetWidth; sh.classList.add("pop"); }, 150);
}
function lock(on){
  busy = on; document.body.classList.toggle("busy", on);
  if (on) $("shutter").setAttribute("aria-disabled", "true"); else $("shutter").removeAttribute("aria-disabled");
}
async function roll(){
  if (busy) return;
  audio();                                           // unlock sound inside the tap
  if (!filmLoaded) { press(); nudgeFilm(); return; }
  press();
  if (DV && askNew("shoot")) return;
  if (!(await camOn())) { if (noCam) $("upIn").click(); return; }   // no camera: shoot opens the photo picker instead
  upPart = false;                                     // shooting starts a fresh roll
  if (shots >= 4) { RESET_ROLL(); dvClear(); }
  lock(true);
  $("hud").classList.add("rec");
  dvArt();                                            // fetch the light table art while the roll is shot
  await wait(500);
  for (let k = shots + 1; k <= 4; k++){
    const want = camForShot(k);
    if (CAM !== CAMS[want]) { switchCam(want); await wait(450); }   // hero + 3: wide camera for the big photo, tall for the three small
    setGuide(k);
    for (const n of [3, 2, 1]){ $("count").textContent = n; beep(); await wait(800); }
    $("count").textContent = "";
    let lit = false;
    if (facing === "environment") { lit = await torch(true); await wait(lit ? 450 : 80); }
    else { $("bigflash").classList.add("on"); await wait(450); }          // selfie: the screen lights your face
    SHOTS[k - 1] = grab(); { const pc = document.querySelector(".pic"); SHOTP[k - 1] = pc.clientWidth / pc.clientHeight; }
    snapSound(); press();
    if (facing === "environment") { if (lit) torch(false); }
    $("bigflash").classList.remove("on");
    const mi = $("mirror"), fl = $("flash");
    mi.classList.remove("go"); void mi.offsetWidth; mi.classList.add("go");
    await wait(120);
    fl.classList.remove("go"); void fl.offsetWidth; fl.classList.add("go");
    shots = k; setFrames(k);
    await wait(700);
  }
  $("hud").classList.remove("rec");
  setGuide(1);                                         // the shutter stays locked until the roll reaches customize (no second roll on top of this one)
  // roll done: turn the camera off (the phone's green camera dot goes away) and keep the last photo in the viewfinder
  await wait(2000);                                    // a moment to see the last photo
  camOff(); loadSource(sample); screen.classList.add("done");   // then the viewfinder goes black and the message comes on
  // the message sits in the middle of the viewfinder, over the frozen last photo (no pop-up)
  $("idle").innerHTML = `<span class="a">${C("rollFull")}</span><span class="b">${C("makeItYours")}</span>`;
  tally("rolls"); tally("film-" + film);
  await wait(2600);                                    // then the roll goes to the light table
  lock(false);
  if (shots === 4 && !document.body.classList.contains("picking")) START_DEVELOP(SHOTP);
}
$("shutter").addEventListener("click", roll);

/* ---------- upload 4 photos instead ---------- */
let upPart = false;           // true while an upload has left the roll short of 4
$("upIn").addEventListener("change", async e => {
  audio();
  if (!filmLoaded && e.target.files && e.target.files.length) { filmLoaded = true; document.body.classList.remove("nofilm"); setFilm(film); }   // uploads use the last film
  const keep = upPart ? SHOTS.slice(0, 4) : [];   // after a short upload, the next one adds to it
  const room = 4 - keep.length, picked = e.target.files.length, files = [...e.target.files].slice(0, room); e.target.value = "";   // the picker can't stop at 4, so only what fits is used
  if (!files.length) return;
  lock(true);
  SHOTS.length = 0; SHOTP.length = 0; dvClear(); SHOTS.push(...keep);
  for (const f of files){
    const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = () => r(null); fr.readAsDataURL(f); });
    if (url) SHOTS.push(url);
  }
  shots = SHOTS.length; setFrames(shots); upPart = shots > 0 && shots < 4;
  if (SHOTS[0]) {                     // the viewfinder stays black (camera off), with the message on it
    camOff(); screen.classList.add("done");
    $("idle").innerHTML = shots === 4 ? `<span class="a">${C("rollFull")}</span><span class="b">${C("makeItYours")}</span>`
                                      : `<span class="b">${C("uploadMore", {n: shots, left: 4 - shots})}</span>`;
  }
  if (picked > room) toast(C(!keep.length ? "pickedTooMany" : room === 1 ? "pickedOnlyFitsOne" : "pickedOnlyFits", {picked, left: room}));
  if (shots === 4) { upPart = false; await wait(2600); lock(false); START_DEVELOP([0, 0, 0, 0]); return; }   // locked until it reaches customize
  lock(false);
});

/* ---------- tabs ---------- */
document.querySelector("nav").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b || b.dataset.tab === "booth") return;
  if (b.dataset.tab === "develop") { if (!NAV_DEVELOP()) toast(C("shootFirst")); return; }
  if (b.dataset.tab === "print" && !NAV_PRINT()) toast(C("shootFirst"));
});

function setFrames(k){
  $("bandLeft").textContent = k ? `frame ${k}/4` : C("bandIdle");
}
$("ver").innerHTML = `v${VERSION} &nbsp;·&nbsp; <a class="pv" href="privacy.html">privacy</a> &nbsp;·&nbsp; <span class="cr">© 2026 · All rights reserved</span>`;
try { const last = localStorage.getItem("amvibe_ver"); if (last && last !== VERSION) setTimeout(() => toast(C("updated", {v: VERSION})), 1200); localStorage.setItem("amvibe_ver", VERSION); } catch (e) {}
/* ---------- Boba, Bento and Bao live in the bottom lane (global footer, every theme; same code as am.go) ----------
   Sprite strips (10 frames each, facing right): 0 sit, 1 idle, 2 blink, 3-5 walk, 6-9 run.
   Mostly one boy at a time (taking turns): a stroll (often stopping to sit and blink) or a run; sometimes a chase, the whole crew, or two passing by. */
(()=>{
  const lane=document.getElementById('runway'),reduce=matchMedia('(prefers-reduced-motion: reduce)'),F=window.RUN_FAST?1.6:1;   // RUN_FAST only shortens waits (preview)
  const PETS={boba:{src:'boba-sprite.webp',cw:65},bento:{src:'bento-sprite.webp',cw:70},bao:{src:'bao-sprite.webp',cw:80}};
  const H=32,WALK=[3,4,5,4],RUN=[6,7,8,9];let active=0;
  const pick=(a)=>a[Math.floor(Math.random()*a.length)],shuffle=a=>a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(v=>v[1]);
  const wait=ms=>new Promise(r=>setTimeout(r,ms/F));
  function actor(name){const p=PETS[name],w=Math.round(p.cw*H/64),e=document.createElement('b');
    e.style.width=w+'px';e.style.backgroundImage=`url(${p.src})`;e.style.backgroundSize=`${w*10}px ${H}px`;lane.appendChild(e);return {e,w};}
  const show=(a,fr,x,dir,y=0)=>{a.e.style.backgroundPosition=`${-fr*a.w}px 0`;a.e.style.transform=`translate(${x}px,${y}px) scaleX(${dir})`;};
  // move from x to x2 with a gait; resolves when there.
  // Step-locked like classic sprite games: the body only moves when the legs change frame, by that frame's
  // stride (bigger on the airborne run frames), so the feet never look like they're sliding.
  const GAIT={walk:{frames:[3,4,5,4],fps:8,stride:[3,4,3,4]},run:{frames:[6,7,8,9],fps:13,stride:[6,11,11,6]}};
  function travel(a,x,x2,dir,gait){return new Promise(res=>{
    const g=GAIT[gait];let f=0,t0=null,acc=0;show(a,g.frames[0],x,dir);
    const step=t=>{const dt=t0===null?0:Math.min(80,t-t0);t0=t;acc+=dt;
      while(acc>=1000/g.fps){acc-=1000/g.fps;f=(f+1)%g.frames.length;x+=dir*g.stride[f];}
      const fr=g.frames[f];show(a,fr,x,dir,gait==='run'&&(fr===7||fr===8)?-3:0);
      if((dir>0&&x<x2)||(dir<0&&x>x2))requestAnimationFrame(step);else res(x);};requestAnimationFrame(step);});}
  // sit down for a while, blinking now and then
  async function sit(a,x,dir){show(a,0,x,dir);await wait(500);const end=Date.now()+(3500+Math.random()*3500)/F;
    while(Date.now()<end){show(a,1,x,dir);await wait(1400+Math.random()*1600);show(a,2,x,dir);await wait(160);}
    show(a,1,x,dir);await wait(400);}
  async function stroll(name,dir,delay=0,opts={}){active++;await wait(delay);const a=actor(name),W=lane.clientWidth;
    let x=dir>0?-a.w:W;const end=dir>0?W:-a.w;
    if(opts.sitAt!=null){x=await travel(a,x,opts.sitAt,dir,opts.gait||'walk');await sit(a,x,dir);}
    await travel(a,x,end,dir,opts.gait||'walk');a.e.remove();active--;}
  let lastBoy=null;
  async function scene(){                                  // mostly one boy (taking turns), sometimes together
    const names=shuffle(Object.keys(PETS).filter(n=>n!==lastBoy)).concat(lastBoy?[lastBoy]:[]),dir=Math.random()<.5?1:-1,W=lane.clientWidth,r=Math.random();
    lastBoy=names[0];
    if(r<.42)      stroll(names[0],dir,0,Math.random()<.6?{sitAt:W*(.25+Math.random()*.5)}:{});   // a stroll, often with a sit
    else if(r<.6)  stroll(names[0],dir,0,{gait:'run'});                                            // a run
    else if(r<.75){stroll(names[0],dir,0,{gait:'run'});stroll(names[1],dir,700,{gait:'run'});}     // a chase
    else if(r<.88){const g=Math.random()<.5?'walk':'run',gap=g==='run'?750:2000;                    // the whole crew
                   names.forEach((n,i)=>stroll(n,dir,i*gap,{gait:g}));}
    else          {stroll(names[0],1,0,{gait:'walk'});stroll(names[1],-1,300,{gait:'walk'});}      // passing by
  }
  async function loop(){
    if(!active&&!busy&&!reduce.matches&&document.visibilityState==='visible')scene();
    setTimeout(loop,1000+Math.random()*2000);              // next boy 1–3 s after the last one leaves
  }
  setTimeout(loop,800);
})();

let tt;
function toast(msg){
  const t = $("toast");
  const nav = document.querySelector("nav");
  if (nav) t.style.top = Math.round(nav.getBoundingClientRect().bottom + 10) + "px";   // always just under the tabs
  t.textContent = msg; t.classList.add("show");
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2600);
}

setFilm(film);
/* ---------- the camera body (theme art): close-up on phones so the viewfinder is big, the whole camera on bigger screens.
   Two bodies: landscape for strip of 4, portrait for grid of 4; hero starts wide, then tall. ---------- */
const CAMS = T.camera.bodies;
const camFor = l => l === "grid" ? "portrait" : "landscape";            // the camera a roll starts on (hero starts wide)
const camForShot = k => layout === "hero" ? (k === 1 ? "landscape" : "portrait") : camFor(layout);
function switchCam(name){ if (CAM === CAMS[name]) return; useCam(name); CLOSE_SHRINK = 0; MAXW = 900; COMPACT = 0; fitAll(); }
const IW = T.camera.width, PHONE_BEZ = T.camera.phoneBezel, GLASS_IN = T.camera.glassInset, FILM_SPAN = T.camera.filmSpan;
let CAM = CAMS.landscape, CX, BODY_T, BODY_B, BODY_W, GLASS, FULL_H, LEATHER, Z_FULL;
function loadCamImg(){ const img = $("cam").querySelector("img"); if (img.srcset !== img.dataset.srcset) img.srcset = img.dataset.srcset; }
function useCam(name){
  CAM = CAMS[name]; CX = CAM.CX; BODY_T = CAM.BODY[1]; BODY_B = CAM.BODY[3]; BODY_W = CAM.BODY[2] - CAM.BODY[0];
  GLASS = CAM.GLASS; FULL_H = CAM.H; LEATHER = CAM.LEATHER; Z_FULL = IW / BODY_W * 0.97;
  const img = $("cam").querySelector("img");
  img.dataset.srcset = T.camera.sizes.map(w => `${T.base}${CAM.file}-${w}.webp ${w}w`).join(", ");
  if (img.srcset) loadCamImg();
  $("cam").style.aspectRatio = `${IW} / ${CAM.H}`;
}
// phones: the camera's silver frame tries to fill the screen width; if that would scroll (portrait camera),
// fitAll zooms out step by step until everything fits, so the viewfinder is always as big as the screen allows
const Z_PHONE = IW / (PHONE_BEZ + 8);
const zWant = w => (w < 700 ? IW / (CAM.BEZ_W + 8) : Z_FULL) - CLOSE_SHRINK;
useCam(camFor((() => { try { return localStorage.getItem("amvibe_layout") || "strip"; } catch (e) { return "strip"; } })()));
let CLOSE_SHRINK = 0, MAXW = 900, COMPACT = 0;   // COMPACT 0..1: how much the canisters and shutter shrink on short screens
function fitCamera(){
  const app = document.querySelector(".app"), stage = document.querySelector(".stage"), cam = $("cam");
  const W = Math.max(280, Math.min(MAXW, innerWidth));
  app.style.maxWidth = W + "px";
  app.style.setProperty("--col", Math.min(W, innerWidth) + "px");
  const w = app.clientWidth;
  const z = Math.max(Z_FULL, zWant(w));
  const scale = w * z / IW;
  const nav = document.querySelector("nav");
  const top = nav.offsetTop + nav.offsetHeight + 8 - BODY_T * scale;      // camera top sits just under the tabs
  cam.style.width = (z * 100) + "%";
  cam.style.marginLeft = ((0.5 - CX / IW * z) * 100) + "%";
  cam.style.marginTop = top + "px";
  stage.style.height = stage.style.minHeight = Math.round(top + BODY_B * scale + (w < 700 ? 2 : Math.min(16, w * 0.025))) + "px";
  const H = FULL_H, scr = $("screen");
  scr.style.left = (GLASS.l + GLASS_IN) / IW * 100 + "%";
  scr.style.width = (GLASS.r - GLASS.l - 2 * GLASS_IN) / IW * 100 + "%";
  scr.style.top = (GLASS.t + GLASS_IN) / H * 100 + "%";
  scr.style.height = (GLASS.b - GLASS.t - 2 * GLASS_IN) / H * 100 + "%";
  // clip everything in the viewfinder to the glass's own octagon (pulled in a little), so nothing ever covers the metal
  const d = GLASS_IN, k = 0.414 * d, bx = GLASS.l + d, by = GLASS.t + d, bw = GLASS.r - GLASS.l - 2 * d, bh = GLASS.b - GLASS.t - 2 * d;
  const cx = (GLASS.l + GLASS.r) / 2, cy = (GLASS.t + GLASS.b) / 2;
  const pts = GLASS.poly.map(([x, y]) => {
    const onTB = y === GLASS.t || y === GLASS.b, ix = x + Math.sign(cx - x) * (onTB ? k : d), iy = y + Math.sign(cy - y) * (onTB ? d : k);
    return ((ix - bx) / bw * 100).toFixed(2) + "% " + ((iy - by) / bh * 100).toFixed(2) + "%";
  });
  scr.style.clipPath = "polygon(" + pts.join(",") + ")";
  // inside the glass: exposure numbers snug on the left, a 3:2 picture, "load your film:" on the black below it
  // the picture takes all the black it can: full height above the band, full width right of the numbers
  const sW = bw * scale, sH = bh * scale, bandH = Math.max(15, sH * 0.09), numPad = Math.max(6, sW * 0.025), numW = Math.max(16, sW * 0.05) + numPad;
  const picT = Math.max(2, sH * 0.012), picH = sH - bandH - picT, picL = numW, picW = sW - numW - Math.max(2, sW * 0.008);
  const imp = (el, o) => Object.entries(o).forEach(([k2, v]) => el.style.setProperty(k2, v, "important"));
  const pic = document.querySelector(".pic"), band = document.querySelector(".band"), scl = document.querySelector(".scale");
  imp(pic, {left: picL + "px", top: picT + "px", width: picW + "px", height: picH + "px", right: "auto"});
  imp(band, {left: picL + "px", width: picW + "px", top: (picT + picH) + "px", height: bandH + "px", bottom: "auto", padding: "0 " + Math.round(96 * scale) + "px 0 4px"});   // clear of the glass's cut corner
  imp(scl, {left: numPad + "px", width: (numW - numPad) + "px", top: picT + "px", height: picH + "px", "padding-right": "5px"});   // a little gap before the picture
  pic.style.setProperty("--camw", picW + "px");
  // the films live on the leather under the glass
  const rolls = $("rolls");
  imp(rolls, {left: (CX - FILM_SPAN / 2) / IW * 100 + "%", width: FILM_SPAN / IW * 100 + "%", top: LEATHER.t / FULL_H * 100 + "%", height: (LEATHER.b - LEATHER.t) / FULL_H * 100 + "%"});
  cam.querySelector("img").sizes = Math.round(w * z) + "px";   // pick the smallest camera file that is still sharp
  if (!document.body.classList.contains("picking")) loadCamImg();
  // the camera seen from above (shutter): same width as the camera body, never wider than the screen
  document.documentElement.classList.toggle("compact", COMPACT >= 1);
  document.documentElement.style.setProperty("--k", COMPACT);
  // base plate: full width on phones (responsive), never wider than the camera body on bigger screens;
  // the controls keep their own size, so the plate stays slim
  const plate = $("plate"), pw = Math.min(w - 24, BODY_W * scale * 0.92);
  const ph = Math.max(52, Math.min(w < 700 ? Math.min(68, w * 0.165) : 80, 999) * (1 - 0.18 * COMPACT));
  plate.style.width = pw + "px"; plate.style.setProperty("--ph", ph + "px");
  band.style.fontSize = Math.max(9, Math.min(13, picW / 22)) + "px";
  document.querySelector(".scale").style.fontSize = band.style.fontSize;   // exposure numbers match "load your film:"
  if (typeof setGuide === "function" && TPL) setGuide(guideNext);
}
function fitAll(){
  if (document.body.classList.contains("developing") || document.body.classList.contains("printing")) return;   // the develop and print pages scroll; only the booth is fitted to the screen
  const app = document.querySelector(".app");
  const used = () => [...app.children].filter(el => getComputedStyle(el).position !== "fixed").reduce((h, el) => h + el.offsetHeight, 0);
  fitCamera();
  let k = 0;
  while (used() > innerHeight && k < 60) {
    if (COMPACT < 1) { COMPACT = Math.min(1, COMPACT + 0.2); fitCamera(); k++; continue; }   // smaller canisters and shutter before a smaller viewfinder
    const w = app.clientWidth;
    if (w < 700) {                 // phones: the footer may sit below the fold, but the shutter and "upload 4 photos" must show
      const b = $("base"), low = () => b.getBoundingClientRect().bottom + scrollY - innerHeight;   // small phones (SE size): step the camera back a little
      while (low() > 0 && CLOSE_SHRINK < .3 && k < 60) { CLOSE_SHRINK += .03; fitCamera(); k++; }
      break;
    }
    const zNow = zWant(w);
    if (zNow > Z_FULL + 0.01) CLOSE_SHRINK += 0.05; else MAXW = Math.max(300, Math.min(MAXW, innerWidth) - 20);
    fitCamera(); k++;
  }
}
fitAll();
let rzW1 = innerWidth;   // phones: Safari's bars sliding while you scroll only change the height, so ignore those (no shrinking mid-scroll)
addEventListener("resize", () => { if (innerWidth < 700 && innerWidth === rzW1) return; rzW1 = innerWidth; CLOSE_SHRINK = 0; MAXW = 900; COMPACT = 0; fitAll(); });
/* ---------- show the page only once every image is ready, so it all appears together ---------- */
const BOOT_IMAGES = [...T.bootPictures(), "logo-mark.png"];
// while people choose their print: quietly fetch the camera parts in the background, the chosen camera first
function warmCameras(){
  const cw = innerWidth < 700 ? innerWidth * Z_PHONE : Math.min(innerWidth, 900) * Z_FULL;
  const need = Math.round(cw * (devicePixelRatio || 1)), size = T.camera.sizes.find(x => x >= need) || T.camera.sizes[T.camera.sizes.length - 1];
  const order = [camFor(layout), camFor(layout) === "landscape" ? "portrait" : "landscape"];
  const files = [...order.map(c => `${T.base}${CAMS[c].file}-${size}.webp`), ...T.warmPictures];
  files.reduce((p, f) => p.then(() => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = f; })), Promise.resolve());
}
const ready = BOOT_IMAGES.map(src => { const i = new Image(); i.src = src; return i.decode ? i.decode().catch(() => {}) : new Promise(r => { i.onload = i.onerror = r; }); });
if (document.fonts && document.fonts.ready) ready.push(document.fonts.ready.catch(() => {}));   // the typewriter font too, so words don't change shape after the fade
Promise.race([Promise.all(ready), wait(4000)]).then(() => requestAnimationFrame(() => { document.body.classList.remove("booting"); warmCameras(); }));

/* =====================================================================
   LOGISTICS, ported from am.go (same services, am.vibe's own counters)
   ===================================================================== */

/* ---------- counters: free Abacus counter, numbers only, nothing about the person ----------
   am.vibe has its own namespace, so its numbers never mix with am.go's. */
const COUNTER_NS = "archivedmoments-vibe";
const INAPP = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger|TikTok|Line\//i.test(UA);
function withTimeout(p, ms){ return Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error("timeout")), ms))]); }
function tally(k){ try { fetch(`https://abacus.jasoncameron.dev/hit/${COUNTER_NS}/${k}`, {cache:"no-store", keepalive:true}).catch(() => {}); } catch (e) {} }
// today's visits (UTC day): one per app open; feeds "last active" and the quiet-app alert
setTimeout(() => tally("visits-" + new Date().toISOString().slice(0, 10)), 1500);
if (INAPP) tally("inapp");
$("upIn").addEventListener("change", e => { if (e.target.files && e.target.files.length) tally("uploads"); }, true);

/* ---------- sound on/off (shared with am.go: am_mute) ---------- */
const SPK_ON = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6h2.5l3.5-3v10l-3.5-3H2.5z"/><path d="M11 5.5a3.5 3.5 0 010 5M12.8 3.8a6 6 0 010 8.4"/></svg>',
      SPK_OFF = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6h2.5l3.5-3v10l-3.5-3H2.5z"/><path d="M11 6l4 4M15 6l-4 4"/></svg>';
function showSnd(){ const b = $("sndBtn"); b.innerHTML = muted ? SPK_OFF : SPK_ON; b.setAttribute("aria-label", muted ? "Turn sound on" : "Turn sound off"); b.setAttribute("aria-pressed", String(muted)); }
showSnd();
$("sndBtn").addEventListener("click", e => {
  e.stopPropagation(); if (busy) return;
  muted = !muted; try { localStorage.setItem("am_mute", muted ? "1" : "0"); } catch (x) {}
  showSnd(); if (!muted) beep();
});

/* ---------- guestbook: the BETA ticker opens a receipt; Web3Forms emails it to archivedmoments.syd ----------
   RECEIPT No. = how many notes have been sent (its own counter), counted after the email has gone out. */
(() => {
  const KEY = "6c9bd6b6-a205-4916-b225-798eb5d2f4a0", GB = `https://abacus.jasoncameron.dev/%s/${COUNTER_NS}/guestbook-live`;
  const gurl = k => GB.replace("%s", k), pad = n => String(n).padStart(4, "0");
  const today = () => new Date().toLocaleDateString("en-AU", {day:"numeric", month:"short", year:"numeric"});
  let tag = "Loved it";
  const setNo = n => $("gbNo").textContent = `RECEIPT No. ${n == null ? "····" : pad(n)} · ${today()}`;
  async function count(kind){ try { const r = await withTimeout(fetch(gurl(kind), {cache:"no-store"}), 3500);
    if (r.status === 404 && kind === "get") return 0; if (!r.ok) return null; const j = await r.json(); return typeof j.value === "number" ? j.value : null; } catch (e) { return null; } }
  function open(){
    $("gbBody").hidden = false; $("gbDone").hidden = true; $("gbErr").hidden = true; $("gbSend").disabled = false; $("gbSend").textContent = "Send";
    setNo(null); $("gb").hidden = false; count("get").then(v => { if (v != null) setNo(v + 1); });
    setTimeout(() => $("gbMsg").focus({preventScroll:true}), 50);
  }
  const close = () => { $("gb").hidden = true; };
  $("fbBtn").addEventListener("click", open); $("gbX").onclick = close; $("gbClose").onclick = close;
  $("gb").addEventListener("click", e => { if (e.target === $("gb")) close(); });
  addEventListener("keydown", e => { if (e.key === "Escape" && !$("gb").hidden) close(); });
  document.querySelectorAll("#gb .tags button").forEach(b => b.onclick = () => { tag = b.dataset.t;
    document.querySelectorAll("#gb .tags button").forEach(o => o.setAttribute("aria-pressed", o === b)); });
  $("gbMsg").addEventListener("input", () => { $("gbErr").hidden = true; });
  $("gbForm").addEventListener("submit", async e => {
    e.preventDefault(); const msg = $("gbMsg").value.trim(), name = $("gbName").value.trim();
    const err = t => { $("gbErr").textContent = t; $("gbErr").hidden = false; };
    if (!msg) { err("Write a little note first."); $("gbMsg").focus(); return; }
    if ($("gbBot").checked) return;                                  // bots tick hidden boxes; people never see it
    $("gbSend").disabled = true; $("gbSend").textContent = "Sending…"; $("gbErr").hidden = true;
    const cur = await count("get"); const no = cur == null ? "" : pad(cur + 1);
    try {
      const r = await withTimeout(fetch("https://api.web3forms.com/submit", {method:"POST", headers:{"Content-Type":"application/json", Accept:"application/json"},
        body: JSON.stringify({access_key:KEY, subject:`am.vibe guestbook · ${tag}${no ? " · Receipt No. " + no : ""}`, from_name:"am.vibe guestbook",
          name: name || "(no name)", tag, message: msg, receipt: no || "(unknown)", theme: "analog", film, version: "v" + VERSION,
          device: navigator.userAgent})}), 12000);
      const j = await r.json().catch(() => ({})); if (!r.ok || j.success === false) throw 0;
      const n = await count("hit");
      if (n != null) setNo(n); const shown = n != null ? pad(n) : no;
      $("gbThanks").innerHTML = `Thank you${name ? ", " + name.replace(/[<>&]/g, "") : ""}.<br>RECEIPT No. ${shown || "····"}`;
      $("gbBody").hidden = true; $("gbDone").hidden = false; $("gbMsg").value = ""; $("gbName").value = "";
    } catch (x) { err("Could not send. Check your connection and try again."); $("gbSend").disabled = false; $("gbSend").textContent = "Send"; }
  });
})();

/* ---------- in-app browsers (Instagram, Facebook…) and the add-to-home-screen prompt ----------
   In-app: photos can't be saved there, so ask to switch to the browser first (Android jumps to Chrome).
   Add to Home Screen: browser only, phones only, after a short pause; closing it hides it for 14 days. */
(() => {
  const box = $("a2hs"), KEY = "amvibe_a2hs_until";
  const standalone = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  const phone = /iphone|ipad|ipod|android/i.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let snoozed = false; try { snoozed = Date.now() < (+localStorage.getItem(KEY) || 0); } catch (e) {}
  if (INAPP) {
    const ia = $("ia"), m = UA.match(/Instagram|FBAN|FBAV|FB_IAB|FBIOS|Messenger|TikTok/i), k = m ? m[0].toLowerCase() : "";
    $("iaApp").textContent = k === "instagram" ? "Instagram" : k === "messenger" ? "Messenger" : k === "tiktok" ? "TikTok" : k ? "Facebook" : "This app";
    const hide = () => { ia.classList.remove("on"); $("iaPoint").hidden = true; setTimeout(() => ia.hidden = true, 350); };
    let wait = 600;
    if (ANDROID) {
      $("iaIos").hidden = true; $("iaAnd").hidden = false; $("iaBr").textContent = "Chrome"; $("iaStay").hidden = false; $("iaOk").textContent = "Open in Chrome";
      const tried = /[?&]ia=1/.test(location.search), back = location.origin + location.pathname + (location.search ? location.search + "&" : "?") + "ia=1";
      const chrome = "intent://" + location.host + location.pathname + "#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=" + encodeURIComponent(back) + ";end";
      $("iaOk").onclick = () => { location.href = chrome; };
      if (!tried) { wait = 1800; setTimeout(() => { try { location.href = chrome; } catch (e) {} }, 300); }
    } else {
      $("iaOk").onclick = hide; $("iaCopy").hidden = false;
      $("iaCopy").onclick = async () => { const u = "https://amphotobooth.com/vibe", b = $("iaCopy"); let ok = false;
        try { await navigator.clipboard.writeText(u); ok = true; } catch (e) {
          try { const t = document.createElement("textarea"); t.value = u; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(t); t.select(); t.setSelectionRange(0, u.length); ok = document.execCommand("copy"); t.remove(); } catch (e2) {} }
        b.textContent = ok ? "Copied · now open Safari and paste" : "amphotobooth.com/vibe"; };
    }
    $("iaStay").onclick = hide; ia.addEventListener("click", e => { if (e.target === ia) hide(); });
    setTimeout(() => { if (document.visibilityState !== "visible") return;
      ia.hidden = false; if (!ANDROID) $("iaPoint").hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => ia.classList.add("on"))); }, wait);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && ia.hidden && ANDROID) { ia.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => ia.classList.add("on"))); } }, {once:true});
    return;
  }
  if (standalone || !phone || snoozed) return;
  let deferred = null;
  if (ANDROID) $("a2hsSteps").innerHTML = '<li>1&nbsp; Tap the <b>&#8942;</b> menu</li><li>2&nbsp; Tap <b>Add to Home Screen</b> or <b>Install app</b></li>';
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e;
    $("a2hsSteps").innerHTML = "<li>Install <b>am.vibe</b> in one tap. It opens full screen, like an app.</li>";
    $("a2hsOk").textContent = "Add to Home Screen"; });
  const close = () => { try { localStorage.setItem(KEY, Date.now() + 14 * 864e5); } catch (e) {}
    box.classList.remove("on"); setTimeout(() => box.hidden = true, 350); };
  $("a2hsX").onclick = close;
  box.addEventListener("click", e => { if (e.target === box) close(); });
  $("a2hsOk").onclick = async () => { if (deferred) { deferred.prompt(); try { await deferred.userChoice; } catch (e) {} deferred = null; } close(); };
  addEventListener("appinstalled", close);
  setTimeout(() => { if (busy || shots > 0 || !$("cb").hidden) return;   // don't interrupt a roll
    box.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add("on"))); }, 1500);
})();

/* ---------- computers: "best on your phone" note (hidden 14 days once closed) and "No camera found" ---------- */
if (DESK) (() => {
  const ib = $("ib"), KEY = "amvibe_desknote_until"; let snoozed = false; try { snoozed = Date.now() < (+localStorage.getItem(KEY) || 0); } catch (e) {}
  if (!snoozed) { ib.hidden = false; fitAll(); }
  $("ibX").onclick = () => { ib.hidden = true; fitAll(); try { localStorage.setItem(KEY, Date.now() + 14 * 864e5); } catch (e) {} };
  const nc = $("nc");
  const hasCam = async () => { try { if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return false;
    return (await navigator.mediaDevices.enumerateDevices()).some(d => d.kind === "videoinput"); } catch (e) { return true; } };
  let counted = false;
  const check = async () => { nc.hidden = await hasCam(); if (!nc.hidden && !counted) { counted = true; tally("err-no-camera"); } };
  $("ncUp").onclick = () => { nc.hidden = true; };   // the booth's viewfinder then offers "tap to upload 4 photos"
  check();
})();

/* ---------- new version check ----------
   Every 5 minutes, and whenever the app comes back to the screen, read version.json (written by build_vibe.py).
   If it's newer, show the Refresh card, but only when nothing would be lost: not in the middle of shooting a roll.
   A finished roll is saved, so the card can show in customize and develop too (after a refresh it waits in 02 customize). */
(() => {
  const up = $("up"); let newer = false, snooze = 0;
  const calm = () => { const cl = document.body.classList, midRoll = !cl.contains("developing") && !cl.contains("printing") && ((shots > 0 && shots < 4) || upPart);
    if (busy || midRoll) return false;
    return !["gb", "cb", "nc", "ia", "a2hs"].some(i => $(i) && !$(i).hidden); };
  const show = () => { if (!newer || !up.hidden || Date.now() < snooze || !calm()) return;
    up.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => up.classList.add("on"))); };
  const check = async () => { try { const r = await fetch("version.json?t=" + Date.now(), {cache:"no-store"});
    const j = await r.json(); if (j.v && j.v !== VERSION) newer = true; } catch (e) {} show(); };
  $("upBtnR").onclick = () => location.reload();
  up.addEventListener("click", e => { if (e.target === up) { snooze = Date.now() + 6e5; up.classList.remove("on"); setTimeout(() => up.hidden = true, 350); } });
  setTimeout(check, 8000); setInterval(check, 3e5); setInterval(show, 4000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
})();

/* ---------- offline + home-screen app (service worker) ---------- */
if ("serviceWorker" in navigator && location.protocol === "https:" && !/claude|claudeusercontent/.test(location.host)) {
  // no reload when a new service worker takes over: the page and code are always fetched fresh anyway, and a reload was a second black flash
  addEventListener("load", () => navigator.serviceWorker.register("sw.js?v=" + VERSION).then(reg => {
    navigator.serviceWorker.ready.then(r => { if (r.active) r.active.postMessage({cache: themeFiles()}); }).catch(() => {});   // this theme's pictures, kept for offline
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
  }).catch(() => {}));
}

/* switching theme by address while the page is open (amphotobooth.com/vibe/#name): load that theme */
addEventListener("hashchange", () => { const h = decodeURIComponent(location.hash.slice(1)).toLowerCase(); if (window.AMV_THEMES && AMV_THEMES[h] && h !== T.id) location.reload(); });

/* every file of the open theme, for offline: its code and style, and every picture its settings, scenes and style mention */
function themeFiles(){
  const set = new Set([`${T.base}theme.js?v=${VERSION}`, `${T.base}theme.css?v=${VERSION}`]), add = f => f && set.add(f);
  [...T.bootPictures(), ...(T.warmPictures || []), ...Object.values(T.prints || {}), ...FILMS.map(f => f.img), ...STK.all.map(stkSrc),
   ...FILMS.map(f => T.devCanister && T.devCanister(f.id)), T.shareBackground].forEach(add);
  const pics = new RegExp(T.base.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&") + "[\\w.-]+\\.(?:webp|png|jpe?g)", "g");
  Object.values(T.scenes || {}).forEach(h => (h.match(pics) || []).forEach(add));
  const size = innerWidth < 700 ? 2048 : 3072;             // the camera pictures this screen uses
  Object.values(CAMS).forEach(c => add(`${T.base}${c.file}-${(T.camera.sizes || [size]).find(x => x >= size) || size}.webp`));
  [...document.styleSheets].forEach(sh => { try { if ((sh.href || "").includes(T.base)) [...sh.cssRules].forEach(rule => (rule.cssText.match(/url\("?([^")]+)"?\)/g) || [])
    .forEach(u => add(new URL(u.replace(/^url\("?|"?\)$/g, ""), sh.href).pathname.replace(/^.*?(themes\/)/, "$1")))); } catch (e) {} });
  return [...set];
}

/* ---------- choose your print: the first screen of 01 booth ---------- */
const LAYOUTS = {strip: T.copy.layoutStrip || "strip of 4", grid: T.copy.layoutGrid || "grid of 4", hero: T.copy.layoutHero || "hero + 3"};
let layout = "strip";

/* ================= 02 develop: the light table =================
   The print is drawn from TPL (units of a 283 x 424.5 print = 4x6). The screen and the saved 1800x2700 file
   use the same numbers: film strips + footer are painted by paintChrome() on both, photos use the same crop window. */
var PW_U = 283, PH_U = 424.5, FY = 392;
var TPL = {strip:{films:[], cells:[], bars:[]}, grid:{films:[], cells:[], bars:[[0, 283]]}, hero:{films:[], cells:[], bars:[[0, 283]]}};
for (const off of [0, 141.5]) { TPL.strip.films.push(["v", off + 3, 0, 135.5, FY]); for (let k = 0; k < 4; k++) TPL.strip.cells.push({i:k, r:[off + 13, 6 + k * 97, 115.5, 93]}); TPL.strip.bars.push([off, 141.5, 1]); }
for (const [n, x] of [[0, 3], [1, 144.5]]) { TPL.grid.films.push(["v", x, 0, 135.5, FY]); for (let k = 0; k < 2; k++) TPL.grid.cells.push({i:n + k * 2, r:[x + 10, 6 + k * 194, 115.5, 190]}); }
TPL.hero.films.push(["h", 0, 3, 283, 262]); TPL.hero.cells.push({i:0, r:[6, 13, 271, 242]});
TPL.hero.films.push(["h", 0, 268, 283, 124]); for (let k = 0; k < 3; k++) TPL.hero.cells.push({i:k + 1, r:[6 + k * 91.3, 278, 88.3, 104]});
function frameAspect(lay, i){ const c = TPL[lay].cells.find(c => c.i === i).r; return c[2] / c[3]; }

/* viewfinder guide: the exact shape of the frame that will print, as thin lines inside the glass */
function GUIDE(next){
  if (!TPL) return;
  if (layout === "strip") { $("guide").classList.remove("on"); document.querySelector(".pic") && document.querySelector(".pic").style.setProperty("--gx", "0px"); return; }   // guides only on the portrait camera (grid, hero)
  const g = $("guide"), pic = document.querySelector(".pic"); if (!g || !pic) return;
  const pw = pic.clientWidth, ph = pic.clientHeight; if (!pw || !ph) return;
  const a = frameAspect(layout, Math.min(3, Math.max(0, (next || 1) - 1)));
  let w = pw, h = pw / a; if (h > ph) { h = ph; w = ph * a; }
  Object.assign(g.style, {width: w + "px", height: h + "px", left: (pw - w) / 2 + "px", top: (ph - h) / 2 + "px", aspectRatio: "auto"});
  pic.style.setProperty("--gx", (pw - w) / 2 + "px");
  g.classList.toggle("sides", w < pw - 1); g.classList.toggle("ends", w >= pw - 1 && h < ph - 1);   // dotted lines only where the print crops
  g.classList.add("on");
}

try { const l = localStorage.getItem("amvibe_layout"); if (LAYOUTS[l]) layout = l; } catch (e) {}
let guideNext = 1;
function setGuide(next){ guideNext = next || 1; GUIDE(guideNext); }   // next = the shot about to be taken (1..4): thin lines show exactly what prints
let picked = false;          // choose your print opens with nothing picked, so people choose on purpose
function showLayout(){
  document.querySelectorAll(".pcard").forEach(b => b.setAttribute("aria-checked", String(picked && b.dataset.layout === layout)));
  const lb = $("loadCam"); lb.disabled = !picked; lb.classList.toggle("wait", !picked);
  lb.firstChild.textContent = picked ? C("startWith", {print: LAYOUTS[layout]}) : C("pickPrint");
  setGuide(shots + 1 > 4 ? 1 : shots + 1);
}
function fitPick(){           // the pick screen starts under the tabs and never scrolls
  const nav = document.querySelector("nav"), pk = $("pick"), list = pk.querySelector(".pick-list");
  pk.style.paddingTop = (nav.offsetTop + nav.offsetHeight) + "px";
  list.querySelectorAll(".pcard").forEach(c => c.style.removeProperty("--th"));
  const app = document.querySelector(".app");
  const used = () => [...app.children].filter(el => getComputedStyle(el).position !== "fixed").reduce((h, el) => h + el.offsetHeight, 0);
  let th = 118, k = 0;            // short screens: smaller thumbnails, never scrolling
  const pin = pk.querySelector(".pick-in"); pin.style.zoom = "";
  while (used() > innerHeight && th > 56 && k++ < 40) { th -= 6; list.querySelectorAll(".pcard").forEach(c => c.style.setProperty("--th", th + "px")); }
  growOnDesktop(pin, list.offsetWidth, nav.offsetTop + nav.offsetHeight + 14);
  evenOut(pk, $("loadCam"), nav.offsetTop + nav.offsetHeight);
}
/* computers and tablets: a page's content grows (pictures and words together) to fill the screen, up to 1.7x */
function growOnDesktop(el, contentW, top){
  el.style.zoom = ""; if (innerWidth < 700) return;
  const availH = document.querySelector(".foot").getBoundingClientRect().top - top - 28, availW = document.querySelector(".app").clientWidth - 32;
  const z = Math.min(1.7, availH / el.offsetHeight, availW / contentW);
  if (z <= 1.02) return;
  let k = z; el.style.zoom = k.toFixed(3);
  while (k > 1.02 && document.documentElement.scrollHeight > innerHeight + 1) { k -= .03; el.style.zoom = k.toFixed(3); }   // never more than the screen
}
/* share any spare room between the tabs and the footer equally, above and below a page's content */
function evenOut(sec, last, base){
  sec.style.paddingTop = base + "px";
  const gap = document.querySelector(".foot").getBoundingClientRect().top - last.getBoundingClientRect().bottom - 14;
  if (gap > 0) sec.style.paddingTop = base + gap / 2 + "px";
}
function fitWel(){ const nav = document.querySelector("nav"), top = nav.offsetTop + nav.offsetHeight + 14, w = document.querySelector(".wel-in");
  if (w) { w.style.zoom = ""; evenOut($("wel"), $("welGo"), top); growOnDesktop(w, w.offsetWidth, top); }
  evenOut($("wel"), $("welGo"), top);
}
$("welGo").addEventListener("click", async e => { await tapFx(e.currentTarget); openPick(); });
addEventListener("resize", () => { if (document.body.classList.contains("welcome")) fitWel(); });
/* ---------- every page appears in one go: its pictures load first (up to 4 s), then it fades in together ---------- */
function whenLoaded(imgs, ms = 4000){
  const one = im => (im.complete && im.naturalWidth) ? Promise.resolve() : im.decode ? im.decode().catch(() => {}) : new Promise(r => { im.onload = im.onerror = r; });
  return Promise.race([Promise.all(imgs.filter(Boolean).map(one)), wait(ms)]);
}
function cssPics(sel){        // the pictures a part's styles draw (backgrounds, border images), as images to wait for
  const urls = new Set();
  document.querySelectorAll(sel).forEach(el => [getComputedStyle(el), getComputedStyle(el, "::before")].forEach(cs =>
    [cs.backgroundImage, cs.borderImageSource].forEach(v => [...String(v || "").matchAll(/url\("?([^")]+)"?\)/g)].forEach(m => urls.add(m[1])))));
  return [...urls].map(u => { const i = new Image(); i.src = u; return i; });
}
let pwT = 0;
async function pageIn(imgs){ const t = ++pwT; document.body.classList.add("pwait"); await whenLoaded(imgs); if (t === pwT) document.body.classList.remove("pwait"); }
function openPick(){ if (busy) return; camOff(); navTo(null); picked = false; showLayout(); document.body.classList.remove("welcome"); document.body.classList.add("picking"); fitPick(); scrollTo(0, 0); requestAnimationFrame(() => requestAnimationFrame(fitPick)); }
function closePick(){ navTo("booth"); useCam(camFor(layout)); CLOSE_SHRINK = 0; MAXW = 900; COMPACT = 0; document.body.classList.add("pwait"); document.body.classList.remove("picking"); fitAll();
  pageIn([$("cam").querySelector("img"), ...$("rolls").querySelectorAll("img"), ...cssPics(".plate,.pl-dial,.pl-socket,.plate .cap,.pl-lever")]).then(() => {
  }); nofilmView(); }
document.querySelectorAll(".pcard").forEach(b => b.addEventListener("click", () => {
  layout = b.dataset.layout; picked = true; try { localStorage.setItem("amvibe_layout", layout); } catch (e) {} showLayout(); beep();
}));
/* tape buttons: press down, a soft click and a buzz, so you know it took */
function tapFx(btn){
  btn.classList.remove("tap"); void btn.offsetWidth; btn.classList.add("tap");
  if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) {}
  const a = audio(); if (a) noise(a, a.currentTime + .01, .03, 1400, 1.2, .5);
  setTimeout(() => btn.classList.remove("tap"), 260);
  return wait(200);
}
$("loadCam").addEventListener("click", async e => {
  if (!picked) return;
  tally("layout-" + layout);
  await tapFx(e.currentTarget);
  closePick();                      // the camera stays off until a film is loaded
});
document.querySelector('nav [data-tab="booth"]').addEventListener("click", () => { if (!NAV_BOOTH()) openPick(); });
showLayout(); document.body.classList.add("welcome"); fitWel();   // no tab is lit on the welcome screen
let rzW2 = innerWidth;
addEventListener("resize", () => { if (innerWidth < 700 && innerWidth === rzW2) return; rzW2 = innerWidth; if (document.body.classList.contains("picking")) fitPick(); });

/* rewind knob on the shutter strip: spins (like rewinding the film), then back to "choose your print" */
$("rewind").addEventListener("click", e => {
  e.stopPropagation(); e.preventDefault(); if (busy) return;
  const r = $("rewind"); r.classList.remove("spin"); void r.offsetWidth; r.classList.add("spin");
  const a = audio(); if (a) for (let k = 0; k < 7; k++) noise(a, a.currentTime + .02 + k * .07, .01, 2000 - k * 60, 4, .25);   // little ratchet
  setTimeout(openPick, 650);
});
const fit = (a, r) => { let w = r.w, h = r.w / a; if (h > r.h) { h = r.h; w = r.h * a; } return {x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h}; };
const p2 = n => String(n).padStart(2, "0");
const CAP0 = C("caption"), MAXSTK = 10;
const STK = T.stickers, stkSrc = STK.path;
STK.all = [].concat(...STK.allOrder.map(c => STK[c]));

// one roll on the develop page: photos (as taken), what the viewfinder showed (P), edits
let DV = null;           // {shots, P, layout, film, date, adj, stickers, caption}
let DVIMG = [];          // developed photos (film look applied): {url, w, h, V}
let dvReady = false, dvMode = null, dvSel = -1, dvSid = 0;
const dvEl = $("dv"), paper = $("dvPaper"), scene = $("dvScene");

/* ---- keep the roll on the phone (iPhones often reload a page you switch away from) ---- */
const DB = (() => { let p = null; const open = () => p || (p = new Promise((res, rej) => { const r = indexedDB.open("amvibe", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = (m, f) => open().then(db => new Promise((res, rej) => { const t = db.transaction("kv", m), q = f(t.objectStore("kv")); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
  return {get: k => tx("readonly", s => s.get(k)).catch(() => null), set: (k, v) => tx("readwrite", s => s.put(v, k)).catch(() => {}), del: k => tx("readwrite", s => s.delete(k)).catch(() => {})};
})();
let saveT = 0;
const dvSave = () => { if (DV) DV.kept = false; clearTimeout(saveT); saveT = setTimeout(() => { if (DV) DB.set("roll", Object.assign({t: Date.now()}, DV)); }, 400); };
const dvKept = () => { if (!DV) return; clearTimeout(saveT); DV.kept = true; DB.set("roll", Object.assign({t: Date.now()}, DV)); };   // saved or shared: a new roll can clear it without asking
const dvClear = () => { DV = null; DVIMG.forEach(d => URL.revokeObjectURL(d.url)); DVIMG = []; DB.del("roll"); };

/* ---- develop the 4 photos with the chosen film look (full size, capped for memory) ---- */
/* gentle retouch (same as am.go, for every theme): soften small, low-contrast marks (spots, pores, uneven skin)
   but keep real edges (eyes, lashes, lips, hair) by only damping small differences from the local average, and only
   in skin mid-tones. Works on brightness and shifts R, G, B together, so colours stay true. Runs before the film look. */
function blurL(src, w, h, r){
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length), n = 2 * r + 1, cl = (v, a, b) => v < a ? a : v > b ? b : v;
  for (let pass = 0; pass < 2; pass++){
    const a = pass ? out : src;
    for (let y = 0; y < h; y++){ const o = y * w; let s = 0;
      for (let k = -r; k <= r; k++) s += a[o + cl(k, 0, w - 1)];
      for (let x = 0; x < w; x++){ tmp[o + x] = s / n; s += a[o + Math.min(x + r + 1, w - 1)] - a[o + Math.max(x - r, 0)]; } }
    for (let x = 0; x < w; x++){ let s = 0;
      for (let k = -r; k <= r; k++) s += tmp[cl(k, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++){ out[y * w + x] = s / n; s += tmp[Math.min(y + r + 1, h - 1) * w + x] - tmp[Math.max(y - r, 0) * w + x]; } }
  }
  return out;
}
function retouch(img){
  const p = img.data, w = img.width, h = img.height, N = w * h, L = new Float32Array(N), cl = (v, a, b) => v < a ? a : v > b ? b : v;
  for (let i = 0, px = 0; px < N; i += 4, px++) L[px] = .3 * p[i] + .59 * p[i + 1] + .11 * p[i + 2];
  const B = blurL(L, w, h, Math.max(3, Math.round(Math.min(w, h) / 140)));
  for (let i = 0, px = 0; px < N; i += 4, px++){
    const hp = L[px] - B[px], m = Math.abs(hp);
    const keep = m < 8 ? .5 : m < 24 ? .5 + .5 * (m - 8) / 16 : 1;            // faint marks soften by half at most, edges stay
    const t = cl((B[px] - 70) / 50, 0, 1) * cl((248 - B[px]) / 30, 0, 1);     // skin mid-tones only
    const d = -hp * .85 * t * (1 - keep);
    if (d) { p[i] = cl(p[i] + d, 0, 255); p[i + 1] = cl(p[i + 1] + d, 0, 255); p[i + 2] = cl(p[i + 2] + d, 0, 255); }
  }
  return img;
}
const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
async function developShots(){
  DVIMG.forEach(d => URL.revokeObjectURL(d.url)); DVIMG = [];
  const MAX = 1600;
  for (let i = 0; i < 4; i++){
    const im = await loadImg(DV.shots[i]);
    const s = Math.min(1, MAX / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * s), h = Math.round(im.naturalHeight * s);
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d", {willReadFrequently:true}); x.drawImage(im, 0, 0, w, h);
    x.putImageData(develop(retouch(x.getImageData(0, 0, w, h)), DV.film, vignette(w, h), grain(1 << 18)), 0, 0);
    const url = URL.createObjectURL(await new Promise(r => c.toBlob(r, "image/jpeg", .93)));
    // what the viewfinder showed: the camera feed cropped to the 480x315 canvas, then to the glass (P = glass width / height)
    const full = {x:0, y:0, w, h}, P = DV.P[i];
    const V = P ? fit(P, fit(480 / 315, full)) : full;
    DVIMG[i] = {url, w, h, V};
    await new Promise(r => setTimeout(r, 0));            // let the page breathe between photos
  }
}

/* ---- crop window of photo i inside a frame of aspect a (same maths on screen and in the file) ---- */
function win(i, a){
  const d = DVIMG[i], e = DV.adj[i], base = fit(a, d.V), ww = base.w / e.z, wh = base.h / e.z;
  let cx = e.cx * d.w, cy = e.cy * d.h;
  cx = Math.min(d.w - ww / 2, Math.max(ww / 2, cx)); cy = Math.min(d.h - wh / 2, Math.max(wh / 2, cy));
  if (ww > d.w) cx = d.w / 2; if (wh > d.h) cy = d.h / 2;
  return {x: cx - ww / 2, y: cy - wh / 2, w: ww, h: wh};
}
const stamp = () => { const d = new Date(DV.date); return "'" + String(d.getFullYear()).slice(2) + " " + p2(d.getMonth() + 1) + " " + p2(d.getDate()); };

/* ---- the film strips, sprocket holes and black footer (screen canvas and saved file) ---- */
function paintChrome(c, k){
  const L = TPL[DV.layout], u = v => v * k;
  const P = T.print; c.fillStyle = P.paper; c.fillRect(0, 0, u(PW_U), u(PH_U));
  const hole = (x, y, w, h) => { c.beginPath(); if (c.roundRect) c.roundRect(u(x), u(y), u(w), u(h), u(.7)); else c.rect(u(x), u(y), u(w), u(h)); c.fill(); };
  for (const [d, x, y, w, h] of L.films){
    c.fillStyle = P.film; c.fillRect(u(x), u(y), u(w), u(h));
    c.fillStyle = P.holes;
    if (d === "v") for (let yy = y + 2.05; yy + 4.1 <= y + h; yy += 8.2) { hole(x + 2.9, yy, 4.1, 4.1); hole(x + w - 7, yy, 4.1, 4.1); }
    else for (let xx = x + 1.8; xx + 4.6 <= x + w; xx += 8.2) { hole(xx, y + 2.9, 4.6, 4.1); hole(xx, y + h - 7, 4.6, 4.1); }
  }
  if (DV.layout === "strip") { c.strokeStyle = "rgba(255,255,255,.22)"; c.lineWidth = Math.max(1, u(.35)); c.setLineDash([u(2), u(2)]); c.beginPath(); c.moveTo(u(141.5), 0); c.lineTo(u(141.5), u(PH_U)); c.stroke(); c.setLineDash([]); }
  const cap = DV.caption || CAP0, ds = stamp(), F = (wt, sz) => `${wt} ${u(sz)}px "Courier Prime","Courier New",monospace`;
  const ell = (t, max) => { if (c.measureText(t).width <= max) return t; while (t.length > 1 && c.measureText(t + "…").width > max) t = t.slice(0, -1); return t + "…"; };
  const date = (x, y, sz) => { c.save(); c.font = F(700, sz); c.fillStyle = P.date; c.shadowColor = P.dateGlow; c.shadowBlur = u(sz * .4); c.textAlign = "right"; c.fillText(ds, x, y); c.restore(); };
  c.textBaseline = "middle";
  for (const [x, w, two] of L.bars){
    const pad = 8.5, L = u(x + pad), R = u(x + w - pad);
    c.fillStyle = P.brand;
    if (!two){
      const my = u(FY + (PH_U - FY) / 2);
      c.font = F(700, 10.2); c.textAlign = "left"; c.fillText("am.vibe_", L, my); const bw = c.measureText("am.vibe_").width;
      c.font = F(700, 7.36); const dw = c.measureText(ds).width; date(R, my, 7.36);
      c.font = F(400, 6.5); c.fillStyle = P.caption; c.textAlign = "center";
      const side = Math.max(bw, dw) + u(4.2); c.fillText(ell(cap, (R - L) - 2 * side), u(x + w / 2), my);
    } else {
      const y1 = u(FY + 9), y2 = u(FY + 22);
      c.font = F(400, 5.4); c.fillStyle = P.caption; c.textAlign = "center"; c.fillText(ell(cap, R - L), u(x + w / 2), y1);
      c.fillStyle = P.brand; c.font = F(700, 8.5); c.textAlign = "left"; c.fillText("am.vibe_", L, y2);
      date(R, y2, 6.2);
    }
  }
}
function drawChromePreview(){
  const cv = $("dvChrome"), r = paper.getBoundingClientRect(); if (!r.width || !DV) return;
  const dpr = Math.min(3, devicePixelRatio || 1);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  paintChrome(cv.getContext("2d"), cv.width / PW_U);
}

/* ---- build the print on screen ---- */
const pct = (v, b) => v / b * 100 + "%";
function dvBuild(){
  paper.querySelectorAll(".dv-cell,.dv-stk").forEach(e => e.remove());
  for (const c of TPL[DV.layout].cells){
    const [x, y, w, h] = c.r, d = document.createElement("div"); d.className = "dv-cell"; d.dataset.i = c.i; d.dataset.a = w / h;
    Object.assign(d.style, {left: pct(x, PW_U), top: pct(y, PH_U), width: pct(w, PW_U), height: pct(h, PH_U)});
    const im = new Image(); im.alt = ""; im.src = DVIMG[c.i].url; d.appendChild(im); paper.appendChild(d);
  }
  DV.stickers.forEach(drawSticker); dvApply(); drawChromePreview();
}
function dvApply(){
  paper.querySelectorAll(".dv-cell").forEach(c => {
    const i = +c.dataset.i, d = DVIMG[i], r = win(i, +c.dataset.a), im = c.firstChild;
    Object.assign(im.style, {width: d.w / r.w * 100 + "%", height: d.h / r.h * 100 + "%", left: -r.x / r.w * 100 + "%", top: -r.y / r.h * 100 + "%"});
    c.classList.toggle("sel", i === dvSel);
  });
}

/* ---- open / close ---- */
const navTo = t => document.querySelectorAll("nav button").forEach(b => { if (b.dataset.tab === t) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
function dvArt(){ document.querySelectorAll("#dv img[data-src],#pr img[data-src]").forEach(im => { if (!im.src) im.src = im.dataset.src; }); }
let dvT = [];
async function dvOpen(fresh){
  if (!DV) return;
  camOff(); document.body.classList.remove("picking", "printing"); document.body.classList.add("developing"); navTo("develop");
  dvEl.style.paddingTop = (document.querySelector("nav").offsetTop + document.querySelector("nav").offsetHeight - 4) + "px";
  dvCanShow(); dvArt(); scrollTo(0, 0); dvCloseAll(); dvLock(true); dvFit();
  dvT.forEach(clearTimeout); scene.classList.remove("run", "lit"); scene.classList.add("off");
  await pageIn([...dvEl.querySelectorAll("img[data-src]"), ...cssPics("#dvPrint")]);
  const rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (fresh && !rm) setTimeout(() => scene.classList.add("lit"), 200);   // the light table flickers on straight away, while the photos develop
  const t0 = Date.now();
  try { if (!DVIMG.length) await developShots(); dvBuild(); }
  catch (e) { dvT.forEach(clearTimeout); dvClear(); RESET_ROLL(); dvLeave(); toast(C("developFailed")); return; }
  await whenLoaded([...paper.querySelectorAll("img")]);   // the photos and stickers are ready, so the strip appears whole
  const on = () => { scene.classList.remove("off"); drawChromePreview(); };   // then the print fades in on the lit table
  $("dvHint").classList.toggle("gone", !!DV.touched);
  const tip = () => { if (!document.body.classList.contains("developing") || DV.touched) return;   // the photos glow once: they can be tapped
    paper.classList.remove("hint"); void paper.offsetWidth; paper.classList.add("hint"); setTimeout(() => paper.classList.remove("hint"), 3400); };
  if (fresh && !rm) { const w = Math.max(0, 1300 - (Date.now() - t0)); dvT = [setTimeout(on, w), setTimeout(() => dvLock(false), w + 400), setTimeout(tip, w + 500)]; }
  else { on(); dvLock(false); if (fresh) setTimeout(tip, 600); }
}
/* computers and tablets: the biggest scene that still fits the screen, with its words and buttons growing with it (up to 1.5x) */
function fitBig(sc, bits, over){
  const most = Math.min(document.querySelector(".app").clientWidth - 32, 720), set = w => { sc.style.width = w + "px"; bits.forEach(b => b.style.zoom = Math.min(1.5, Math.max(1, w / 440)).toFixed(3)); };
  let lo = Math.min(most, 140), hi = most;
  set(hi); if (over() <= 0) return;
  for (let k = 0; k < 12 && hi - lo > 4; k++) { const mid = Math.round((lo + hi) / 2); set(mid); if (over() <= 0) lo = mid; else hi = mid; }
  set(lo);
}
function dvFit(){
  if (!document.body.classList.contains("developing")) return;
  const sc = scene, bits = dvEl.querySelectorAll(".dv-hint,.dv-acts,#dvPrint,#dvReshoot");
  sc.style.width = ""; bits.forEach(b => b.style.zoom = "");
  if (innerWidth >= 700) fitBig(sc, bits, () => $("dvReshoot").getBoundingClientRect().bottom + scrollY + 10 - innerHeight);   // computers and tablets
  drawChromePreview();
}
let rzW3 = innerWidth;   // phones: the light table always uses the full width; Safari's bars sliding never resize it
addEventListener("resize", () => { if (innerWidth < 700 && innerWidth === rzW3) return; rzW3 = innerWidth; dvFit(); prFit(); });
function dvLeave(){ dvCloseAll(); document.body.classList.remove("developing"); navTo("booth"); fitAll(); rollWaiting(); }
function dvLock(on){ dvReady = !on; dvEl.querySelectorAll(".dv-acts button,#dvPrint,#dvReshoot").forEach(b => b.disabled = on); }

/* a finished roll (camera or upload): straight to develop */
function START_DEVELOP(P){
  if (SHOTS.slice(0, 4).filter(Boolean).length < 4) return;   // never develop a roll with missing photos
  DV = {theme: T.id, shots: SHOTS.slice(0, 4), P: P.slice(0, 4), layout, film, date: Date.now(), adj: [0, 1, 2, 3].map(() => ({cx: .5, cy: .5, z: 1})), stickers: [], caption: ""};
  DVIMG.forEach(d => URL.revokeObjectURL(d.url)); DVIMG = [];
  DB.set("roll", Object.assign({t: Date.now()}, DV));
  dvOpen(true);
}

/* ---- drawers ---- */
function dvCloseAll(){ document.querySelectorAll(".dv-sheet").forEach(s => s.classList.remove("open")); dvEl.querySelectorAll(".dv-acts button").forEach(b => b.classList.remove("on")); dvMode = null; dvSel = -1; if (DVIMG.length) dvApply(); selSticker(null); }
function dvHintOff(){ $("dvHint").classList.add("gone"); if (DV && !DV.touched) { DV.touched = true; dvSave(); } }
function dvSheet(id, btn, m){ if (m !== "reshoot") dvHintOff(); if (dvMode === m) { dvCloseAll(); return; } dvCloseAll(); $(id).classList.add("open"); if (btn) btn.classList.add("on"); dvMode = m; }
document.querySelectorAll("[data-dvclose]").forEach(b => b.addEventListener("click", dvCloseAll));
function pick(i){ dvHintOff(); paper.classList.remove("hint"); dvSel = i; $("dvZoom").value = DV.adj[i].z; $("dvAdjMsg").textContent = C("adjustPhoto", {n: i + 1, both: DV.layout === "strip" ? C("bothStrips") : ""}); dvApply(); }
$("dvAdjust").addEventListener("click", e => { dvSheet("dvsAdjust", e.currentTarget, "adjust"); if (dvMode) pick(0); });
$("dvZoom").addEventListener("input", e => { if (dvSel < 0) return; DV.adj[dvSel].z = +e.target.value; dvApply(); dvSave(); });
$("dvReset").addEventListener("click", () => { if (dvSel < 0) return; DV.adj[dvSel] = {cx: .5, cy: .5, z: 1}; $("dvZoom").value = 1; dvApply(); dvSave(); });
$("dvCapBtn").addEventListener("click", e => { dvSheet("dvsCap", e.currentTarget, "cap"); $("dvCap").value = DV.caption; });
/* ---- film: redevelop the same 4 photos in another film; moves, zooms, stickers and caption stay ---- */
function dvCanShow(){ if (!DV || !T.devCanister) return; const u = T.devCanister(DV.film);
  document.querySelectorAll(".dv-decor.can,.pr-decor.can").forEach(im => { im.dataset.src = u; if (im.getAttribute("src")) im.src = u; }); }
function dvFilmsShow(busyNow){
  $("dvFilms").innerHTML = FILMS.map(f => `<button type="button" data-id="${f.id}" aria-pressed="${f.id === DV.film}"${busyNow ? " disabled" : ""}><img src="${f.img}" alt=""><span>${f.name}:${f.iso}</span></button>`).join("");
}
$("dvFilmBtn").addEventListener("click", e => { dvSheet("dvsFilm", e.currentTarget, "film"); if (dvMode === "film") { dvFilmsShow(false); $("dvFilmInfo").textContent = C("filmHint"); } });
$("dvFilms").addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b || !DV || !dvReady || b.dataset.id === DV.film) return;
  const id = b.dataset.id, f = FILMS.find(x => x.id === id); beep();
  DV.film = id; dvFilmsShow(true); dvLock(true); paper.classList.add("redev"); $("dvFilmInfo").textContent = C("filmDeveloping", {film: f.name + ":" + f.iso});
  try { localStorage.setItem("amvibe.film", id); } catch (x) {}       // the camera starts the next roll on this film too
  film = id; rollsEl.querySelectorAll(".roll").forEach(r => r.setAttribute("aria-pressed", r.dataset.id === id)); $("bandFilm").textContent = `${f.name}:${f.iso}`;
  await wait(350);
  try { await developShots(); dvBuild(); await whenLoaded([...paper.querySelectorAll("img")]); } catch (x) { toast(C("filmFailed")); }
  dvCanShow(); dvSave(); paper.classList.remove("redev"); dvLock(false); dvFilmsShow(false);
  $("dvFilmInfo").textContent = C("filmDeveloped", {film: f.name + ":" + f.iso});
});
$("dvCap").addEventListener("input", e => { DV.caption = e.target.value.trim(); drawChromePreview(); dvSave(); });
$("dvReshoot").addEventListener("click", () => dvSheet("dvsReshoot", null, "reshoot"));
$("dvReshootGo").addEventListener("click", () => { dvCloseAll(); dvClear(); SHOTS.length = 0; RESET_ROLL(); dvLeave(); camOn(); });

/* stickers */
$("dvTabs").innerHTML = STK.tabs.map((c, i) => `<button type="button" data-c="${c}" class="${i ? "" : "on"}">${c}</button>`).join("");
function showCat(c){ $("dvTabs").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.c === c));
  $("dvGrid").innerHTML = STK[c].map(n => `<button type="button" data-n="${n}" aria-label="${n.replace(/-/g, " ")}"><img src="${stkSrc(n)}" alt="" loading="lazy"></button>`).join(""); markThumbs(); }
function markThumbs(){ if (!DV) return; const n = {}; DV.stickers.forEach(s => n[s.name] = (n[s.name] || 0) + 1);
  $("dvGrid").querySelectorAll("button").forEach(b => { const k = n[b.dataset.n] || 0; b.classList.toggle("on", k > 0); let t = b.querySelector(".n");
    if (k > 1) { if (!t) { t = document.createElement("span"); t.className = "n"; b.appendChild(t); } t.textContent = "×" + k; } else if (t) t.remove(); });
  $("dvStkInfo").textContent = DV.stickers.length ? C("stickersCount", {n: DV.stickers.length, max: MAXSTK}) : C("stickersHint", {max: MAXSTK}); }
$("dvTabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) showCat(b.dataset.c); });
$("dvStick").addEventListener("click", e => { dvSheet("dvsStick", e.currentTarget, "stick"); if (!$("dvGrid").children.length) showCat("all"); else markThumbs(); });
$("dvGrid").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return;
  if (DV.stickers.length >= MAXSTK) { toast(C("stickersMax", {max: MAXSTK})); return; }
  const s = {id: ++dvSid, name: b.dataset.n, x: 50 + Math.random() * 16 - 8, y: 42 + Math.random() * 16 - 8, s: 1, r: Math.random() * 20 - 10};
  DV.stickers.push(s); drawSticker(s); selSticker(s.id); markThumbs(); dvSave(); });
function drawSticker(s){
  if (s.id > dvSid) dvSid = s.id;
  let el = paper.querySelector(`.dv-stk[data-id="${s.id}"]`);
  if (!el) { el = document.createElement("div"); el.className = "dv-stk"; el.dataset.id = s.id;
    el.innerHTML = `<img src="${stkSrc(s.name)}" alt=""><div class="x" aria-label="remove">✕</div><div class="h" aria-label="resize and turn">⤡</div>`; paper.appendChild(el); bindSticker(el, s); }
  el.style.left = s.x + "%"; el.style.top = s.y + "%"; el.style.transform = `translate(-50%,-50%) rotate(${s.r}deg) scale(${s.s})`;
}
function selSticker(id){ paper.querySelectorAll(".dv-stk").forEach(e => e.classList.toggle("sel", +e.dataset.id === id)); }
function drag(mv, done){ const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); if (done) done(); };
  addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up); }
function bindSticker(el, s){
  el.querySelector(".x").addEventListener("pointerdown", e => { e.stopPropagation(); DV.stickers = DV.stickers.filter(t => t !== s); el.remove(); markThumbs(); dvSave(); });
  el.addEventListener("pointerdown", e => { if (!dvReady || e.target.classList.contains("h") || e.target.classList.contains("x")) return; e.stopPropagation(); e.preventDefault(); selSticker(s.id);
    const r = paper.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, ox = s.x, oy = s.y;
    drag(ev => { s.x = Math.max(0, Math.min(100, ox + (ev.clientX - sx) / r.width * 100)); s.y = Math.max(0, Math.min(100, oy + (ev.clientY - sy) / r.height * 100)); drawSticker(s); }, dvSave); });
  el.querySelector(".h").addEventListener("pointerdown", e => { e.stopPropagation(); e.preventDefault();
    const b = el.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2, d0 = Math.hypot(e.clientX - cx, e.clientY - cy) || 1, a0 = Math.atan2(e.clientY - cy, e.clientX - cx), s0 = s.s, r0 = s.r;
    drag(ev => { s.s = Math.max(.35, Math.min(3, s0 * Math.hypot(ev.clientX - cx, ev.clientY - cy) / d0)); s.r = r0 + (Math.atan2(ev.clientY - cy, ev.clientX - cx) - a0) * 180 / Math.PI; drawSticker(s); }, dvSave); });
}

/* tap a photo to pick it, drag to move, pinch to zoom (strip twins move together) */
const ptrs = new Map();
paper.addEventListener("pointerdown", e => {
  if (!dvReady) return; const cell = e.target.closest(".dv-cell"); if (!cell) { selSticker(null); return; }
  const i = +cell.dataset.i;
  if (dvSel !== i) { if (dvMode !== "adjust") dvSheet("dvsAdjust", $("dvAdjust"), "adjust"); pick(i); return; }
  e.preventDefault(); ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY});
  const a = DV.adj[i], d = DVIMG[i], box = cell.getBoundingClientRect(), A = +cell.dataset.a; let last = {x: e.clientX, y: e.clientY}, pd = 0, z0 = a.z;
  const mv = ev => { if (!ptrs.has(ev.pointerId)) return; ptrs.set(ev.pointerId, {x: ev.clientX, y: ev.clientY});
    if (ptrs.size >= 2) { const [p, q] = [...ptrs.values()], dd = Math.hypot(p.x - q.x, p.y - q.y); if (!pd) { pd = dd; z0 = a.z; } a.z = Math.max(1, Math.min(3, z0 * dd / pd)); $("dvZoom").value = a.z; }
    else if (ev.pointerId === e.pointerId) { const w = win(i, A), k = w.w / box.width;
      a.cx = Math.max(0, Math.min(1, (w.x + w.w / 2 - (ev.clientX - last.x) * k) / d.w)); a.cy = Math.max(0, Math.min(1, (w.y + w.h / 2 - (ev.clientY - last.y) * k) / d.h)); last = {x: ev.clientX, y: ev.clientY}; }
    dvApply(); };
  const up = ev => { ptrs.delete(ev.pointerId); if (!ptrs.size) { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); dvSave(); } };
  addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
});

/* ---- ready to print: the 4x6 file, same drawing as the screen ----
   1800 x 2700 is 450 dpi on a 4x6: sharper than photo labs print (300 dpi), and about half the size of 2400 x 3600,
   so sharing to Instagram, TikTok or Messages opens much faster */
const PRINT_W = 1800, PRINT_H = 2700;
async function renderPrintCanvas(){
  try { await Promise.all([document.fonts.load('700 40px "Courier Prime"'), document.fonts.load('400 40px "Courier Prime"')]); } catch (e) {}
  const k = PRINT_W / PW_U, c = document.createElement("canvas"); c.width = PRINT_W; c.height = PRINT_H;
  const x = c.getContext("2d"); x.imageSmoothingQuality = "high";
  paintChrome(x, k);
  const ims = await Promise.all(DVIMG.map(d => loadImg(d.url)));
  for (const cell of TPL[DV.layout].cells){ const [cx, cy, cw, ch] = cell.r, r = win(cell.i, cw / ch);
    x.drawImage(ims[cell.i], r.x, r.y, r.w, r.h, cx * k, cy * k, cw * k, ch * k); }
  for (const s of DV.stickers){ const im = await loadImg(stkSrc(s.name)), w = PRINT_W * .24 * s.s, h = w * im.naturalHeight / im.naturalWidth;
    x.save(); x.translate(s.x / 100 * PRINT_W, s.y / 100 * PRINT_H); x.rotate(s.r * Math.PI / 180);
    x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = 1.5 * k / 2.83 * 2; x.shadowOffsetY = 1.5 * k / 2.83 * 2;
    x.drawImage(im, -w / 2, -h / 2, w, h); x.restore(); }
  return c;
}
const toJpg = c => new Promise(r => c.toBlob(r, "image/jpeg", .92));
async function renderPrint(){ return toJpg(await renderPrintCanvas()); }
$("dvPrint").addEventListener("click", async () => {
  if (!dvReady) return; tapFx($("dvPrint")); await wait(180); prOpen(true);
});

/* ---- tabs while developing ---- */
function NAV_DEVELOP(){ if (DV) { dvOpen(false); return true; } return false; }
function NAV_BOOTH(){ if (document.body.classList.contains("developing")) { dvLeave(); return true; } if (document.body.classList.contains("printing")) { prLeave(); return true; } return false; }
addEventListener("resize", () => { if (document.body.classList.contains("developing")) drawChromePreview(); });

/* ---- came back to the page (or the phone reloaded it): pick up the roll where it was ---- */
DB.get("roll").then(r => { if (r && (r.theme || "analog") !== T.id) { DB.del("roll"); return; }   // a roll from another theme is not carried over
  if (!r || !r.shots || r.shots.length < 4 || !r.shots.every(Boolean) || Date.now() - (r.t || 0) > 48 * 3600e3) return;
  DV = r; delete DV.t;                                  // the last roll waits quietly in 02 customize (no message); the page always starts on the welcome screen
});

/* ================= 03 print: the envelope =================
   Shows the exact file that saves. Strip of 4 can save the full 4x6 (2 strips) or a single strip. */
const prEl = $("pr"), prScene = $("prScene");
let prKind = "full", prBlob = null, prURL = "", prReady = false, prT = [];
const MON = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
function prLock(on){ prReady = !on; prEl.querySelectorAll("#prSave,#prAgain,#prDl,#prSocial,.pr-kind button").forEach(b => b.disabled = on); }
function prKindShow(){ $("prKind").querySelectorAll("button").forEach(b => { const on = b.dataset.k === prKind; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); }); }
const prSingle = () => DV && DV.layout === "strip" && prKind === "strip";
async function prMake(){
  const c = await renderPrintCanvas();
  if (!prSingle()) return toJpg(c);
  const s = document.createElement("canvas"); s.width = PRINT_W / 2; s.height = PRINT_H;        // the left strip: half of the 4x6
  s.getContext("2d").drawImage(c, 0, 0, PRINT_W / 2, PRINT_H, 0, 0, PRINT_W / 2, PRINT_H);
  return toJpg(s);
}
async function prRefresh(){
  shBlob = null; shKey = ""; prBlob = await prMake();
  if (prURL) URL.revokeObjectURL(prURL); prURL = URL.createObjectURL(prBlob);
  const im = $("prImg"); await new Promise(r => { im.onload = im.onerror = r; im.src = prURL; });
  shPrepare();
  $("prPaper").classList.toggle("strip", prSingle());
}
const prName = () => { const d = new Date(DV.date); return `am.vibe-${String(d.getFullYear()).slice(2)}${p2(d.getMonth() + 1)}${p2(d.getDate())}${prSingle() ? "-strip" : ""}.jpg`; };
async function prOpen(fresh){
  if (!DV) return false;
  camOff(); dvCloseAll(); prT.forEach(clearTimeout);
  document.body.classList.remove("picking", "developing"); document.body.classList.add("printing"); navTo("print");
  prFit();
  dvCanShow(); dvArt(); scrollTo(0, 0); prLock(true);
  if (DV.layout !== "strip") prKind = "full";
  $("prKind").hidden = DV.layout !== "strip"; prKindShow(); prFit();
  const d = new Date(DV.date); $("prDate").textContent = `${String(d.getFullYear()).slice(2)} ${MON[d.getMonth()]} ${p2(d.getDate())}`;
  prScene.classList.remove("run"); prScene.classList.add("off");
  await pageIn([...prEl.querySelectorAll("img[data-src]"), ...cssPics("#prSave")]);
  try { if (!DVIMG.length) await developShots(); await prRefresh(); } catch (e) { toast(C("printFailed")); }
  if (!document.body.classList.contains("printing")) return true;      // left while it was being made
  prScene.classList.remove("off"); void prScene.offsetWidth;
  if (fresh && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    prScene.classList.add("run");
    prT = [setTimeout(() => { const a = audio(); if (a) { thump(a, a.currentTime + .01, 130, 55, .09, .4); noise(a, a.currentTime + .01, .05, 700, .8, .55); }
      if (navigator.vibrate) try { navigator.vibrate(15); } catch (e) {} }, 1150),
      setTimeout(() => prLock(false), 1450)];
  } else prLock(false);
  return true;
}
/* even space above and below: whatever room is left between the tabs and the footer is shared equally */
function prFit(){
  if (!document.body.classList.contains("printing")) return;
  const nav = document.querySelector("nav"), base = nav.offsetTop + nav.offsetHeight + 14, sc = prScene;
  const desk = innerWidth >= 700, bits = prEl.querySelectorAll(".pr-msg,#prKind,#prSave,.pr-links");
  prEl.style.paddingTop = base + "px"; prEl.style.paddingBottom = "14px"; sc.style.width = ""; bits.forEach(b => b.style.zoom = "");
  const over = () => document.querySelector(".foot").getBoundingClientRect().bottom + scrollY - innerHeight;
  if (desk) fitBig(sc, bits, over);   // computers and tablets
  else if (over() > 0) { const w = sc.offsetWidth; sc.style.width = Math.round(Math.max(w * .74, w - over() / 1.06)) + "px"; }   // phones: the scene is 1.06x as tall as wide
  const gap = document.querySelector(".foot").getBoundingClientRect().top - $("prAgain").getBoundingClientRect().bottom - 14;
  if (gap > 0) prEl.style.paddingTop = base + gap / 2 + "px";
}
function prLeave(){ prT.forEach(clearTimeout); dvCloseAll(); document.body.classList.remove("printing"); navTo("booth"); fitAll(); rollWaiting(); }
function NAV_PRINT(){ if (!DV) return false; if (!document.body.classList.contains("printing")) prOpen(false); return true; }
$("prKind").addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b || !prReady || b.dataset.k === prKind) return;
  prKind = b.dataset.k; prKindShow(); beep(); prLock(true);
  try { await prRefresh(); } catch (x) {} prLock(false);
});
async function prGive(download){
  if (!prReady || !prBlob) return;
  tapFx(download ? $("prDl") : $("prSave"));
  tally(download ? "downloads" : "saves"); tally("prints"); tally("print-" + DV.layout + (prSingle() ? "-single" : ""));
  const kind = await giveFile(prBlob, prName(), download);
  if (!kind) return;
  dvKept();
  toast(kind === "saved" ? C("savedToast") : C("sharedToast")); prDone(kind === "saved" ? C("savedBtn") : C("doneBtn"));
  if (DV.layout !== "strip") setTimeout(() => toast(C("printTip")), 3000);
}
/* hand a file over: phones get the share sheet (Instagram, Messages, Save Image, Print…), computers a download.
   Returns "done", "saved", or "" when the sheet was closed without choosing. */
async function giveFile(blob, name, download){
  const file = new File([blob], name, {type: "image/jpeg"});
  const canShare = !DESK && !!(navigator.canShare && navigator.canShare({files: [file]}));
  if (!download && canShare) { try { await navigator.share({files: [file]}); return "done"; } catch (e) { return ""; } }   // the sheet doesn't say which one they picked
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000); return "saved";
}

/* ---- share to socials: one picture that fits every app, the whole print on the table, nothing cropped ----
   1080 x 2340, the shape of today's tall phones, so in Stories, Reels and TikTok the wood reaches the screen edges.
   The print sits inside the middle 4:5 with room around it: posts (Instagram, Facebook) trim a tall picture to the middle 4:5
   or 3:4 by themselves, and the whole print is still there; it also stays clear of the buttons stories put at the top and bottom.
   Messages and chats show the whole picture. The same for every theme: a theme only gives the picture underneath (shareBackground). */
const SOCIAL = {w: 1080, h: 2340, box: [100, 555, 880, 1230]};
let shBlob = null, shKey = "", shBusy = null;
async function socialMake(){
  const S = SOCIAL, c = await renderPrintCanvas(), sw = prSingle() ? PRINT_W / 2 : PRINT_W, sh = PRINT_H;   // single strip: just the left strip
  const o = document.createElement("canvas"); o.width = S.w; o.height = S.h; const x = o.getContext("2d");
  x.fillStyle = "#14110f"; x.fillRect(0, 0, S.w, S.h);
  if (T.shareBackground) try { const bg = await loadImg(T.shareBackground), k = Math.max(S.w / bg.naturalWidth, S.h / bg.naturalHeight);
    x.drawImage(bg, (S.w - bg.naturalWidth * k) / 2, (S.h - bg.naturalHeight * k) / 2, bg.naturalWidth * k, bg.naturalHeight * k); } catch (e) {}
  const v = x.createRadialGradient(S.w / 2, S.h / 2, S.h * .2, S.w / 2, S.h / 2, S.h * .75);   // soft light in the middle, darker edges
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.4)"); x.fillStyle = v; x.fillRect(0, 0, S.w, S.h);
  const [bx, by, bw, bh] = S.box, k = Math.min(bw / sw, bh / sh), w = sw * k, h = sh * k, px = bx + (bw - w) / 2, py = by + (bh - h) / 2;
  x.save(); x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 36; x.shadowOffsetY = 14; x.fillStyle = "#000"; x.fillRect(px, py, w, h); x.restore();
  x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, sw, sh, px, py, w, h);
  return new Promise(res => o.toBlob(res, "image/jpeg", .9));
}
function shPrepare(){                                // made as soon as the print is ready, so a tap opens the share sheet straight away
  const key = prKind; if (shKey === key && (shBlob || shBusy)) return shBusy;
  shKey = key; shBlob = null;
  return shBusy = socialMake().then(b => { if (shKey === key) shBlob = b; }).catch(() => {}).finally(() => { shBusy = null; });
}
$("bsNewT").textContent = C("newRollTitle"); $("bsNewMsg").textContent = C("newRollMsg"); $("bsNewGo").textContent = C("newRollGo"); $("bsNewNo").textContent = C("newRollCancel");
$("prSocial").textContent = C("shareLink");
$("prSocial").addEventListener("click", async () => {
  if (!prReady) return;
  if (!shBlob || shKey !== prKind) { toast(C("sharePreparing")); await shPrepare(); if (!shBlob) toast(C("shareFailed")); else toast(C("shareReady")); return; }   // rare: still being made
  tally("share-social");
  const kind = await giveFile(shBlob, prName().replace(/\.jpg$/, "-share.jpg"));
  if (kind) { dvKept(); toast(kind === "saved" ? C("savedToast") : C("sharedToast")); }
});
let prDoneT = 0;
function prDone(label){                              // the tape button confirms for a moment
  const sp = $("prSave").firstChild; clearTimeout(prDoneT); sp.textContent = label;
  prDoneT = setTimeout(() => { sp.textContent = C("savePrint"); }, 2600);
}
$("prDl").hidden = $("prDot").hidden = !ANDROID;   // Android's share menu may not offer a plain save
$("prDl").addEventListener("click", () => prGive(true));
$("prSave").addEventListener("click", () => prGive(false));   // iPhone: the share sheet (Save Image, Print, apps); elsewhere: a download
$("prAgain").addEventListener("click", () => { if (!prReady) return; dvCloseAll(); $("prsAgain").classList.add("open"); dvMode = "again"; });
$("prAgainGo").addEventListener("click", () => {
  dvCloseAll(); dvClear(); if (prURL) { URL.revokeObjectURL(prURL); prURL = ""; } prBlob = null; $("prImg").removeAttribute("src");
  RESET_ROLL(); prLeave(); openPick(); tally("make-another");
});

function RESET_ROLL(){ upPart = false; switchCam(camFor(layout)); loadSource(sample); SHOTS.length = 0; SHOTP.length = 0; shots = 0; setFrames(0); screen.classList.remove("done"); $("idle").innerHTML = `<span class="b">${C("tapToActivate")}</span>`; setGuide(1); }


}
