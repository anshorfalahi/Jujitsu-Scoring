const socket = io({ transports: ["websocket"] });
let state = null;

const $ = id => document.getElementById(id);
const cornerName = c => c === "red" ? "RED" : "BLUE";

socket.on("state", s => { state = s; render(); });

function emit(event, data) { socket.emit(event, data); }
function setType(type){ emit("setType", type); }
function saveNames(){ emit("setNames",{red:$("redName").value,blue:$("blueName").value}); }
function resetMatch(){ if(confirm("Reset seluruh match?")) emit("reset"); }
function setView(v){
  document.body.classList.toggle("display-mode", v === "display");
  if(v === "display") history.replaceState({}, "", "?view=display");
  else history.replaceState({}, "", location.pathname);
}
function timerAction(a){emit("timer",a)}
function setTimerManual(){
  const mins = parseInt($("timerMins").value) || 0;
  const secs = parseInt($("timerSecs").value) || 0;
  emit("timer", { action: "set", value: mins * 60 + secs });
}
function medical(a){emit("medical",a)}
function score(c,k,s=null){emit("score",{corner:c,kind:k,section:s})}
function removeScore(c,k,s=null){emit("removeScore",{corner:c,kind:k,section:s})}
function challenge(c){emit("challenge",c)}
function declareWinner(c){emit("winner",c)}
function submission(c){emit("submission",c)}
function osaekomi(a,c){emit("osaekomi",{action:a,corner:c})}

function fmt(sec){
  sec=Math.max(0,sec|0);
  return String(Math.floor(sec/60)).padStart(2,"0")+":"+String(sec%60).padStart(2,"0");
}
function render(){
  if(!state)return;
  $("matchNumber").value=state.matchNumber;
  $("redName").value=state.red.name;
  $("blueName").value=state.blue.name;
  $("redScore").textContent=state.red.score;
  $("blueScore").textContent=state.blue.score;
  $("timer").textContent=fmt(state.timer.remaining);
  $("timerLabel").textContent=state.timer.running ? "RUNNING" : "MATCH TIME";
  $("medicalTimer").textContent=fmt(state.medicalTimer.remaining);

  if (state.osaekomi.active) {
    $("osaekomiTimer").textContent=state.osaekomi.remaining;
    $("osaekomiTimer").className=`sub-timer osaekomi-timer osaekomi-active ${state.osaekomi.corner}`;
  } else {
    $("osaekomiTimer").textContent="0";
    $("osaekomiTimer").className="sub-timer osaekomi-timer";
  }

  $("fightingTab").classList.toggle("active",state.type==="fighting");
  $("newazaTab").classList.toggle("active",state.type==="newaza");
  $("redChallenge").textContent=state.red.challenge?1:0;
  $("blueChallenge").textContent=state.blue.challenge?1:0;
  $("redStats").innerHTML=statsHTML("red");
  $("blueStats").innerHTML=statsHTML("blue");
  if(state.type==="fighting"){
    $("redSections").innerHTML=sectionsHTML("red");
    $("blueSections").innerHTML=sectionsHTML("blue");
    $("redControls").innerHTML=fightingControls("red");
    $("blueControls").innerHTML=fightingControls("blue");
    $("special").innerHTML=osaekomiHTML();
  }else{
    $("redSections").innerHTML="";
    $("blueSections").innerHTML="";
    $("redControls").innerHTML=newazaControls("red");
    $("blueControls").innerHTML=newazaControls("blue");
    $("special").innerHTML=newazaSpecial();
  }
  $("winnerBanner").classList.toggle("hidden",!state.winner);
  if(state.winner){
    $("winnerBanner").textContent=`${cornerName(state.winner)} WINS — ${state.reason||""}`;
  }
}
function statsHTML(c){
  const p=state[c];
  if(state.type==="fighting")
    return `<div class="stat">WAZA <b>${p.waza}</b></div><div class="stat">IPPON <b>${p.ippon}</b></div><div class="stat">PERFECT <b>${p.perfect}</b></div><div class="stat">SHIDO <b>${p.shido}</b></div><div class="stat">CHUI <b>${p.chui}</b></div>`;
  return `<div class="stat">ADVANTAGE <b>${state.advantage[c]}</b></div><div class="stat">PENALTY <b>${state.penalties[c]}</b></div>`;
}
function sectionsHTML(c){
  const p=state[c];
  return p.sections.map((v,i)=>`<div class="section"><strong>PART ${i+1}</strong><span class="pill">${v>=3?"IPPON SEMPURNA":v>=2?"IPPON":v>=1?"WAZA-ARI":"—"}</span></div>`).join("");
}
function fightingControls(c){
  return [0,1,2].map(i=>`<div class="btn-group"><button class="minus-btn" onclick="removeScore('${c}','waza',${i})">-1</button><button onclick="score('${c}','waza',${i})">P${i+1} WAZA +1</button></div>`).join("")+
    [0,1,2].map(i=>`<div class="btn-group"><button class="minus-btn" onclick="removeScore('${c}','ippon',${i})">-1</button><button onclick="score('${c}','ippon',${i})">P${i+1} IPPON +2</button></div>`).join("")+
    [0,1,2].map(i=>`<div class="btn-group"><button class="minus-btn" onclick="removeScore('${c}','perfect',${i})">-1</button><button onclick="score('${c}','perfect',${i})">P${i+1} PERFECT +3</button></div>`).join("")+
    `<div class="btn-group"><button class="minus-btn" onclick="removeScore('${c}','shido')">-1</button><button onclick="score('${c}','shido')">SHIDO +1 OPP</button></div><div class="btn-group"><button class="minus-btn" onclick="removeScore('${c}','chui')">-1</button><button onclick="score('${c}','chui')">CHUI +3 OPP</button></div>`;
}
function newazaControls(c){
  return `<div class="btn-group"><button class="minus-btn" onclick="removeScore('${c}','two')">-1</button><button onclick="score('${c}','two')">+2</button></div>
    <div class="btn-group"><button class="minus-btn" onclick="removeScore('${c}','three')">-1</button><button onclick="score('${c}','three')">+3</button></div>
    <div class="btn-group"><button class="minus-btn" onclick="removeScore('${c}','four')">-1</button><button onclick="score('${c}','four')">+4</button></div>
    <div class="btn-group"><button class="minus-btn" onclick="removeScore('${c}','advantage')">-1</button><button onclick="score('${c}','advantage')">ADV +1</button></div>
    <div class="btn-group"><button class="minus-btn" onclick="removeScore('${c}','penalty')">-1</button><button onclick="score('${c}','penalty')">PENALTY</button></div>
    <button onclick="submission('${c}')">SUBMISSION WIN</button>`;
}
function osaekomiHTML(){
  return `<h3>OSAEKOMI OPTIONS</h3><div class="special-grid">
    <button onclick="osaekomi('start','red')">START RED</button>
    <button onclick="osaekomi('start','blue')">START BLUE</button>
    <button onclick="osaekomi('stop')">STOP</button>
  </div>`;
}
function newazaSpecial(){
  return `<h3>NEWAZA OPERATIONS</h3><div class="special-grid">
    <button onclick="submission('red')">SUBMISSION RED</button>
    <button onclick="submission('blue')">SUBMISSION BLUE</button>
    <button onclick="declareWinner('red')">OPERATOR WIN RED</button>
    <button onclick="declareWinner('blue')">OPERATOR WIN BLUE</button>
  </div>`;
}

if(new URLSearchParams(location.search).get("view")==="display") setView("display");
$("matchNumber").addEventListener("change",e=>emit("setMatchNumber",e.target.value));
