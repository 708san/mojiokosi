import test from 'node:test';
import assert from 'node:assert/strict';
import {segments,stamp,linesAsText,safeName,SAMPLE_RATE} from '../src/core.js';
test('empty audio',()=>assert.deepEqual(segments(0),[]));
test('segments cover sample range',()=>{
 const a=segments(SAMPLE_RATE*51);
 assert.equal(a.length,3);
 assert.equal(a[0].start,0);
 assert.equal(a.at(-1).end,SAMPLE_RATE*51);
 for(let i=1;i<a.length;i++)assert.equal(a[i].start,a[i-1].end);
});
test('hours in stamp',()=>assert.equal(stamp(3661),'01:01:01'));
test('record order',()=>assert.equal(linesAsText([{at:0,text:' A '},{at:25,text:' B '}]),'[00:00:00] A\n[00:00:25] B'));
test('safe filename',()=>assert.equal(safeName('a/b:c?.txt'),'a_b_c_.txt'));
test('reject invalid sizes',()=>assert.throws(()=>segments(-1)));
