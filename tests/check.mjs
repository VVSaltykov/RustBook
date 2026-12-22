import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';

const url = 'http://127.0.0.1:' + (process.env.RUSTBOOK_PORT || 8090);
const { book } = runInNewContext(readFileSync(new URL('../dist/book.js',import.meta.url), 'utf8') + '\n;({book})');
const call = (code,origin=url) => fetch(url+'/execute', {
  method:'POST',
  headers:{origin, 'content-type':'application/json'},
  body:JSON.stringify({code}),
  signal:AbortSignal.timeout(35000)
});
assert.equal((await fetch(url)).status,200);
assert.equal((await call('fn main() {}','https://invalid.example')).status,403);
const broken = await call('fn main() { let x = ; }');
assert.equal(broken.status,200);
assert.equal((await broken.json()).success,false);
for(const b of book){
  for(const field of ['code','solution']){
    const response = await call(b[field]);
    assert.equal(response.status,200);
    const result = await response.json();
    assert.ok(result.success,b.id+' '+field+' '+result.stderr);
    if(field==='solution') assert.equal(result.stdout.trim(),b.out,b.id);
  }
  console.log('OK', b.id);
}
