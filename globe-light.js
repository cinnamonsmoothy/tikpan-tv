/* A textured sphere that also works when index.html is opened with file://. */
(() => {
  const stage = document.getElementById('globe-stage');
  const mount = document.getElementById('globe-canvas');
  const data = window.TIKPAN_GLOBE_DATA;
  if (!stage || !mount || !data) return;
  const coverageMode = stage.dataset.globeMode === 'coverage';
  const cinematic=Boolean(stage.closest('#about-journey'));
  let journeyLon=null,journeyLat=null;
  const journeyProgress=()=>reducedMotion.matches?0:(window.tikpanAboutProgress||0);
  const coverageJourney = coverageMode ? stage.closest('.coverage-globe-journey') : null;
  const coverageScene = coverageJourney?.querySelector('.coverage-globe-scene');
  let coverageProgress = 0;
  let coverageScrollAt = -Infinity, coverageScrollY = window.scrollY;

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { alpha: true });
  if (!context) return;
  canvas.style.position = 'absolute';
  canvas.style.inset = '0';
  canvas.style.zIndex = '1';
  canvas.style.pointerEvents = 'none';
  mount.append(canvas);

  const globeCanvas = document.createElement('canvas');
  const globeContext = globeCanvas.getContext('2d', { alpha: true });
  const sourceCanvas = document.createElement('canvas');
  const sourceContext = sourceCanvas.getContext('2d', { willReadFrequently: true });
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const PI = Math.PI;
  const RAD = PI / 180;
  const targetLon = -5 * RAD;
  const targetLat = 12 * RAD;
  // Every route starts at Accra, Ghana (longitude, latitude).
  const destinations=[
    {name:'Accra, Ghana',point:[-.1870,5.6037]},
    {name:'London',point:[-.1276,51.5072]},
    {name:'New York',point:[-74.006,40.7128]},
    {name:'Toronto',point:[-79.3832,43.6532]},
    {name:'São Paulo',point:[-46.6333,-23.5505]},
    {name:'Dubai',point:[55.2708,25.2048]},
    {name:'Mumbai',point:[72.8777,19.0760]},
    {name:'Singapore',point:[103.8198,1.3521]},
    {name:'Tokyo',point:[139.6917,35.6895]},
    {name:'Sydney',point:[151.2093,-33.8688]},
    {name:'Nairobi',point:[36.8219,-1.2921]},
    {name:'Johannesburg',point:[28.0473,-26.2041]},
    {name:'Dakar',point:[-17.4677,14.7167]}
  ];
  const locations=destinations.map(destination=>destination.point);
  const routes=locations.slice(1).map(destination=>{
    const from=vector(...locations[0]),to=vector(...destination);
    const angle=Math.acos(Math.max(-1,Math.min(1,from.reduce((sum,value,i)=>sum+value*to[i],0))));
    const sine=Math.sin(angle);
    return Array.from({length:97},(_,index)=>{
      const t=index/96;
      const a=Math.sin((1-t)*angle)/sine,b=Math.sin(t*angle)/sine;
      const elevation=1+Math.sin(PI*t)*Math.min(.16,.035+angle*.045);
      return from.map((value,i)=>(value*a+to[i]*b)*elevation);
    });
  });

  let texture, landMask, glowMask, gpuSphere, width = 1, height = 1, dpr = 1;
  let lon = targetLon, lat = targetLat, scrollLon = lon, scrollLat = lat;
  let scrolling = false, dragging = false, pointerX = 0, pointerY = 0;
  let coverageReturning = false;
  let velocityLon = 0, velocityLat = 0, pointerTime = 0;
  let lastTime = performance.now(), lastPaint = 0, frame = 0, visible = true;
  const geometryCache = new Map();
  let sphereOutput;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const smooth = (start, end, value) => {
    const t = clamp((value - start) / (end - start), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const progress = () => coverageMode
    ? (reducedMotion.matches ? 1 : coverageProgress)
    : (reducedMotion.matches ? 0 : clamp(window.tikpanHeroProgress || 0, 0, 1));
  function updateCoverageProgress(fromScroll = false) {
    if (!coverageJourney || !coverageScene) return;
    const top = parseFloat(getComputedStyle(coverageScene).top) || 0;
    const bounds = coverageJourney.getBoundingClientRect();
    const travel = coverageJourney.offsetHeight - coverageScene.offsetHeight;
    // Short screens use an ordinary section; orient to Africa as it passes.
    coverageProgress = travel > 1
      ? clamp((top - bounds.top) / travel, 0, 1)
      : clamp((window.innerHeight * .6 - bounds.top) / Math.max(1, bounds.height * .6), 0, 1);
    if (fromScroll && window.scrollY > coverageScrollY && coverageProgress > .55) {
      coverageScrollAt = performance.now();
    }
    coverageScrollY = window.scrollY;
  }

  function vector(longitude, latitude) {
    const longitudeRad = longitude * RAD;
    const latitudeRad = latitude * RAD;
    return [
      Math.sin(longitudeRad) * Math.cos(latitudeRad),
      Math.sin(latitudeRad),
      Math.cos(longitudeRad) * Math.cos(latitudeRad)
    ];
  }

  function paintAfrica() {
    const mapWidth = sourceCanvas.width;
    const mapHeight = sourceCanvas.height;
    const landCanvas = document.createElement('canvas');
    landCanvas.width = mapWidth;
    landCanvas.height = mapHeight;
    const landContext = landCanvas.getContext('2d', { willReadFrequently: true });
    const trace = ring => {
      ring.forEach(([longitude, latitude], index) => {
        const x = (longitude + 180) / 360 * mapWidth;
        const y = (90 - latitude) / 180 * mapHeight;
        if (index === 0) landContext.moveTo(x, y);
        else landContext.lineTo(x, y);
      });
      landContext.closePath();
    };
    for (const feature of data.countries?.features || []) {
      if (feature.properties.CONTINENT !== 'Africa') continue;
      const polygons = feature.geometry.type === 'Polygon'
        ? [feature.geometry.coordinates]
        : feature.geometry.coordinates;
      for (const polygon of polygons) {
        landContext.beginPath();
        polygon.forEach(trace);
        landContext.fillStyle = '#fff';
        landContext.fill('evenodd');
      }
    }
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = mapWidth;
    glowCanvas.height = mapHeight;
    const glowContext = glowCanvas.getContext('2d', { willReadFrequently: true });
    glowContext.filter = 'blur(21px)';
    glowContext.drawImage(landCanvas, 0, 0);
    return { landCanvas, glowCanvas, landContext, glowContext };
  }

  function createGpuSphere(mapCanvas, landCanvas, glowCanvas) {
    const surface = document.createElement('canvas');
    const gl = surface.getContext('webgl', {
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance'
    });
    if (!gl) return null;
    const vertexSource = `
      attribute vec2 aPosition;
      varying vec2 vUv;
      void main() {
        vUv = aPosition * .5 + .5;
        gl_Position = vec4(aPosition, 0.0, 1.0);
      }
    `;
    const fragmentSource = `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uMap;
      uniform sampler2D uLand;
      uniform sampler2D uGlow;
      uniform float uLon;
      uniform float uLat;
      uniform float uTime;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float radius2 = dot(p, p);
        if (radius2 > 1.0) discard;
        float nz = sqrt(1.0 - radius2);
        float cosLat = cos(uLat);
        float sinLat = sin(uLat);
        float worldY = p.y * cosLat + nz * sinLat;
        float rotatedZ = -p.y * sinLat + nz * cosLat;
        float worldX = p.x * cos(uLon) + rotatedZ * sin(uLon);
        float worldZ = -p.x * sin(uLon) + rotatedZ * cos(uLon);
        float longitude = atan(worldX, worldZ);
        float latitude = asin(clamp(worldY, -1.0, 1.0));
        vec2 uv = vec2(fract(longitude / 6.283185307 + 1.5), .5 - latitude / 3.141592654);
        vec3 earth = texture2D(uMap, uv).rgb;
        float land = texture2D(uLand, uv).a;
        float aura = texture2D(uGlow, uv).a;
        float light = .72 + .28 * max(0.0, dot(vec3(p, nz), vec3(-.38, .39, .83)));
        float rim=pow(1.0-nz,3.0);
        vec3 color=earth*light+vec3(.015,.05,.065)*rim;
        float breath=.5+.5*sin(uTime*1.25);
        color+=vec3(.01,.36,.58)*land*(.10+.08*breath);
        color+=vec3(.01,.45,.68)*aura*(.16+.14*breath);
        gl_FragColor = vec4(min(color, vec3(1.0)), 1.0);
      }
    `;
    const shader = (type, source) => {
      const result = gl.createShader(type);
      gl.shaderSource(result, source);
      gl.compileShader(result);
      if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(result) || 'Globe shader failed');
      }
      return result;
    };
    try {
      const program = gl.createProgram();
      gl.attachShader(program, shader(gl.VERTEX_SHADER, vertexSource));
      gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragmentSource));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || 'Globe program failed');
      }
      gl.useProgram(program);
      const vertices = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, 'aPosition');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      const upload = (unit, uniform, source) => {
        const texture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.uniform1i(gl.getUniformLocation(program, uniform), unit);
      };
      upload(0, 'uMap', mapCanvas);
      upload(1, 'uLand', landCanvas);
      upload(2, 'uGlow', glowCanvas);
      if (gl.getError() !== gl.NO_ERROR) throw new Error('Globe texture upload failed');
      const longitudeLocation = gl.getUniformLocation(program, 'uLon');
      const latitudeLocation = gl.getUniformLocation(program, 'uLat');
      const timeLocation = gl.getUniformLocation(program, 'uTime');
      gl.disable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      surface.style.position = 'absolute';
      surface.style.zIndex = '0';
      surface.style.pointerEvents = 'none';
      surface.style.borderRadius = '50%';
      surface.style.boxShadow = '0 0 30px rgba(96,166,208,.1)';
      surface.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        gpuSphere = null;
        surface.remove();
        render(performance.now());
      });
      mount.insertBefore(surface, canvas);
      return {
        canvas: surface,
        draw(size, centerLon, centerLat, x, y, radius, now) {
          if (surface.width !== size) {
            surface.width = surface.height = size;
            gl.viewport(0, 0, size, size);
          }
          surface.style.left = `${x - radius}px`;
          surface.style.top = `${y - radius}px`;
          surface.style.width = `${radius * 2}px`;
          surface.style.height = `${radius * 2}px`;
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.uniform1f(longitudeLocation, centerLon);
          gl.uniform1f(latitudeLocation, centerLat);
          gl.uniform1f(timeLocation, now / 1000);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      };
    } catch (error) {
      console.warn('Using the lighter globe renderer:', error);
      return null;
    }
  }

  function geometry(size) {
    if (geometryCache.has(size)) return geometryCache.get(size);
    const count = size * size;
    const x = new Float32Array(count);
    const y = new Float32Array(count);
    const z = new Float32Array(count);
    const light = new Float32Array(count);
    const inside = new Uint8Array(count);
    for (let row = 0; row < size; row++) {
      const ny = 1 - (row + .5) * 2 / size;
      for (let col = 0; col < size; col++) {
        const nx = (col + .5) * 2 / size - 1;
        const radius2 = nx * nx + ny * ny;
        if (radius2 > 1) continue;
        const index = row * size + col;
        const nz = Math.sqrt(1 - radius2);
        x[index] = nx;
        y[index] = ny;
        z[index] = nz;
        light[index] = .72 + .28 * Math.max(0, nx * -.38 + ny * .39 + nz * .83);
        inside[index] = 1;
      }
    }
    const value = { x, y, z, light, inside };
    geometryCache.set(size, value);
    return value;
  }

  function project(point, centerLon, centerLat, centerX, centerY, radius) {
    const cosLon = Math.cos(centerLon), sinLon = Math.sin(centerLon);
    const cosLat = Math.cos(centerLat), sinLat = Math.sin(centerLat);
    const x = point[0] * cosLon - point[2] * sinLon;
    const z1 = point[0] * sinLon + point[2] * cosLon;
    const y = point[1] * cosLat - z1 * sinLat;
    const z = point[1] * sinLat + z1 * cosLat;
    return z > .035 ? [centerX + x * radius, centerY - y * radius, z] : null;
  }

  function drawSignals(now,centerLon,centerLat,centerX,centerY,radius,context){
    context.save();
    // A soft atmospheric rim lends depth without obscuring the map.
    const atmosphere=context.createRadialGradient(centerX,centerY,radius*.96,centerX,centerY,radius*1.075);
    atmosphere.addColorStop(0,'rgba(0,174,239,0)');
    atmosphere.addColorStop(.42,'rgba(70,185,232,.12)');
    atmosphere.addColorStop(1,'rgba(70,185,232,0)');
    context.fillStyle=atmosphere;context.beginPath();context.arc(centerX,centerY,radius*1.075,0,PI*2);context.fill();
    routes.forEach((route,index)=>{
      context.beginPath();let started=false;
      route.forEach(point=>{const p=project(point,centerLon,centerLat,centerX,centerY,radius);if(!p){started=false;return;}if(!started)context.moveTo(p[0],p[1]);else context.lineTo(p[0],p[1]);started=true;});
      context.save();context.strokeStyle='rgba(195,143,46,.56)';context.shadowColor='rgba(244,190,86,.65)';context.shadowBlur=4;context.lineWidth=clamp(radius/280,.85,1.35);context.stroke();context.restore();
      if(reducedMotion.matches)return;
      const cycle=(now/(5700+index*135)+index*.173)%1;
      // Each illuminated trail travels outwards from the Ghana hub.
      const head=Math.floor(cycle*(route.length-1));
      const tail=Math.max(0,head-13);
      for(let step=tail;step<=head;step++){
        const p=project(route[step],centerLon,centerLat,centerX,centerY,radius);if(!p)continue;
        const alpha=(step-tail+1)/(head-tail+1);
        context.fillStyle=`rgba(244,192,92,${alpha*.9})`;
        context.beginPath();context.arc(p[0],p[1],clamp(radius*.006,1.2,2.1),0,PI*2);context.fill();
      }
      const headPoint=project(route[head],centerLon,centerLat,centerX,centerY,radius);
      if(headPoint){context.save();context.shadowBlur=12;context.shadowColor='#efbc62';context.fillStyle='#fff4d6';context.beginPath();context.arc(headPoint[0],headPoint[1],clamp(radius*.007,1.7,2.6),0,PI*2);context.fill();context.restore();}
    });
    locations.forEach((place,index)=>{
      const point=project(vector(...place),centerLon,centerLat,centerX,centerY,radius);if(!point)return;
      context.save();context.shadowColor='#efbc62';context.shadowBlur=index===0?14:5;
      context.fillStyle=index===0?'#ba842a':'#dbab50';context.beginPath();context.arc(point[0],point[1],index===0?4:2.2,0,PI*2);context.fill();context.restore();
      if(index===0){
        const phase=reducedMotion.matches ? .3 : (now/2400)%1;
        for(const offset of [0,.5]){const t=(phase+offset)%1;context.beginPath();context.arc(point[0],point[1],6+t*17,0,PI*2);context.strokeStyle=`rgba(221,170,75,${(1-t)*.6})`;context.lineWidth=1;context.stroke();}

      }
    });
    context.restore();
  }

  // Keep one Africa-facing bitmap for the zoom; only its compositor transform changes.
  const freezeAt = .34;
  let still = null;
  function mobileOpeningGlobe(sceneHeight,sceneWidth){
    const copy=stage.closest('.about-hero')?.querySelector('.about-hero-copy');
    const copyBottom=copy?copy.offsetTop+copy.offsetHeight:sceneHeight*.42;
    const radius=Math.min(sceneHeight*.15,sceneWidth*.32);
    return {radius,y:Math.min(sceneHeight-radius-90,copyBottom+radius+32)};
  }

  function render(now) {
    if (!texture || (!coverageMode && window.innerWidth <= 700)) return;
    const p = progress();
    if(cinematic){
      const travel=journeyProgress();
      if(travel>=.65){canvas.style.display='none';if(gpuSphere)gpuSphere.canvas.style.display='none';stage.classList.add('is-ready');return;}
      canvas.style.display='';if(gpuSphere)gpuSphere.canvas.style.display='';
      if(travel>0&&journeyLon===null){journeyLon=lon;journeyLat=lat;}
      if(travel<=0){journeyLon=journeyLat=null;}
      const align=smooth(0,.26,travel),zoom=smooth(.26,.57,travel);
      const startLon=journeyLon??lon,startLat=journeyLat??lat;
      const turn=Math.atan2(Math.sin(15*RAD-startLon),Math.cos(15*RAD-startLon));
      const viewLon=startLon+turn*align,viewLat=startLat+(5*RAD-startLat)*align;
      const mobile=window.innerWidth<=700;
      const headerHeight=document.querySelector('.site-header')?.offsetHeight||0;
      const globeTop=headerHeight+48;
      const room=Math.max(250,height-globeTop-65);
      const mobileGlobe=mobile?mobileOpeningGlobe(height,width):null;
      const radius=mobile?mobileGlobe.radius:Math.min(room*.43,width*.195);
      const finalRadius=Math.max(width,height)*2.1;
      const cx=width*((mobile ? .5:.745)+((mobile ? .5:.5)-(mobile ? .5:.745))*smooth(0,.31,travel));
      const restingY=mobile?mobileGlobe.y:globeTop+room*.5;
      const scene=stage.closest('.about-hero');
      scene?.style.setProperty('--opening-globe-y',restingY+'px');
      scene?.style.setProperty('--opening-globe-radius',radius+'px');
      const cy=restingY+(height*.5-restingY)*smooth(0,.31,travel);
      paintGlobe(now,viewLon,viewLat,cx,cy,radius+(finalRadius-radius)*zoom);
      stage.classList.add('is-ready');return;
    }
    if (!coverageMode && p > .008 && !scrolling) {
      scrollLon = lon;
      scrollLat = lat;
      scrolling = true;
      velocityLon = velocityLat = 0;
    } else if (p <= .008 && scrolling) {
      lon = scrollLon;
      lat = scrollLat;
      scrolling = false;
    }
    const turn = Math.atan2(Math.sin(targetLon - scrollLon), Math.cos(targetLon - scrollLon));
    const alignment = smooth(.02, .34, p);
    const centerLon = coverageMode ? lon : scrolling ? scrollLon + turn * alignment : lon;
    const centerLat = coverageMode ? lat : scrolling ? scrollLat + (targetLat - scrollLat) * alignment : lat;
    const mobile = window.innerWidth < 701;
    const baseRadius = coverageMode ? Math.min(height * .4, width * .4) : mobile ? Math.min(height * .215, width * .42) : Math.min(height * .34, width * .31);
    const zoom = coverageMode ? 0 : smooth(.29, .78, p);
    const radius = baseRadius + (Math.max(width, height) * 1.18 - baseRadius) * zoom;
    const centerX = coverageMode ? width * .5 : width * (mobile ? .5 : .75 - .25 * smooth(.14, .6, p));
    const centerY = coverageMode ? height * .5 : height * (mobile ? .29 + .21 * smooth(.14, .6, p) : .5);
    if (!coverageMode && p >= freezeAt) {
      if (!still) {
        still = document.createElement('canvas');
        still.width = still.height = 1024;
        still.className = 'globe-still';
        // Leave space around the rim for the atmosphere and signal glow.
        paintGlobe(now, targetLon, targetLat, 512, 512, 480, still.getContext('2d'));
        mount.append(still);
      }
      canvas.style.display = 'none';
      if (gpuSphere) gpuSphere.canvas.style.display = 'none';
      const scale = radius / 480;
      still.style.transform = `translate3d(${centerX - 512 * scale}px,${centerY - 512 * scale}px,0) scale(${scale})`;
      stage.classList.add('is-ready');
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      return;
    }
    if (still) { still.remove(); still = null; }
    canvas.style.display = '';
    if (gpuSphere) gpuSphere.canvas.style.display = '';
    paintGlobe(now, centerLon, centerLat, centerX, centerY, radius);
    stage.classList.add('is-ready');
  }

  function paintGlobe(now, centerLon, centerLat, centerX, centerY, radius, snapshotContext = null) {
    const context = snapshotContext || canvas.getContext('2d');
    const mobile = window.innerWidth < 701;
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    if (gpuSphere) {
      const size = snapshotContext ? 960 : coverageMode ? Math.min(768, Math.max(256, Math.ceil(radius * 2 * dpr))) : 768;
      gpuSphere.draw(size, centerLon, centerLat, centerX, centerY, radius, now);
      // Copy synchronously before WebGL clears its non-preserved drawing buffer.
      if (snapshotContext) context.drawImage(gpuSphere.canvas, centerX - radius, centerY - radius, radius * 2, radius * 2);
    } else {
      const size = snapshotContext ? 640 : coverageMode && mobile ? 256 : 320;
      if (globeCanvas.width !== size) globeCanvas.width = globeCanvas.height = size;
      const sphere = geometry(size);
      // Reuse the pixel buffer instead of allocating it on every software frame.
      if (sphereOutput?.width !== size) sphereOutput = globeContext.createImageData(size, size);
      const output = sphereOutput;
      const target = output.data;
      const source = texture.data;
      const land = landMask.data;
      const aura = glowMask.data;
      const sourceWidth = texture.width, sourceHeight = texture.height;
      const cosLon = Math.cos(centerLon), sinLon = Math.sin(centerLon);
      const cosLat = Math.cos(centerLat), sinLat = Math.sin(centerLat);
      const breath = .5 + .5 * Math.sin(now / 1000 * 1.25);
      const core = .90 + .12 * breath;
      const halo = .10 + .25 * breath;
      for (let index = 0; index < sphere.inside.length; index++) {
        if (!sphere.inside[index]) continue;
        const vy = sphere.y[index] * cosLat + sphere.z[index] * sinLat;
        const vz = -sphere.y[index] * sinLat + sphere.z[index] * cosLat;
        const wx = sphere.x[index] * cosLon + vz * sinLon;
        const wz = -sphere.x[index] * sinLon + vz * cosLon;
        const longitude = Math.atan2(wx, wz);
        const latitude = Math.asin(clamp(vy, -1, 1));
        const u = (longitude / (PI * 2) + .5 + 1) % 1;
        const v = .5 - latitude / PI;
        const from = (Math.min(sourceHeight - 1, Math.floor(v * sourceHeight)) * sourceWidth
          + Math.min(sourceWidth - 1, Math.floor(u * sourceWidth))) * 4;
        const to = index * 4;
        const brightness = sphere.light[index];
        const africaGlow = land[from + 3] / 255 * (.10+.08*breath);
        const gold = 0;
        const glow = aura[from + 3] / 255 * (.16+.14*breath);
        target[to] = Math.min(255, source[from] * brightness * (1 - gold) + 20 * core * gold + 10 * glow);
        target[to + 1] = Math.min(255, source[from + 1] * brightness * (1 - gold) + (120 + brightness * 50) * core * gold + 90 * glow + 92 * africaGlow);
        target[to + 2] = Math.min(255, source[from + 2] * brightness * (1 - gold) + (185 + brightness * 55) * core * gold + 130 * glow + 148 * africaGlow);
        target[to + 3] = 255;
      }
      globeContext.putImageData(output, 0, 0);
      context.save();
      context.shadowColor = 'rgba(95,165,211,.12)';
      context.shadowBlur = clamp(radius * .065, 18, 65);
      context.drawImage(globeCanvas, centerX - radius, centerY - radius, radius * 2, radius * 2);
      context.restore();
    }
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, PI * 2);
    context.strokeStyle = 'rgba(127,193,230,.25)';
    context.lineWidth = clamp(radius * .008, 1, 4);
    context.stroke();
    context.save();
    context.globalAlpha=cinematic?1-smooth(.12,.36,journeyProgress()):1;
    if(context.globalAlpha>.002)drawSignals(now, centerLon, centerLat, centerX, centerY, radius, context);
    context.restore();
  }

  function resize() {
    width = Math.max(1, mount.clientWidth);
    height = Math.max(1, mount.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    updateCoverageProgress();
    render(performance.now());
    start();
  }

  function animate(now) {
    frame = 0;
    if ((cinematic&&journeyProgress()>=.65)||!visible || document.hidden || (!coverageMode && (window.innerWidth <= 700 || progress() >= freezeAt))) return;
    const dt = Math.min((now - lastTime) / 1000, .05);
    lastTime = now;
    if(!dragging&&!reducedMotion.matches&&(!cinematic||journeyProgress()===0)){
      // One full turn every 110 seconds; dragging temporarily takes control.
      lon+=(PI*2/150+velocityLon)*dt;
      lat=clamp(lat+velocityLat*dt,-1.08,1.08);
      velocityLon*=Math.exp(-dt/1.15);velocityLat*=Math.exp(-dt/.8);
    }
    if (now - lastPaint >= (gpuSphere ? 16 : dragging ? 33 : 70)) {
      render(now);
      lastPaint = now;
    }
    if (!reducedMotion.matches) frame = requestAnimationFrame(animate);
  }
  function start() {
    if ((cinematic&&journeyProgress()>=.65)||!texture || frame || !visible || document.hidden || reducedMotion.matches || (!coverageMode && (window.innerWidth <= 700 || progress() >= freezeAt))) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(animate);
  }

  stage.addEventListener('pointerdown', event => {
    if(cinematic&&journeyProgress()>.015)return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!coverageMode && progress() > .015) return;
    const rect = stage.getBoundingClientRect();
    const mobile = window.innerWidth < 701;
    const x = rect.left + rect.width * (cinematic?(mobile ? .5:.745):coverageMode ? .5:mobile ? .5:.75);
    const headerHeight=document.querySelector('.site-header')?.offsetHeight||0;
    const room=Math.max(250,rect.height-headerHeight-48-65);
    const mobileGlobe=cinematic&&mobile?mobileOpeningGlobe(rect.height,rect.width):null;
    const y=rect.top+(cinematic?(mobile?mobileGlobe.y:headerHeight+48+room*.5):rect.height*(coverageMode?.5:mobile?.29:.5));
    const radius = cinematic ? (mobile?mobileGlobe.radius:Math.min(room*.43,rect.width*.195)) : coverageMode ? Math.min(rect.height * .4, rect.width * .4) : mobile ? Math.min(rect.height * .215, rect.width * .42) : Math.min(rect.height * .34, rect.width * .31);
    if (Math.hypot(event.clientX - x, event.clientY - y) > radius * 1.1) return;
    dragging = true;
    coverageReturning = false;
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerTime = performance.now();
    velocityLon = velocityLat = 0;
    stage.classList.add('is-dragging');
    stage.setPointerCapture(event.pointerId);
    start();
  });
  stage.addEventListener('pointermove', event => {
    if (!dragging) return;
    const now = performance.now();
    const seconds = Math.max((now - pointerTime) / 1000, .015);
    const dx = event.clientX - pointerX;
    const dy = event.clientY - pointerY;
    lon -= dx * .006;
    lat = clamp(lat + dy * .0035, -1.08, 1.08);
    velocityLon = clamp(-dx * .006 / seconds, -2.5, 2.5);
    velocityLat = clamp(dy * .0035 / seconds, -1.3, 1.3);
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerTime = now;
    if (reducedMotion.matches) render(now);
  });
  const release = () => {
    dragging = false;
    stage.classList.remove('is-dragging');
    if (!coverageMode) return;
    if (reducedMotion.matches) {
      lon = targetLon;
      lat = targetLat;
      velocityLon = velocityLat = 0;
      render(performance.now());
    } else {
      velocityLon = velocityLat = 0;
      coverageReturning = false;
      start();
    }
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('lostpointercapture', release);
  stage.addEventListener('keydown', event => {
    if (!coverageMode && progress() > .015) return;
    const step = event.shiftKey ? .42 : .22;
    if (event.key === 'ArrowLeft') lon += step;
    else if (event.key === 'ArrowRight') lon -= step;
    else if (event.key === 'ArrowUp') lat = clamp(lat + step * .55, -1.08, 1.08);
    else if (event.key === 'ArrowDown') lat = clamp(lat - step * .55, -1.08, 1.08);
    else if (event.key === 'Home') { lon = targetLon; lat = targetLat; }
    else return;
    event.preventDefault();
    velocityLon = velocityLat = 0;
    if (coverageMode) coverageReturning = false;
    render(performance.now());
    start();
  });

  const observer = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (!visible && frame) { cancelAnimationFrame(frame); frame = 0; }
    else if (visible) start();
  }, { threshold: .02 });
  observer.observe(stage);
  if (coverageMode) {
    window.addEventListener('scroll', () => {
      updateCoverageProgress(true);
      if (reducedMotion.matches) render(performance.now());
      else start();
    }, { passive: true });
  } else {
    // The hero publishes progress after calculating it, avoiding a stale scroll frame.
    window.addEventListener('tikpan-hero-progress', () => {
      if (progress() >= freezeAt || still || reducedMotion.matches) render(performance.now());
      start();
    });
  }
  window.addEventListener('tikpan-about-progress',()=>{if(texture){render(performance.now());start();}});
  document.addEventListener('visibilitychange', start);
  reducedMotion.addEventListener('change', () => { render(performance.now()); start(); });
  new ResizeObserver(resize).observe(mount);
  resize();

  const image = new Image();
  image.onload = () => {
    sourceCanvas.width = image.naturalWidth;
    sourceCanvas.height = image.naturalHeight;
    sourceContext.drawImage(image, 0, 0);
    // Country polygons define the geography; the Earth texture adds restrained relief.
    const terrain=sourceContext.getImageData(0,0,sourceCanvas.width,sourceCanvas.height);
    const world=window.TIKPAN_WORLD_COUNTRIES;
    if(world){
      const w=sourceCanvas.width,h=sourceCanvas.height;
      sourceContext.fillStyle='#91cfe8';sourceContext.fillRect(0,0,w,h);
      sourceContext.lineWidth=.7;sourceContext.lineJoin='round';
      for(const feature of world.features){
        const polygons=feature.geometry.type==='Polygon'?[feature.geometry.coordinates]:feature.geometry.coordinates;
        for(const polygon of polygons){
          const rings=polygon.map(ring=>{let previous=ring[0][0];return ring.map(([lon,lat])=>{while(lon-previous>180)lon-=360;while(lon-previous< -180)lon+=360;previous=lon;return[lon,lat];});});
          for(const offset of [-360,0,360]){
            sourceContext.beginPath();
            for(const ring of rings){ring.forEach(([lon,lat],index)=>{const x=(lon+offset+180)/360*w,y=(90-lat)/180*h;if(index===0)sourceContext.moveTo(x,y);else sourceContext.lineTo(x,y);});sourceContext.closePath();}
            sourceContext.fillStyle=feature.properties.continent==='Africa'?'#70c7e4':'#f1faff';
            sourceContext.fill('evenodd');sourceContext.strokeStyle='#79aec4';sourceContext.stroke();
          }
        }
      }
      const map=sourceContext.getImageData(0,0,w,h);
      for(let i=0;i<map.data.length;i+=4){
        const luminance=(terrain.data[i]*.2126+terrain.data[i+1]*.7152+terrain.data[i+2]*.0722)/255;
        const relief=.95+luminance*.05;
        map.data[i]*=relief;map.data[i+1]*=relief;map.data[i+2]*=relief;
      }
      sourceContext.putImageData(map,0,0);
    }
    const africa = paintAfrica();
    const pixels = sourceContext.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    texture = { data: pixels.data, width: pixels.width, height: pixels.height };
    landMask = africa.landContext.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    glowMask = africa.glowContext.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    gpuSphere = createGpuSphere(sourceCanvas, africa.landCanvas, africa.glowCanvas);
    render(performance.now());
    start();
  };
  image.onerror = error => console.error('Earth texture could not load', error);
  image.src = data.earth;
})();
