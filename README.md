# Animal Motion Studio

React + Three.js + WebGL prototype for loading animal GLB/GLTF models, inspecting embedded skeletons and clips, procedural quadruped motion previews, and WASD navigation.

## Run locally
```bash
npm install
npm run dev
```

## Current limitations
- Automatic rigging is heuristic, not production-grade AI auto-rigging. It works best with a clean quadruped mesh aligned Y-up and length along Z.
- Generated motions are procedural previews, not learned biomechanical motion capture.
- Existing GLB animation clips can be detected and played. Exporting new clips is not implemented yet.
- Skinning quality depends heavily on model topology, pose, orientation, and mesh hierarchy.
