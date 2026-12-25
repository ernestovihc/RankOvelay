import test from 'node:test';
import assert from 'node:assert/strict';
import {artworkPath,mountArtwork} from '../public/artwork.mjs';
import {artwork} from '../public/artwork-config.mjs';

const config={dotaMedals:[11,61,80,66,'61','../secret'],faceitLevels:[1,7,10,11],logos:['dota','faceit','https://example.org']};
test('bundled configuration makes no branded artwork requests',()=>{
  for(const [kind,value] of [['dota',61],['faceit',7],['logo','dota'],['logo','faceit']]) assert.equal(artworkPath(artwork,kind,value),null);
});
test('only allowed exact rank and logo file names are generated',()=>{
  assert.equal(artworkPath(config,'dota',61),'./artwork/dota-61.png');
  assert.equal(artworkPath(config,'dota',80),'./artwork/dota-80.png');
  assert.equal(artworkPath(config,'faceit',7),'./artwork/faceit-7.png');
  assert.equal(artworkPath(config,'logo','faceit'),'./artwork/faceit-logo.png');
  for(const [kind,value] of [['dota',62],['dota',66],['dota','61'],['dota','../secret'],['faceit',11],['faceit',0],['faceit',7.1],['logo','https://example.org'],['unknown',61]]) assert.equal(artworkPath(config,kind,value),null);
});
function fixture(){
  const classes=new Set(),images=[];
  const container={classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)},append:image=>images.push(image),ownerDocument:{createElement(){
    const listeners={};
    return {hidden:false,naturalWidth:128,naturalHeight:128,removed:false,addEventListener:(name,fn)=>listeners[name]=fn,remove(){this.removed=true;},fire(name){listeners[name]?.();}};
  }}};
  return {container,classes,images};
}
test('fallback is visible until a valid image loads and on error',()=>{
  const {container,classes,images}=fixture();
  mountArtwork(container,'./artwork/dota-61.png');
  assert.equal(images[0].hidden,true);
  assert.equal(classes.has('has-artwork'),false);
  images[0].fire('load');
  assert.equal(classes.has('has-artwork'),true);
  assert.equal(images[0].hidden,false);
  mountArtwork(container,'./artwork/dota-62.png');
  assert.equal(images[0].removed,true);
  assert.equal(classes.has('has-artwork'),false);
  images[1].fire('error');
  assert.equal(images[1].removed,true);
  mountArtwork(container,'./artwork/dota-62.png');
  assert.equal(images.length,3);
  images[2].fire('load');
  assert.equal(classes.has('has-artwork'),true);
  mountArtwork(container,null);
  assert.equal(classes.has('has-artwork'),false);
  assert.equal(images[2].removed,true);
});
test('old asynchronous image events cannot display the wrong rank',()=>{
  const {container,classes,images}=fixture();
  mountArtwork(container,'./artwork/faceit-7.png');
  mountArtwork(container,'./artwork/faceit-8.png');
  images[0].fire('load');
  assert.equal(classes.has('has-artwork'),false);
  images[1].fire('load');
  assert.equal(classes.has('has-artwork'),true);
  images[0].fire('error');
  assert.equal(classes.has('has-artwork'),true);
  mountArtwork(container,'./artwork/faceit-8.png');
  assert.equal(images.length,2);
});
