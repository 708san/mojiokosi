// Capability hints do not measure recognition accuracy. Keep choices conservative.
export const MODEL_IDS = ['turbo','small','base','tiny'];
export function candidateModels({webgpu=false,memoryGB=null,maxBufferSize=null,preferHigh=false} = {}) {
  const memory = typeof memoryGB === 'number' && memoryGB > 0 ? memoryGB : null;
  const buffer = typeof maxBufferSize === 'number' && maxBufferSize > 0 ? maxBufferSize : null;
  const gpuTurbo = webgpu && (preferHigh || (memory !== null && memory >= 16)) && (buffer === null || buffer >= 512 * 1024 * 1024);
  const gpuStrong = webgpu && (memory === null || memory >= 8) && (buffer === null || buffer >= 256 * 1024 * 1024);
  const gpuConservative = webgpu && (memory === null || memory >= 4);
  if (gpuTurbo) return [
    {model:'turbo',device:'webgpu'},
    {model:'small',device:'webgpu'},
    {model:'base',device:'webgpu'},
    {model:'tiny',device:'webgpu'},
    {model:'base',device:'wasm'},
    {model:'tiny',device:'wasm'}
  ];
  if (gpuStrong) return [
    {model:'small',device:'webgpu'},
    {model:'base',device:'webgpu'},
    {model:'tiny',device:'webgpu'},
    {model:'base',device:'wasm'},
    {model:'tiny',device:'wasm'}
  ];
  if (gpuConservative) return [
    {model:'base',device:'webgpu'},
    {model:'tiny',device:'webgpu'},
    {model:'base',device:'wasm'},
    {model:'tiny',device:'wasm'}
  ];
  return [{model:'base',device:'wasm'},{model:'tiny',device:'wasm'}];
}
export function manualCandidates(model,device,automatic) {
  if (model === 'auto' || model === 'auto-high') return automatic;
  if (!MODEL_IDS.includes(model) || !['webgpu','wasm'].includes(device) || (model === 'turbo' && device !== 'webgpu')) throw new Error('Unknown model configuration');
  return [{model,device}];
}
