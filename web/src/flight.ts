import * as T from "three";

// One shared wing silhouette for the whole flock, including its lake reflection.
export function butterflies(scene: T.Scene, high: boolean, rare: boolean) {
  const shape = new T.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(.23, .38, .34, .13, .13, .01);
  shape.bezierCurveTo(.28, -.09, .1, -.22, 0, -.04);
  shape.closePath();
  const geometry = new T.ShapeGeometry(shape, 6);
  const material = new T.MeshBasicMaterial({side:T.DoubleSide});
  const count = high ? 9 : 5;
  const wings = new T.InstancedMesh(geometry, material, count * 2);
  const pivot = new T.Object3D();
  wings.frustumCulled = false;
  wings.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const colors = ["#ffb443","#ffeebe","#ff9d89","#b8adff"];
  for (let i=0; i<count; i++) {
    const tint = new T.Color(rare && !i ? "#4feaff" : colors[i%4]);
    wings.setColorAt(i*2, tint);
    wings.setColorAt(i*2+1, tint);
  }
  scene.add(wings);
  return {
    tick(t: number) {
      for (let i=0; i<count; i++) {
        const a = i*2.4 + t*(.39 + i*.014);
        const size = !i && rare ? 1.35 : .64 + (i%3)*.12;
        pivot.position.set(4.8*Math.sin(a), 1.35+.67*Math.cos(a*2)+.11*Math.sin(t*4+i), 6+2*Math.cos(a+i));
        pivot.scale.setScalar(size);
        const flap = .77+.62*Math.sin(20*t+i);
        for (let k=0;k<2;k++) {
          pivot.rotation.set(.18*Math.sin(a), k ? Math.PI-flap : flap, .34*Math.cos(a), "ZXY");
          pivot.updateMatrix();
          wings.setMatrixAt(i*2+k, pivot.matrix);
        }
      }
      wings.instanceMatrix.needsUpdate = true;
    },
    close() {
      scene.remove(wings);
      wings.dispose();
      material.dispose();
      geometry.dispose();
    },
  };
}
