'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const base=path.join(__dirname,'..');
const manifest='SHA256SUMS.txt';
function collect(prefix=''){
  return fs.readdirSync(path.join(base,prefix),{withFileTypes:true}).flatMap(entry=>{
    const file=prefix+entry.name;
    if(!prefix&&(entry.name==='.git'||entry.name===manifest))return [];
    if(entry.isDirectory())return collect(file+'/');
    if(!entry.isFile())throw Error('非普通文件 '+file);
    return [file];
  });
}
const lines=collect().sort().map(name=>{
  const sha=createHash('sha256').update(fs.readFileSync(path.join(base,name))).digest('hex');
  return sha+'  '+name;
});
const file=path.join(base,manifest);
if(process.argv.includes('--write')){
  fs.writeFileSync(file,lines.join('\n')+'\n');
  console.log('已生成清单，共 '+lines.length+' 个文件');
}else{
  const expected=fs.readFileSync(file,'utf8').trimEnd().split(/\r?\n/);
  const delta=lines.filter(line=>!expected.includes(line)).concat(expected.filter(line=>!lines.includes(line)));
  if(delta.length||lines.length!==expected.length){
    console.error('校验失败，请核对目录内容',delta);process.exitCode=1;
  }else console.log('PASS '+lines.length+' 个文件与 SHA256SUMS.txt 相符');
}
