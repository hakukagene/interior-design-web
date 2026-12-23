// Distances are measured in one room-to-room scroll interval. Nested parts
// travel relative to their support, so a lid always returns to its own pot.
export function separate(object,lift,depth=0,delay=0){
  object.userData.separation={lift,depth,delay};
  return object;
}

function ease(t){
  const x=Math.max(0,Math.min(1,t));
  return x*x*x*(10+x*(6*x-15));
}

function keyMotion(T,keys){
  const rest=keys.instanceMatrix.array.slice();
  const matrix=new T.Matrix4();
  keys.instanceMatrix.setUsage(T.DynamicDrawUsage);
  keys.frustumCulled=false;
  return distance=>{
    for(let i=0;i<keys.count;i++){
      matrix.fromArray(rest,i*16);
      const m=matrix.elements;
      const phase=.025+.11*(m[12]+.26)+.28*(m[14]+.07);
      const lift=ease((distance-phase)/.29);
      m[13]+=lift*(.071-.32*m[14]+.011*Math.sin(i*1.7));
      const scale=1-ease((distance-phase-.19)/.22);
      m[0]*=scale;m[5]*=scale;m[10]*=scale;
      keys.setMatrixAt(i,matrix);
    }
    keys.instanceMatrix.needsUpdate=true;
  };
}

export function detailMotion(T,node){
  const steps=[];
  node.updateWorldMatrix(true,true);
  node.traverse(object=>{
    if(object.userData.looseKeys)steps.push(keyMotion(T,object));
    const motion=object.userData.separation;
    if(!motion)return;
    const {lift,depth,delay}=motion;
    // Avoid applying the full collapse twice to a child and its carrier.
    let nested=false;
    for(let p=object.parent;p;p=p.parent){
      if(p.userData.separation){nested=true;break}
    }
    const start=object.position.clone(),size=object.scale.clone(),rest=object.quaternion.clone();
    const center=new T.Box3().setFromObject(object).getCenter(new T.Vector3());
    object.parent.worldToLocal(center);
    const pivot=center.clone().sub(start).applyQuaternion(rest.clone().invert());
    const offset=new T.Vector3(0,lift,depth);
    const tilt=Math.sin(steps.length*2.39+.7);
    const turn=new T.Quaternion().setFromEuler(
      new T.Euler(.052*tilt,.135*tilt,.038*tilt)).multiply(rest);
    const delta=new T.Vector3();
    steps.push(distance=>{
      const t=distance-delay;
      const travel=ease(t/.40);
      const scale=1-(nested?.32:1)*ease((t-.22)/.295);
      object.visible=scale>0;
      if(!object.visible)return;
      if(t<=0){
        object.position.copy(start);object.scale.copy(size);object.quaternion.copy(rest);
        return;
      }
      object.quaternion.copy(rest).slerp(turn,travel);
      object.scale.copy(size).multiplyScalar(scale);
      // Rotate and shrink around the visual center, even for off-center meshes.
      delta.copy(pivot).applyQuaternion(object.quaternion).multiplyScalar(scale);
      object.position.copy(center).sub(delta).addScaledVector(offset,travel);
    });
  });
  // The first third releases the loose objects. Keep this clock symmetric
  // so changing scroll direction retraces the exact same poses.
  return distance=>{
    const local=distance/.62;
    for(const step of steps)step(local);
  };
}
