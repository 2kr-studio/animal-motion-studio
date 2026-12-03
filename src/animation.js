import * as THREE from 'three';

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const RX = {
  spine: /spine|back|body|torso|chest|rib/i,
  head: /head|neck|skull|jaw/i,
  tail: /tail|cauda/i
};

export class AnimalMotion {
  constructor(root, bones, clips = []) {
    this.root = root;
    this.bones = bones || [];
    this.time = 0;
    this.mode = 'idle';
    this.baseY = root.position.y;
    this.base = new Map(this.bones.map(b => [b, b.quaternion.clone()]));
    this.mixer = new THREE.AnimationMixer(root);
    this.actions = clips.map(clip => this.mixer.clipAction(clip));
    this.playingEmbedded = false;
    this.semantic = this.classify();
  }

  classify() {
    const result = { spine: [], head: [], tail: [], legs: [] };
    for (const b of this.bones) {
      const name = b.name || '';
      for (const key of ['spine', 'head', 'tail']) if (RX[key].test(name)) result[key].push(b);
    }
    // Keep each limb exclusive: an upper/lower/paw bone must never receive
    // two competing rotations just because its name contains "front" or "hind".
    for (const side of ['front_L', 'front_R', 'hind_L', 'hind_R']) {
      const find = suffix => this.bones.find(b => b.name === side + suffix);
      const upper = find('_upper'), lower = find('_lower'), paw = find('_paw');
      if (upper || lower || paw) result.legs.push({ side, kind: side.startsWith('front') ? 'front' : 'hind', upper, lower, paw, right: side.endsWith('_R') });
    }
    return result;
  }

  setMode(mode) {
    this.mode = mode;
    this.playingEmbedded = false;
    this.mixer.stopAllAction();
    this.root.rotation.set(0, 0, 0);
    this.time = 0;
  }

  createLibrary() {
    return [
      { id: 'idle', name: 'Ожидание', duration: 3 },
      { id: 'walk', name: 'Ходьба', duration: 1.2 },
      { id: 'run', name: 'Бег', duration: .72 },
      { id: 'jump', name: 'Прыжок', duration: 1 },
      { id: 'roll', name: 'Кувырок', duration: 1.8 },
      { id: 'rest', name: 'Расслабленная поза', duration: 3.5 },
      { id: 'sit', name: 'Сидеть', duration: 2 },
      { id: 'stretch', name: 'Потягивание', duration: 2.8 },
      { id: 'groom', name: 'Умывание', duration: 2.4 }
    ];
  }

  playEmbedded(index = 0) {
    const action = this.actions[index];
    if (!action) return false;
    this.mixer.stopAllAction();
    action.reset().fadeIn(.2).play();
    this.playingEmbedded = true;
    return true;
  }

  update(dt) {
    this.time += dt;
    this.mixer.update(dt);
    if (this.playingEmbedded) return;

    const t = this.time, mode = this.mode;
    const moving = mode === 'walk' || mode === 'run';
    const frequency = mode === 'run' ? 13 : 7;
    const amplitude = mode === 'run' ? .62 : mode === 'walk' ? .34 : 0;

    for (const bone of this.bones) bone.quaternion.copy(this.base.get(bone));

    const rotate = (bone, axis, angle) => {
      if (bone) bone.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, angle));
    };

    this.semantic.spine.forEach((bone, i) => {
      let angle = Math.sin(t * 2 + i * .45) * (mode === 'idle' ? .012 : .025);
      if (mode === 'run') angle += Math.sin(t * frequency * 2 + i * .7) * .055;
      if (mode === 'jump') angle = -.18;
      if (mode === 'sit') angle = -.10;
      if (mode === 'stretch') angle = -.20 * Math.sin(Math.min(t / 1.3, 1) * Math.PI);
      if (mode === 'roll') angle = Math.sin(t * 3.2) * .6;
      rotate(bone, X, angle);
    });

    this.semantic.head.forEach((bone, i) => {
      const angle = mode === 'groom' ? .28 + Math.sin(t * 5) * .06 : Math.sin(t * 1.5 + i * .4) * .025;
      rotate(bone, X, angle);
    });

    this.semantic.tail.forEach((bone, i) => {
      const sway = Math.sin(t * (mode === 'idle' ? 1.5 : 2.7) + i * .62) * (mode === 'idle' ? .12 : .2);
      rotate(bone, Y, sway);
      rotate(bone, X, Math.sin(t * 2 + i * .7) * .07);
    });

    for (const leg of this.semantic.legs) {
      const phase = t * frequency + (leg.right ? Math.PI : 0) + (leg.kind === 'hind' ? Math.PI : 0);
      const swing = moving ? Math.sin(phase) * amplitude : 0;
      let upper = swing;
      let lower = moving ? Math.max(0, Math.sin(phase + .75)) * (mode === 'run' ? .72 : .42) : 0;
      let paw = moving ? -lower * .55 : 0;

      if (mode === 'jump') {
        upper = leg.kind === 'front' ? -.48 : .62;
        lower = leg.kind === 'front' ? .50 : -.48;
        paw = -.12;
      } else if (mode === 'sit' && leg.kind === 'hind') {
        upper = .42; lower = -.82; paw = .18;
      } else if (mode === 'rest') {
        upper = leg.kind === 'hind' ? .12 : -.06; lower = .12; paw = -.04;
      } else if (mode === 'groom' && leg.kind === 'front') {
        upper = .18; lower = -.20; paw = .12;
      } else if (mode === 'stretch') {
        upper = leg.kind === 'front' ? -.36 : .18;
        lower = leg.kind === 'front' ? .22 : -.12;
      }

      rotate(leg.upper, X, upper);
      rotate(leg.lower, X, lower);
      rotate(leg.paw, X, paw);
    }

    const bob = moving ? Math.abs(Math.sin(t * frequency * 2)) * (mode === 'run' ? .045 : .018) : 0;
    const jump = mode === 'jump' ? Math.max(0, Math.sin(Math.PI * ((t % 1.15) / 1.15))) * .34 : 0;
    this.root.position.y = this.baseY + bob + jump;
    this.root.rotation.z = mode === 'roll' ? Math.sin(t * 3) * .42 : 0;
  }
}
