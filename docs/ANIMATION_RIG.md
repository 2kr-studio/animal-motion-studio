# ASTRA Quadruped — animation rig

## Reference model
The built-in cat sample is the reference character used by the studio. It uses a continuous skinned metaball body and a 27-bone quadruped rig: pelvis, spine, chest, neck, head, four tail segments, two front shoulder joints, and four articulated joints per leg: upper limb, lower limb, wrist or hock, and paw.

## Procedural animation
The animation controller includes idle, walk, run, jump, roll, rest, sit, stretch, and grooming modes. Locomotion uses alternating feline gait phases, torso flexion, head stabilization, body bounce, and tail balance.

## Distal limb articulation
Each front leg has a dedicated wrist joint; each hind leg has a hock joint. These joints provide an additional deformation and articulation point between the lower limb and paw. The IK endpoint accounts for the combined rest length of the distal joint and paw bone, while a small swing-phase flex keeps the paw orientation controlled.

## Paw inverse kinematics
Walk and run poses use a two-segment planar IK approximation for each leg. The solver derives upper- and lower-joint angles from a paw target, clamps the target to the reachable range, and adjusts paw pitch during swing.

## Skin deformation weights
The reference surface assigns its four GPU skin influences using distance to complete bone segments (parent-to-child), rather than distance to joint origins alone. A softened inverse-distance falloff improves continuity along long torso and limb segments while preserving the four-influence skinning limit.

## Pelvis and spinal deformation
The procedural gait now adds a small pelvis pitch and axial yaw alongside lateral weight transfer. Spine segments receive a phase-shifted flexion wave, with a delayed chest counter-rotation and subtle axial twist. The amplitudes are deliberately restrained so the silhouette remains stable while walking and running.

## Current limitations
- Paw locking is a first-pass contact approximation. It is not yet a full 3D ground-plane solver, and contact can still drift during sharp turns or large body rotations.
- IK is solved in the leg's local Y/Z plane; lateral foot placement is not solved independently.
- Muscle masses are still represented by broad blended volumes; fine muscle deformation and independent lateral foot placement remain future refinements.

## Next animation tasks
1. Improve contact stability during sharp turns and changes of direction.
2. Refine gait transitions and validate all poses in the studio.
3. Add fine deformation around toes, wrists, and hocks.
