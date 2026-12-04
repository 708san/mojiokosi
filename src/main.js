import './style.css';
import {SAMPLE_RATE,MAX_DECODE_SECONDS,segments,stamp,linesAsText,safeName} from './core.js';
const $ = id => document.getElementById(id);
$('app').innerHTML = `
<header><div class="brand">◉ MOJIOKOSI <span>Preview 0.1</span></div><h1>音声を、手元で文字に。</h1><p>M2 Mac向け。音声認識はブラウザ内で実行し、音声をサーバーへアップロードしません。</p></header>
<main>
<section class="panel"><h2>1. ファイルを選択</h2><label class="drop" for="files"><strong>音声ファイルを選択</strong><small>MP3 / WAV / M4Aなど・複数選択可</small><input id="files" type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac" multiple></label><p id="fileInfo" class="muted">未選択</p><p class="hint">ZIPは解凍してから複数のMP3を選択してください。長時間MP4は事前に5〜10分単位の音声へ分割してください。45分超の単一ファイルは未対応です。</p></section>
<section class="panel"><h2>2. 認識設定</h2><div class="settings"><label>モデル<select id="model"><option value="tiny">tiny · 軽い</option><option value="base" selected>base · 標準</option><option value="small">small · 精度重視</option></select></label><label>計算<select id="device"><option value="webgpu">WebGPU · GPU</option><option value="wasm">WebAssembly · CPU</option></select></label></div><p id="capability" class="muted">GPU確認中…</p><p class="hint">初回はHugging Faceからモデルをダウンロードします。認識言語は日本語固定。ブラウザ・機種ごとに動作可否が異なります。</p><div class="actions"><button id="start">文字起こし開始</button><button id="stop" class="secondary" disabled>中止</button></div><div class="progress"><div id="bar"></div></div><p id="status" class="muted" aria-live="polite">準備完了</p></section>
<section class="panel"><div class="resultHeader"><h2>3. 結果</h2><div class="actions"><button class="secondary" id="copy">コピー</button><button class="secondary" id="save">TXT保存</button></div></div><textarea id="output" rows="17" spellcheck="false" placeholder="ここに時刻付きの文字起こし結果が表示されます。"></textarea><p class="hint">時刻は区間の開始時刻です。Whisperはフィラーや繰り返しを省略することがあり、逐語性と境界の欠落は保証しません。重要箇所は原音と照合してください。</p></section>
</main><footer>初回モデル取得時のみ外部サイトと通信します。文字起こし本文は自動的には保存しません。必要に応じてTXT保存してください。</footer>`;
let worker=null,running=false,runId=0;
const waiting=new Map();
let results=[];
const status=s=>$('status').textContent=s;
const progress=n=>$('bar').style.width=Math.max(0,Math.min(100,n))+'%';
function startWorker(){
 worker=new Worker(new URL('./transcribe.worker.js',import.meta.url),{type:'module'});
 worker.onmessage=({data})=>{
  if(data.kind==='status')status(data.message);
  if(data.kind==='download')status('モデル取得: '+(data.file??'')+' '+Math.round(data.progress)+'%');
  if(['ready','result','error'].includes(data.kind)){
   const key=data.kind==='ready'||(data.kind==='error'&&data.id==null)?'load':data.id;
   const waiter=waiting.get(key);
   if(waiter){waiting.delete(key);data.kind==='error'?waiter.reject(new Error(data.message)):waiter.resolve(data);}
   else if(data.kind==='error')status('エラー: '+data.message);
  }
 };
 worker.onerror=e=>{
  for(const p of waiting.values())p.reject(new Error(e.message||'Worker error'));
  waiting.clear();status('Workerが停止しました');
 };
}
function request(kind,payload,key,transfer=[]){
 return new Promise((resolve,reject)=>{
  waiting.set(key,{resolve,reject});
  worker.postMessage({kind,...payload},transfer);
 });
}
function cancel(){
 runId++;worker?.terminate();worker=null;
 for(const p of waiting.values())p.reject(new Error('中止'));
 waiting.clear();running=false;
 $('start').disabled=false;$('stop').disabled=true;
}
async function decode(file){
 const ctx=new (window.AudioContext||window.webkitAudioContext)({sampleRate:SAMPLE_RATE});
 try{
  // Whole-file decoding is memory-intensive; process files sequentially.
  const decoded=await ctx.decodeAudioData(await file.arrayBuffer());
  if(decoded.duration>MAX_DECODE_SECONDS)throw new Error('45分超のファイルは先に分割してください');
  const samples=new Float32Array(decoded.length);
  for(let c=0;c<decoded.numberOfChannels;c++){
   const channel=decoded.getChannelData(c);
   for(let i=0;i<samples.length;i++)samples[i]+=channel[i]/decoded.numberOfChannels;
  }
  return {samples,rate:decoded.sampleRate};
 }finally{await ctx.close();}
}
$('files').addEventListener('change',()=>{
 $('fileInfo').textContent=[...$('files').files].map(f=>f.name+' ('+(f.size/1048576).toFixed(1)+' MB)').join('、')||'未選択';
});
(async()=>{try{
 const supported=!!navigator.gpu&&!!(await navigator.gpu.requestAdapter());
 $('capability').textContent=supported?'WebGPUアダプターを検出しました':'WebGPUなし。CPU方式を選択しました';
 if(!supported)$('device').value='wasm';
}catch{$('device').value='wasm';$('capability').textContent='GPUの確認に失敗。CPU方式を選択しました';}})();
$('stop').onclick=()=>{cancel();status('中止しました。処理済みの結果は画面に残しています');};
$('start').onclick=async()=>{
 const files=[...$('files').files].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
 if(!files.length){status('先に音声ファイルを選択してください');return;}
 if(running)return;
 const session=++runId;running=true;$('start').disabled=true;$('stop').disabled=false;
 try{
  startWorker();
  await request('load',{model:$('model').value,device:$('device').value},'load');
  results=[];$('output').value='';progress(0);
  for(let fi=0;fi<files.length;fi++){
   if(session!==runId)throw new Error('中止');
   status('音声デコード: '+files[fi].name);
   let {samples,rate}=await decode(files[fi]);
   if(rate!==SAMPLE_RATE)throw new Error('16kHzへの変換に失敗: '+rate);
   const parts=segments(samples.length);
   const record={file:files[fi].name,lines:[]};
   results.push(record);
   for(let ci=0;ci<parts.length;ci++){
    if(session!==runId)throw new Error('中止');
    const p=parts[ci],chunk=samples.slice(p.start,p.end),id=session+':'+fi+':'+ci;
    status((fi+1)+'/'+files.length+' ファイル、'+(ci+1)+'/'+parts.length+' 区間 ('+stamp(p.at)+')');
    const response=await request('transcribe',{id,samples:chunk.buffer},id,[chunk.buffer]);
    record.lines.push({at:p.at,text:response.text});
    $('output').value=results.map(r=>'# '+r.file+'\n'+linesAsText(r.lines)).join('\n\n');
    progress(100*(fi+(ci+1)/parts.length)/files.length);
   }
   samples=null;
  }
  status('完了。必ずTXT保存してください');
 }catch(e){if(session===runId)status('停止: '+e.message+'。処理済みの結果は残っています');}
 finally{if(session===runId){worker?.terminate();worker=null;waiting.clear();running=false;$('start').disabled=false;$('stop').disabled=true;}}
};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('output').value);status('コピーしました');}catch{status('コピー失敗。テキストを手動で選択してください');}};
$('save').onclick=()=>{
 const url=URL.createObjectURL(new Blob([$('output').value],{type:'text/plain;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=safeName((results[0]?.file||'transcript')+'-transcript.txt');a.click();
 setTimeout(()=>URL.revokeObjectURL(url),2000);
};
