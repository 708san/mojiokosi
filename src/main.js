import './style.css';
import {candidateModels,manualCandidates} from './model-policy.js';
import {preferredRecordingMime,recordingExtension} from './recording.js';
import {SAMPLE_RATE,MAX_DECODE_SECONDS,segments,stamp,linesAsText,safeName} from './core.js';
const $ = id => document.getElementById(id);
$('app').innerHTML = `
<header><div class="brand">◉ MOJIOKOSI <span>Preview 0.1</span></div><h1>音声を、手元で文字に。</h1><p>M2 Mac向け。音声認識はブラウザ内で実行し、音声をサーバーへアップロードしません。</p></header>
<main>
<section class="panel"><h2>1. 音声を用意</h2><div class="recordBox"><h3>マイクから録音</h3><p class="hint">ブラウザのマイク許可が必要です。録音を停止すると下のファイルとまとめて文字起こしできます。</p><div class="actions"><button id="recordStart" class="secondary">● 録音開始</button><button id="recordStop" class="secondary" disabled>■ 録音停止</button></div><p id="recordStatus" class="muted" aria-live="polite">録音していません</p><audio id="recordPreview" controls hidden></audio></div><h3>音声・動画ファイルを選択</h3><label class="drop" for="files"><strong>音声ファイルを選択</strong><small>MP3 / WAV / M4A / MP4など・複数選択可</small><input id="files" type="file" accept="audio/*,video/mp4,.mp3,.m4a,.wav,.ogg,.flac,.webm,.mp4,.mov" multiple></label><p id="fileInfo" class="muted">未選択</p><p class="hint">ZIPは解凍してください。MP4等の動画の読み込み可否はブラウザの音声コーデックに依存します。長時間ファイルは事前に5〜10分程度の単位に分割してください。</p></section>
<section class="panel"><h2>2. 認識設定</h2><div class="settings"><label>モデル<select id="model"><option value="auto" selected>自動 · 安定性と精度の両立</option><option value="auto-high">自動 · 高精度優先（大容量モデルも試す）</option><option value="tiny">tiny · 軽い</option><option value="base">base · 標準</option><option value="small">small · 精度重視</option><option value="turbo">large-v3-turbo · 大容量・実験的</option></select></label><label>計算<select id="device"><option value="webgpu">WebGPU · GPU</option><option value="wasm">WebAssembly · CPU</option></select></label></div><p id="capability" class="muted">GPU確認中…</p><p class="hint">初回はHugging Faceからモデルをダウンロードします。自動選択は端末の能力推定と読み込み失敗時の代替を利用します。高精度優先ではlarge-v3-turboも候補にします。ブラウザからは正確なメモリ容量を取得できないため、重いモデルで動作が不安定になる可能性があります（最適精度の保証ではありません）。認識言語は日本語固定。</p><div class="actions"><button id="start">文字起こし開始</button><button id="stop" class="secondary" disabled>中止</button></div><div class="progress"><div id="bar"></div></div><p id="status" class="muted" aria-live="polite">準備完了</p></section>
<section class="panel"><div class="resultHeader"><h2>3. 結果</h2><div class="actions"><button class="secondary" id="copy">コピー</button><button class="secondary" id="save">TXT保存</button></div></div><textarea id="output" rows="17" spellcheck="false" placeholder="ここに時刻付きの文字起こし結果が表示されます。"></textarea><p class="hint">時刻は区間の開始時刻です。Whisperはフィラーや繰り返しを省略することがあり、逐語性と境界の欠落は保証しません。重要箇所は原音と照合してください。</p></section>
</main><footer>初回モデル取得時のみ外部サイトと通信します。文字起こし本文は自動的には保存しません。必要に応じてTXT保存してください。</footer>`;
let worker=null,running=false,runId=0;
let recordedFiles=[], recorder=null, micStream=null, recordingUrl=null, capability={webgpu:false,memoryGB:null,maxBufferSize:null};
const waiting=new Map();
const stopMicTracks=()=>{micStream?.getTracks().forEach(t=>t.stop());micStream=null;};
function allFiles(){return [...$('files').files,...recordedFiles].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));}
function refreshFileInfo(){
 $('fileInfo').textContent=allFiles().map(f=>f.name+' ('+(f.size/1048576).toFixed(1)+' MB)').join('、')||'未選択';
}
$('recordStart').onclick=async()=>{
 if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder){$('recordStatus').textContent='このブラウザでは録音を利用できません';return;}
 try{
  micStream=await navigator.mediaDevices.getUserMedia({audio:true});
  const mime=preferredRecordingMime();
  recorder=new MediaRecorder(micStream,mime?{mimeType:mime}:{});
  const chunks=[];
  recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
  recorder.onerror=e=>{$('recordStatus').textContent='録音エラー: '+(e.error?.message||'不明');stopMicTracks();$('recordStart').disabled=false;$('recordStop').disabled=true;};
  recorder.onstop=()=>{
   const type=recorder.mimeType||mime||'audio/webm';
   const blob=new Blob(chunks,{type});
   stopMicTracks();
   if(blob.size){
    const name='microphone-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+recordingExtension(type);
    recordedFiles.push(new File([blob],name,{type}));
    if(recordingUrl)URL.revokeObjectURL(recordingUrl);
    recordingUrl=URL.createObjectURL(blob);
    $('recordPreview').src=recordingUrl;$('recordPreview').hidden=false;
    $('recordStatus').textContent='録音を追加しました ('+(blob.size/1048576).toFixed(1)+' MB)。文字起こし開始を押してください。';
    refreshFileInfo();
   }else $('recordStatus').textContent='録音データがありません';
   $('recordStart').disabled=false;$('recordStop').disabled=true;
  };
  recorder.start(1000);
  $('recordStart').disabled=true;$('recordStop').disabled=false;$('recordStatus').textContent='録音中です…';
 }catch(e){stopMicTracks();$('recordStatus').textContent='マイク利用失敗: '+(e.message||e);}
};
$('recordStop').onclick=()=>{if(recorder?.state==='recording')recorder.stop();};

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
$('files').addEventListener('change',refreshFileInfo);
(async()=>{try{
 const adapter=navigator.gpu ? await navigator.gpu.requestAdapter() : null;
 capability={webgpu:!!adapter,memoryGB:navigator.deviceMemory??null,maxBufferSize:adapter?.limits?.maxBufferSize??null};
 $('capability').textContent=adapter?'WebGPU利用可能。自動モードでは環境に応じてGPU優先で選択します':'WebGPU未検出。自動モードではCPUで認識します';
 if(!adapter)$('device').value='wasm';
}catch{$('device').value='wasm';$('capability').textContent='GPUの確認に失敗。CPU方式を選択しました';}})();
$('stop').onclick=()=>{cancel();status('中止しました。処理済みの結果は画面に残しています');};
$('start').onclick=async()=>{
 const files=allFiles();
 if(!files.length){status('先に音声ファイルを選択してください');return;}
 if(running)return;
 const session=++runId;running=true;$('start').disabled=true;$('stop').disabled=false;
 try{
  results=[];$('output').value='';progress(0);
  const isAuto=$('model').value.startsWith('auto');
  const choices=manualCandidates($('model').value,$('device').value,candidateModels({...capability,preferHigh:$('model').value==='auto-high'}));
  const failures=[];
  let loaded=false;
  for(const choice of choices){
   if(session!==runId)throw new Error('中止');
   startWorker();
   try{
    status('モデルを準備: '+choice.model+' / '+choice.device);
    await request('load',choice,'load');
    status('選択モデル: '+choice.model+' / '+choice.device);
    loaded=true;break;
   }catch(e){
    failures.push(choice.model+'/'+choice.device+': '+e.message);
    worker?.terminate();worker=null;waiting.clear();
    if(!isAuto)throw e;
   }
  }
  if(!loaded)throw new Error('利用可能なモデルを読み込めません: '+failures.join(' | '));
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
