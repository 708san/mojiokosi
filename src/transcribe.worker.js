import { pipeline, env } from '@huggingface/transformers';
env.allowLocalModels = false;
let recognizer = null;
let selected = '';
const models = {
  turbo:'onnx-community/whisper-large-v3-turbo',
  tiny:'onnx-community/whisper-tiny',
  base:'onnx-community/whisper-base',
  small:'onnx-community/whisper-small'
};
const post = (kind,extra={})=>self.postMessage({kind,...extra});
self.onmessage = async ({data})=>{
  try {
    if(data.kind==='load'){
      if(!models[data.model])throw new Error('Unsupported model');
      const key = data.model+':'+data.device;
      if(recognizer && selected===key){post('ready');return;}
      if(recognizer?.dispose)await recognizer.dispose();
      recognizer=null; selected='';
      post('status',{message:'モデルを初期化しています（初回はダウンロードが必要です）'});
      recognizer=await pipeline('automatic-speech-recognition',models[data.model],{
        device:data.device,
        dtype:data.device==='webgpu'?(data.model==='turbo'?'fp16':'fp32'):'q8',
        progress_callback:p=>{
          if(p.status==='progress' && p.progress!=null)post('download',{progress:p.progress,file:p.file??''});
        }
      });
      selected=key;post('ready');
    }
    if(data.kind==='transcribe'){
      if(!recognizer)throw new Error('Model is not initialized');
      const input = new Float32Array(data.samples);
      const output = await recognizer(input,{language:'japanese',task:'transcribe',return_timestamps:false});
      post('result',{id:data.id,text:output.text??''});
    }
  } catch(e){post('error',{id:data.id??null,message:e?.message??String(e)});}
};
