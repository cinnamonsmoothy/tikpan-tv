/* About interactions: reuse the original globe, in its own light palette. */
(() => {
  const stage=document.getElementById('globe-stage');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  if(stage){
    let loaded=false;
    const load=()=>{
      if(loaded)return;loaded=true;
      const data=document.createElement('script');data.src='assets/globe/globe-data.js';
      data.onload=()=>{const world=document.createElement('script');world.src='assets/globe/world-countries.js';world.onload=()=>{const renderer=document.createElement('script');renderer.src='globe-light.js?v=12';document.head.append(renderer);};document.head.append(world);};
      document.head.append(data);
    };
    if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){load();observer.disconnect();}},{rootMargin:'300px'});observer.observe(stage);}else load();
  }
  const reveals=[...document.querySelectorAll('.about-redesign [data-reveal]')];
  if(!reduced.matches&&'IntersectionObserver'in window){
    document.body.classList.add('about-motion-ready');
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-revealed');observer.unobserve(entry.target);}}),{threshold:.08});
    reveals.forEach(element=>observer.observe(element));
  }
  const photo=document.querySelector('.about-photo-frame');
  if(photo&&!reduced.matches){
    let frame=0,visible=false;
    const draw=()=>{frame=0;if(!visible)return;const rect=photo.getBoundingClientRect();const shift=Math.max(-20,Math.min(20,(innerHeight/2-rect.top-rect.height/2)*.05));photo.style.setProperty('--photo-shift',shift+'px');};
    const request=()=>{if(!frame&&visible)frame=requestAnimationFrame(draw);};
    new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;request();}).observe(photo);
    addEventListener('scroll',request,{passive:true});
  }
})();
