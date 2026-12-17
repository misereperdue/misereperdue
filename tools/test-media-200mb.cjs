const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync(require('node:path').join(__dirname,'../src/js/chat.js'),'utf8');
function load(E) {
  const a=s.indexOf('  const MEDIA_SEND_BYTES');
  const b=s.indexOf('  function k(e, t)',a);
  assert.ok(a>=0&&b>a,'media upload adapter is present');
  return vm.runInNewContext(s.slice(a,b)+';({mediaFits,sendBlobMedia})',{E});
}
test('a chat or Globe draft may contain 200 MB total, not per file',()=>{
  const {mediaFits}=load();
  assert.ok(mediaFits([{size:120e6},{size:70e6}],[{uploadBytes:10e6}]));
  assert.equal(mediaFits([{size:120e6},{size:70e6}],[{uploadBytes:10e6+1}]),false);
  assert.equal(mediaFits([{size:200e6+1}],[]),false);
});
test('large video is sent as bounded binary slices, not a data URL',async()=>{
  const seen=[], written=[];
  const blob={size:200e6,type:'video/mp4',slice(start,end){
    written.push([start,end]);return {fixture:true,size:end-start};
  }};
  const {sendBlobMedia}=load(async (path,opt)=>{
    seen.push(path);
    if(path==='/api/media/upload')return {ok:true,id:'m123',partBytes:8*1024*1024};
    if(path.endsWith('/complete'))return {ok:true,id:'m123',kind:'video'};
    return {ok:true,partNumber:Number(path.split('/').at(-1)),etag:'fixture'};
  });
  const result=await sendBlobMedia(blob,()=>true);
  assert.equal(result.id,'m123');
  assert.equal(written.length,24);
  assert.deepEqual(written[0],[0,8*1024*1024]);
  assert.equal(written.at(-1)[1],200e6);
  assert.equal(seen.at(-1),'/api/media/upload/m123/complete');
});
