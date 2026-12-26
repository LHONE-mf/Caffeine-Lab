// Build only. Retain the SDK's ES5 scripts including the final ViewModel
// expression. Compact ES5 syntax without property mangling or rebundling.
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const targets=['/assets/js/MainAbility/app.js','/assets/js/MainAbility/pages/index/index.js'];
function compact(input) {
  const es5=execFileSync(process.env.LITE_ESBUILD,
    ['--target=es5','--charset=utf8','--minify-whitespace','--minify-identifiers','--minify-syntax'],{input});
  // Compress repeated expressions and inline single-use helpers. The SDK
  // evaluates the final expression to obtain the ViewModel on ACE Lite.
  const output=execFileSync(process.execPath,[process.env.LITE_UGLIFY,'--no-module',
    '-c','passes=3,expression=true,arrows=false','-m'],{input:es5});
  if (!output.length || output.length>48*1024) throw Error('Lite JS size: '+output.length);
  return output;
}
if (require.main===module) {
  // The compiler emits js/ directly. Packaging adds the assets/ prefix.
  const prefix=process.argv[3]==='--loader'?'/assets':'';
  for (const name of targets) {
    const file=path.join(process.argv[2],name.slice(prefix.length));
    const input=fs.readFileSync(file);
    const output=compact(input);
    console.log(name,input.length,'->',output.length);
    fs.writeFileSync(file,output);
  }
}
module.exports={targets,compact};
