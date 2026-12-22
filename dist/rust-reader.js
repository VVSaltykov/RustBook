const basics = {
 '01-01':'setup','01-02':'intro','01-03':'cargo','03-01':'variables','03-02':'types',
 '03-03':'functions','03-05':'control','04-01':'ownership','04-02':'borrowing','04-03':'strings',
 '05-01':'struct','05-03':'struct','06-01':'enum','06-02':'option','06-03':'option','07-01':'modules',
 '08-01':'vec','08-02':'strings','08-03':'map','09-02':'result','10-01':'generics','10-02':'traits',
 '10-03':'lifetimes','11-01':'tests','12-02':'files','13-01':'closures','13-02':'iter','15-01':'smart',
 '16-01':'threads','16-02':'threads','16-03':'mutex','19-01':'unsafe','19-06':'macros'
}
function theory(b){const k=Object.keys(basics).find(key=>basics[key]===b.id);return k?'rust/'+k:b.web.id}
const bridge=foundation
const pages=bridge.map(c=>({key:c.id.slice(9),group:'Rust для веба',title:c.title,chapter:c})).concat(textbook)
const readPages=get('readPages',[])
const titles={'04-03':'Срезы строк и массивов','10-03':'Времена жизни ссылок','03-02':'Типы данных','04-00':'Понимание владения','07-00':'Пакеты, крейты и модули','05-00':'Зачем нужны структуры'}
for(const p of pages){
  p.title=titles[p.key]||p.title.replace(/<a .*?<\/a>/g,'').trim()
  p.id='rust/'+p.key
  p.search=(p.title+' '+p.group+' '+(p.html?p.html.replace(/<[^>]+>/g,' '):chapterText(p.chapter))).toLowerCase()
}
function rustHits(q,saved){
  return pages.filter(p=>(!saved||marks.includes(p.id))&&p.search.includes(q))
    .sort((a,b)=>Number(b.title.toLowerCase().includes(q))-Number(a.title.toLowerCase().includes(q)))
    .map(p=>'<a class="card" href="#'+p.id+'">'+icon('book-open')+esc(p.title)+'<small>'+p.group+'</small></a>').join('')
}
function rustAside(p){
  const contents=$('#contents'),pos=contents.scrollTop
  contents.innerHTML='<div class="mobile">'+$('nav').innerHTML+'</div>'+
    [...new Set(pages.map(c=>c.group))].map(group=>'<details '+(p.group===group?'open':'')+'><summary>'+group+icon('chevron-down')+'</summary>'+
    pages.filter(x=>x.group===group).map(x=>'<a href="#'+x.id+'" class="'+(p===x?'current':'')+'">'+icon(readPages.includes(x.id)?'circle-check':'file-text')+esc(x.title)+'</a>').join('')+'</details>').join('')
  contents.scrollTop=pos
  $('#progress').innerHTML='<div class="row">Язык Rust<span>'+readPages.length+' из '+pages.length+'</span></div><div class="track"><div style="width:'+100*readPages.length/pages.length+'%"></div></div>'
  requestAnimationFrame(()=>{const a=$('.current');if(a&&(a.offsetTop<contents.scrollTop||a.offsetTop+a.offsetHeight>contents.scrollTop+contents.clientHeight))contents.scrollTop=a.offsetTop-100})
}
function rustReader(id){
  const p=pages.find(x=>x.key===id)||pages[0],n=pages.indexOf(p)
  current=p;rustAside(p)
  const ref=book.find(x=>x.id===basics[p.key])
  const heading='<div class="crumb row"><a href="#rust/start">'+icon('book-open')+'Rust</a>'+icon('chevron-right')+p.group+btn('mark','bookmark','Закладка')+'</div>'
  const cover='<section class="hero"><div><h1>Rust для веба</h1><p>Учимся писать на Rust с первой строки. Создадим модель задачи, проверим её правила и подключим HTTP и PostgreSQL.</p><div class="badges row"><span class="badge">Rust 2024</span><span class="badge">Axum · SQLx</span></div></div><img src="ferris.png" alt="Феррис с ноутбуком"></section>'
  const nav='<div class="courseActions row"><a href="#rust/01-00">'+icon('book-open')+'Полный учебник</a><a href="#web/first">'+icon('globe')+'Первый HTTP-сервер</a><a href="#web/run">'+icon('rocket')+'Запуск проекта</a></div>'
  const custom=p.chapter?.blocks.map(b=>{
    if(typeof b==='object')return '<pre><code class="language-'+(b.lang||sourceLang(b.file))+'">'+esc(b.code)+'</code></pre>'
    if(b.startsWith('## '))return '<h3>'+esc(b.slice(3))+'</h3>'
    if(b[0]==='!')return '<div class="note"><strong>Попробуйте сами</strong><p>'+inline(b.slice(1))+'</p></div>'
    if(b[0]==='>')return '<details class="hint"><summary>Показать разбор'+icon('chevron-down')+'</summary><p>'+inline(b.slice(1))+'</p></details>'
    return '<p>'+inline(b)+'</p>'
  }).join('')
  const after=ref?'<section class="expansion"><h2>'+esc(ref.deep[0])+'</h2><p>'+esc(ref.deep[1])+'</p><p>'+esc(ref.deep[2])+'</p><details class="hint"><summary>Сравнить с C#'+icon('chevron-down')+'</summary>'+snippet(ref.cs,'csharp')+'</details><a class="card" href="#task/'+ref.id+'">'+icon('square-check-big')+'Задача · '+esc(ref.task)+'</a></section>':''
  const note=p.html?'<div class="edition">Перевод The Rust Programming Language · примеры из издания для Rust 1.67.1 · <a href="#rust/edition">Изменения в Rust 2024</a></div>':''
  const credit=p.html?'<p class="sub">Стив Клабник, Кэрол Николс и сообщество Rust. Русский перевод rust-lang-ru. <a href="trpl/NOTICE.txt" target="_blank">Авторы и лицензия MIT</a></p>':''
  const next=pages[n+1]
  $('main').innerHTML='<article class="reader rusttext">'+heading+(n?'':cover+nav)+(n?'<h1>':'<h2>')+esc(p.title)+(n?'</h1>':'</h2>')+note+'<div id="outline"></div><section id="prose">'+(custom||p.html)+'</section>'+after+credit+
    '<div class="links row">'+(n?'<a href="#'+pages[n-1].id+'">Назад</a>':'')+'<button id="complete"></button>'+(next?'<a href="#'+next.id+'">Далее · '+esc(next.title)+'</a>':'<a href="#web/start">Веб-разработка</a>')+'</div></article>'
  document.title=p.title+' · RustBook'
  const heads=$$('#prose h2,#prose h3')
  if(heads.length>1){
    $('#outline').innerHTML='<details class="hint"><summary>В этом разделе'+icon('chevron-down')+'</summary><div class="parts">'+heads.map(h=>'<button>'+esc(h.textContent)+'</button>').join('')+'</div></details>'
    $$('#outline .parts button').forEach((el,i)=>el.onclick=()=>heads[i].scrollIntoView())
  }
  $$('#prose table').forEach(el=>{const box=document.createElement('div');box.className='table';el.replaceWith(box);box.append(el)})
  $$('#prose pre').forEach((el,i)=>{
    const code=el.textContent.trimEnd(),lang=el.firstElementChild?.className||''
    const rust=lang.includes('rust')
    const box=document.createElement('div')
    box.innerHTML=snippet(code,rust?'rust':'plain')
    el.replaceWith(box)
    if(!rust||!code.includes('fn main(')||/noplayground|no_run|std::net|std::fs|std::io|loop \{|unsafe|extern |TcpListener|thread::|rand::|env::args|include_str/.test(lang+' '+code))return
    const button=document.createElement('button')
    button.className='try'
    button.innerHTML=icon('play')+(lang.includes('does_not_compile')?'Разобрать ошибку':'Изменить и запустить')
    box.append(button)
    button.onclick=()=>{
      $('#lab')?.remove()
      const lab=document.createElement('section')
      lab.id='lab';lab.innerHTML=editBox+privacy+'<button id="closeLab">Закрыть редактор</button>'
      box.append(lab)
      editor({id:p.id+'/'+i,code},false,true)
      $('#closeLab').onclick=()=>lab.remove()
      lab.scrollIntoView({block:'nearest'})
    }
  })
  function update(){
    $('#mark').classList.toggle('marked',marks.includes(p.id))
    $('#complete').innerHTML=icon(readPages.includes(p.id)?'circle-check':'circle')+(readPages.includes(p.id)?'Прочитано':'Отметить прочитанным')
    icons()
  }
  $('#mark').onclick=()=>{toggle(marks,p.id);set('marks',marks);update()}
  $('#complete').onclick=()=>{toggle(readPages,p.id);set('readPages',readPages);rustAside(p);update()}
  update();scrollTo(0,0)
}
webMarks=get('webDone',[])
onhashchange=render;render()
