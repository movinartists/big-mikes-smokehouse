(function(){
  var body=document.body, intro=document.querySelector('.intro'), stage=document.querySelector('.intro-stage');
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var yr=document.getElementById('yr'); if(yr) yr.textContent=new Date().getFullYear();

  // ---- Scroll-driven intro: p 0..1 over ~1.3 screens of pinned scroll.
  //      p 0 -> 0.62: flames burn away and reveal the logo (--r)
  //      p 0.62 -> 1: revealed logo shrinks toward the nav (--s)
  var reducedIntro=reduce;
  var targetP=0, curP=-1;
  function clamp01(v){return Math.min(1,Math.max(0,v));}
  function ease(v){return v<.5?2*v*v:1-Math.pow(-2*v+2,2)/2;}
  function readP(){
    var travel=intro.offsetHeight-stage.offsetHeight;
    targetP= travel>0 && !body.classList.contains('no-intro') ? clamp01(window.scrollY/travel) : 1;
    var y=window.scrollY;
    body.classList.toggle('past-intro',y>intro.offsetHeight-80);
  }
  function applyP(p){
    var r=ease(clamp01(p/0.62)), s=ease(clamp01((p-0.62)/0.38));
    stage.style.setProperty('--p',p.toFixed(3));
    stage.style.setProperty('--r',r.toFixed(3));
    stage.style.setProperty('--s',s.toFixed(3));
    body.classList.toggle('logo-docked',s>.75 || window.scrollY>intro.offsetHeight*.85);
  }
  var ticking=false;
  function onScroll(){ if(!ticking){ticking=true;requestAnimationFrame(function(){ticking=false;readP();if(reducedIntro||reduce){curP=targetP;applyP(targetP);} });} }
  if(reduce){ body.classList.add('no-intro'); }
  readP(); curP=targetP; applyP(curP);
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',onScroll);
  window.addEventListener('load',onScroll);

  // ---- Fire wall canvas: layered animated flame tongues + glowing smoke veil.
  //      Drawn at low internal resolution and scaled up (soft, cheap on phones), ~30 fps.
  //      Intensity follows the reveal (--r): full wall at top of page, burned down to nothing.
  var fire=document.querySelector('.fire-wall'), fireOn=false, fireRunning=false, fireVisible=true;
  var CW=0,CH=0,fctx=null,veil=null,vctx=null,glow=null,gctx=null,lastT=0,acc=0,t0=performance.now();
  var tongues=[], sparks=[];
  if(fire && !reduce){
    try{
      fctx=fire.getContext('2d');
      veil=document.createElement('canvas'); vctx=veil.getContext('2d');
      glow=document.createElement('canvas'); gctx=glow.getContext('2d');
      fireOn=!!fctx;
    }catch(e){fireOn=false;}
  }
  function rnd(a,b){return a+Math.random()*(b-a);}
  function makeTongue(layer){
    return {layer:layer,x:rnd(-0.05,1.05),w:layer===0?rnd(.16,.26):layer===1?rnd(.10,.18):rnd(.06,.11),
      h:rnd(.72,1.02),ph:rnd(0,6.283),sp:rnd(1.6,3.2),sw:rnd(.01,.035),lean:rnd(-.06,.06)};
  }
  function fireSize(){
    if(!fireOn) return;
    var w=fire.clientWidth||300, h=fire.clientHeight||w*1.1;
    var scale=0.42; // internal resolution relative to CSS px
    CW=Math.max(80,Math.round(w*scale)); CH=Math.max(90,Math.round(h*scale));
    fire.width=CW; fire.height=CH;
    veil.width=CW; veil.height=CH; glow.width=Math.round(CW/3); glow.height=Math.round(CH/3);
    tongues=[];
    for(var i=0;i<7;i++) tongues.push(makeTongue(0));
    for(var j=0;j<11;j++) tongues.push(makeTongue(1));
    for(var k=0;k<14;k++) tongues.push(makeTongue(2));
    sparks=[]; for(var s=0;s<26;s++) sparks.push({x:rnd(0,1),y:rnd(0,1),v:rnd(.15,.4),r:rnd(.6,1.6),ph:rnd(0,6.28)});
    buildVeil();
  }
  // Smoky, glowing veil that hides the logo behind the fire (a hint glows through).
  function buildVeil(){
    vctx.clearRect(0,0,CW,CH);
    var g=vctx.createLinearGradient(0,CH,0,0);
    g.addColorStop(0,'rgba(120,30,6,.92)');
    g.addColorStop(.45,'rgba(90,20,5,.9)');
    g.addColorStop(.8,'rgba(40,10,4,.8)');
    g.addColorStop(1,'rgba(30,8,4,0)');
    vctx.fillStyle=g;
    vctx.beginPath(); vctx.ellipse(CW/2,CH*.58,CW*.46,CH*.5,0,0,6.2832); vctx.fill();
    // soft noise blotches
    for(var i=0;i<40;i++){
      var x=rnd(CW*.1,CW*.9), y=rnd(CH*.15,CH*.95), rr=rnd(CW*.06,CW*.18);
      var rg=vctx.createRadialGradient(x,y,0,x,y,rr);
      var warm=Math.random()<.5;
      rg.addColorStop(0, warm?'rgba(255,140,40,.16)':'rgba(20,8,6,.22)'); rg.addColorStop(1,'rgba(0,0,0,0)');
      vctx.fillStyle=rg; vctx.beginPath(); vctx.arc(x,y,rr,0,6.2832); vctx.fill();
    }
  }
  function tonguePath(c,x,base,w,h,sway){
    c.beginPath();
    c.moveTo(x-w/2,base);
    c.bezierCurveTo(x-w*.55,base-h*.35, x-w*.22+sway,base-h*.62, x+sway*1.6,base-h);
    c.bezierCurveTo(x+w*.28+sway,base-h*.58, x+w*.55,base-h*.32, x+w/2,base);
    c.quadraticCurveTo(x,base+w*.18,x-w/2,base);
    c.closePath();
  }
  function drawFire(t,inten){
    var time=(t-t0)/1000;
    fctx.clearRect(0,0,CW,CH);
    if(inten<=0.001) return;
    var flick=0.94+0.06*Math.sin(time*9.3)+0.03*Math.sin(time*23.7);
    // flames die down toward the bottom as intensity drops
    var reach=Math.pow(inten,.8);
    // 1) glowing veil
    fctx.globalCompositeOperation='source-over';
    fctx.globalAlpha=Math.min(1,inten*1.25);
    fctx.drawImage(veil,0,CH*(1-reach)*.55,CW,CH*reach+CH*(1-reach)*.45);
    // 2) soft glow bed behind the tongues
    fctx.globalCompositeOperation='lighter';
    var bedTop=CH*(1-.62*reach);
    var bg=fctx.createLinearGradient(0,CH,0,bedTop);
    bg.addColorStop(0,'rgba(255,170,50,'+(.55*inten)+')');
    bg.addColorStop(.5,'rgba(230,70,12,'+(.35*inten)+')');
    bg.addColorStop(1,'rgba(120,20,4,0)');
    fctx.fillStyle=bg; fctx.fillRect(0,bedTop,CW,CH-bedTop);
    // 3) flame tongues, back to front
    var base=CH*1.02;
    var colors=[
      ['rgba(150,22,4,0)','rgba(190,36,6,.55)','rgba(220,60,8,.75)'],
      ['rgba(255,90,14,0)','rgba(255,110,18,.7)','rgba(255,150,30,.9)'],
      ['rgba(255,210,90,0)','rgba(255,205,80,.75)','rgba(255,240,170,.95)']
    ];
    for(var i=0;i<tongues.length;i++){
      var f=tongues[i];
      var wob=Math.sin(time*f.sp+f.ph), wob2=Math.sin(time*f.sp*1.7+f.ph*2.1);
      var hgt=CH*f.h*reach*(0.86+0.14*wob)*flick*(f.layer===2?.55:f.layer===1?.8:1);
      if(hgt<2) continue;
      var x=f.x*CW+Math.sin(time*.7+f.ph)*CW*.015;
      var w=f.w*CW*(1+.12*wob2);
      var sway=(wob*f.sw+f.lean)*CW*reach;
      var lg=fctx.createLinearGradient(0,base,0,base-hgt);
      var col=colors[f.layer];
      lg.addColorStop(0,col[2]); lg.addColorStop(.55,col[1]); lg.addColorStop(1,col[0]);
      fctx.fillStyle=lg;
      fctx.globalAlpha=Math.min(1,.35+inten*.75);
      tonguePath(fctx,x,base,w,hgt,sway); fctx.fill();
    }
    // 4) sparks rising inside the fire
    fctx.globalAlpha=1;
    for(var s=0;s<sparks.length;s++){
      var p=sparks[s];
      p.y-=p.v*0.012; if(p.y<0){p.y=1;p.x=rnd(0,1);}
      var sy=CH*(1-p.y*reach*1.0), sx=p.x*CW+Math.sin(time*2+p.ph)*CW*.02;
      if(sy<CH*(1-reach)-CH*.05) continue;
      fctx.fillStyle='rgba(255,220,140,'+(.8*inten)+')';
      fctx.beginPath(); fctx.arc(sx,sy,p.r,0,6.2832); fctx.fill();
    }
    fctx.globalCompositeOperation='destination-in';
    var fm=fctx.createLinearGradient(0,CH*.8,0,CH);
    fm.addColorStop(0,'rgba(0,0,0,1)'); fm.addColorStop(1,'rgba(0,0,0,0)');
    fctx.fillStyle=fm; fctx.fillRect(0,0,CW,CH);
    var sm=fctx.createLinearGradient(0,0,CW,0);
    sm.addColorStop(0,'rgba(0,0,0,0)'); sm.addColorStop(.14,'rgba(0,0,0,1)'); sm.addColorStop(.86,'rgba(0,0,0,1)'); sm.addColorStop(1,'rgba(0,0,0,0)');
    fctx.fillStyle=sm; fctx.fillRect(0,0,CW,CH);
    fctx.globalCompositeOperation='source-over';
    fctx.globalAlpha=1;
  }
  function fireFrame(t){
    if(!fireOn) return;
    if(!reducedIntro){
      curP += (targetP-curP)*0.16; if(Math.abs(targetP-curP)<0.001) curP=targetP;
      applyP(curP);
    }
    var r=parseFloat(stage.style.getPropertyValue('--r'))||0;
    if(fireRunning && r<0.995 && !body.classList.contains('no-intro')){
      if(!fireVisible){fire.style.display='';fireVisible=true;}
      acc+=t-lastT;
      if(acc>=30){acc=Math.min(acc-30,30); drawFire(t,Math.pow(1-r,1.1));}
    } else if(fireVisible){ fire.style.display='none'; fireVisible=false; }
    lastT=t;
    requestAnimationFrame(fireFrame);
  }
  if(fireOn){
    fireSize(); window.addEventListener('resize',fireSize);
    fireRunning=true;
    if('IntersectionObserver' in window){
      new IntersectionObserver(function(en){fireRunning=en[0].isIntersecting;}).observe(stage);
    }
    drawFire(performance.now(),1);
    requestAnimationFrame(fireFrame);
  } else if(!reduce){
    window.addEventListener('scroll',function(){curP=targetP;applyP(curP);},{passive:true});
  }

  // Skip intro jumps straight to the menu
  var skip=document.querySelector('.skip-intro');
  if(skip) skip.addEventListener('click',function(){
    body.classList.add('no-intro'); body.classList.remove('intro-on');
    reducedIntro=true; curP=1; applyP(1);
    if(fire) fire.style.display='none';
    document.getElementById('menu').scrollIntoView({behavior:reduce?'auto':'smooth'});
  });

  // ---- Embers canvas ----
  var cv=document.querySelector('.embers');
  if(cv && !reduce){
    var ctx=cv.getContext('2d'), parts=[], W=0,H=0, dpr=Math.min(2,window.devicePixelRatio||1), running=true;
    function size(){W=cv.clientWidth;H=cv.clientHeight;cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);}
    function spawn(){return {x:Math.random()*W,y:H+10,r:Math.random()*2.2+.6,vy:-(Math.random()*1.4+.6),vx:(Math.random()-.5)*.6,life:0,max:Math.random()*220+140,h:Math.random()*30+15};}
    size(); window.addEventListener('resize',size);
    var N= W<600?45:80; for(var i=0;i<N;i++){var e=spawn();e.y=Math.random()*H;parts.push(e);}
    function frame(t){
      if(!running) return;
      ctx.clearRect(0,0,W,H);
      var boost=1+parseFloat(getComputedStyle(stage).getPropertyValue('--p')||0)*1.2;
      for(var i=0;i<parts.length;i++){
        var p=parts[i]; p.life++; p.x+=p.vx+Math.sin((p.life+i*20)/30)*.35; p.y+=p.vy*boost;
        var a=Math.max(0,1-p.life/p.max);
        if(p.y<-10||a<=0){parts[i]=spawn();continue;}
        ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,6.283);
        ctx.fillStyle='hsla('+p.h+',100%,'+(55+p.r*8)+'%,'+a+')';
        ctx.shadowColor='rgba(255,110,30,.9)'; ctx.shadowBlur=8; ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    // pause when intro offscreen
    if('IntersectionObserver' in window){
      new IntersectionObserver(function(en){var v=en[0].isIntersecting; if(v&&!running){running=true;requestAnimationFrame(frame);} else if(!v){running=false;}}).observe(stage);
    }
    requestAnimationFrame(frame);
  }

  // ---- Menu tabs (mobile) ----
  var tabs=[].slice.call(document.querySelectorAll('.menu-tabs [role=tab]'));
  tabs.forEach(function(tab,idx){
    tab.addEventListener('click',function(){select(tab);});
    tab.addEventListener('keydown',function(e){
      var d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0; if(!d) return;
      var n=tabs[(idx+d+tabs.length)%tabs.length]; n.focus(); select(n);
    });
  });
  function select(tab){
    tabs.forEach(function(t){var on=t===tab; t.setAttribute('aria-selected',on); t.tabIndex=on?0:-1; document.getElementById(t.getAttribute('aria-controls')).hidden=!on;});
  }

  // ---- Hide past events ----
  var now=new Date();
  [].forEach.call(document.querySelectorAll('.event[data-end]'),function(li){ if(new Date(li.getAttribute('data-end'))<now) li.classList.add('past'); });
  var list=document.getElementById('event-list');
  if(list && !list.querySelector('.event:not(.past)')){
    var li=document.createElement('li'); li.className='event'; li.innerHTML='<div class="ev-body" style="padding:1rem"><h4>New dates coming soon</h4><p>Follow @contenderssportsbar or call (401) 434-9742 for what\'s on.</p></div>'; list.appendChild(li);
  }

  // ---- Booking form -> mailto ----
  var form=document.getElementById('book-form');
  if(form) form.addEventListener('submit',function(e){
    e.preventDefault();
    var f=form.elements, st=form.querySelector('.form-status');
    if(!f.name.value.trim()||!f.phone.value.trim()){ st.textContent='Please add your name and phone number.'; return; }
    var lines=['Name: '+f.name.value,'Phone: '+f.phone.value,'Email: '+f.email.value,'Event date: '+f.date.value,'Guests: '+f.guests.value,'Type: '+f.type.value,'','Details:',f.details.value,'','(Sent from the Big Mike\'s Smokehouse website)'];
    var href='mailto:bmsmokehouse@gmail.com?subject='+encodeURIComponent('Venue / Event Inquiry: '+f.type.value+' ('+(f.date.value||'date TBD')+')')+'&body='+encodeURIComponent(lines.join('\n'));
    window.location.href=href;
    st.textContent='Opening your email app… If nothing opens, call (401) 434-9742.';
  });
})();
