const menu=document.querySelector('#menu'), nav=document.querySelector('nav'), form=document.querySelector('form');
function toggle(open){
 nav.classList.toggle('visible',open);
 menu.setAttribute('aria-expanded',open);
 menu.textContent=open?'×':'☰';
}
menu.onclick=()=>toggle(!nav.classList.contains('visible'));
document.addEventListener('click',e=>{if(!menu.contains(e.target))toggle(false)});
document.onkeydown=e=>{if(e.key==='Escape'&&nav.classList.contains('visible')){toggle(false);menu.focus()}};

document.querySelectorAll('.galeria').forEach(gallery=>{
 const images=gallery.querySelectorAll('img');
 let index=0;
 function change(step){
  images[index].hidden=true;
  index=(index+step+images.length)%images.length;
  images[index].hidden=false;
  gallery.querySelector('span').textContent='0'+(index+1)+' / 0'+images.length;
 }
 gallery.querySelectorAll('button').forEach((button,i)=>button.onclick=()=>change(i?1:-1));
 let start;
 gallery.ontouchstart=e=>start=e.touches[0].clientX;
 gallery.ontouchend=e=>{
  const dx=e.changedTouches[0].clientX-start;
  if(Math.abs(dx)>60)change(dx<0?1:-1);
 };
});
document.querySelectorAll('[data-sector]').forEach(link=>{
 link.onclick=()=>form.elements.sector.value=link.dataset.sector;
});
form.onsubmit=e=>{
 e.preventDefault();
 const {nombre,sector,mensaje}=Object.fromEntries(new FormData(form));
 location.href='mailto:?subject='+encodeURIComponent('Consulta sobre '+sector)+'&body='+encodeURIComponent(nombre+'\n'+sector+'\n'+mensaje);
};
