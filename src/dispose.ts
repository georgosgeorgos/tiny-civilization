import * as THREE from "three";

export type DisposeOptions = {
  /** Shared geometries that must NOT be disposed when removing individual meshes. */
  skipGeometries?: ReadonlySet<THREE.BufferGeometry>;
  /** Shared materials that must NOT be disposed when removing individual meshes. */
  skipMaterials?: ReadonlySet<THREE.Material>;
};

/**
 * Safely dispose all non-shared geometries and materials under a Three.js Object3D subtree.
 */
export function disposeObject3D(root: THREE.Object3D, options: DisposeOptions = {}): { geometries: number; materials: number } {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  let geometries = 0;
  let materials = 0;

  root.traverse((node) => {
    const mesh = node as THREE.Mesh | THREE.Line | THREE.Points;
    const geo = mesh.geometry;
    if (geo && !seenGeo.has(geo) && !options.skipGeometries?.has(geo)) {
      seenGeo.add(geo);
      geo.dispose();
      geometries += 1;
    }
    const mat = mesh.material;
    if (mat) {
      const list = Array.isArray(mat) ? mat : [mat];
      for (const m of list) {
        if (!seenMat.has(m) && !options.skipMaterials?.has(m)) {
          seenMat.add(m);
          m.dispose();
          materials += 1;
        }
      }
    }
  });

  return { geometries, materials };
}
