// Build only. Retain the SDK's ES5 scripts including the final ViewModel
// expression. Compact ES5 syntax without property mangling or rebundling.
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const targets=['/assets/js/MainAbility/app.js','/assets/js/MainAbility/pages/index/index.js'];
function checkSize(name, bytes) {
  if (!bytes.length || bytes.length>45000) throw Error('Lite JS size: '+name+' '+bytes.length);
  console.log(name,bytes.length,require('node:crypto').createHash('sha256').update(bytes).digest('hex'));
}
function compact(input) {
  const es5=execFileSync(process.env.LITE_ESBUILD,
    ['--target=es5','--charset=utf8','--minify-whitespace','--minify-identifiers','--minify-syntax'],{input});
  // Compress repeated expressions and inline single-use helpers. The SDK
  // evaluates the final expression to obtain the ViewModel on ACE Lite.
  const minified=execFileSync(process.execPath,[process.env.LITE_UGLIFY,'--no-module',
    '-c','passes=3,expression=true,arrows=false','-m'],{input:es5});
  const uglify=require(path.resolve(process.env.LITE_UGLIFY,'../..'));
  return require('./share-lite.cjs')(minified.toString(),uglify);
}
if (require.main===module) {
  // The compiler emits js/ directly. Packaging adds the assets/ prefix.
  const originals=path.join(process.argv[2],'../../lite-original');
  fs.mkdirSync(originals,{recursive:true});
  for (const name of targets) {
    const file=path.join(process.argv[2],name.slice('/assets'.length));
    const input=fs.readFileSync(file);
    const output=compact(input);
    fs.writeFileSync(path.join(originals,path.basename(name)),input);
    console.log('SDK input',name,input.length,require('node:crypto').createHash('sha256').update(input).digest('hex'));
    checkSize(name,output);
    fs.writeFileSync(file,output);
  }
}
module.exports={targets,compact,checkSize};
