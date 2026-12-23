import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { makeBuilding } from "./models.ts";
import { EVOLUTION_ERAS, makeDilemmaRelic, makeDynastyBeacon, makeEraMonument } from "./era-monuments.ts";
import { makeTradeBoat } from "./trade-ships.ts";
import { disposeObject3D } from "./dispose.ts";

test("origin architecture styles produce distinct building geometry", () => {
  assert.ok(makeBuilding("hut", "camp").children.length >= 4, "frontier camps should render as clustered temporary shelter rather than a generic house");
  assert.ok(makeBuilding("farm", "agrarian").children.length > makeBuilding("farm", "rustic").children.length, "farming origins should visibly retain extra harvest infrastructure");
});

test("every EvolutionEra produces a valid 3D era monument with geometry", () => {
  for (const era of EVOLUTION_ERAS) {
    const monument = makeEraMonument(era);
    assert.equal(monument.userData.era, era);
    assert.ok(monument.children.length >= 4, `${era} monument should have rich multi-part geometry`);
  }
});

test("makeTradeBoat builds merchant vessel with cargo, wake, and night lantern", () => {
  let lanternCount = 0;
  const boat = makeTradeBoat(() => { lanternCount += 1; });
  assert.equal(lanternCount, 1);
  assert.ok(boat.userData.cargo);
  assert.ok(boat.userData.wake);
  assert.ok(boat.userData.lantern);
});

test("makeDilemmaRelic and makeDynastyBeacon construct valid 3D world drama meshes", () => {
  const relic = makeDilemmaRelic("grove-stewardship", 0);
  assert.equal(relic.userData.dilemmaRelic, "grove-stewardship");
  assert.ok(relic.children.length >= 2);

  const beacon = makeDynastyBeacon(2);
  assert.equal(beacon.userData.notableBeacon, true);
  assert.ok(beacon.geometry);
});

test("disposeObject3D disposes non-shared resources and preserves skipped shared ones", () => {
  const sharedGeo = new THREE.BoxGeometry(1, 1, 1);
  const ownedGeo = new THREE.SphereGeometry(0.5, 6, 6);
  const sharedMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ownedMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(sharedGeo, sharedMat), new THREE.Mesh(ownedGeo, ownedMat));

  const result = disposeObject3D(group, {
    skipGeometries: new Set([sharedGeo]),
    skipMaterials: new Set([sharedMat]),
  });
  assert.equal(result.geometries, 1);
  assert.equal(result.materials, 1);
});
