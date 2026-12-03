# ASTRA Quadruped — animation rig

## Reference model
The built-in cat sample is the reference character used by the studio. It uses a continuous skinned metaball body and a 23-bone quadruped rig: pelvis, spine, chest, neck, head, four tail segments, and three joints per leg.

## Procedural animation
The animation controller includes idle, walk, run, jump, roll, rest, sit, stretch, and grooming modes. Locomotion uses alternating feline gait phases, torso flexion, head stabilization, body bounce, and tail balance.

## Paw inverse kinematics
Walk and run poses use a two-segment planar IK approximation for each leg. The solver derives upper- and lower-joint angles from a paw target, clamps the target to the reachable range, and adjusts paw pitch during swing.

## Current limitations
- Paw locking is a first-pass contact approximation. It is not yet a full 3D ground-plane solver, and contact can still drift during sharp turns or large body rotations.
- IK is solved in the leg's local Y/Z plane; lateral foot placement is not solved independently.
- Muscle masses are still represented by broad blended volumes; fine muscle deformation and separate hock articulation remain future refinements.

## Next animation tasks
1. Add more anatomical deformation around elbows, hocks, wrists, and paws.
2. Improve contact stability during sharp turns and changes of direction.
3. Refine gait transitions and validate all poses in the studio.
