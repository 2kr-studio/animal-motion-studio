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
    this.semantic.legs.forEach(leg => { leg.wasStance = false; leg.lockedWorld = null; });
  }

  classify() {
    const result = { body: [], spine: [], shoulders: [], head: [], tail: [], legs: [] };
    for (const bone of this.bones) {
      const name = bone.name || '';
      if (/hips|pelvis/i.test(name)) result.body.push(bone);
      if (/spine|chest|back|torso|rib/i.test(name)) result.spine.push(bone);
      if (/shoulder/i.test(name)) result.shoulders.push(bone);
      if (/head|neck|skull|jaw/i.test(name)) result.head.push(bone);
      if (/tail|cauda/i.test(name)) result.tail.push(bone);
    }
    for (const side of ['front_L', 'front_R', 'hind_L', 'hind_R']) {
      const find = suffix => this.bones.find(b => b.name === side + suffix);
      const upper = find('_upper'), lower = find('_lower'), paw = find('_paw');
      const distal = find(side.startsWith('front') ? '_wrist' : '_hock');
      if (upper || lower || paw) {
        result.legs.push({
          side, kind: side.startsWith('front') ? 'front' : 'hind',
          upper, lower, distal, paw, right: side.endsWith('_R'), index: result.legs.length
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
      this.semantic.legs.forEach(leg => { leg.wasStance = false; leg.lockedWorld = null; });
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
      if (walking) pitch += Math.sin(t * frequency * 2 + Math.PI * .25) * .026;
      if (running) pitch += Math.sin(t * frequency * 2 + Math.PI * .25) * .052;
      if (mode === 'jump') pitch = -.12;
      if (mode === 'sit') pitch = .08;
      if (mode === 'stretch') pitch = -.16 * Math.sin(Math.PI * clamp01(t / 1.3));
      rotate(bone, X, pitch);
      // The pelvis rolls toward the loaded hind limb and pitches with the
      // stride. This makes the rear mass participate in the gait instead of
      // leaving the hips as a static pivot.
      let weightShift = 0;
      let pelvicYaw = 0;
      if (walking) {
        weightShift = Math.sin(t * frequency) * .032;
        pelvicYaw = Math.sin(t * frequency + Math.PI * .5) * .018;
      }
      if (running) {
        weightShift = Math.sin(t * frequency) * .052;
        pelvicYaw = Math.sin(t * frequency + Math.PI * .5) * .032;
      }
      if (mode === 'sit') weightShift = .018;
      rotate(bone, Z, weightShift);
      rotate(bone, Y, pelvicYaw);
    });

    this.semantic.spine.forEach((bone, i) => {
      const segment = (i + 1) / Math.max(1, this.semantic.spine.length);
      let pitch = Math.sin(t * 1.5 + i * .7) * .012;
      let lateral = 0;
      let axialTwist = 0;
      if (walking) {
        // Flexion travels from the lumbar section toward the chest; the
        // rib cage responds slightly later to create a supple spinal wave.
        pitch += Math.sin(t * frequency * 2 + i * .8) * (.018 + segment * .014);
        lateral = Math.sin(t * frequency + i * .65) * .018;
        axialTwist = Math.sin(t * frequency + i * .7) * .012;
      }
      if (running) {
        pitch += Math.sin(t * frequency * 2 + i * .8) * (.052 + segment * .032);
        lateral = Math.sin(t * frequency + i * .65) * .035;
        axialTwist = Math.sin(t * frequency + i * .7) * .024;
      }
      if (mode === 'jump') pitch = -.18;
      if (mode === 'sit') pitch = -.08;
      if (mode === 'stretch') pitch = -.22 * Math.sin(Math.PI * clamp01(t / 1.35));
      if (mode === 'roll') pitch = Math.sin(t * 2.4) * .10;
      // The chest counter-rotates against pelvic roll, preserving balance
      // while allowing a small delayed twist through the thorax.
      if (walking) lateral -= Math.sin(t * frequency + Math.PI * .5) * .014 * segment;
      if (running) lateral -= Math.sin(t * frequency + Math.PI * .5) * .026 * segment;
      rotate(bone, X, pitch);
      rotate(bone, Z, lateral);
      rotate(bone, Y, axialTwist);
    });

    this.semantic.shoulders.forEach((bone, i) => {
      const sidePhase = i % 2 ? Math.PI : 0;
      let pitch = 0;
      let lateral = 0;
      if (walking) {
        pitch = Math.sin(t * frequency + sidePhase) * .075;
        lateral = Math.sin(t * frequency + sidePhase) * .025;
      }
      if (running) {
        pitch = Math.sin(t * frequency + sidePhase) * .14;
        lateral = Math.sin(t * frequency + sidePhase) * .045;
      }
      if (mode === 'stretch') pitch = -.12 * Math.sin(Math.PI * clamp01(t / 1.35));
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

    // Two-segment inverse kinematics: solve the shoulder/hip and elbow/knee
    // angles from a paw target instead of rotating each joint independently.
    const solveTwoBone = (leg, targetY, targetZ, pawPitch = 0) => {
      if (!leg.upper || !leg.lower) return;
      const upperLength = leg.lower.position.length() || .235;
      // The distal chain is split into a wrist/hock and paw bone. Sum their
      // rest lengths so the two-link IK still targets the paw endpoint.
      const lowerLength = leg.distal && leg.paw
        ? leg.distal.position.length() + leg.paw.position.length()
        : (leg.paw ? leg.paw.position.length() : .205) || .205;
      let y = targetY, z = targetZ;
      let distance = Math.hypot(y, z);
      const minReach = Math.abs(upperLength - lowerLength) + .002;
      const maxReach = upperLength + lowerLength - .002;
      distance = Math.max(minReach, Math.min(maxReach, distance));
      const scale = distance / Math.max(.0001, Math.hypot(y, z));
      y *= scale; z *= scale;

      // Angles are measured around local X from the leg's natural downward axis.
      const cosKnee = THREE.MathUtils.clamp(
        (distance * distance - upperLength * upperLength - lowerLength * lowerLength) /
        (2 * upperLength * lowerLength), -1, 1
      );
      const knee = Math.acos(cosKnee);
      const targetAngle = Math.atan2(-z, -y);
      const shoulderOffset = Math.atan2(
        lowerLength * Math.sin(knee),
        upperLength + lowerLength * Math.cos(knee)
      );
      const shoulder = targetAngle - shoulderOffset;
      const setLocalX = (bone, angle) => {
        if (!bone) return;
        bone.quaternion.copy(this.base.get(bone));
        bone.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(X, angle * blend));
      };
      const distalFlex = pawPitch < -.02
        ? (leg.kind === 'front' ? .055 : -.085)
        : 0;
      setLocalX(leg.upper, shoulder);
      setLocalX(leg.lower, knee);
      setLocalX(leg.distal, distalFlex);
      setLocalX(leg.paw, pawPitch - shoulder - knee - distalFlex);
    };

    // Refresh world transforms after the torso pose so planted paw positions
    // can be converted from world space into each leg's parent space.
    this.root.updateWorldMatrix(true, true);

    for (const leg of this.semantic.legs) {
      let phase = t * frequency;
      if (walking) {
        const order = { hind_L: 0, front_L: Math.PI * .5, hind_R: Math.PI, front_R: Math.PI * 1.5 };
        phase += order[leg.side];
      } else if (running) {
        const order = { hind_L: 0, hind_R: .22, front_L: Math.PI, front_R: Math.PI + .22 };
        phase += order[leg.side];
      } else {
        phase += (leg.right ? Math.PI : 0) + (leg.kind === 'hind' ? Math.PI : 0);
      }

      let targetY = -.405;
      let targetZ = leg.kind === 'front' ? -.015 : .015;
      let pawPitch = 0;

      if (locomotion) {
        const stride = running ? .145 : .105;
        const liftHeight = running ? .105 : .065;
        // A distinct stance and swing arc keeps the paw close to the ground
        // for most of the cycle and lifts it only during recovery.
        const cycle = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const normalized = cycle / (Math.PI * 2);
        const stance = .62;
        let footTravel;
        let lift = 0;
        const inStance = normalized < stance;
        if (inStance) {
          const u = normalized / stance;
          footTravel = .5 - u;
          // Capture the paw's world position once when it lands. Keeping this
          // point fixed while the body advances prevents the planted foot
          // from sliding backward with the procedural stride.
          if (!leg.wasStance && leg.paw) {
            leg.lockedWorld = leg.paw.getWorldPosition(new THREE.Vector3());
          }
          leg.wasStance = true;
        } else {
          const u = (normalized - stance) / (1 - stance);
          footTravel = -.5 + u;
          lift = Math.sin(Math.PI * u) * liftHeight;
          leg.wasStance = false;
          leg.lockedWorld = null;
        }
        targetZ += footTravel * stride * 2;
        targetY += lift;
        pawPitch = lift > .005 ? -.10 : 0;

        if (inStance && leg.lockedWorld && leg.upper?.parent) {
          // The actor may translate/turn while the paw stays in world space.
          // Convert the lock into the upper bone parent's local coordinates,
          // then express it relative to the upper joint for the 2-bone solver.
          const localLock = leg.upper.parent.worldToLocal(leg.lockedWorld.clone());
          targetY = localLock.y - leg.upper.position.y;
          targetZ = localLock.z - leg.upper.position.z;
          pawPitch = 0;
        }
      } else if (mode === 'jump') {
        targetY = leg.kind === 'front' ? -.30 : -.34;
        targetZ = leg.kind === 'front' ? -.10 : .08;
        pawPitch = -.12;
      } else if (mode === 'sit') {
        targetY = leg.kind === 'hind' ? -.30 : -.40;
        targetZ = leg.kind === 'hind' ? .12 : -.02;
        pawPitch = leg.kind === 'hind' ? .15 : 0;
      } else if (mode === 'rest') {
        targetY = -.34;
        targetZ = leg.kind === 'hind' ? .12 : -.04;
      } else if (mode === 'groom' && leg.kind === 'front') {
        targetY = leg.right ? -.25 : -.29;
        targetZ = -.12;
        pawPitch = -.22;
      } else if (mode === 'stretch') {
        targetY = leg.kind === 'front' ? -.40 : -.36;
        targetZ = leg.kind === 'front' ? -.16 : .10;
      }
      solveTwoBone(leg, targetY, targetZ, pawPitch);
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
