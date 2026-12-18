// Boring Avatars Beam preset port. Original: boringdesigners/boring-avatars
// src/lib/components/avatar-beam.tsx, MIT, see LICENSE-BORING-AVATARS.txt.
// We pre-render a fixed collection with Misère Perdue's branded colours.
// No React, third-party service, or user account data is required at runtime.
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const navy="#070f29",ice="#a9d7f5",white="#fff",SIZE=36;
function hashCode(name){let hash=0;for(let i=0;i<name.length;i++)hash=((hash<<5)-hash+name.charCodeAt(i))|0;return Math.abs(hash);}
const digit=(n,i)=>Math.floor(n/10**i%10);
const unit=(n,r,i)=>i&&digit(n,i)%2===0?-(n%r):n%r;
const flag=(n,i)=>digit(n,i)%2===0;
function beam(seed){
  const n=hashCode(seed);
  const tx=unit(n,10,1),ty=unit(n,10,2);
  const x=tx<5?tx+SIZE/9:tx,y=ty<5?ty+SIZE/9:ty;
  return {x,y,shapeAngle:unit(n,360),size:1+unit(n,3)/10,open:flag(n,2),round:flag(n,1),eyes:unit(n,5),mouth:unit(n,3),
    faceAngle:unit(n,10,3),faceX:x>6?x/2:unit(n,8,1),faceY:y>6?y/2:unit(n,7,2)};
}
const presets=["nocturne","arctic","cirrus","clear","still","drift","lowlight","fog","frost","orbit","black","velvet"];
if(presets.length!==12)throw new Error("Pass the 12 Beam preset seeds.");
function render(seed){
  const a=beam(seed);
  const mouth=a.open?
    '<path d="M15 '+(19+a.mouth)+'c2 1 4 1 6 0" stroke="'+white+'" fill="none" stroke-linecap="round"/>':
    '<path d="M13 '+(19+a.mouth)+'a5 1.4 0 0 0 10 0Z" fill="'+white+'"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><defs><clipPath id="beam"><circle cx="18" cy="18" r="18"/></clipPath></defs><g clip-path="url(#beam)"><rect width="36" height="36" fill="'+ice+'"/><rect width="36" height="36" rx="'+(a.round?36:6)+'" transform="translate('+a.x+' '+a.y+') rotate('+a.shapeAngle+' 18 18) scale('+a.size+')" fill="'+navy+'"/><g transform="translate('+a.faceX+' '+a.faceY+') rotate('+a.faceAngle+' 18 18)" fill="'+white+'">'+mouth+'<rect x="'+(14-a.eyes)+'" y="14" width="1.5" height="2" rx="1"/><rect x="'+(20+a.eyes)+'" y="14" width="1.5" height="2" rx="1"/></g></g></svg>\n';
}
presets.forEach((seed,i)=>fs.writeFileSync(path.join(root,"img/default-avatar/beam-"+(i+1)+".svg"),render(seed)));
