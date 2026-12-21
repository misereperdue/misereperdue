/* Defensive contract tests. This suite uses only synthetic rows and never calls an API. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const chat = fs.readFileSync(require("node:path").join(__dirname,"../src/js/chat.js"),"utf8");
const dms = fs.readFileSync(require("node:path").join(__dirname,"../src/js/dms.js"),"utf8");
const cutoff = 100, a = "lengthy-a", b = "lengthy-b";
const api = {
  isClearedMessage: (id, row) => id === a && row.ts <= cutoff,
  isRevoked: id => id === "revoked-dm"
};
const start = chat.indexOf("  function mpDMRowMatches(");
assert.notEqual(start,-1,"one shared gate for all incoming DM rows");
const end = chat.indexOf("  function Fe(",start);
const scope = new Function("window",chat.slice(start,end)+"; return mpScopedDMMessage;")({MPDM:api});
const row = {id:"row-1",ts:101,text:"fixture"};
assert.deepEqual(scope(a,row),{...row,threadId:a});
assert.deepEqual(scope(b,{...row,threadId:b}),{...row,threadId:b});
assert.equal(scope(a,{...row,threadId:b}),null,"a row tagged B must never be retagged A");
assert.equal(scope(null,row),null,"a DM row needs a concrete lane");
assert.equal(scope("revoked-dm",row),null,"removed conversations stay closed");
assert.equal(scope(a,{...row,ts:100}),null,"clear cutoff is inclusive");
assert.equal(scope(a,{...row,ts:99}),null,"old history cannot return after clear");
assert.deepEqual(scope(b,{...row,ts:100}),{...row,ts:100,threadId:b},"clear does not affect a second DM");
assert.match(dms,/j\.thread\.id!==id/,"history response must match the requested conversation");
console.log("DM lane isolation contracts pass (synthetic rows only)");
