(()=>{
const VERSION='0.8.9';
const badge=document.createElement('div');badge.id='offline-status';badge.setAttribute('role','status');document.body.append(badge);
const button=document.createElement('button');button.textContent='最新版に更新';document.querySelector('header').append(button);
const show=t=>badge.textContent=t;
if(!('serviceWorker' in navigator)){show('この環境ではオフライン準備ができません');button.disabled=true;return;}
let registration,busy=false,changed=false,reloading=false;
function status(){navigator.serviceWorker.controller?.postMessage({type:'STATUS'});}
function switchVersion(){if(reloading)return;reloading=true;show('最新版に切り替え中…');location.reload();}
navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type!=='READY')return;if(e.data.version===VERSION){show(navigator.onLine?'オフライン利用準備完了・'+VERSION:'オフライン学習中・'+VERSION);return;}changed=true;if(window.questCanReload?.())switchVersion();else show('更新準備完了。学習を保存してホームに戻ってから更新できます。');});
navigator.serviceWorker.addEventListener('controllerchange',status);
function observe(worker){if(!worker)return;show('最新版に更新中…');worker.addEventListener('statechange',()=>{if(worker.state==='activated')status();else if(worker.state==='redundant')show('更新できませんでした。現在の版で学習できます。');});}
async function check(manual=false){if(busy)return;if(changed){if(window.questCanReload?.())switchVersion();else show('学習を保存してホームに戻ってから更新してください。');return;}if(!navigator.onLine){show('オフライン学習中・'+VERSION);return;}busy=true;button.disabled=true;try{registration=registration||await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});registration.addEventListener('updatefound',()=>observe(registration.installing));observe(registration.installing);show('最新版を確認中…');await registration.update();if(registration.waiting)registration.waiting.postMessage({type:'SKIP_WAITING'});status();}catch(e){show('更新確認できません。現在の版で学習できます。');status();}finally{busy=false;button.disabled=false;}}
button.onclick=()=>check(true);window.addEventListener('online',()=>check());window.addEventListener('offline',()=>show('オフライン学習中・'+VERSION));document.querySelector('#home').addEventListener('click',()=>{if(changed&&window.questCanReload?.())switchVersion();});
status();check();
})();
