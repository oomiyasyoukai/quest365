(()=>{
const VERSION='0.8.8';
const badge=document.createElement('div');badge.id='offline-status';badge.setAttribute('role','status');document.body.append(badge);
const button=document.createElement('button');button.textContent='最新版に更新';document.querySelector('header').append(button);
const show=text=>badge.textContent=text;
if(!('serviceWorker' in navigator)){show('この環境ではオフライン準備ができません');button.disabled=true;return}
let registration,busy=false,changed=false;
function status(){const worker=navigator.serviceWorker.controller;if(worker)worker.postMessage({type:'STATUS'});}
navigator.serviceWorker.addEventListener('message',event=>{if(event.data?.type==='READY'){if(event.data.version===VERSION)show('オフライン利用準備完了・0.8.8');else{changed=true;show('更新取得完了。「最新版に更新」で切り替えます');}}});
navigator.serviceWorker.addEventListener('controllerchange',()=>status());
function observe(worker){if(!worker)return;show('更新ファイルを取得中…');worker.addEventListener('statechange',()=>{if(worker.state==='activated')status();else if(worker.state==='redundant')show('更新失敗。通信を確認して再試行してください');});}
async function check(manual=false){if(busy)return;busy=true;button.disabled=true;
try{if(changed&&manual){if(confirm('保存済みの学習記録を維持して新版へ切り替えます。画面を再読み込みしてよいですか？'))location.reload();return;}
show('最新版を確認中…');await registration.update();
const worker=registration.installing||registration.waiting;
if(worker){observe(worker);if(registration.waiting)worker.postMessage({type:'SKIP_WAITING'});}else status();
}catch(e){show('更新確認失敗：'+e.message+'。保存済み教材は引き続き利用できます');}
finally{busy=false;button.disabled=false;}}
button.onclick=()=>check(true);
show('オフライン準備を確認中…');
navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{registration=reg;reg.addEventListener('updatefound',()=>observe(reg.installing));observe(reg.installing);status();return check();}).catch(e=>show('更新準備失敗：'+e.message));
})();
