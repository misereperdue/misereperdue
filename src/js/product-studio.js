// A first-party photographic light tent. This is rendered only into PMREM,
// never into the product scene. Its reflectors cannot obscure logos or appear
// in the page background; the host canvas stays transparent.
const profiles = {
  vip: {
    fill: 0.19,
    panels: [
      [-4.1, 4.6, 5.5, 5.4, 6.3, 0xffefd9, 1.65],
      [4.4, 0.5, 2.1, 1.1, 5.4, 0xddeaff, 2.08],
      [-3.4, 0.7, -4.8, 4.5, 5.4, 0xe5eaff, 1.35],
      [0.3, 5.5, -1.4, 5.7, 1.15, 0xf7fbff, 2.48],
    ],
  },
  mask: {
    fill: 0.24,
    panels: [
      [-3.9, 3.7, 5.5, 5.8, 4.8, 0xfff2e3, 1.62],
      [5.5, 1.2, 2.6, 2.0, 5.2, 0xddeaff, 1.66],
      [-0.6, 3.5, -6.1, 5.2, 4.2, 0xf3f7ff, 1.35],
      [0, -3.1, 5.5, 4.2, 2.6, 0xe4eafa, 0.65],
    ],
  },
  stars: {
    fill: 0.29,
    panels: [
      [-4.1, 4.0, 6.0, 6.4, 4.9, 0xf1f7ff, 1.44],
      [5.0, 1.3, 0.7, 1.4, 5.3, 0xcde6ff, 2.3],
      [1.8, 4.2, -4.4, 6, 1.25, 0xeaf7ff, 2.95],
      [-3.2, -1.1, -5.0, 4.3, 3, 0xb9d5f3, 0.84],
    ],
  },
};

export function productReflection(T, renderer, product) {
  const settings = profiles[product];
  if (!settings) throw new RangeError("Unknown product lighting");
  const studio = new T.Scene();
  studio.background = new T.Color().setScalar(settings.fill);
  const geometry = new T.PlaneGeometry(1, 1);
  const materials = [];
  const pmrem = new T.PMREMGenerator(renderer);
  try {
    for (const [x, y, z, w, h, color, energy] of settings.panels) {
      const material = new T.MeshBasicMaterial({
        color: new T.Color(color).multiplyScalar(energy),
        side: T.DoubleSide,
        toneMapped: false,
      });
      materials.push(material);
      const panel = new T.Mesh(geometry, material);
      panel.position.set(x, y, z);
      panel.scale.set(w, h, 1);
      panel.lookAt(0, 0, 0);
      studio.add(panel);
    }
    return pmrem.fromScene(studio, 0.05, 0.1, 40);
  } finally {
    geometry.dispose();
    for (const material of materials) material.dispose();
    pmrem.dispose();
  }
}
