import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const read = file=>readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
const {foundation,textbook}=runInNewContext(read('course-data.js')+read('trpl/data.js')+';({foundation,textbook})');
const keys=new Set(textbook.map(p=>p.key));
assert.equal(keys.size,104);
for(const {html,key} of textbook){
    assert.ok(html && !html.includes('{{#'),key);
    for(const [,link] of html.matchAll(/href="#rust\/([^"]+)"/g)) assert.ok(keys.has(link),link);
    for(const [,src] of html.matchAll(/<img [^>]*src="([^"]+)"/g)) assert.ok(read(src).length);
}
const labs=foundation.flatMap(c=>c.blocks.filter(b=>b.lang==='rust' && b.code.includes('fn main(') && !b.code.includes('TcpListener')));
assert.equal(labs.length,8);
if(process.argv.includes('--rust')) {
    for(const [i,b] of labs.entries()) console.log('mod lab'+i+' {\n'+b.code.replace('fn main()', 'pub fn main()')+'\n}');
    console.log('fn main(){'+labs.map((_,i)=>'lab'+i+'::main();').join('')+'}');
}
