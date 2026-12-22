importScripts('sql-asm.js')
onmessage=async({data})=>{
try{
const sql=await initSqlJs(),db=new sql.Database()
db.run(data.init)
let result=db.exec(data.query)
postMessage({result:result.map(r=>r.values.map(row=>row.map(x=>x??'NULL').join(' ')).join('\n')).join('\n')||'Запрос выполнен. Изменено строк: '+db.getRowsModified()})
db.close()
}catch(e){postMessage({error:e.message})}
}
