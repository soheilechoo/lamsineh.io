'use strict';

const $ = (s, root=document) => root.querySelector(s);
const screen = $('#screen');
const CATEGORIES = [
  {id:'fa_letters',prefix:'kaudio_',fa:'حروف الفبای فارسی',en:'Persian letters'},
  {id:'fa_words',prefix:'audio_',fa:'کلمات فارسی',en:'Persian words'},
  {id:'fa_numbers',prefix:'qaudio_',fa:'اعداد فارسی',en:'Persian numbers'},
  {id:'fa_shapes',prefix:'waudio_',fa:'اشکال فارسی',en:'Persian shapes'},
  {id:'en_letters',prefix:'eaudio_',fa:'حروف الفبای انگلیسی',en:'English letters'},
  {id:'en_words',prefix:'saudio_',fa:'کلمات انگلیسی',en:'English words'},
  {id:'en_numbers',prefix:'daudio_',fa:'اعداد انگلیسی',en:'English numbers'},
  {id:'en_shapes',prefix:'faudio_',fa:'اشکال انگلیسی',en:'English shapes'}
];
const COLOR_SETS = {
  bg:[['#fff9ef','کِرِم','Cream'],['#f3f8ff','آبی یخی','Ice Blue'],['#f2faf3','نعنایی','Mint'],['#f8f4fc','یاسی','Lavender'],['#fff6f0','هلویی','Peach'],['#171923','ذغالی','Charcoal'],['#202b38','خاکستری','Slate'],['#fff0f5','صورتی روشن','Pale Pink'],['#f1f5f9','خاکستری روشن','Light Gray'],['#e8f5e9','سبز ملایم','Soft Green'],['#fffde7','استخوانی','Ivory'],['#ede7f6','بنفش روشن','Lilac']],
  fg:[['#33251a','قهوه‌ای تیره','Dark Brown'],['#152638','سرمه‌ای','Navy'],['#183323','سبز تیره','Dark Green'],['#2d2038','بنفش تیره','Deep Purple'],['#3a241a','قهوه‌ای','Brown'],['#ffffff','سفید','White'],['#101010','مشکی','Black'],['#003049','آبی نفتی','Deep Blue']],
  btn:[['#b86b00','نارنجی','Orange'],['#1769aa','آبی','Blue'],['#287a4b','سبز','Green'],['#7046a5','بنفش','Purple'],['#d45b22','نارنجی سوخته','Burnt Orange'],['#455a64','آبی خاکستری','Blue Gray'],['#ad1457','سرخابی','Magenta'],['#00695c','سبزآبی','Teal'],['#283593','نیلی','Indigo'],['#5d4037','قهوه‌ای','Brown']]
};
const DEFAULTS = {language:'fa',backgroundColor:'#fff9ef',textColor:'#33251a',buttonColor:'#b86b00',teamOneName:'تیم اول',teamTwoName:'تیم دوم',stageCount:29,vibration:true};
const blankGame = () => ({stage:1,scoreOne:0,scoreTwo:0,running:false,finished:false,waitingForCard:false,paused:false,status:'',mode:'COMPETITIVE',category:'fa_words',maxStages:29,startedAt:0});
function load(key, fallback){try{const x=localStorage.getItem(key);return x?JSON.parse(x):fallback}catch{return fallback}}
const saved=load('lamsineh_web_state',{});
let settings={...DEFAULTS,...(saved.settings||{})};
let game={...blankGame(),...(saved.game||{})};
let page=saved.page||'home';
let gameHistory=load('lamsineh_web_history',[]);
let nfcAbort=null, nfcReader=null, currentAudio=null, audioUnlocked=false;

function persist(){localStorage.setItem('lamsineh_web_state',JSON.stringify({settings,game,page}));localStorage.setItem('lamsineh_web_history',JSON.stringify(gameHistory));}
function isEn(){return settings.language==='en'}
function t(fa,en){return isEn()?en:fa}
function category(){return CATEGORIES.find(c=>c.id===game.category)||CATEGORIES[1]}
function setTheme(){document.documentElement.style.setProperty('--bg',settings.backgroundColor);document.documentElement.style.setProperty('--fg',settings.textColor);document.documentElement.style.setProperty('--btn',settings.buttonColor);document.documentElement.style.setProperty('--btn-text',contrast(settings.buttonColor));document.querySelector('meta[name="theme-color"]').content=settings.backgroundColor}
function contrast(hex){const h=hex.replace('#','');const n=parseInt(h,16);const r=(n>>16)&255,g=(n>>8)&255,b=n&255;return (0.299*r+0.587*g+0.114*b)>150?'#171717':'#ffffff'}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function setPage(p){page=p;persist();render()}
function btn(label,action,cls='btn'){return `<button class="${cls}" type="button" data-action="${action}">${label}</button>`}
function title(text){return `<h2 class="heading">${text}</h2>`}
function render(){
  setTheme();
  $('#backButton').hidden=page==='home';
  const content={home:homePage,modes:modesPage,game:gamePage,result:resultPage,settings:settingsPage,history:historyPage}[page]||homePage;
  screen.innerHTML=content();
  screen.focus({preventScroll:true});
  persist();
}
function homePage(){
 return `<div class="page"><div class="hero"><img class="hero-logo" src="assets/images/lamisene-logo.png" alt=""><h1>لمسینه | Lamsineh</h1><p>${t('بازی آموزشی بریل و NFC','Accessible NFC & Braille learning game')}</p></div>
 ${CATEGORIES.map(c=>btn(t(c.fa,c.en),`category:${c.id}`)).join('')}
 <div class="btn-row">${btn(t('تنظیمات','Settings'),'settings','small-btn')}${btn(t('تاریخچه','History'),'history','small-btn')}</div>
 ${btn(t('ارتباط با ما','Contact us'),'contact')}</div>`;
}
function modesPage(){return `<div class="page">${title(esc(t(category().fa,category().en)))}${btn(t('رقابتی · دو تیم','Competitive · Two teams'),'mode:COMPETITIVE')}${btn(t('تعاملی · بدون امتیاز','Interactive · No scores'),'mode:INTERACTIVE')}${btn(t('بازگشت','Back'),'back','btn secondary')}</div>`}
function gamePage(){
 const active=game.running&&!game.finished;
 const status=game.status||t('برای شروع بازی دکمه شروع را بزنید','Press Start to begin');
 const nfcText=window.isSecureContext?(('NDEFReader' in window)?t('NFC مرورگر آماده است؛ پس از شروع بازی کارت را نزدیک گوشی بگیرید.','Browser NFC is available. Start the game, then tap a card.') :t('این مرورگر NFC وب را پشتیبانی نمی‌کند. در iPhone از تگ‌های پیونددار استفاده کنید.','Web NFC is not available in this browser. On iPhone, use URL-programmed NFC tags.')):t('برای دسترسی به NFC باید سایت با HTTPS باز شود.','NFC access requires HTTPS.');
 return `<div class="page">${title('لمسینه | Lamsineh')}<div class="game-stage">${t(`مرحله ${game.stage} از ${game.maxStages}`,`Stage ${game.stage} of ${game.maxStages}`)}</div>
 <div class="notice">${esc(active?(game.waitingForCard?t('آماده اسکن کارت NFC','Ready to scan NFC card'):t('در حال پخش صدا / انتظار','Playing audio / waiting')):t('بازی شروع نشده است','Game is not running'))}</div>
 ${game.mode==='COMPETITIVE'?`<div class="score-grid"><div class="score">${esc(isEn()&&settings.teamOneName==='تیم اول'?'Team 1':settings.teamOneName)}<strong>${game.scoreOne}</strong></div><div class="score">${esc(isEn()&&settings.teamTwoName==='تیم دوم'?'Team 2':settings.teamTwoName)}<strong>${game.scoreTwo}</strong></div></div>`:''}
 <div class="panel status" id="gameStatus" role="status">${esc(isEn()?englishStatus(status):status)}</div>
 <div class="notice ${('waitingForCard' in game&&game.waitingForCard)?'good':'warning'}">${esc(nfcText)}<br><span class="muted">${t('هنگام پخش صدا، اسکن کارت پذیرفته نمی‌شود.','Card scans are accepted only after the stage audio finishes.')}</span></div>
 ${btn(t('شروع / شروع مجدد','Start / Restart'),'start')}
 <div class="btn-row">${btn(t('تکرار صدا','Repeat audio'),'repeat','small-btn')}${btn(game.paused?t('ادامه','Resume'):t('توقف موقت','Pause'),'pause','small-btn')}</div>
 ${game.mode==='COMPETITIVE'?btn(t('پایان بازی','Finish game'),'finish'):''}
 ${btn(t('توقف بازی','Stop game'),'stop','btn secondary')}${btn(t('بازگشت','Back'),'back','btn secondary')}${btn(t('صفحه اصلی','Home'),'home','btn secondary')}
 ${!('NDEFReader' in window)?`<div class="panel"><div class="field"><label for="manualCard">${t('ورود دستی شماره کارت (برای آزمایش یا مرورگرهای بدون NFC)','Enter card number (testing / browsers without NFC)')}</label><input id="manualCard" inputmode="numeric" autocomplete="off" placeholder="1"><button class="small-btn" data-action="manualScan" type="button">${t('ثبت کارت','Submit card')}</button></div><p class="muted">${t('این گزینه جایگزین خواندن NFC نیست؛ برای آزمایش منطق بازی است.','This is a testing fallback, not an NFC scan.')}</p></div>`:''}
 </div>`;
}
function resultPage(){let summary='';if(game.mode==='COMPETITIVE'){const a=esc(settings.teamOneName),b=esc(settings.teamTwoName);const winner=game.scoreOne>game.scoreTwo?a+(isEn()?' wins':' برنده شد'):game.scoreTwo>game.scoreOne?b+(isEn()?' wins':' برنده شد'):t('مساوی','Draw');summary=`<div class="score-grid"><div class="score">${a}<strong>${game.scoreOne}</strong></div><div class="score">${b}<strong>${game.scoreTwo}</strong></div></div><div class="winner">${winner}</div>`}else summary=`<div class="winner">${t('جلسه آموزشی به پایان رسید','Learning session completed')}</div>`;return `<div class="page result">${title(t('نتیجه بازی','Game result'))}${summary}${btn(t('صفحه اصلی','Home'),'home')}</div>`}
function settingsPage(){
 const colorGroup=(key,label)=>`<div class="field"><label>${label}</label><div class="color-grid">${COLOR_SETS[key].map(([color,fa,en])=>`<button type="button" class="color-option ${settings[key==='bg'?'backgroundColor':key==='fg'?'textColor':'buttonColor']===color?'selected':''}" style="background:${color};color:${contrast(color)}" data-action="color:${key}:${color}">${t(fa,en)}</button>`).join('')}</div></div>`;
 return `<div class="page">${title(t('تنظیمات','Settings'))}<div class="field"><label>${t('زبان','Language')}</label><div class="btn-row">${btn('فارسی','lang:fa',`small-btn ${settings.language==='fa'?'selected':''}`)}${btn('English','lang:en',`small-btn ${settings.language==='en'?'selected':''}`)}</div></div>
 ${colorGroup('bg',t('رنگ پس‌زمینه','Background color'))}${colorGroup('fg',t('رنگ نوشته','Text color'))}${colorGroup('btn',t('رنگ دکمه','Button color'))}
 <div class="field"><label for="team1">${t('نام تیم اول','Team one name')}</label><input id="team1" value="${esc(settings.teamOneName)}"></div>
 <div class="field"><label for="team2">${t('نام تیم دوم','Team two name')}</label><input id="team2" value="${esc(settings.teamTwoName)}"></div>
 <div class="field"><label for="stages">${t('تعداد مراحل (۱ تا ۴۹)','Stages (1-49)')}</label><input id="stages" type="number" min="1" max="49" value="${settings.stageCount}"></div>
 <label class="btn-row" style="align-items:center"><input id="vibration" type="checkbox" ${settings.vibration?'checked':''}>${t('فعال بودن لرزش','Vibration')}</label>
 ${btn(t('ذخیره تنظیمات','Save settings'),'saveSettings')}${btn(t('بازگشت به صفحه اصلی','Back to home'),'home','btn secondary')}</div>`;
}
function historyPage(){return `<div class="page">${title(t('تاریخچه بازی‌ها','Game history'))}${gameHistory.length?gameHistory.slice().reverse().map(h=>`<div class="history-item"><strong>${esc((CATEGORIES.find(c=>c.id===h.category)?.[isEn()?'en':'fa'])||h.category)} · ${h.mode==='COMPETITIVE'?t('رقابتی','Competitive'):t('تعاملی','Interactive')}</strong><br>${h.mode==='COMPETITIVE'?`${esc(h.teamOneName)}: ${h.scoreOne} | ${esc(h.teamTwoName)}: ${h.scoreTwo}<br>`:''}${t('مراحل','Stages')}: ${h.stage}<br>${t('شروع','Started')}: ${new Date(h.startedAt).toLocaleString(isEn()?'en':'fa-IR')}<br>${t('پایان','Finished')}: ${new Date(h.endedAt).toLocaleString(isEn()?'en':'fa-IR')}<br>${t('نحوه پایان','End reason')}: ${esc(h.reason)}</div>`).join(''):`<p class="subheading">${t('هنوز بازی‌ای ثبت نشده است','No games recorded yet')}</p>`}${btn(t('پاک کردن تاریخچه','Clear history'),'clearHistory','btn secondary')}${btn(t('بازگشت','Back'),'back','btn secondary')}</div>`}
function englishStatus(s){if(s.includes('در حال پخش'))return 'Playing the stage audio';if(s.includes('پخش تمام شد'))return 'Audio finished. Scan the matching NFC card.';if(s.includes('دوباره اسکن'))return 'Please scan the card again.';if(s.includes('پاسخ صحیح'))return 'Correct answer!';if(s.includes('نامعتبر'))return 'Invalid card or card from another stage.';if(s.includes('بازی متوقف'))return 'Game stopped';return s}
function setStatus(s){game.status=s;const el=$('#gameStatus');if(el)el.textContent=isEn()?englishStatus(s):s;persist()}
function audioPath(name){return `assets/audio/${name}.mp3`}
function stopAudio(){if(currentAudio){try{currentAudio.pause();currentAudio.currentTime=0}catch{}currentAudio=null}}
async function playSound(name){stopAudio();const a=new Audio(audioPath(name));a.preload='auto';currentAudio=a;try{await a.play();return await new Promise(resolve=>{a.onended=()=>resolve(true);a.onerror=()=>resolve(false)})}catch{return false}}
function playError(){try{const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;const ctx=new Ctx(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='square';osc.frequency.value=180;gain.gain.value=.06;osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.5);osc.onended=()=>ctx.close()}catch{}}
function vibrate(ms){if(settings.vibration&&navigator.vibrate)navigator.vibrate(ms)}
function speak(text){return new Promise(resolve=>{if(!('speechSynthesis'in window)){resolve();return}try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=isEn()?'en-US':'fa-IR';u.rate=1;speechSynthesis.onvoiceschanged=null;u.onend=resolve;u.onerror=resolve;speechSynthesis.speak(u);setTimeout(resolve,5000)}catch{resolve()}})}
function startNfcScan(){
 if(!('NDEFReader'in window)||nfcAbort)return;
 try{nfcReader=new NDEFReader();nfcAbort=new AbortController();nfcReader.addEventListener('reading',e=>{let value=null;for(const rec of e.message.records){if(rec.recordType==='text'){const bytes=new Uint8Array(rec.data);if(bytes.length){const langLen=bytes[0]&0x3f;value=new TextDecoder((bytes[0]&0x80)?'utf-16':'utf-8').decode(bytes.slice(1+langLen)).trim();break}}else if(rec.recordType==='url'||rec.recordType==='absolute-url'){const bytes=new Uint8Array(rec.data);const prefixes=['','http://www.','https://www.','http://','https://','tel:','mailto:'];let s=bytes.length?((prefixes[bytes[0]]||'')+new TextDecoder().decode(bytes.slice(1))):'';try{const u=new URL(s);value=u.searchParams.get('card')||u.searchParams.get('n')||s}catch{value=s}break}}if(value!==null)handleCard(value,'nfc')},{signal:nfcAbort.signal});nfcReader.addEventListener('readingerror',()=>setStatus(t('خواندن کارت ناموفق بود؛ دوباره تلاش کنید','Could not read the card. Try again.')),{signal:nfcAbort.signal});nfcReader.scan({signal:nfcAbort.signal}).then(()=>{setStatus(t('NFC فعال است؛ پس از پایان صدا کارت را نزدیک گوشی بگیرید','NFC is active. Tap a card after the audio ends.'))}).catch(err=>{nfcAbort=null;setStatus(err&&err.name==='NotAllowedError'?t('دسترسی NFC داده نشد؛ اجازه مرورگر را بررسی کنید','NFC permission was not granted. Check browser permissions.'):t('NFC در این مرورگر در دسترس نیست','NFC is unavailable in this browser.'))})}catch{nfcAbort=null;setStatus(t('راه‌اندازی NFC ممکن نشد','Could not start NFC'))}
}
function stopNfcScan(){if(nfcAbort){try{nfcAbort.abort()}catch{}nfcAbort=null}nfcReader=null}
function startGame(){stopAudio();game={...game,...blankGame(),category:game.category,mode:game.mode,maxStages:settings.stageCount,running:true,startedAt:Date.now(),status:t('در حال پخش سؤال مرحله ۱','Playing stage 1 audio')};audioUnlocked=true;startNfcScan();persist();render();playQuestion()}
async function playQuestion(){if(!game.running||game.paused||game.finished)return;game.waitingForCard=false;setStatus(t(`در حال پخش سؤال مرحله ${game.stage}`,`Playing stage ${game.stage}`));const ok=await playSound(category().prefix+game.stage);if(!game.running||game.paused||game.finished)return;game.waitingForCard=true;setStatus(ok?t('پخش تمام شد؛ کارت را اسکن کنید','Audio finished; scan the card'):t('پخش صدا انجام نشد؛ می‌توانید کارت را اسکن کنید','Audio could not play; you may still scan the card'));persist();}
async function handleCard(raw,source='manual'){
 if(!game.running||game.finished||game.paused||!game.waitingForCard)return;
 const text=String(raw??'').trim();const normalized=text.replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
 if(!/^[0-9]+$/.test(normalized)||Number(normalized)<=0){wrongCard();return}
 const n=Number(normalized);if(n===100){finishGame('card_100');return}
 const one=2*game.stage-1,two=2*game.stage;
 if(n!==one&&n!==two){wrongCard();return}
 game.waitingForCard=false;if(game.mode==='COMPETITIVE'){if(n===one)game.scoreOne++;else game.scoreTwo++}persist();vibrate(55);await playSound('correct');
 if(game.mode==='COMPETITIVE'){const team=n===one?settings.teamOneName:settings.teamTwoName;await speak(isEn()?`${team} won this stage`:`${team} برنده این مرحله شد`)}
 if(!game.running||game.finished||game.paused)return;
 if(game.stage>=game.maxStages){finishGame('completed');return}
 game.stage++;persist();render();playQuestion();
}
function wrongCard(){game.waitingForCard=false;setStatus(t('کارت نامعتبر یا مربوط به مرحله دیگری است','Invalid card or card from another stage.'));vibrate(130);playError();setTimeout(()=>{if(game.running&&!game.finished&&!game.paused){game.waitingForCard=true;setStatus(t('کارت را دوباره اسکن کنید','Please scan the card again.'));persist()}},450)}
function finishGame(reason='manual'){
 stopAudio();stopNfcScan();if(game.finished)return;game.running=false;game.finished=true;game.waitingForCard=false;game.paused=false;game.status=t('بازی پایان یافت','Game finished');
 const endedAt=Date.now();gameHistory.push({playedAt:endedAt,category:game.category,mode:game.mode,stage:game.stage,teamOneName:settings.teamOneName,teamTwoName:settings.teamTwoName,scoreOne:game.scoreOne,scoreTwo:game.scoreTwo,startedAt:game.startedAt,endedAt,reason});persist();
 if(game.mode==='COMPETITIVE'){const english=game.category.startsWith('en_');const end=game.scoreOne>game.scoreTwo?(english?'700':'600'):game.scoreTwo>game.scoreOne?(english?'701':'601'):(english?'702':'602');playSound(end)}
 setPage('result');
}
function pauseGame(){if(!game.running||game.finished)return;if(!game.paused){game.paused=true;game.waitingForCard=false;stopAudio();stopNfcScan();setStatus(t('بازی متوقف شد','Game paused'))}else{game.paused=false;startNfcScan();playQuestion()}persist();render()}
function stopGame(){stopAudio();stopNfcScan();game.running=false;game.waitingForCard=false;game.paused=false;game.status=t('بازی متوقف شد','Game stopped');persist();render()}
function goBack(){if(page==='game'&&game.running)stopGame();setPage(page==='modes'?'home':page==='game'?'modes':'home')}

screen.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const action=b.dataset.action;
 if(action.startsWith('category:')){game.category=action.split(':')[1];setPage('modes')}
 else if(action.startsWith('mode:')){game.mode=action.split(':')[1];setPage('game')}
 else if(action==='start')startGame();else if(action==='repeat'){if(game.running&&!game.finished){stopAudio();playQuestion()}}
 else if(action==='pause')pauseGame();else if(action==='stop')stopGame();else if(action==='finish')finishGame('manual');else if(action==='back')goBack();else if(action==='home'){if(game.running)stopGame();setPage('home')}
 else if(action==='settings'||action==='history')setPage(action);else if(action==='contact')window.open('https://t.me/soheilecho','_blank','noopener');
 else if(action.startsWith('lang:')){settings.language=action.split(':')[1];persist();render()}
 else if(action.startsWith('color:')){const [,key,color]=action.split(':');settings[key==='bg'?'backgroundColor':key==='fg'?'textColor':'buttonColor']=color;persist();render()}
 else if(action==='saveSettings'){settings.teamOneName=$('#team1').value.trim()||'تیم اول';settings.teamTwoName=$('#team2').value.trim()||'تیم دوم';settings.stageCount=Math.max(1,Math.min(49,Number($('#stages').value)||29));settings.vibration=$('#vibration').checked;game.maxStages=settings.stageCount;persist();setPage('home')}
 else if(action==='clearHistory'){gameHistory=[];persist();render()}
 else if(action==='manualScan'){const input=$('#manualCard');handleCard(input.value,'manual')}
});
$('#backButton').addEventListener('click',goBack);$('#homeButton').addEventListener('click',()=>{if(game.running)stopGame();setPage('home')});
window.addEventListener('pageshow',()=>{const u=new URL(location.href);const card=u.searchParams.get('card')||u.searchParams.get('n');if(card!==null){window.history.replaceState(null,'',location.pathname+location.hash);if(page!=='game'&&game.running)page='game';render();if(game.running&&game.waitingForCard)handleCard(card,'ios-url-tag');else setStatus(t('کارت دریافت شد؛ ابتدا بازی را شروع کنید','Card link received. Start the game first.'))}});
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./service-worker.js').catch(()=>{});
render();
