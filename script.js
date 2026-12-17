const menuButton=document.querySelector('.menu-toggle');
const mobileDrawer=document.querySelector('.mobile-drawer');
const backdrop=document.querySelector('.mobile-menu-backdrop');
function closeMenu(){if(!mobileDrawer||!menuButton)return;mobileDrawer.classList.remove('open');if(backdrop)backdrop.classList.remove('show');menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-label','Open navigation');}
if(menuButton&&mobileDrawer){menuButton.addEventListener('click',()=>{const open=!mobileDrawer.classList.contains('open');mobileDrawer.classList.toggle('open',open);if(backdrop)backdrop.classList.toggle('show',open);menuButton.setAttribute('aria-expanded',String(open));menuButton.setAttribute('aria-label',open?'Close navigation':'Open navigation');});}
if(backdrop)backdrop.addEventListener('click',closeMenu);
if(mobileDrawer)mobileDrawer.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));
const year=document.getElementById('year');if(year)year.textContent=new Date().getFullYear();
const revealTargets=document.querySelectorAll('.section-heading,.case-card,.about-image,.about-copy,.journey-item,.contact,.page-intro,.profile-copy,.cv-section,.contact-details');
revealTargets.forEach(el=>{el.classList.add('reveal');const index=[...el.parentElement.children].indexOf(el);el.style.setProperty('--reveal-delay',`${Math.min(index*85,255)}ms`);});
if('IntersectionObserver'in window){const revealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('visible');revealObserver.unobserve(entry.target);}}),{threshold:.12});revealTargets.forEach(el=>revealObserver.observe(el));}
else revealTargets.forEach(el=>el.classList.add('visible'));
const progressBar=document.querySelector('.scroll-progress span');let ticking=false;function updateProgress(){const max=document.documentElement.scrollHeight-window.innerHeight;const value=max>0?window.scrollY/max*100:0;if(progressBar)progressBar.style.width=`${Math.min(100,Math.max(0,value))}%`;ticking=false;}window.addEventListener('scroll',()=>{if(!ticking){requestAnimationFrame(updateProgress);ticking=true;}},{passive:true});updateProgress();