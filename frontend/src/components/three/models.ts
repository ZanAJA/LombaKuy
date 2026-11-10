import { assemblyHero } from "./assemblyHero";

import { BoxGeometry, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, CanvasTexture, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3 } from "three";

import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import type { ArtworkKind } from "./types";



const palette = { paper: "#FFFFFF", navy: "#000000", indigo: "#000000", ice: "#D9D9D9", silver: "#D9D9D9", lavender: "#D9D9D9" };

type Finish = MeshStandardMaterial | MeshPhysicalMaterial;



function finishes() {

  const glass = new MeshPhysicalMaterial({

    color: palette.paper, roughness: .035, metalness: .12,

    transparent: true, opacity: .48, depthWrite: false, side: DoubleSide,

    transmission: .12, thickness: .025, ior: 1.45, clearcoat: 1, envMapIntensity: 1.7,

  });

  // Clear at the center, reflective at grazing angles, like a studio glass shell.

  glass.onBeforeCompile = shader => {

    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `

      float edgeReflection = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.4);

      diffuseColor.a *= mix(0.08, 1.0, edgeReflection);

      #include <opaque_fragment>

    `);

  };

  return {

    pearl: new MeshPhysicalMaterial({ color: palette.paper, metalness: .08, roughness: .16, clearcoat: 1, clearcoatRoughness: .1 }),

    silver: new MeshStandardMaterial({ color: palette.silver, metalness: .95, roughness: .12 }),

    navy: new MeshPhysicalMaterial({ color: palette.navy, metalness: .48, roughness: .22, clearcoat: 1, clearcoatRoughness: .12 }),

    ice: new MeshPhysicalMaterial({ color: palette.ice, metalness: .36, roughness: .2, clearcoat: 1, clearcoatRoughness: .12 }),

    indigo: new MeshStandardMaterial({ color: palette.indigo, metalness: .36, roughness: .24 }),

    glass,

    glassEdge: new MeshPhysicalMaterial({ color: palette.silver, metalness: .85, roughness: .16, clearcoat: 1 }),

    orb: new MeshPhysicalMaterial({ color: palette.lavender, metalness: .12, roughness: .09, transparent: true, opacity: .56, depthWrite: false, clearcoat: 1 }),

    glow: new MeshStandardMaterial({ color: palette.ice, emissive: palette.ice, emissiveIntensity: .55, roughness: .3 }),

  };

}



function rounded(width: number, height: number, depth: number, radius: number, finish: Finish) {

  return new Mesh(new RoundedBoxGeometry(width, height, depth, 3, radius), finish);

}



function sphere(radius: number, finish: Finish) {

  return new Mesh(new SphereGeometry(radius, 32, 20), finish);

}



function starShape(radius: number) {

  const shape = new Shape();

  for (let point = 0; point < 8; point++) {

    const angle = Math.PI / 2 + point * Math.PI / 4;

    const length = point % 2 === 0 ? radius : radius * .25;

    const horizontal = Math.cos(angle) * length;

    const vertical = Math.sin(angle) * length;

    if (point === 0) shape.moveTo(horizontal, vertical); else shape.lineTo(horizontal, vertical);

  }

  shape.closePath();

  return shape;

}



function extrude(shape: Shape, depth: number, finish: Finish, bevel = .035) {

  return new Mesh(new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSegments: 6, steps: 1, bevelSize: bevel, bevelThickness: bevel, curveSegments: 24 }), finish);

}



function curvedPage(direction: -1 | 1, finish: Finish, thickness = .09) {

  const segments = 24;

  const rows = 16;

  const vertices: number[] = [];

  const indices: number[] = [];

  for (let column = 0; column <= segments; column++) {

    const across = column / segments;

    const top = .1 + .55 * Math.sin(across * Math.PI / 2) + .16 * Math.sin(across * Math.PI);

    const bottom = -.95 + .47 * across;

    for (let row = 0; row <= rows; row++) {

      const up = row / rows;

      vertices.push(

        direction * (.055 + 1.29 * across),

        bottom + (top - bottom) * up,

        .35 + .40 * (1 - across * across) + .16 * Math.sin(Math.PI * across) * Math.sin(Math.PI * up),

      );

    }

  }

  for (let column = 0; column < segments; column++) {

    for (let row = 0; row < rows; row++) {

      const a = column * (rows + 1) + row;

      const b = (column + 1) * (rows + 1) + row;

      const c = a + 1;

      const d = b + 1;

      if (direction === 1) indices.push(a, b, c, b, d, c);

      else indices.push(a, c, b, b, c, d);

    }

  }

  // Close the curved sheet: its edge and back must remain solid when rotated.

  const frontCount = vertices.length / 3;

  const frontIndices = [...indices];

  for (let vertex = 0; vertex < frontCount; vertex++) {

    vertices.push(vertices[vertex * 3], vertices[vertex * 3 + 1], vertices[vertex * 3 + 2] - thickness);

  }

  for (let index = 0; index < frontIndices.length; index += 3) {

    indices.push(frontIndices[index] + frontCount, frontIndices[index + 2] + frontCount, frontIndices[index + 1] + frontCount);

  }

  const edge = (a: number, b: number) => {

    if (direction === 1) indices.push(a, a + frontCount, b, b, a + frontCount, b + frontCount);

    else indices.push(a, b, a + frontCount, b, b + frontCount, a + frontCount);

  };

  for (let column = 0; column < segments; column++) {

    edge(column * (rows + 1), (column + 1) * (rows + 1));

    edge((column + 1) * (rows + 1) + rows, column * (rows + 1) + rows);

  }

  for (let row = 0; row < rows; row++) {

    edge(row + 1, row);

    edge(segments * (rows + 1) + row, segments * (rows + 1) + row + 1);

  }

  const geometry = new BufferGeometry();

  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));

  geometry.setIndex(indices);

  geometry.computeVertexNormals();

  return new Mesh(geometry, finish);

}



function bookMark(materials: ReturnType<typeof finishes>) {

  const group = new Group();

  for (const direction of [-1, 1] as const) {

    const cover = curvedPage(direction, direction === -1 ? materials.navy : materials.ice, .15);

    cover.scale.set(1.04, 1.05, 1);

    cover.position.z = -.24;

    group.add(cover);

    for (let layer = 0; layer < 4; layer++) {

      const page = curvedPage(direction, materials.pearl, .025);

      page.position.z = -.18 + layer * .04;

      group.add(page);

    }

    group.add(curvedPage(direction, direction === -1 ? materials.navy : materials.ice));

  }

  const star = extrude(starShape(.57), .24, materials.silver, .07);

  star.position.set(0, 1.34, .22);

  group.add(star);

  return group;

}



function competitionPodium(materials: ReturnType<typeof finishes>) {

  const group = new Group();

  const bronze = new MeshPhysicalMaterial({ color: '#000000', metalness: .48, roughness: .32, clearcoat: .45 });

  const silver = new MeshPhysicalMaterial({ color: '#D9D9D9', metalness: .6, roughness: .3, clearcoat: .4 });

  const gold = new MeshPhysicalMaterial({ color: '#D9D9D9', metalness: .55, roughness: .28, clearcoat: .5 });

  const porcelain = new MeshPhysicalMaterial({ color: '#FFFFFF', metalness: 0, roughness: .72, clearcoat: .04, envMapIntensity: .3 });

  const finishes = [bronze, gold, silver];

  const ranks = [3, 1, 2];

  const heights = [.55, 1.25, .85];

  const base = rounded(4.05, .15, 1.6, .06, materials.silver);

  base.position.y = -1.8;

  group.add(base);

  function limb(parent: Group, from: number[], to: number[], radius: number, finish: Finish) {

    const a = new Vector3(...from);

    const b = new Vector3(...to);

    const part = new Mesh(new CapsuleGeometry(radius, a.distanceTo(b), 8, 16), finish);

    part.position.copy(a.clone().add(b).multiplyScalar(.5));

    part.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.sub(a).normalize());

    parent.add(part);

  }

  for (let i = 0; i < 3; i++) {

    const finish = finishes[i];

    const height = heights[i];

    const x = (i - 1) * 1.27;

    const step = new Group();

    step.name = `podium-step-${i}`;

    step.position.set(x, -1.7, 0);

    step.userData.height = height;

    const body = rounded(1.15, height, 1.35, .065, materials.navy);

    body.position.y = height / 2;

    const cap = rounded(1.16, .06, 1.36, .025, finish);

    cap.position.y = height;

    step.add(body, cap);

    const canvas = document.createElement('canvas');

    canvas.width = canvas.height = 128;

    const context = canvas.getContext('2d')!;

    context.fillStyle = ['#000000', '#D9D9D9', '#FFFFFF'][i];

    context.font = '700 80px Arial'; context.textAlign = 'center'; context.textBaseline = 'middle';

    context.fillText(String(ranks[i]), 64, 66);

    const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace;

    const number = new Mesh(new BoxGeometry(.32, .32, .001), new MeshStandardMaterial({ map: texture, transparent: true, roughness: .5, depthWrite: false }));

    number.position.set(0, height * .52, .679);

    step.add(number); group.add(step);



    const person = new Group();

    person.name = `podium-person-${i}`;

    person.position.set(x, -1.7 + height + .04, 0);

    for (const side of [-1, 1]) {

      const foot = sphere(1, porcelain); foot.scale.set(.12, .085, .20); foot.position.set(side * .145, .08, .10); person.add(foot);

      limb(person, [side * .145, .16, 0], [side * .12, .61, 0], .11, porcelain);

    }

    const upper = new Group(); upper.name = `podium-upper-${i}`;

    const bodyCurve = new CatmullRomCurve3([

      new Vector3(0,.40,0), new Vector3(.16,.43,0), new Vector3(.225,.56,0),

      new Vector3(.22,.75,0), new Vector3(.19,.95,0), new Vector3(.13,1.08,0), new Vector3(.07,1.13,0), new Vector3(0,1.14,0),

    ]);

    const torso = new Mesh(new LatheGeometry(bodyCurve.getPoints(40).map(p => new Vector2(Math.max(0,p.x),p.y)), 40), porcelain);

    torso.scale.z = .8;

    const neck = sphere(.09, porcelain); neck.position.y = 1.15;

    const head = sphere(.30, porcelain); head.scale.set(1,1.04,.95); head.position.set(0, 1.45, 0);

    upper.add(torso, neck, head);

    // Soft continuous capsule limbs meet the torso and hold each award.

    for (const side of [-1, 1]) {

      limb(upper, [side * .16, 1.0, 0], [side * .31, .82, .16], .075, porcelain);

      limb(upper, [side * .31, .82, .16], [side * (i === 1 ? .27 : .14), .98, .42], .07, porcelain);

      const hand = sphere(.085, porcelain); hand.scale.set(.85,1.15,.8); hand.position.set(side * (i === 1 ? .27 : .14), .98, .42); upper.add(hand);

    }

    if (i === 1) {

      const trophy = new Group(); trophy.name = 'gold-trophy';

      const profile = [[.065,0],[.09,.04],[.15,.12],[.21,.24],[.22,.3],[.185,.3],[.175,.24],[.12,.13],[.055,.055]].map(([x,y]) => new Vector2(x,y));

      const cup = new Mesh(new LatheGeometry(profile, 40), gold); cup.position.y = .96;

      const stem = new Mesh(new CylinderGeometry(.045,.05,.16,16),gold); stem.position.y = .9;

      const stand = rounded(.25,.06,.2,.02,gold); stand.position.y = .8;

      trophy.add(cup,stem,stand);

      for (const side of [-1,1]) {

        const handle = new Mesh(new TorusGeometry(.12,.028,10,32),gold); handle.scale.x = .8; handle.position.set(side*.22,1.1,0); trophy.add(handle);

      }

      trophy.position.z = .44; upper.add(trophy);

    } else {

      for (const side of [-1,1]) limb(upper,[side*.13,1.07,.16],[0,.89,.39],.025,materials.indigo);

      const medal = new Mesh(new CylinderGeometry(.17,.17,.065,40),finish); medal.rotation.x = Math.PI/2; medal.position.set(0,.94,.45);

      const rim = new Mesh(new TorusGeometry(.145,.016,10,40),finish); rim.position.set(0,.94,.49);

      const inset = extrude(starShape(.075),.012,finish,.005); inset.position.set(0,.94,.49);

      upper.add(medal,rim,inset);

    }

    person.add(upper); group.add(person);

  }

  group.rotation.set(.02,-.18,0);

  return group;

}



function discovery(materials: ReturnType<typeof finishes>) {

  const group = new Group();

  const porcelain = new MeshPhysicalMaterial({ color: '#FFFFFF', roughness: .72, metalness: 0, envMapIntensity: .3 });

  const platform = rounded(4.05,.17,1.9,.12,materials.silver);

  platform.position.y = -1.42;

  const surface = rounded(3.94,.035,1.8,.10,materials.indigo);

  surface.position.y = -1.315;

  group.add(platform,surface);

  const contours = [

    [[7,24],[29,8],[29,72],[46,72],[60,88],[7,88]],

    [[35,47],[70,12],[88,12],[88,33],[80,25],[57,48],[43,60],[35,67]],

    [[43,60],[57,48],[93,88],[68,88]],

  ];

  contours.forEach((points,i) => {

    const shape = new Shape();

    points.forEach(([x,y],j)=>{ if(j===0) shape.moveTo((x-50)*.023,(48-y)*.023); else shape.lineTo((x-50)*.023,(48-y)*.023); });

    shape.closePath();

    const piece = extrude(shape,.19,[materials.ice,materials.pearl,materials.silver][i],.025);

    piece.name = `team-piece-${i}`;

    piece.position.set(0,1.20,.15);

    piece.scale.setScalar(.76);

    group.add(piece);

  });

  const rigs = Array.from({ length: 3 }, (_, i) => {

    const person = new Group(); person.name = `team-person-${i}`;

    const torso = sphere(1, porcelain); torso.scale.set(.20,.31,.15); torso.position.y=.67;

    const head = sphere(.25, porcelain); head.position.y=1.19;

    person.add(torso, head);

    const legs = [-1,1].map(side => {

      const leg = new Group(); leg.position.set(side*.12,.48,0);

      const shin = new Mesh(new CapsuleGeometry(.085,.29,6,12),porcelain); shin.position.y=-.17;

      const foot = sphere(1,porcelain); foot.scale.set(.105,.07,.16); foot.position.set(0,-.41,.07);

      leg.add(shin,foot); person.add(leg); return leg;

    });

    const arms = [-1,1].map(side => {

      const upper = new Mesh(new CapsuleGeometry(.065,.34,6,12),porcelain);

      const fore = new Mesh(new CapsuleGeometry(.06,.34,6,12),porcelain);

      const hand = sphere(.075,porcelain); person.add(upper,fore,hand);

      return { side, upper, fore, hand };

    });

    group.add(person); return { person, legs, arms, head };

  });

  const ease = (a:number,b:number,t:number) => { const x=Math.max(0,Math.min(1,(t-a)/(b-a))); return x*x*(3-2*x); };

  const axis = new Vector3(0,1,0);

  const grips = [new Vector3(-.55,-.60,.27),new Vector3(-.22,-.35,.27),new Vector3(.57,-.60,.27)];

  const seat = new Vector3(0,.85,.05);

  const link = (mesh:Mesh,a:Vector3,b:Vector3) => {

    mesh.position.copy(a).lerp(b,.5); mesh.quaternion.setFromUnitVectors(axis,b.clone().sub(a).normalize());

    mesh.scale.y=a.distanceTo(b)/.47;

  };

  group.userData.animate = (seconds:number) => {

    const t=seconds%18;

    // Reverse the choreography to dismantle and carry away; no teleport at loop boundary.

    const stage=t<10 ? t : (18-t)*1.25;

    rigs.forEach((rig,i) => {

      const approach=ease(.3+i*.3,2.8+i*.3,stage);

      const lift=ease(3+i*.65,5.3+i*.65,stage);

      const release=ease(7,7.7,stage);

      const home=(i-1)*1.45;

      const destination=(i-1)*.66;

      rig.person.position.set(home+(destination-home)*approach,-1.29,.46);

      const walking=Math.sin(approach*Math.PI);

      rig.legs.forEach((leg,j)=>leg.rotation.x=Math.sin(stage*9+j*Math.PI)*.38*walking);

      rig.person.position.y+=Math.abs(Math.sin(stage*9))*.035*walking;

      rig.head.rotation.z=(i-1)*-.10*lift;

      const piece=group.getObjectByName(`team-piece-${i}`)!;

      const carry=new Vector3(rig.person.position.x-grips[i].x,-.35-grips[i].y,.48);

      piece.position.copy(carry).lerp(seat,lift);

      piece.rotation.z=(i-1)*.12*(1-lift);

      piece.updateMatrix();

      rig.arms.forEach(({side,upper,fore,hand})=>{

        const grip=grips[i].clone(); grip.x+=side*.12;

        const target=grip.applyMatrix4(piece.matrix).sub(rig.person.position);

        const rest=new Vector3(side*.23,.45,.12);

        target.lerp(rest,release);

        const shoulder=new Vector3(side*.17,.85,0);

        const delta=target.clone().sub(shoulder);

        const distance=Math.min(.92,delta.length());

        const direction=delta.normalize();

        const elbow=shoulder.clone().addScaledVector(direction,distance/2);

        const bendAxis=new Vector3(side*(1-.82*release),-.35,.45-1.45*release);
        const bend=bendAxis.clone().addScaledVector(direction,-bendAxis.dot(direction)).normalize();

        elbow.addScaledVector(bend,Math.sqrt(.47*.47-distance*distance/4));

        link(upper,shoulder,elbow); link(fore,elbow,target); hand.position.copy(target);

      });

    });

    group.userData.phase=stage<3?'carry':stage<7?'assemble':'release';

  };

  group.userData.animate(8.5);

  group.rotation.set(.02,-.12,0);

  group.scale.setScalar(.9);

  return group;

}



export function createArtwork(kind: ArtworkKind) {

  const materials = finishes();

  const root = new Group();

  let sculpture: Group;

  if (kind === "hero") sculpture = assemblyHero();

  else if (kind === "podium") sculpture = competitionPodium(materials);

  else if (kind === "discovery") sculpture = discovery(materials);

  else {

    sculpture = bookMark(materials);

    sculpture.rotation.set(-.12, -.25, .08);

    sculpture.position.y = .35;

    const podium = new Mesh(new CylinderGeometry(1.6, 1.65, .32, 64), materials.pearl);

    podium.position.set(0, -1.2, -.1);

    root.add(podium);

  }

  root.add(sculpture);

  if (kind === "hero") root.position.y = -.02;

  const satellites: Mesh[] = [];

  if (kind === "emblem") {

    const positions = [[-1.45, 1.1, -.3], [1.6, .5, .2]];

    positions.forEach(([horizontal, vertical, depth], index) => {

      const orb = sphere(index === 0 ? .16 : .1, index === 1 ? materials.silver : materials.ice);

      orb.position.set(horizontal, vertical, depth);

      orb.userData.baseY = vertical;

      satellites.push(orb);

      root.add(orb);

    });

  }

  const animate = (seconds: number) => {

    if (kind === 'discovery') {

      sculpture.userData.animate(seconds);

      sculpture.position.y = 0;

      return;

    }

    if (kind === 'podium') {

      const phase = seconds * Math.PI * 2 / 8;

      for (let i = 0; i < 3; i++) {

        const step = sculpture.getObjectByName(`podium-step-${i}`)!;

        step.scale.y = .94 + .06 * Math.cos(phase - i * .7);

        const person = sculpture.getObjectByName(`podium-person-${i}`)!;

        person.position.y = -1.7 + Number(step.userData.height) * step.scale.y + .04;

        const upper = sculpture.getObjectByName(`podium-upper-${i}`)!;

        upper.rotation.z = Math.sin(phase + i) * .035;

        upper.rotation.x = Math.sin(phase + i) * .025;

      }

      sculpture.rotation.y += Math.sin(phase) * .06;

      return;

    }

    if (kind === 'hero') sculpture.userData.animate(seconds);

  };

  return { root, sculpture, satellites, animate, materials: Object.values(materials) };

}

