/* 深度與角色遮罩讓墨線在全景和近景上有不同層次。 */
function createInkWorld(THREE,renderer,bright,paper=null){
  const buffer=new THREE.WebGLRenderTarget(1,1,{
    minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:true
  });
  buffer.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
  buffer.samples=Math.min(4,renderer.capabilities.maxSamples);
  const reserved=new THREE.WebGLRenderTarget(1,1,{
    minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false
  });
  const reservedScene=new THREE.Scene();
  const protectedObjects=new Map();
  const resolution={value:new THREE.Vector2(1,1)};
  const uniforms={
    painting:{value:buffer.texture},depthMap:{value:buffer.depthTexture},
    reserveMap:{value:reserved.texture},
    pixel:{value:new THREE.Vector2(1,1)},projection:{value:new THREE.Vector4()},
    close:{value:0},focusDepth:{value:30},unproject:{value:new THREE.Matrix4()}
  };

  function mark(object,group=null){
    if(protectedObjects.has(object))return;
    const proxy=object.clone(false);
    proxy.material=object.material.clone();
    proxy.material.transparent=false;
    proxy.material.depthTest=false;
    proxy.material.depthWrite=false;
    proxy.material.blending=THREE.NoBlending;
    proxy.material.fog=false;
    const maskColor=group?new THREE.Color(0x00ff00):new THREE.Color(0xff0000);
    proxy.material.customProgramCacheKey=()=>"storyboard-selection";
    proxy.userData.focusGroup=group;
    proxy.renderOrder=group?0:1000;
    proxy.material.onBeforeCompile=shader=>{
      shader.uniforms.originalDepth=uniforms.depthMap;
      shader.uniforms.originalSize=resolution;
      shader.uniforms.maskColor={value:maskColor};
      shader.fragmentShader=`
        uniform sampler2D originalDepth;
        uniform vec2 originalSize;
        uniform vec3 maskColor;
      `+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
        float front=texture2D(originalDepth,gl_FragCoord.xy/originalSize).r;
        if(gl_FragCoord.z>front+.000035)discard;
        diffuseColor=vec4(1.);
        outgoingLight=maskColor;
        #include <opaque_fragment>
      `);
    };
    proxy.matrixAutoUpdate=false;
    proxy.frustumCulled=false;
    protectedObjects.set(object,proxy);
    reservedScene.add(proxy);
  }

  const pass=new THREE.Scene();
  const view=new THREE.Camera();
  const material=new THREE.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 point;
      void main(){point=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:paper?paper.fragment:`
      uniform sampler2D painting,depthMap,reserveMap;
      uniform vec2 pixel;
      uniform float close,focusDepth;
      uniform vec4 projection;
      varying vec2 point;
      float paper(vec2 v){
        vec3 p=fract(vec3(v.xyx)*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float wash(vec2 p){
        vec2 b=floor(p),f=smoothstep(vec2(0.),vec2(1.),fract(p));
        return mix(mix(paper(b),paper(b+vec2(1.,0.)),f.x),mix(paper(b+vec2(0.,1.)),paper(b+1.),f.x),f.y);
      }
      float dist(vec2 p){
        float d=texture2D(depthMap,p).r;
        float z=2.*d-1.;
        return (projection.y-z*projection.w)/(projection.x-z*projection.z);
      }
      float solidShift(float color){
        float steps=color*8.;
        return (floor(steps)+smoothstep(.30,.72,fract(steps)))/8.;
      }
      float subjectAt(vec2 p){ return texture2D(reserveMap,p).g; }
      void main(){
        vec3 raw=texture2D(painting,point).rgb;
        vec2 offset=pixel;
        vec2 dx=vec2(offset.x,0.),dy=vec2(0.,offset.y);
        float center=dist(point);
        float axial=max(abs(dist(point+dx)+dist(point-dx)-2.*center),
          abs(dist(point+dy)+dist(point-dy)-2.*center));
        float ridge=smoothstep(.008,.035,axial/max(14.,center));
        vec3 l=texture2D(painting,point-dx).rgb,r=texture2D(painting,point+dx).rgb;
        vec3 b=texture2D(painting,point-dy).rgb,t=texture2D(painting,point+dy).rgb;
        float contrast=max(length(l-r),length(t-b));
        float edge=smoothstep(.16,.36,contrast);
        float horizon=1.-smoothstep(100.,260.,center);
        vec2 masks=texture2D(reserveMap,point).rg;
        // 中心主角的外框取自遮罩內緣，線條不會染到背景。
        vec2 ox=vec2(pixel.x*(1.25+close*1.1),0.);
        vec2 oy=vec2(0.,pixel.y*(1.25+close*1.1));
        float inside=min(min(subjectAt(point+ox),subjectAt(point-ox)),
          min(subjectAt(point+oy),subjectAt(point-oy)));
        float outline=masks.g*(1.-inside);
        float subject=masks.g*close;
        float behind=smoothstep(1.2,16.,center-focusDepth)*close;
        float aerial=smoothstep(42.,190.,center);
        float distant=max(behind,aerial*.72);
        float merge=(1.-edge)*(1.-ridge*horizon);
        vec3 softBase=mix(raw,(raw*2.+l+r+b+t)/6.,merge*.49);
        vec3 color=pow(max(softBase,vec3(.0001)),vec3(.48));
        float lum=dot(color,vec3(.29,.55,.16));
        color*=mix(1.,solidShift(lum)/max(.08,lum),.39);
        color=mix(color,vec3(lum),distant*.29);
        color=mix(color,vec3(.90,.97,1.),distant*.19);
        float inner=edge*mix(.35,.59,subject);
        float structure=ridge*horizon*mix(.40,.69,subject);
        float line=max(inner,structure)*(1.-distant*.66);
        line=max(line,outline*close*.91)*(1.-.6*masks.r);
        vec3 ink=mix(vec3(.13,.24,.30),vec3(.08,.16,.22),subject);
        if(${bright?"true":"false"}){
          color=mix(vec3(lum),color,1.27);
          color=(color-.5)*1.08+.52;
          ink=vec3(.24,.13,.075);
        }else{
          vec2 uv=gl_FragCoord.xy;
          float fiber=paper(uv)-.5;
          float stain=.6*wash(uv*.07)+.4*wash(uv*.22)-.5;
          color=mix(vec3(lum),color,.91);
          color=mix(color,vec3(.992,.979,.955),.06);
          color+=.065*fiber+.085*stain;
          ink=vec3(.24,.15,.10);
          line*=.84+.34*stain;
        }
        gl_FragColor=vec4(mix(color,ink,line),1.);
      }
    `
  });
  pass.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),material));
  const size=new THREE.Vector2();
  const black=new THREE.Color();
  const clearColor=new THREE.Color();
  return {
    protect:object=>mark(object),
    subject:(object,group)=>mark(object,group),
    render(scene,camera,orbitTarget,subject,companion=null){
      const distance=camera.position.distanceTo(orbitTarget);
      uniforms.close.value=1-THREE.MathUtils.smoothstep(distance,13,34);
      uniforms.focusDepth.value=distance;
      renderer.getDrawingBufferSize(size);
      if(size.x!==buffer.width||size.y!==buffer.height){
        buffer.setSize(size.x,size.y);
        reserved.setSize(size.x,size.y);
        resolution.value.copy(size);
        uniforms.pixel.value.set(1/size.x,1/size.y);
      }
      const m=camera.projectionMatrix.elements;
      uniforms.projection.value.set(m[10],m[14],m[11],m[15]);
      renderer.setRenderTarget(buffer);
      renderer.render(scene,camera);
      if(paper){
        uniforms.unproject.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
        renderer.setRenderTarget(null);renderer.render(pass,view);
        return;
      }

      for(const [object,proxy] of protectedObjects){
        let current=object;
        while(current&&current.visible&&current!==scene)current=current.parent;
        const group=proxy.userData.focusGroup;
        proxy.visible=current===scene&&(!group||((group===subject||group===companion)&&uniforms.close.value>.01));
        if(!proxy.visible)continue;
        proxy.matrix.copy(object.matrixWorld);
        proxy.matrixWorldNeedsUpdate=true;
      }
      renderer.getClearColor(clearColor);
      const clearAlpha=renderer.getClearAlpha();
      renderer.setClearColor(black,0);
      renderer.setRenderTarget(reserved);
      renderer.render(reservedScene,camera);
      renderer.setClearColor(clearColor,clearAlpha);
      renderer.setRenderTarget(null);
      renderer.render(pass,view);
    }
  };
}
