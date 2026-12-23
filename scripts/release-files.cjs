const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const required=require('./release-files.json');
const tracked=new Set(execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0'));
const diff=execFileSync('git',['diff','--name-only','-z','--','app','components','backend','lib','public','scripts','.github','package.json','package-lock.json'],{encoding:'utf8'}).split('\0').filter(Boolean);
if(diff.length){
 console.warn('Working changes outside the staged release:',diff.length);
 if(process.argv.includes('--strict'))process.exitCode=1;
}
const missing=required.filter(f=>!fs.existsSync(f));
const pending=required.filter(f=>!tracked.has(f));
if(missing.length)console.error('Missing files:',missing);
if(pending.length)console.error('Untracked release files:',pending);
if(missing.length||pending.length)process.exitCode=1;
else console.log(required.length+' launch files present and tracked');
