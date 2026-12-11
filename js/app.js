"use strict";
/* Train the Model: layout logic. Questions live in questions.js.
   Scoring, shuffle seed, reward limits and reading times match Y3_L2_AI_EOS_V1. */
const POINTS={"Recall/Understand":4,"Application":6,"HOTS":10};
const TOTAL=QUESTIONS.length;                 // 18
const PER_LAYER=3;
const LAYERS=TOTAL/PER_LAYER;                 // 6 ILMs
const PER_MILESTONE=6;
const READ_LONG=8000,READ_SHORT=5000,LONG_QUESTION=85;   // reading time before options open

const $=id=>document.getElementById(id);
const stage=$("stage"),net=$("net"),work=$("work"),copy=$("copy"),nextBtn=$("nextBtn");
const still=matchMedia("(prefers-reduced-motion:reduce)").matches;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pet=$("pet");
const shortName=i=>ILM_NAMES[i].split(":")[0];

let screen="intro",index=0,answers=[],order=[],sound=false,readTimer=null;
let netState={done:0,now:-1};

/* ---------- Stage size: always 1920 x 1080, scaled to fit the window ---------- */
function fit(){
  const s=Math.min(innerWidth/1920,innerHeight/1080);
  stage.style.transform=`translate(-50%,-50%) scale(${s})`;
}

/* ---------- Byte, the robot puppy being trained: one skill per ILM ---------- */
const SKILLS=[
  {name:"Decide",learn:"make decisions",icon:'<path d="M24 6v12M24 18L10 30M24 18L38 30"/><circle cx="10" cy="36" r="6"/><circle cx="38" cy="36" r="6"/>'},
  {name:"Behave",learn:"choose how to behave",icon:'<circle cx="24" cy="24" r="18"/><path d="M17 19v2M31 19v2M15 29q9 9 18 0"/>'},
  {name:"Sort",learn:"sort things into groups",icon:'<circle cx="13" cy="14" r="8"/><path d="M28 6h14v15H28zM24 27L36 43H12Z"/>'},
  {name:"Predict",learn:"predict numbers",icon:'<path d="M6 6v36h36M13 33l9-10 7 6 12-15M33 13h8v8"/>'},
  {name:"Tell stories",learn:"write stories",icon:'<path d="M24 13v28M24 13Q16 6 5 9v28q11-3 19 4q8-7 19-4V9q-11-3-19 4Z"/>'},
  {name:"Make quizzes",learn:"make quizzes",icon:'<path d="M15 17q0-11 10-11t10 9q0 6-7 9-4 2-4 8M24 41v1"/>'}
];
const icon=i=>`<svg viewBox="0 0 48 48" aria-hidden="true">${SKILLS[i].icon}</svg>`;

// mood: "sleep" before training, "awake" while training, "happy" when a skill is learned
function byte(mood,whole){
  const eyes={
    sleep:'<path d="M110 136q18 12 36 0M214 136q18 12 36 0" fill="none" stroke="#1c1452" stroke-width="9" stroke-linecap="round"/>',
    awake:'<g class="eye"><circle cx="128" cy="132" r="19" fill="#1c1452"/><circle cx="135" cy="125" r="6" fill="#fff"/></g><g class="eye"><circle cx="232" cy="132" r="19" fill="#1c1452"/><circle cx="239" cy="125" r="6" fill="#fff"/></g>',
    happy:'<path d="M108 140q20-30 40 0M212 140q20-30 40 0" fill="none" stroke="#1c1452" stroke-width="10" stroke-linecap="round"/>'
  }[mood];
  const body=whole?`<path class="${mood==="happy"?"tail":""}" d="M256 340Q326 336 322 262" fill="none" stroke="#b9b1f0" stroke-width="22" stroke-linecap="round"/>
    <ellipse cx="104" cy="354" rx="42" ry="38" fill="#fff"/><ellipse cx="256" cy="354" rx="42" ry="38" fill="#d9d4f7"/>
    <rect x="104" y="206" width="152" height="186" rx="66" fill="#fff"/><path d="M196 206q60 4 60 66v54q0 62-60 66Z" fill="#d9d4f7"/>
    <path d="M180 316v62" stroke="#b9b1f0" stroke-width="6" stroke-linecap="round"/>
    <rect x="116" y="366" width="60" height="30" rx="15" fill="#ffb727"/><rect x="184" y="366" width="60" height="30" rx="15" fill="#ffb727"/>`:"";
  return `<svg class="byte" viewBox="${whole?"0 0 360 400":"14 0 332 286"}" aria-hidden="true">${body}
    ${whole?"":'<path d="M104 290v-16q0-60 60-60h32q60 0 60 60v16Z" fill="#fff"/><path d="M196 214q60 0 60 60v16h-60Z" fill="#d9d4f7"/>'}
    <rect x="118" y="212" width="124" height="26" rx="13" fill="#ffb727"/><circle cx="180" cy="250" r="23" fill="#ffb727" stroke="#2a2070" stroke-width="5"/><rect x="171" y="241" width="18" height="18" rx="4" fill="#2a2070"/>
    <path d="M180 64V36" stroke="#b9b1f0" stroke-width="9"/><circle cx="180" cy="22" r="15" fill="${mood==="sleep"?"#2a2070":"#ffb727"}" stroke="${mood==="sleep"?"#8378d8":"#ffb727"}" stroke-width="5"/>
    <rect x="70" y="58" width="220" height="164" rx="78" fill="#fff"/><path d="M212 58q78 0 78 78v8q0 78-78 78Z" fill="#ece9ff"/>
    <circle cx="232" cy="132" r="40" fill="#ffd784"/>
    <path d="M100 74Q34 58 26 134Q22 198 56 202Q90 200 94 148Z" fill="#b9b1f0"/><path d="M260 74Q326 58 334 134Q338 198 304 202Q270 200 266 148Z" fill="#958bdc"/>
    ${eyes}
    ${mood==="happy"?'<path d="M164 188h32v18a16 16 0 0 1-32 0Z" fill="#ff7d61"/>':""}
    <ellipse cx="180" cy="176" rx="46" ry="28" fill="#d9d4f7"/><rect x="158" y="150" width="44" height="28" rx="14" fill="#1c1452"/><path d="M152 188q14 12 28-1q14 13 28 1" fill="none" stroke="#1c1452" stroke-width="6" stroke-linecap="round"/>
  </svg>`;
}
// Whole puppy with its six skills, for the start, milestone, submit and end screens
function showPuppy(mood,learned){
  const token=i=>`<div class="skill${i<learned?" on":""}"><span>${icon(i)}</span>${SKILLS[i].name}</div>`;
  pet.innerHTML=`<div class="skills">${[0,1,2].map(token).join("")}</div>${byte(mood,true)}<div class="skills">${[3,4,5].map(token).join("")}</div>`;
}

/* ---------- The network picture ----------
   done   neurons answered, in order
   now    neuron being trained, or -1
   scores optional: points per layer (report) */
function drawNet(animate){
  const W=net.clientWidth,H=net.clientHeight;
  if(!W||!H)return;
  const {done,now,scores}=netState;
  const feeds=screen!=="question"&&screen!=="report";   // brain sits above Byte and feeds into it
  const labels=screen==="question"||screen==="report";
  const foot=labels?(scores?102:56):84;
  const padX=labels?132:96;
  const gapX=(W-padX*2)/(LAYERS-1);
  const r=Math.max(20,Math.min((H-foot)/3*.36,gapX*.27,62));
  const top=r+24,gapY=(H-foot-r-top)/(PER_LAYER-1);
  const x=l=>padX+l*gapX,y=n=>top+n*gapY;
  const on=(l,n)=>l*PER_LAYER+n<done;
  let seed=7;
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  let edges="",cells="",text="",lit=[];
  if(feeds)for(let l=0;l<LAYERS;l++){
    const live=on(l,PER_LAYER-1),a=x(l),b=y(PER_LAYER-1),c=W/2,e=H+22;
    const d=`M${a} ${b}C${a} ${b+r+60} ${c} ${e-70} ${c} ${e}`;
    if(live)lit.push(d);
    edges+=`<path class="edge feed${live?" on":""}" d="${d}"/>`;
  }
  for(let l=0;l<LAYERS;l++)for(let n=0;n<PER_LAYER;n++){
    const q=l*PER_LAYER+n,state=q===now?"now":on(l,n)?"on":"";
    const fresh=animate&&q===done-1?" fresh":"";
    if(l<LAYERS-1)for(let m=0;m<PER_LAYER;m++){
      const weight=(3+rnd()*6).toFixed(1),live=on(l,n)&&on(l+1,m);
      const d=`M${x(l)} ${y(n)}L${x(l+1)} ${y(m)}`;
      if(live)lit.push(d);
      edges+=`<path class="edge${live?" on":""}${live&&animate&&(l+1)*PER_LAYER+m===done-1?" fresh":""}" d="${d}" pathLength="1"${live?` style="stroke-width:${weight}"`:""}/>`;
    }
    if(state==="now"&&!still)cells+=`<circle class="halo" cx="${x(l)}" cy="${y(n)}" r="${r}"/>`;
    cells+=`<circle class="cell ${state}${fresh}" cx="${x(l)}" cy="${y(n)}" r="${r}"/>`;
    if(!scores)text+=`<text class="num ${state}" x="${x(l)}" y="${y(n)}" style="font-size:${Math.round(r*.8)}px">${q+1}</text>`;
  }
  if(labels)for(let l=0;l<LAYERS;l++){
    const full=done>=(l+1)*PER_LAYER,here=Math.floor(now/PER_LAYER)===l&&now>=0;
    const base=H-foot+42;
    text+=`<text class="layer ${here?"now":full?"on":""}" data-l="${l}" x="${x(l)}" y="${base}">${esc(shortName(l))}</text>`;
    if(scores)text+=`<text class="score" x="${x(l)}" y="${base+38}">${scores[l]}/20</text>`;
    else if((l+1)*PER_LAYER%PER_MILESTONE===0)text+=`<path class="flag ${full?"on":""}" data-l="${l}" d="M0 0V-24H4L20 -17L4 -10V0Z"/>`;
  }
  let pulses="";
  if(!still&&screen!=="question")for(let i=0;i<Math.min(7,lit.length);i++){
    const d=lit[Math.floor(rnd()*lit.length)];
    pulses+=`<circle class="pulse" r="8"><animateMotion dur="${(1.6+rnd()*1.6).toFixed(2)}s" begin="${(-rnd()*2).toFixed(2)}s" repeatCount="indefinite" path="${d}"/></circle>`;
  }
  net.innerHTML=`<svg aria-hidden="true">${edges}${pulses}${cells}${text}</svg>`;
  net.querySelectorAll(".flag").forEach(f=>{
    const t=net.querySelector(`.layer[data-l="${f.dataset.l}"]`);
    f.setAttribute("transform",`translate(${x(+f.dataset.l)+t.getComputedTextLength()/2+12} ${t.getAttribute("y")})`);
  });
  net.setAttribute("aria-label",scores?"Byte’s brain, with the score for each ILM: "+ILM_NAMES.map((n,i)=>`${n} ${scores[i]} of 20`).join(", ")
    :`Byte’s brain: ${done} of ${TOTAL} neurons trained`);
}

/* ---------- Wires from the question card to the three outputs ---------- */
function drawWires(){
  const svg=work.querySelector(".wires");
  if(!svg)return;
  const card=work.querySelector(".sample"),box=work.querySelector(".options");
  [...box.children].forEach((o,i)=>{
    const ey=box.offsetTop+o.offsetTop+o.offsetHeight/2,ex=box.offsetLeft+4;
    const sx=card.offsetLeft+card.offsetWidth,sy=card.offsetTop+card.offsetHeight/2,m=(sx+ex)/2;
    const d=`M${sx} ${sy}C${m} ${sy} ${m} ${ey} ${ex} ${ey}`;
    svg.querySelectorAll(`[data-i="${i}"]`).forEach(p=>p.setAttribute("d",d));
  });
}

/* ---------- Sound ---------- */
function setSound(on){
  sound=on;
  $("soundBtn").textContent=`Sound: ${on?"On":"Off"}`;
  $("soundBtn").setAttribute("aria-pressed",on);
  const b=$("bgm");
  if(!on){b.pause();return;}
  b.volume=.16;
  const p=b.play();
  if(p)p.catch(()=>{if(sound)setSound(false);});
}

/* ---------- Screens ---------- */
function show(name,label,button,html){
  clearTimeout(readTimer);
  screen=name;
  stage.dataset.screen=name;
  $("ilmIndicator").textContent=label;
  copy.innerHTML=html||"";
  if(name!=="question"&&name!=="report")work.innerHTML="";
  nextBtn.hidden=!button;
  nextBtn.textContent=button||"";
  nextBtn.disabled=false;
}

function intro(){
  netState={done:0,now:-1};
  show("intro","","Start assessment",`<p class="sub">End of Skill assessment</p>
    <h1>Train the Model</h1>
    <p>Welcome back! Now that you have explored the world of Artificial Intelligence, it’s time for the final challenge.</p>
    <p>Meet Byte, a robot puppy with an untrained AI brain. Answer 18 questions to teach Byte 6 new skills.</p>
    <p>Read each question carefully, trust your knowledge, and give it your best.</p>
    <p class="sub">About 20 minutes</p>`);
  showPuppy("sleep",0);
  drawNet(false);
}

function shuffle(list,seed){
  const a=list.slice();
  let x=(seed>>>0)||123456789;
  for(let i=a.length-1;i>0;i--){x=(1664525*x+1013904223)>>>0;const j=x%(i+1);[a[i],a[j]]=[a[j],a[i]];}
  return a;
}

function start(){
  index=0;
  answers=Array(TOTAL).fill(null);
  order=QUESTIONS.map((q,i)=>shuffle(q.options.map((text,original)=>({text,original})),(i+1)*997+q.question.length));
  setSound(true);
  question();
}

function question(){
  const q=QUESTIONS[index],layer=Math.floor(index/PER_LAYER);
  show("question",`ILM ${layer+1}`,"Next");
  nextBtn.disabled=true;
  work.innerHTML=`<svg class="wires" aria-hidden="true">${[0,1,2].map(i=>`<path class="base" data-i="${i}"/>`).join("")}${[0,1,2].map(i=>`<path class="sig" data-i="${i}" pathLength="1"/>`).join("")}</svg>
    <div class="sample">
      <div class="where"><span>Question ${index+1} of ${TOTAL}</span><span>${esc(ILM_NAMES[layer])}</span></div>
      <div class="qtext" id="qtext" tabindex="-1">${esc(q.question)}</div>
    </div>
    <div class="options" role="radiogroup" aria-labelledby="qtext">${order[index].map(o=>
      `<button class="option" role="radio" aria-checked="false" disabled><span class="node" aria-hidden="true"></span><span class="text">${esc(o.text.replace(/^\s*[A-C]\)\s*/i,""))}</span></button>`).join("")}</div>`;
  work.querySelectorAll(".option").forEach((b,i)=>{b.onclick=()=>choose(i);});
  pet.innerHTML=`${byte("awake")}<div class="lesson"><small>Now training Byte to</small><strong>${SKILLS[layer].learn}</strong>
    <div class="steps" role="img" aria-label="Step ${index%PER_LAYER+1} of ${PER_LAYER}">${[0,1,2].map(i=>`<i class="${i<index%PER_LAYER?"on":i===index%PER_LAYER?"now":""}"></i>`).join("")}</div></div>`;
  netState={done:index,now:index};
  drawNet(index>0);
  drawWires();
  $("qtext").focus({preventScroll:true});
  // The signal travels while the student reads, then the options open.
  const time=q.question.length>LONG_QUESTION?READ_LONG:READ_SHORT;
  work.querySelectorAll(".sig").forEach(p=>p.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:time,easing:"linear"}));
  readTimer=setTimeout(()=>{
    work.querySelectorAll(".sig").forEach(p=>p.getAnimations().forEach(a=>a.cancel()));
    work.querySelector(".wires").classList.add("ready");
    work.querySelectorAll(".option").forEach(b=>{b.disabled=false;});
  },time);
}

function choose(i){
  const list=[...work.querySelectorAll(".option")];
  if(screen!=="question"||!list[i]||list[i].disabled)return;
  answers[index]=order[index][i].original;
  list.forEach((b,n)=>{b.classList.toggle("selected",n===i);b.setAttribute("aria-checked",n===i);});
  work.querySelectorAll(".sig").forEach((p,n)=>p.classList.toggle("chosen",n===i));
  nextBtn.disabled=false;
}

function milestone(n){
  const layers=n*PER_MILESTONE/PER_LAYER;
  show("milestone",`Milestone ${n} of 3`,"Continue",`<p class="sub">Milestone ${n} of 3</p>
    <h1>${n===3?"Fantastic!":"Well done!"}</h1>
    <p>You’ve completed ${n*PER_MILESTONE} questions.</p>
    <p>${n===3?"Byte’s brain is fully trained, with all 6 skills learned.":`Byte has learned to ${SKILLS[layers-2].learn} and ${SKILLS[layers-1].learn}.`}</p>`);
  showPuppy("happy",layers);
  netState={done:n*PER_MILESTONE,now:-1};
  drawNet(true);
}

function confirmScreen(){
  show("confirm","Final submission","Confirm submit",`<p class="sub">Assessment complete</p>
    <h1>Ready to submit?</h1>
    <p>You have answered all 18 questions. Once submitted, your answers are locked and cannot be changed.</p>
    <p>Byte is waiting to be tested! Your result summary will be displayed after submission.</p>`);
  showPuppy("awake",LAYERS);
  netState={done:TOTAL,now:-1};
  drawNet(false);
}

function score(){
  const level={},ilm=Array.from({length:LAYERS},()=>({p:0,c:0}));
  Object.keys(POINTS).forEach(k=>{level[k]={p:0,max:0};});
  let points=0,correct=0,max=0;
  QUESTIONS.forEach((q,i)=>{
    const v=POINTS[q.thinking],l=Math.floor(i/PER_LAYER);
    max+=v;
    level[q.thinking].max+=v;
    if(q.options[answers[i]]!==q.answer)return;
    points+=v;correct++;level[q.thinking].p+=v;ilm[l].p+=v;ilm[l].c++;
  });
  const pct=Math.round(points/max*1000)/10;
  return {level,ilm,points,correct,max,pct,reward:pct>=85?4:pct>=70?3:pct>=50?2:1};
}

/* ---------- Reward: an AI chip that powers up one layer per level ----------
   Level 1 below 50%, level 2 from 50%, level 3 from 70%, level 4 from 85% */
const REWARDS=["Starter Chip","Smart Chip","Power Chip","Genius Chip"];
function chip(level){
  const cols=[[88,132],[70,110,150],[70,110,150],[88,132]],x=i=>67+i*35.5;
  let pins="",wires="",dots="";
  for(let i=0;i<5;i++){
    const p=54+i*28,q=64+i*28;
    pins+=`M${q} 12V34M${q} 186V208M14 ${p}H36M204 ${p}H226`;
  }
  cols.forEach((col,i)=>col.forEach(y=>{
    const on=i<level;
    if(i<3)cols[i+1].forEach(z=>{const live=i+1<level;wires+=`<path d="M${x(i)} ${y}L${x(i+1)} ${z}" stroke="${live?"#ffb727":"#5a4fb5"}" stroke-width="${live?3.5:2}"/>`;});
    dots+=`<circle cx="${x(i)}" cy="${y}" r="11" fill="${on?"#ffb727":"#2a2070"}" stroke="${on?"#ffb727":"#8378d8"}" stroke-width="3"/>`;
  }));
  const spark=(a,b,k)=>`<path transform="translate(${a} ${b}) scale(${k})" d="M0-14Q2-2 14 0Q2 2 0 14Q-2 2-14 0Q-2-2 0-14Z" fill="#fff"/>`;
  return `<svg viewBox="0 0 240 220" aria-hidden="true"><path d="${pins}" stroke="${level===4?"#fff":"#2a2070"}" stroke-width="11" stroke-linecap="round"/>
    <rect x="34" y="30" width="172" height="160" rx="26" fill="#2a2070" stroke="#fff" stroke-width="${level*2}"/>${wires}${dots}${level===4?spark(216,22,1.5)+spark(20,202,1.1):""}</svg>`;
}

function bar(name,p,max){
  return `<div class="bar"><span>${esc(name)}</span><i><b style="width:${p/max*100}%"></b></i><em>${p}/${max}</em></div>`;
}

function report(){
  const s=score();
  setSound(false);
  show("report","Result report","End",`<h1>Byte scored ${s.pct.toFixed(1)}%</h1>
    <p>You trained Byte in 6 skills. Here is the score for each ILM.</p>`);
  pet.innerHTML=byte("happy",true);
  work.innerHTML=`<div class="award">${chip(s.reward)}<div><strong>${REWARDS[s.reward-1]}</strong><span>AI chip level ${s.reward} of 4</span></div></div>
    <div class="figures"><div><strong>${s.points}/${s.max}</strong><span>Rank points</span></div></div>
    <div class="levels"><h2>Results by thinking level</h2>${Object.entries(s.level).map(([k,v])=>bar(k,v.p,v.max)).join("")}</div>`;
  netState={done:TOTAL,now:-1,scores:s.ilm.map(v=>v.p)};
  drawNet(false);
}

function end(){
  show("end","","",`<h1>Thank you!</h1><p>You have completed the End of Skill assessment. Byte learned a lot from you.</p>`);
  showPuppy("happy",LAYERS);
  netState={done:TOTAL,now:-1};
  drawNet(false);
  $("helpBtn").disabled=true;
  $("soundBtn").disabled=true;
}

function next(){
  if(nextBtn.disabled||nextBtn.hidden)return;
  if(screen==="intro")start();
  else if(screen==="question"){
    index++;
    if(index%PER_MILESTONE===0)milestone(index/PER_MILESTONE);else question();
  }
  else if(screen==="milestone"){if(index>=TOTAL)confirmScreen();else question();}
  else if(screen==="confirm")report();
  else if(screen==="report")end();
}

/* ---------- Controls ---------- */
function help(open){
  $("overlay").hidden=!open;
  (open?$("closeDialog"):$("helpBtn")).focus();
}
nextBtn.onclick=next;
$("helpBtn").onclick=()=>help(true);
$("closeDialog").onclick=()=>help(false);
$("soundBtn").onclick=()=>setSound(!sound);
addEventListener("keydown",e=>{
  if(!$("overlay").hidden){
    if(e.key==="Escape")help(false);
    if(e.key==="Tab")e.preventDefault();
    return;
  }
  const pick={1:0,2:1,3:2}[e.key];
  if(pick!==undefined&&!e.ctrlKey&&!e.metaKey&&!e.altKey)choose(pick);
  else if(e.key==="Enter"&&!e.repeat&&!(e.target.closest&&e.target.closest("button"))){e.preventDefault();next();}
});
addEventListener("resize",fit);
fit();
intro();
// Redraw once the fonts are in: label widths place the milestone flags.
if(document.fonts)document.fonts.ready.then(()=>{drawNet(false);drawWires();});
