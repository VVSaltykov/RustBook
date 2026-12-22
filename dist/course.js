const sections = [...new Set(course.map(c=>c.group))]
let webMarks
const sourceLang = name => name.endsWith('.rs')?'rust':name.endsWith('.sql')?'sql':name.endsWith('.html')?'markup':name.endsWith('.mjs')?'javascript':'plain'
const chapterText = c=>c.blocks.map(b=>b.code||b).join(' ')
function inline(s){
  return esc(s).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\[([^\]]+)\]\((#[a-z/-]+)\)/g,'<a href="$2">$1</a>')
}
function webEntry(c){
  return '<a class="card" href="#'+c.id+'">'+icon(webMarks.includes(c.id)?'circle-check':'book-open')+c.title+'<small>Веб-разработка</small></a>'
}
function webSide(c){
  let el=$('#contents'),pos=el.scrollTop
  el.innerHTML='<div class="mobile">'+$('nav').innerHTML+'</div>'+
    sections.map((g,i)=>'<details open><summary>'+g+icon('chevron-down')+'</summary>'+
    course.filter(ch=>ch.group===g).map(ch=>'<a class="'+(ch===c?'current':'')+'" href="#'+ch.id+'">'+
      icon(webMarks.includes(ch.id)?'circle-check':['book-open','route','database','key-round','panels-top-left','clipboard-check','pencil-line'][i])+ch.title+'</a>').join('')+'</details>').join('')
  el.scrollTop=pos
  $('#progress').innerHTML='<div class="row">Веб-разработка<span>'+webMarks.length+' из '+course.length+'</span></div><div class="track"><div style="width:'+webMarks.length/course.length*100+'%"></div></div>'
  requestAnimationFrame(()=>{let a=$('.current'); if(a && (a.offsetTop < el.scrollTop || a.offsetTop + a.offsetHeight > el.scrollTop+el.clientHeight))el.scrollTop=a.offsetTop-110})
}
function webReader(id){
  const c=course.find(ch=>ch.id==='web/'+id)||course[0],n=course.indexOf(c)
  current=c
  set('lastChapter',c.id)
  webSide(c)
  const jumps=[],examples=[]
  const body=c.blocks.map(b=>{
    if(typeof b==='object'){
      if(b.lang==='csharp')return '<details class="hint"><summary>Сравнение с C#</summary>'+snippet(b.code,b.lang)+'</details>'
      const runnable=b.lang==='rust'&&b.code.includes('fn main()')&&c.id!=='web/first'
      const button=runnable?'<button class="try" data-example="'+(examples.push(b.code)-1)+'">'+icon('play')+'Изменить и запустить</button>':''
      return '<div class="codeWrap">'+(b.file?'<div class="fileLabel">'+icon('file-code')+b.file+'</div>':'')+snippet(b.code,b.lang||sourceLang(b.file))+button+'</div>'
    }
    if(b.startsWith('## ')){
      jumps.push(b.slice(3))
      return '<h2 id="part'+jumps.length+'">'+b.slice(3)+'</h2>'
    }
    if(b[0]==='!')return '<div class="note"><strong class="row">'+icon('pencil-line')+'Проверьте себя</strong><p>'+inline(b.slice(1))+'</p></div>'
    if(b[0]==='>')return '<details class="hint"><summary>Разбор задания'+icon('chevron-down')+'</summary><p>'+inline(b.slice(1))+'</p></details>'
    if(b==='%files')return Object.entries(sources).map(([name,s])=>'<details class="hint"><summary>'+name+icon('chevron-down')+'</summary>'+snippet(s,sourceLang(name))+'</details>').join('')
    return '<p>'+inline(b)+'</p>'
  }).join('')
  const crumb='<div class="crumb row"><a href="#web/start">'+icon('book-open')+'Курс</a>'+icon('chevron-right')+c.group+btn('mark','bookmark','Сохранить главу')+'</div>'
  const cover='<section class="hero"><div><h1>Веб-разработка<br>на Rust</h1><p>От первого обработчика до приложения с авторизацией и PostgreSQL. Разбираем запросы, сессии и транзакции на Rust.</p><div class="badges row"><span class="badge">Axum 0.8</span><span class="badge">SQLx 0.8</span><span class="badge">Rust 2024</span></div></div><img src="ferris.png" alt="Феррис с ноутбуком"></section>'
  const resume=course.find(x=>!webMarks.includes(x.id))
  const actions='<div class="courseActions row"><a class="primary" href="#web/run">'+icon('rocket')+'Запуск проекта</a><a href="Taskbook.zip" download>'+icon('download')+'Скачать проект</a>'+
    (resume&&resume!==c&&n===0?'<a href="#'+resume.id+'">Продолжить чтение</a>':'')+'</div>'
  const parts='<div class="parts">'+jumps.map((h,i)=>'<button data-part="part'+(i+1)+'">'+h+'</button>').join('')+'</div>'
  const index='<details class="hint program"><summary>Все главы курса'+icon('chevron-down')+'</summary>'+sections.map(g=>'<h3>'+g+'</h3>'+course.filter(x=>x.group===g).map(webEntry).join('')).join('')+'</details>'
  const footer='<div class="links row">'+(n?'<a href="#'+course[n-1].id+'">Назад</a>':'')+'<button id="complete"></button>'+(course[n+1]?'<a href="#'+course[n+1].id+'">Далее · '+course[n+1].title+'</a>':'<a href="#web/start">В начало курса</a>')+'</div>'
  $('main').innerHTML='<article class="reader">'+crumb+(n===0?cover+actions+index:'')+
    (n===0?'<h2>'+c.title+'</h2>':'<h1>'+c.title+'</h1>')+
    (n===0?'':parts)+(n===5||c.id==='web/files'?actions:'')+body+footer+'</article>'
  document.title=c.title+' · RustBook'
  $$('.parts button').forEach(button=>button.onclick=()=>$('#'+button.dataset.part).scrollIntoView())
  $$('.try').forEach(button=>button.onclick=()=>{
    const k=button.dataset.example
    const box=document.createElement('section')
    box.innerHTML='<h3>Лаборатория</h3>'+editBox+privacy+'<button id="closeLab">Закрыть редактор</button>'
    $('#lab')?.remove()
    box.id='lab'
    button.after(box)
    editor({id:c.id+'/'+k,code:examples[k]},false,true)
    $('#closeLab').onclick=()=>box.remove()
    box.scrollIntoView({block:'nearest'})
  })
  function state(){
    $('#mark').classList.toggle('marked',marks.includes(c.id))
    $('#mark').title=marks.includes(c.id)?'Удалить из закладок':'Добавить в закладки'
    $('#complete').innerHTML=icon(webMarks.includes(c.id)?'circle-check':'circle')+(webMarks.includes(c.id)?'Прочитано':'Отметить прочитанным')
    icons()
  }
  $('#mark').onclick=()=>{toggle(marks,c.id);set('marks',marks);state()}
  $('#complete').onclick=()=>{toggle(webMarks,c.id);set('webDone',webMarks);webSide(c);state()}
  state()
  scrollTo(0,0)
}
