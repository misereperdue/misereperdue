// Staging only. Pins must come from independently verified devices, never
// the room's delivery response. The caller must bind groupId to its DM.
const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
function bytes(value, min, max) {
  if ((!Array.isArray(value) && !(value instanceof Uint8Array)) ||
      value.length < min || value.length > max ||
      !Array.from(value).every(byte => Number.isInteger(byte) && byte >= 0 && byte <= 255)) {
    throw new Error('Invalid group identity');
  }
  return hex(value);
}
export function verifyGroupRoster(snapshot, pins, groupId) {
  if (!(snapshot instanceof Uint8Array) || snapshot.length > 65536 ||
      !Array.isArray(pins) || pins.length < 2 || pins.length > 64) {
    throw new Error('Invalid verified roster');
  }
  const [rawId, members] = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(snapshot));
  const id = bytes(rawId, 1, 255);
  if (groupId != null && id !== groupId) throw new Error('Wrong MLS group');
  if (!Array.isArray(members) || members.length !== pins.length) throw new Error('Roster changed');
  const expected = new Map();
  const expectedKeys = new Set();
  for (const {identity,key} of pins) {
    const name = bytes(identity, 1, 128), signature = bytes(key, 32, 32);
    if (expected.has(name) || expectedKeys.has(signature)) throw new Error('Duplicate approved device');
    expected.set(name, signature);
    expectedKeys.add(signature);
  }
  for (const [identity,key] of members) {
    const name = bytes(identity, 1, 128);
    if (expected.get(name) !== bytes(key, 32, 32)) throw new Error('Unverified group device');
    expected.delete(name);
  }
  if (expected.size) throw new Error('Verified devices missing');
  return id;
}
