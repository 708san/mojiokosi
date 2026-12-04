import test from 'node:test';
import assert from 'node:assert/strict';
import {candidateModels,manualCandidates} from '../src/model-policy.js';
test('GPU with strong memory selects small first',()=>{
  assert.deepEqual(candidateModels({webgpu:true,memoryGB:16})[0],{model:'small',device:'webgpu'});
});
test('unknown memory is not assumed low but keeps fallbacks',()=>{
  const a=candidateModels({webgpu:true});
  assert.equal(a[0].model,'small');
  assert.equal(a.at(-1).device,'wasm');
});
test('low memory avoids GPU',()=>assert.deepEqual(candidateModels({webgpu:true,memoryGB:2})[0],{model:'base',device:'wasm'}));
test('constrained GPU avoids small',()=>assert.equal(candidateModels({webgpu:true,maxBufferSize:64*1024*1024})[0].model,'base'));
test('no GPU uses CPU',()=>assert.equal(candidateModels({webgpu:false})[0].device,'wasm'));
test('manual overrides auto',()=>assert.deepEqual(manualCandidates('tiny','wasm',[{model:'small',device:'webgpu'}]),[{model:'tiny',device:'wasm'}]));
test('invalid manual settings rejected',()=>assert.throws(()=>manualCandidates('huge','webgpu',[])));

test('16GB-class WebGPU can try turbo first',()=>{
 assert.deepEqual(candidateModels({webgpu:true,memoryGB:16,maxBufferSize:1024*1024*1024})[0],{model:'turbo',device:'webgpu'});
});
test('low GPU buffer skips turbo despite 16GB RAM',()=>{
 assert.equal(candidateModels({webgpu:true,memoryGB:16,maxBufferSize:128*1024*1024})[0].model,'base');
});
test('turbo does not run in CPU manual mode',()=>{
 assert.throws(()=>manualCandidates('turbo','wasm',[]));
});
