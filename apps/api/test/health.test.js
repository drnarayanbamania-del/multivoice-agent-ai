import test from 'node:test';
import assert from 'node:assert/strict';
import { MockVoiceProvider } from '../src/providers/mock.js';
test('mock provider never represents a real telephone connection',async()=>{const p=new MockVoiceProvider();const result=await p.startCall({agent:{id:'a',name:'Priya',languages:['hi-IN']},contact:{name:'Test'}});assert.equal(result.provider,'mock');assert.match(result.summary,/No real phone call was placed/);assert.equal(result.status,'completed')});
