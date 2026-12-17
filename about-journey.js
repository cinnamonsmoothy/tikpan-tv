/* Native scrolling drives the camera; no scroll locking or simulated scrolling. */
(() => {
 const journey=document.getElementById('about-journey');
 const scene=journey?.querySelector('.about-hero');
 if(!journey||!scene)return;
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const clamp=value=>Math.max(0,Math.min(1,value));
 const smooth=(from,to,value)=>{const t=clamp((value-from)/(to-from));return t*t*(3-2*t);};
 let frame=0,last=-1;
 function draw(){
  frame=0;
  scene.style.setProperty('--about-header-height',(document.querySelector('.site-header')?.offsetHeight||0)+'px');
  const bounds=journey.getBoundingClientRect();
  const travel=Math.max(1,journey.offsetHeight-scene.offsetHeight);
  const p=reduced.matches?0:clamp(-bounds.top/travel);
  if(p===last)return;last=p;window.tikpanAboutProgress=p;
  const copy=1-smooth(0,.23,p),sky=smooth(.43,.62,p);
  const title=smooth(.59,.70,p)*(1-smooth(.83,.965,p));
  scene.style.setProperty('--journey-copy',copy.toFixed(4));
  scene.style.setProperty('--journey-copy-y',(-smooth(0,.23,p)*35)+'px');
  scene.style.setProperty('--copy-events',copy>.3?'auto':'none');
  scene.style.setProperty('--journey-globe',(1-smooth(.48,.65,p)).toFixed(4));
  scene.style.setProperty('--journey-orbit',(1-smooth(0,.16,p)).toFixed(4));
  scene.style.setProperty('--journey-sky',sky.toFixed(4));
  scene.style.setProperty('--journey-title',title.toFixed(4));
  scene.style.setProperty('--journey-title-y',((1-smooth(.59,.70,p))*30-smooth(.83,.965,p)*25)+'px');
  scene.style.setProperty('--journey-white',smooth(.84,.995,p).toFixed(4));
  scene.style.setProperty('--cloud-y',(-smooth(.43,1,p)*innerHeight*.095)+'px');
  scene.style.setProperty('--cloud-scale',(1.16-smooth(.43,1,p)*.09).toFixed(4));
  window.dispatchEvent(new Event('tikpan-about-progress'));
 }
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(draw);};
 addEventListener('scroll',schedule,{passive:true});
 addEventListener('resize',()=>{last=-1;schedule();});
 reduced.addEventListener('change',()=>{last=-1;schedule();});
 draw();
})();
