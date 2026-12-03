# ASTRA Quadruped — animation rig

## Reference model
The built-in cat sample is the reference character used by the studio. It uses a continuous skinned metaball body and a 21-bone quadruped rig: pelvis, spine, chest, neck, head, four tail segments, and three joints per leg.

## Procedural animation
The animation controller includes idle, walk, run, jump, roll, rest, sit, stretch, and grooming modes. Locomotion uses alternating feline gait phases, torso flexion, head stabilization, body bounce, and tail balance.

## Paw inverse kinematics
Walk and run poses use a two-segment planar IK approximation for each leg. The solver derives upper- and lower-joint angles from a paw target, clamps the target to the reachable range, and adjusts paw pitch during swing.

## Current limitations
- Paw targets are currently procedural and are not yet locked in world space during stance, so some foot sliding may remain.
- IK is solved in the leg's local Y/Z plane; it is not a full 3D contact solver.
- Shoulder and pelvis weight transfer remain an upcoming refinement.

## Next animation tasks
1. Lock planted paws in world space during stance.
2. Improve shoulder and pelvis weight transfer.
3. Refine gait transitions and validate all poses in the studio.
