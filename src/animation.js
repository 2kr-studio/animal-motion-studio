import * as THREE from 'three';

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

const clamp01 = value => Math.max(0, Math.min(1, value));
const smooth = value => { const x = clamp01(value); return x * x * (3 - 2 * x); };

export class AnimalMotion {
  constructor(root, bones, clips = []) {
    this.root = root;
    this.bones = bones || [];
    this.time = 0;
    this.mode = 'idle';
    this.baseY = root.position.y;
    this.baseRotation = root.quaternion.clone();
    this.base = new Map(this.bones.map(b => [b, b.quaternion.clone()]));
    this.mixer = new THREE.AnimationMixer(root);
    this.actions = clips.map(clip => this.mixer.clipAction(clip));
    this.playingEmbedded = false;
    this.semantic = this.classify();
    this.poseBlend = 1;
    this.lastMode = 'idle';
  }

  classify() {
    const result = { body: [], spine: [], head: [], tail: [], legs: [] };
    for (const bone of this.bones) {
      const name = bone.name || '';
      if (/hips|pelvis/i.test(name)) result.body.push(bone);
      if (/spine|chest|back|torso|rib/i.test(name)) result.spine.push(bone);
      if (/head|neck|skull|jaw/i.test(name)) result.head.push(bone);
      if (/tail|cauda/i.test(name)) result.tail.push(bone);
    }
    for (const side of ['front_L', 'front_R', 'hind_L', 'hind_R']) {
      const find = suffix => this.bones.find(b => b.name === side + suffix);
      const upper = find('_upper'), lower = find('_lower'), paw = find('_paw');
      if (upper || lower || paw) {
        result.legs.push({
          side, kind: side.startsWith('front') ? 'front' : 'hind',
          upper, lower, paw, right: side.endsWith('_R'), index: result.legs.length
        });
      }
    }
    return result;
  }

  setMode(mode) {
    if (this.mode !== mode) {
      this.lastMode = this.mode;
      this.mode = mode;
      this.poseBlend = 0;
    }
    this.playingEmbedded = false;
    this.mixer.stopAllAction();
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

    const t = this.time;
    const mode = this.mode;
    const walking = mode === 'walk';
    const running = mode === 'run';
    const locomotion = walking || running;
    const frequency = running ? 12.5 : 6.2;
    const amplitude = running ? .78 : .38;

    this.poseBlend = Math.min(1, this.poseBlend + dt * 5);
    const blend = smooth(this.poseBlend);
    const rotate = (bone, axis, angle) => {
      if (bone) bone.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, angle * blend));
    };

    for (const bone of this.bones) bone.quaternion.copy(this.base.get(bone));
    this.root.quaternion.copy(this.baseRotation);

    // Subtle breathing and a flexible spine transfer motion through the torso.
    this.semantic.body.forEach((bone, i) => {
      let pitch = Math.sin(t * 1.7 + i * .3) * .012;
      if (locomotion) pitch += Math.sin(t * frequency * 2) * (running ? .035 : .018);
      if (mode === 'jump') pitch = -.12;
      if (mode === 'sit') pitch = .08;
      if (mode === 'stretch') pitch = -.16 * Math.sin(Math.PI * clamp01(t / 1.3));
      rotate(bone, X, pitch);
    });

    this.semantic.spine.forEach((bone, i) => {
      let pitch = Math.sin(t * 1.5 + i * .7) * .012;
      let lateral = 0;
      if (walking) {
        pitch += Math.sin(t * frequency * 2 + i * .8) * .025;
        lateral = Math.sin(t * frequency + i * .65) * .018;
      }
      if (running) {
        pitch += Math.sin(t * frequency * 2 + i * .8) * .075;
        lateral = Math.sin(t * frequency + i * .65) * .035;
      }
      if (mode === 'jump') pitch = -.18;
      if (mode === 'sit') pitch = -.08;
      if (mode === 'stretch') pitch = -.22 * Math.sin(Math.PI * clamp01(t / 1.35));
      if (mode === 'roll') pitch = Math.sin(t * 2.4) * .10;
      rotate(bone, X, pitch);
      rotate(bone, Z, lateral);
    });

    this.semantic.head.forEach((bone, i) => {
      let pitch = Math.sin(t * 1.4 + i * .45) * .018;
      if (locomotion) pitch += Math.sin(t * frequency * 2 + Math.PI) * (running ? .035 : .018);
      if (mode === 'groom') pitch = .34 + Math.sin(t * 5.5) * .045;
      if (mode === 'sit') pitch = -.06;
      rotate(bone, X, pitch);
    });

    this.semantic.tail.forEach((bone, i) => {
      let sway = Math.sin(t * (running ? 5 : walking ? 3 : 1.6) + i * .72) * (running ? .24 : .14);
      let lift = .10 + Math.sin(t * 1.8 + i * .4) * .035;
      if (mode === 'jump') lift = .32;
      if (mode === 'rest') lift = -.22;
      if (mode === 'groom') sway *= .35;
      rotate(bone, Y, sway);
      rotate(bone, X, lift);
    });

    for (const leg of this.semantic.legs) {
      // Walk uses a four-beat feline sequence; running switches to a paired gallop.
      let phase;
      if (walking) {
        const order = { hind_L: 0, front_L: Math.PI * .5, hind_R: Math.PI, front_R: Math.PI * 1.5 };
        phase = t * frequency + order[leg.side];
      } else if (running) {
        const order = { hind_L: 0, hind_R: .22, front_L: Math.PI, front_R: Math.PI + .22 };
        phase = t * frequency + order[leg.side];
      } else {
        phase = t * frequency + (leg.right ? Math.PI : 0) + (leg.kind === 'hind' ? Math.PI : 0);
      }

      let upper = 0, lower = 0, paw = 0;
      if (locomotion) {
        const stride = Math.sin(phase);
        const flex = Math.max(0, Math.cos(phase));
        upper = stride * amplitude * (leg.kind === 'hind' ? 1.05 : .82);
        lower = flex * (running ? .92 : .48) * (leg.kind === 'hind' ? 1.05 : 1);
        paw = -lower * .48 + Math.max(0, -stride) * .08;
      }

      if (mode === 'jump') {
        upper = leg.kind === 'front' ? -.52 : .66;
        lower = leg.kind === 'front' ? .58 : -.52;
        paw = -.16;
      } else if (mode === 'sit') {
        if (leg.kind === 'hind') { upper = .48; lower = -.92; paw = .20; }
        else { upper = -.12; lower = .20; paw = -.08; }
      } else if (mode === 'rest') {
        upper = leg.kind === 'hind' ? .18 : -.12;
        lower = leg.kind === 'hind' ? .26 : .12;
        paw = -.08;
      } else if (mode === 'groom' && leg.kind === 'front') {
        upper = leg.right ? -.30 : .28;
        lower = -.42;
        paw = .22;
      } else if (mode === 'stretch') {
        upper = leg.kind === 'front' ? -.42 : .22;
        lower = leg.kind === 'front' ? .28 : -.16;
        paw = -.06;
      }

      rotate(leg.upper, X, upper);
      rotate(leg.lower, X, lower);
      rotate(leg.paw, X, paw);
    }

    let bob = 0;
    if (walking) bob = Math.max(0, Math.sin(t * frequency * 2)) * .018;
    if (running) bob = Math.max(0, Math.sin(t * frequency * 2)) * .065;
    let jump = 0;
    if (mode === 'jump') {
      const cycle = (t % 1.15) / 1.15;
      jump = Math.sin(Math.PI * cycle) ** 1.4 * .38;
    }
    if (mode === 'roll') {
      // One complete forward somersault per 1.8-second cycle.
      this.root.rotation.x = (t % 1.8) / 1.8 * Math.PI * 2;
    }
    this.root.position.y = this.baseY + bob + jump;
  }
}
