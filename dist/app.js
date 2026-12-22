const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const icon=i=>'<i data-lucide="'+i+'"></i>', icons=()=>{lucide.createIcons();$$('svg[data-lucide]').forEach(x=>x.removeAttribute('data-lucide'))}
const btn=(id,i,label)=>'<button id="'+id+'" title="'+label+'" aria-label="'+label+'">'+icon(i)+'</button>'
const get=(k,d)=>{try{return JSON.parse(localStorage['rb:'+k])??d}catch{return d}},set=(k,v)=>{try{localStorage['rb:'+k]=JSON.stringify(v)}catch{}}
let marks=get('marks',[]),done=get('done',[]),solved=get('solved',[]),closed=get('closed',[]),current
function toggle(arr,id){if(arr.includes(id))arr.splice(arr.indexOf(id),1);else arr.push(id)}
function theme(d){document.body.classList.toggle('dark',d);$('#theme').innerHTML=icon(d?'sun':'moon');icons()}
theme(get('dark',false))
$('#theme').onclick=()=>{let d=!document.body.classList.contains('dark');theme(d);set('dark',d)}
$('#menu').onclick=$('#veil').onclick=()=>document.body.classList.toggle('open')
function progress(){$('#progress').innerHTML='<div class="row">Прогресс чтения<span>'+done.length+' из '+book.length+'</span></div><div class="track"><div style="width:'+done.length/book.length*100+'%"></div></div>'}
function sidebar(b){
let el=$('#contents'),pos=el.scrollTop
el.innerHTML='<div class="mobile">'+$('nav').innerHTML+'</div>'+groups.map(g=>'<details '+(!closed.includes(g)||b?.group===g?'open':'')+'><summary>'+g+icon('chevron-down')+'</summary>'+book.filter(x=>x.group===g).map(x=>'<a href="#'+x.id+'" class="'+(x===b?'current':'')+'">'+icon(done.includes(x.id)?'circle-check':x.icon)+x.title+'</a>').join('')+'</details>').join('')
el.querySelectorAll('details').forEach((d,i)=>d.ontoggle=()=>{if(d.open===closed.includes(groups[i]))toggle(closed,groups[i]);set('closed',closed)})
el.scrollTop=pos
progress()
if(b)requestAnimationFrame(()=>$('.current')?.scrollIntoView({block:'nearest'}))
}
function card(x,practice=false){return '<a class="card" href="#'+(practice?'task/':'')+x.id+'">'+icon(practice&&solved.includes(x.id)?'circle-check':x.icon)+x.title+'<small>'+(practice&&solved.includes(x.id)?'Решено':x.group)+'</small></a>'}
const dialog=$('dialog')
function search(saved){
let input=$('input');input.value='';input.placeholder=saved?'Поиск в закладках':'Найти тему, метод или пример'
input.oninput=()=>{
let q=input.value.toLowerCase().trim()
$('#results').innerHTML=course.filter(c=>(!saved||marks.includes(c.id))&&(c.group+' '+c.title+' '+chapterText(c)).toLowerCase().includes(q)).map(webEntry).join('')+book.filter(b=>(!saved||marks.includes(b.id))&&Object.values(b).join(' ').toLowerCase().includes(q)).map(b=>card(b)).join('')||'<p>'+(saved&&!marks.length?'Добавьте главу в закладки с помощью значка рядом с заголовком.':'Ничего не найдено')+'</p>';icons()
}
input.onkeydown=e=>{if(e.key==='Enter')$('#results a')?.click()}
input.oninput();dialog.showModal();input.focus()
}
$('#search').onclick=()=>search(false);$('#saved').onclick=()=>search(true)
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.code==='KeyK'){e.preventDefault();search(false)}if(e.key==='Escape')document.body.classList.remove('open')})
document.onclick=e=>{let a=e.target.closest('a');if(a){dialog.close();document.body.classList.remove('open');if(a.hash===location.hash&&!a.target)scrollTo(0,0)}}
const hi=(s,l)=>Prism.languages[l]?Prism.highlight(s,Prism.languages[l],l):esc(s)
function snippet(code,l='plain'){return '<div class="snippet"><button title="Копировать" aria-label="Копировать" onclick="copy(this,this.nextElementSibling.textContent)">'+icon('copy')+'</button><pre>'+hi(code,l)+'</pre></div>'}
async function copy(el,s){
try{await navigator.clipboard.writeText(s);el.innerHTML=icon('check')}catch{el.innerHTML='Не скопировано'}
icons();setTimeout(()=>{el.innerHTML=icon('copy');icons()},1600)
}
function sqlRun(query){return new Promise((resolve,reject)=>{
let w=new Worker('db-worker.js'),end=()=>{w.terminate();clearTimeout(t)},t=setTimeout(()=>{end();reject(Error('Запрос превысил 8 секунд'))},8000)
w.onmessage=({data})=>{end();data.error?reject(Error(data.error)):resolve(data.result)}
w.onerror=()=>{end();reject(Error('Не удалось запустить SQLite'))}
w.postMessage({init:schema+seed,query})
})}
function editor(b,task=false,sandbox=false){
let data={rust:task?b.start:b.code}
if(!sandbox&&!task)data.csharp=b.cs
if(b.sql||sandbox)data.sql=b.sql||'SELECT * FROM users ORDER BY score DESC;'
let lang='rust',revision=0
$('#editor').innerHTML='<div class="tools row">'+Object.keys(data).map(l=>'<button class="tab" data-lang="'+l+'">'+({rust:'<img src="rust.svg" alt="">Rust',csharp:'C#',sql:'SQL'})[l]+'</button>').join('')+'<div class="spacer"></div>'+btn('reset','rotate-ccw','Восстановить исходный код')+btn('copy','copy','Копировать код')+'<button class="run">'+icon('play')+'<span></span></button></div><div class="edit"><div class="sheet"><div class="nums"></div><pre aria-hidden="true"></pre><textarea aria-label="Редактор кода" spellcheck="false" wrap="off" autocorrect="off" autocapitalize="off"></textarea></div></div><div class="output" aria-live="polite"></div><div class="status row"></div>'
const ta=$('textarea'),run=$('.run'),output=$('.output'),key=()=>[sandbox?'sandbox':task?'task':'example',b.id,lang].join('/'),label=()=>task?'Проверить':'Запустить'
function paint(){
revision++;run.disabled=false;run.querySelector('span').textContent=label()
$('.edit pre').innerHTML=hi(ta.value+'\n',lang)
$('.nums').textContent=ta.value.split('\n').map((_,i)=>i+1).join('\n')
output.textContent=''
}
function select(l){
lang=l;ta.value=get(key(),data[l]);ta.readOnly=l==='csharp';run.style.display=ta.readOnly?'none':'flex'
$$('.tab').forEach(t=>t.classList.toggle('active',t.dataset.lang===l))
$('.status').innerHTML=(l==='rust'?icon('terminal')+'Rust · локально · 2024':l==='sql'?icon('database')+'SQLite · в браузере':'C# · пример для сравнения')+'<div class="spacer"></div>'+(ta.readOnly?'':'<span class="end">Ctrl + Enter</span>')
$('#sqlhelp').hidden=l!=='sql'
if(task)$('#expected').textContent=l==='sql'?b.expected:b.out
$('.edit').scrollTo(0,0);paint();icons()
}
$$('.tab').forEach(t=>t.onclick=()=>select(t.dataset.lang))
ta.oninput=()=>{paint();set(key(),ta.value)}
ta.onkeydown=e=>{
if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();if(!ta.readOnly)run.click()}
if(!ta.readOnly&&e.key==='Tab'&&!e.shiftKey){e.preventDefault();ta.setRangeText('    ',ta.selectionStart,ta.selectionEnd,'end');ta.oninput()}
}
$('#reset').onclick=()=>{if(ta.value===data[lang]||confirm('Восстановить исходный пример? Правки этой вкладки будут удалены.')){set(key(),data[lang]);select(lang)}}
$('#copy').onclick=e=>copy(e.currentTarget,ta.value)
run.onclick=async()=>{
let v=revision,code=ta.value,rust=lang==='rust'
run.disabled=true;output.className='output';output.textContent=rust?'Локальная компиляция…':'Выполнение SQL…'
try{
let stdout='',stderr=''
if(rust){
let r=await fetch('/execute',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({channel:'stable',mode:'debug',edition:'2024',crateType:'bin',tests:false,code}),signal:AbortSignal.timeout(35000)})
if(!r.ok)throw Error('HTTP '+r.status)
let result=await r.json()
if(!result.success){if(v===revision){output.classList.add('error');output.textContent=result.stderr||result.error||'Ошибка компиляции'}return}
stdout=result.stdout;stderr=result.stderr.split('\n').filter(s=>!/^\s*(Compiling |Finished |Running )/.test(s)).join('\n').trim()
}else stdout=await sqlRun(code)
if(v!==revision)return
let ok=!task||stdout.trim()===(rust?b.out:b.expected)
output.classList.add(ok?'ok':'error');output.textContent=(task?(ok?'Верно!':'Вывод отличается от ожидаемого.')+'\n':'')+(stdout.trimEnd()||'Выполнено без вывода')+(stderr?'\n\n'+stderr:'')
if(task&&ok&&!solved.includes(b.id)){solved.push(b.id);set('solved',solved)}
}catch(e){
if(v!==revision)return
output.classList.add('error');output.textContent=rust?'Проверьте контейнер compiler. '+e.message:e.message
}finally{if(v===revision)run.disabled=false}
}
select('rust')
}
const editBox='<div class="editor" id="editor"></div><div id="sqlhelp" hidden><p>SQLite создаёт чистую базу перед каждым запуском. В результате столбцы разделены пробелом.</p>'+snippet(schema+'\n'+seed,'sql')+'</div>'
const privacy='<p class="sub">Rust запускается в локальном контейнере. Используйте только доверенный код.</p>'
function render(){
let [route,id]=(location.hash.slice(1)||get('lastChapter','web/start')).split('/'),task=route==='task',sandbox=route==='sandbox',practice=route==='practice'
let b=book.find(x=>x.id===(task?id:route))||book[0],intro=b===book[0],next=book[book.indexOf(b)+1]
current=b
$$('nav a').forEach((a,i)=>a.classList.toggle('on',i===(route==='web'?0:task||practice?2:sandbox?3:1)))
if(route==='web')return webReader(id)
sidebar(practice||sandbox?null:b)
let html=''
if(practice){
html='<h1>Практика</h1><p>Решено задач — '+solved.length+' из '+book.length+'. Выберите тему и измените программу так, чтобы получить ожидаемый вывод.</p>'+groups.map(g=>'<h2>'+g+'</h2>'+book.filter(x=>x.group===g).map(x=>card(x,true)).join('')).join('')
}else if(sandbox){
html='<h1>Песочница</h1><p>Экспериментируйте с Rust или запросами SQLite. Черновики сохраняются в этом браузере.</p>'+editBox+privacy
}else if(task){
html='<div class="crumb row"><a href="#practice">Практика</a>'+icon('chevron-right')+b.group+'</div><h1>'+b.title+'</h1><p>'+b.task+'</p><div class="taskHead row">Ожидаемый вывод <pre id="expected"></pre></div>'+editBox+'<p class="sub">Проверяется только совпадение вывода.'+(b.sql?' Во вкладке SQL решите ту же задачу запросом.':'')+'</p>'+privacy+'<details class="hint"><summary>Подсказка'+icon('chevron-down')+'</summary><p>'+esc(b.details)+'</p></details><details class="hint"><summary>Решение на Rust'+icon('chevron-down')+'</summary>'+snippet(b.solution,'rust')+'</details><div class="links row"><a href="#'+b.id+'">К теории</a><a href="'+(next?'#task/'+next.id:'#practice')+'">'+(next?'Следующая задача':'Все задачи')+'</a></div>'
}else{
html='<div class="crumb row"><a href="#intro">'+icon('book-open')+'</a>'+icon('chevron-right')+b.group+icon('chevron-right')+'<span>'+b.title+'</span>'+btn('mark','bookmark','Сохранить в закладках')+'</div>'
if(intro)html+='<section class="hero"><div><h1>Введение в Rust</h1><p>'+b.intro+'</p><div class="badges row"><a class="badge" href="https://doc.rust-lang.org/stable/releases.html" target="_blank">'+icon('package')+'Rust 1.100.1</a><span class="badge">'+icon('code-xml')+'Для C#-разработчиков</span></div></div><img src="ferris.png" alt="Краб Феррис с ноутбуком в горах"></section><h2>Первая программа</h2><p>Начнём с простого приветствия. Переключайтесь между вкладками <strong>Rust</strong> и <strong>C#</strong>, чтобы сравнить синтаксис, или измените код и запустите его прямо здесь.</p>'
else html+='<h1>'+b.title+'</h1><p>'+esc(b.intro)+'</p><h2>'+(b.id==='pg'?'Фильтрация на SQLite':'Пример кода')+'</h2>'
html+=editBox+'<div class="note"><strong class="row">'+icon('lightbulb')+(intro?'Если вы знакомы с C#':'На что обратить внимание')+'</strong><p>'+(intro?'Вместо <code>Console.WriteLine()</code> здесь используется <code>println!()</code>. Восклицательный знак отличает макрос от обычной функции. Тип переменной <code>name</code> компилятор выводит сам, как при использовании <code>var</code> в C#.':esc(b.details))+'</p></div>'
if(intro)html+='<h2>Как устроена программа</h2><p>'+b.details+'</p><h2>Кто освобождает память?</h2><p>В .NET сборщик мусора находит объекты, ставшие недоступными. В Rust компилятор проверяет, кто владеет данными и как долго их можно заимствовать. Например, локальная String обычно освобождает свой буфер при выходе из блока. В следующих главах разберём, когда данные перемещаются и когда достаточно ссылки.</p>'
html+='<section class="expansion"><h2>'+esc(b.deep[0])+'</h2><p>'+esc(b.deep[1])+'</p><p>'+esc(b.deep[2])+'</p><a class="card" href="#'+b.web.id+'">'+icon('globe')+b.web.title+'<small>Веб-разработка</small></a></section>'
html+='<h2>Шпаргалка для C#</h2><div class="table"><table><thead><tr><th>C# и .NET</th><th>Rust</th><th>Что учитывать</th></tr></thead><tbody>'+b.reference.split(';').map(r=>'<tr>'+r.split('|').map(v=>'<td>'+esc(v.replaceAll('¦','|'))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
for(let [name,s,l,desc] of extras[b.id]||[])html+='<h3>'+name+'</h3>'+snippet(s,l)+(desc?'<p>'+desc+'</p>':'')
html+='<h2>Задача</h2><p>'+esc(b.task)+'</p><div class="links row"><a href="#task/'+b.id+'">'+icon('square-check-big')+'Решить задачу</a><a class="source" href="'+b.path+'" target="_blank" rel="noopener">Документация'+icon('external-link')+'</a></div>'+privacy+'<div class="links row"><button id="complete"></button>'+(next?'<a href="#'+next.id+'">Далее · '+next.title+'</a>':'<a href="#practice">Перейти к практике</a>')+'</div>'
}
$('main').innerHTML='<article>'+html+'</article>'
document.title=(practice?'Практика':sandbox?'Песочница':(task?'Задача · ':'')+b.title)+' · RustBook'
if(!practice)editor(b,task,sandbox)
if($('#mark')){
function update(){
$('#mark').classList.toggle('marked',marks.includes(b.id));$('#mark').title=marks.includes(b.id)?'Удалить из закладок':'Добавить в закладки'
$('#complete').innerHTML=icon(done.includes(b.id)?'circle-check':'circle')+(done.includes(b.id)?'Прочитано':'Отметить прочитанным');icons()
}
$('#mark').onclick=()=>{toggle(marks,b.id);set('marks',marks);update()}
$('#complete').onclick=()=>{toggle(done,b.id);set('done',done);sidebar(b);update()};update()
}
icons();scrollTo(0,0)
}
webMarks=get('webDone',[])
onhashchange=render;render()
