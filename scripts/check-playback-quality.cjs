const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const source = fs.readFileSync('src/components/stream/PlaybackQuality.tsx', 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 } }).outputText;
let states = [], cursor = 0, effects = [], calls = [];
const react = {
  useState(initial) { const index = cursor++; if (!(index in states)) states[index] = initial; return [states[index], value => { states[index] = value; }]; },
  useEffect(effect) { effects.push(effect); },
};
const jsx = (type, props) => ({type, props});
const mod = {exports: {}};
vm.runInNewContext(compiled, {
  exports: mod.exports,
  require(name) { if(name === 'react') return react; if(name === 'react/jsx-runtime') return {jsx, jsxs:jsx}; if(name === 'livekit-client') return {VideoQuality:{HIGH:2}}; if(name.endsWith('.css')) return {}; throw Error(name); },
  window: {setTimeout: () => 1, setInterval: () => 2, clearTimeout(){}, clearInterval(){}},
});
const Component = mod.exports.default;
function render(room, track) { cursor=0; effects=[]; const tree = Component({room,track}); effects.forEach(effect=>effect()); return tree; }
function select(tree) { return tree.props.children[0].props.children[1]; }
const track = {sid:'video-1',mediaStreamTrack:{getSettings:()=>({width:640,height:360})}};
const publication = {trackSid:track.sid,isSubscribed:true,simulcasted:true,dimensions:{width:1920,height:1080},setVideoQuality(q){calls.push(['auto',q]);},setVideoDimensions(d){calls.push(['manual',d.width,d.height]);}};
const room = {remoteParticipants: new Map([['publisher',{videoTrackPublications:new Map([['video',publication]])}]])};
let tree=render(room,track);
assert.equal(select(tree).props.value,'auto');
assert.deepEqual(calls.pop(),['auto',2]);
select(tree).props.onChange({target:{value:'180'}});
render(room,track);
assert.deepEqual(calls.pop(),['manual',320,180]);
select(tree).props.onChange({target:{value:'360'}});
render(room,track);
assert.deepEqual(calls.pop(),['manual',640,360]);
select(tree).props.onChange({target:{value:'source'}});
render(room,track);
assert.deepEqual(calls.pop(),['manual',1920,1080]);
select(tree).props.onChange({target:{value:'auto'}});
render(room,track);
assert.deepEqual(calls.pop(),['auto',2]);
publication.dimensions={width:1280,height:720};
tree=render(room,track);
assert.equal(select(tree).props.children[2].props.children[0],720);
assert.equal(select(render(null,null)).props.disabled,true);
publication.dimensions={width:320,height:180};
states[0]='360';
tree=render(room,track);
assert.equal(select(tree).props.value,'auto');
assert.equal(select(tree).props.children[1].length,0);
console.log('Playback quality checks passed: Auto default, 180p/360p/source requests, return to Auto, lower-resolution source and missing video.');
