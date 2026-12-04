import test from 'node:test';
import assert from 'node:assert/strict';
import {preferredRecordingMime,recordingExtension} from '../src/recording.js';
test('select browser available audio type',()=>assert.equal(preferredRecordingMime(type=>type==='audio/webm'),'audio/webm'));
test('mime extension is stable',()=>{
 assert.equal(recordingExtension('audio/mp4'),'m4a');
 assert.equal(recordingExtension('audio/webm;codecs=opus'),'webm');
});
