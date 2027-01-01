/* 把全身水彩插畫貼到可彎曲的平面網格。座標從圖稿左上角起算。 */
function createPaintedRanchArt(THREE,subject,flat=false,clay=false){
  const images=new Map();
  const cameraQ=new THREE.Quaternion();
  const forwardQ=new THREE.Quaternion();
  const smooth=THREE.MathUtils.smoothstep;
  const rigs={
    horse:{neck:[.34,.46],tail:[.805,.38],legs:[[.266,.590,.216,.970,.055],[.328,.593,.345,.982,.043],[.686,.579,.637,.974,.059],[.752,.594,.802,.980,.053]],seat:[.525,.283]},
    cow:{neck:[.35,.49],tail:[.88,.27],legs:[[.295,.62,.264,.960,.043],[.382,.63,.374,.977,.048],[.681,.62,.648,.964,.053],[.850,.63,.843,.975,.050]]},
    donkey:{neck:[.335,.46],tail:[.885,.43],legs:[[.295,.60,.260,.970,.043],[.394,.613,.412,.982,.048],[.719,.60,.692,.967,.054],[.834,.60,.883,.981,.048]]},
    sheep:{neck:[.31,.49],tail:[.89,.42],legs:[[.254,.66,.220,.961,.051],[.372,.670,.374,.982,.048],[.701,.657,.653,.951,.056],[.837,.68,.851,.979,.054]]},
    rabbit:{neck:[.36,.633],tail:[.888,.612],legs:[[.271,.739,.156,.953,.088],[.374,.746,.358,.980,.062],[.640,.741,.597,.952,.089],[.831,.739,.868,.979,.086]]},
    collie:{neck:[.32,.502],tail:[.805,.50],legs:[[.222,.602,.159,.950,.040],[.313,.62,.300,.975,.053],[.601,.589,.596,.918,.049],[.711,.597,.759,.960,.049]]},
  };

  rigs.pinto=rigs.horse;
  rigs.grey=rigs.horse;

  function source(kind){
    if(!images.has(kind)){
      const asset={ready:false,picking:null};
      if(clay){asset.texture=new THREE.Texture();images.set(kind,asset);return asset;}      // 黏土偶會換掉整張水彩圖,不用下載
      asset.texture=new THREE.TextureLoader().load(`img/ranch/${kind}.webp`,texture=>{
        asset.aspect=texture.image.width/texture.image.height;
        const mask=document.createElement("canvas");
        mask.width=128; mask.height=128;
        const context=mask.getContext("2d",{willReadFrequently:true});
        context.drawImage(texture.image,0,0,128,128);
        asset.picking=context.getImageData(0,0,128,128).data;
        asset.ready=true;
      });
      asset.texture.colorSpace=THREE.SRGBColorSpace;
      asset.texture.anisotropy=4;
      images.set(kind,asset);
    }
    return images.get(kind);
  }

  function influence(u,v,leg){
    const [x,y,hoofX,hoofY,width]=leg;
    const depth=smooth(v,y-.035,y+.18);
    if(!depth)return 0;
    const along=THREE.MathUtils.clamp((v-y)/(hoofY-y),0,1);
    const center=THREE.MathUtils.lerp(x,hoofX,along);
    return depth*(1-smooth(Math.abs(u-center),width*.49,width*1.23));
  }

  return function bind(kind,root,height,color){
    const asset=source(kind);
    const rig=rigs[kind];
    const meshGeo=new THREE.PlaneGeometry(1,1,44,42);
    meshGeo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.50,0),1.05);
    const uv=meshGeo.attributes.uv;
    const position=meshGeo.attributes.position;
    position.setUsage(THREE.DynamicDrawUsage);
    const influences=[];
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=1-uv.getY(i);
      const legs=rig.legs.map(leg=>influence(u,v,leg));
      const weight=Math.max(...legs);
      const leg=legs.indexOf(weight);
      const neck=(1-smooth(u,rig.neck[0]-.11,rig.neck[0]+.12))*(1-smooth(v,.63,.82));
      const tail=smooth(u,rig.tail[0]+.02,rig.tail[0]+.18)*(1-smooth(v,.83,1.0));
      influences.push({u,v,neck,tail,leg,weight});
    }
    const material=new THREE.MeshBasicMaterial({
      map:asset.texture,transparent:true,alphaTest:.30,side:THREE.DoubleSide,toneMapped:false,
      color:kind==="rabbit"&&color!==undefined?color:0xffffff
    });
    // Hold the ink silhouette and coat markings while combining fine pigment marks into flat fills.
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
        vec4 fine=texture2D(map,vMapUv);
        ${flat?`
        // 剪紙:四個方向各取一小塊,用顏色最整齊的那塊,毛流會併成一片片俐落的色紙
        vec3 clean=fine.rgb;float calm=1e9;
        for(int qx=-1;qx<=1;qx+=2)for(int qy=-1;qy<=1;qy+=2){
          vec3 sum=vec3(0.),sq=vec3(0.);float n=.0001;
          for(int x=0;x<4;x++)for(int y=0;y<4;y++){
            vec4 t=textureLod(map,vMapUv+vec2(float(x*qx),float(y*qy))*.0046,1.);
            sum+=t.rgb*t.a;sq+=t.rgb*t.rgb*t.a;n+=t.a;
          }
          sum/=n;float v=dot(abs(sq/n-sum*sum),vec3(1.))/(.02+dot(sum,vec3(.33)));
          if(n>3.&&v<calm){calm=v;clean=sum;}
        }`:`
        vec3 clean=texture2D(map,vMapUv,1.8).rgb;
        clean=mix(fine.rgb,clean,.83);`}
        float tone=dot(clean,vec3(.28,.54,.18));
        float ramp=sqrt(max(.001,tone))*${flat?"5.":"8."};
        float band=(floor(ramp)+smoothstep(${flat?".42,.58":".30,.74"},fract(ramp)))/${flat?"5.":"8."};
        clean*=mix(1.,band*band/max(.025,tone),.63);
        diffuseColor*=vec4(clean,fine.a);
      `);
    };
    const mesh=new THREE.Mesh(meshGeo,material);
    mesh.frustumCulled=false;
    const hits=[];
    mesh.raycast=(raycaster,results)=>{
      if(!mesh.visible||!asset.picking)return;
      hits.length=0;
      THREE.Mesh.prototype.raycast.call(mesh,raycaster,hits);
      for(const hit of hits){
        const u=Math.min(127,Math.max(0,Math.floor(hit.uv.x*128)));
        const v=Math.min(127,Math.max(0,Math.floor((1-hit.uv.y)*128)));
        if(asset.picking[(v*128+u)*4+3]>=77)results.push(hit);
      }
    };
    mesh.visible=false;
    root.add(mesh);
    subject(mesh,root);
    const art={ready:false,width:0,height:height*1.10,seat:rig.seat};
    const transform=(anchor,angle)=>({anchor,cos:Math.cos(angle),sin:Math.sin(angle)});

    function bend(u,v,rotation,aspect,amount){
      const {anchor,cos,sin}=rotation;
      const x=(u-anchor[0])*aspect,y=v-anchor[1];
      return [u+((x*cos-y*sin)-x)/aspect*amount,v+((x*sin+y*cos)-y)*amount];
    }

    let previous="";
    function render(camera,pose,side,flatten){
      if(!asset.ready)return art;
      mesh.visible=true;
      const aspect=asset.aspect;
      art.ready=true;
      art.width=art.height*aspect*flatten;
      root.getWorldQuaternion(forwardQ);
      cameraQ.copy(forwardQ).invert().multiply(camera.quaternion);
      mesh.quaternion.copy(cameraQ);
      mesh.scale.set(side*art.width,art.height,1);
      const key=JSON.stringify(pose);
      if(key===previous)return art;
      previous=key;
      const neckRotation=transform(rig.neck,-pose.head*.72);
      const tailRotation=transform(rig.tail,pose.tail*.42);

      for(let i=0;i<influences.length;i++){
        const {u,v,neck,tail,leg,weight}=influences[i];
        let x=u,y=v;
        if(neck>.001){
          [x,y]=bend(x,y,neckRotation,aspect,neck);
          x-=Math.max(0,pose.head)*.028*neck;
          const muzzleDrop=.22+.09*(1-smooth(u,.15,.28));
          y+=Math.max(0,pose.head)*muzzleDrop*neck;
          y+=pose.chew*.004*neck*smooth(v,.27,.58)*(1-smooth(u,.10,.30));
        }
        if(tail>.001)[x,y]=bend(x,y,tailRotation,aspect,tail);
        if(weight>.001){
          const [,hip,,foot]=rig.legs[leg];
          const t=THREE.MathUtils.clamp((v-hip)/(foot-hip),0,1);
          const lift=pose.lift[leg];
          const knee=4*t*(1-t)*(leg<2?-.032:.025)*lift;
          x+=(knee-t*pose.legs[leg]*(foot-hip))*weight/aspect;
          y+=t*weight*((kind==="rabbit"?0:pose.bob)-lift*.052);
        }
        position.setXYZ(i,x-.5,1-y-.038+pose.bob,0);
      }
      position.needsUpdate=true;
      return art;
    }
    return {render};
  };
}
