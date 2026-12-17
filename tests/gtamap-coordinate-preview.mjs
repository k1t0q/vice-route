// Experimental coordinate adapter. No external tile requests or production integration.
import assert from 'node:assert/strict';
const WORLD=32768, HALF=WORLD/2, ATLAS=4096, TILE_PIXELS=1024;
export function gameToAtlas(x,y){return {x:(x+HALF)/8,y:(HALF-y)/8}}
export function atlasToGame(x,y){return {x:x*8-HALF,y:HALF-y*8}}
export function gameToTile(x,y,z){
 if(!Number.isInteger(z)||z<0||z>20||!Number.isFinite(x)||!Number.isFinite(y))throw new RangeError('Invalid tile coordinate');
 const span=WORLD/2**z, tx=(x+HALF)/span, ty=(HALF-y)/span;
 if(tx<0||ty<0||tx>=2**z||ty>=2**z)return null;
 return {z,x:Math.floor(tx),y:Math.floor(ty),pixelX:(tx%1)*TILE_PIXELS,pixelY:(ty%1)*TILE_PIXELS};
}
const sample=gameToTile(-5714,3003,8);
assert.equal(sample.x,83);assert.equal(sample.y,104);
assert.deepEqual(atlasToGame(...Object.values(gameToAtlas(-5714,3003))),{x:-5714,y:3003});
assert.deepEqual(gameToAtlas(0,0),{x:ATLAS/2,y:ATLAS/2});
assert.equal(gameToTile(16384,0,8),null);
console.log('GTAMAP_COORDINATE_HYPOTHESIS_OK',sample);
// Observed viewport returned 8/82/104 and 8/83/104 on 2026-12-17.
// This validates one sample only; test several separated landmarks before integration.
