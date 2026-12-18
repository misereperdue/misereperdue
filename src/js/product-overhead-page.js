// Keep the original room's neutral bounce, but change which reflector is visible
// in the metal/glass: one broad softbox fixed above the product in scene space.
export function overheadRoom(room) {
  const panels = room.children.filter(object => object.isMesh && object.material?.isMeshBasicMaterial);
  const top = panels.reduce((best, panel) => !best || panel.position.y / panel.position.length() >
    best.position.y / best.position.length() ? panel : best, null);
  for (const panel of panels) {
    if (panel === top) {
      panel.position.set(0, 17.5, 1.8);
      panel.scale.set(5.6, .10, 4.3);
      panel.material.color.multiplyScalar(.48);
    } else {
      panel.material.color.multiplyScalar(.24);
    }
  }
  return room;
}
