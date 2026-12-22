import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = path => fs.readFileSync(path, 'utf8').trimEnd();
const files = ['Cargo.toml','src/main.rs','src/tasks.rs','src/auth.rs','src/error.rs',
    'migrations/0001_tasks.sql','build.rs','public/index.html','Dockerfile']
    .map(x=>'example/'+x).concat(['compose.yaml','tests/taskbook.mjs']);
const sources = Object.fromEntries(files.map(path => [path,read(path)]));
const parse = path => read(path).split(/^@/m).filter(Boolean).map(chapter => {
    const [head,...lines] = chapter.trim().split('\n');
    const [slug, group, title] = head.split('|');
    const blocks = [];
    while (lines.length) {
        const line = lines.shift();
        if (line.startsWith('>>>')) {
            const end = lines.indexOf('<<<');
            if (end < 0) throw Error(head);
            blocks.push({code:lines.splice(0,end).join('\n'),lang:line.slice(3)});
            lines.shift();
        } else if (line.startsWith('=')) {
            const [file,start,end] = line.slice(1).split('~');
            const source = sources[file];
            const from = start ? source.indexOf(start) : 0;
            const to = end ? source.indexOf(end,from+1) : source.length;
            if (from<0 || to<=from) throw Error(line);
            blocks.push({file,code:source.slice(from,to).trimEnd()});
        } else if (line) blocks.push(line);
    }
    return {id:'web/'+slug,group,title,blocks};
});
const course=parse('docs/course.txt'), foundation=parse('docs/rust.txt');
const data = 'const foundation = '+JSON.stringify(foundation,null,2)+';\nconst course = '+JSON.stringify(course,null,2)+';\nconst sources = '+JSON.stringify(sources,null,2)+';\n';
if(process.argv.includes('--check')){
    if(fs.readFileSync('dist/course-data.js','utf8')!==data) throw Error('Run node docs/build.mjs');
} else fs.writeFileSync('dist/course-data.js',data);
console.log(course.length+' chapters, '+files.length+' source files');
