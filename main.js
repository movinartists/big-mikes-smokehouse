(function(){
  var body=document.body, intro=document.querySelector('.intro'), stage=document.querySelector('.intro-stage');
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var yr=document.getElementById('yr'); if(yr) yr.textContent=new Date().getFullYear();

  // ---- Scroll-driven intro (about 0.5 screen of pinned scroll) ----
  var ticking=false;
  function update(){
    ticking=false;
    var travel=intro.offsetHeight-stage.offsetHeight;
    var p= travel>0 ? Math.min(1,Math.max(0,window.scrollY/travel)) : 1;
    stage.style.setProperty('--p',p.toFixed(3));
    body.classList.toggle('logo-docked',p>.85 || window.scrollY>intro.offsetHeight*.6);
    body.classList.toggle('past-intro',window.scrollY>intro.offsetHeight-80);
  }
  function onScroll(){ if(!ticking){ticking=true;requestAnimationFrame(update);} }
  if(reduce){ body.classList.add('no-intro'); stage.style.setProperty('--p','1'); }
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',onScroll);
  update();

  // Skip intro jumps straight to the menu
  var skip=document.querySelector('.skip-intro');
  if(skip) skip.addEventListener('click',function(){
    body.classList.add('no-intro'); body.classList.remove('intro-on');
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
