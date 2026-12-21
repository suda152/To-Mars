// Build with the Android SDK and JDK only, without a Gradle download.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
process.chdir(__dirname);
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || 'D:/Softwares/Android/sdk';
const jdk = process.env.JAVA_HOME || 'D:/Softwares/Android/jdk-17.0.21+9';
const tools = path.join(sdk,'build-tools','34.0.0');
const platform = path.join(sdk,'platforms','android-34','android.jar');
const java = name => path.join(jdk,'bin',name+'.exe');
const run = (exe,args,env=process.env) => execFileSync(exe,args,{env,stdio:'inherit',windowsHide:true});
const javaTool = (jar,...args) => run(java('java'),['-jar',path.join(tools,'lib',jar+'.jar'),...args]);
const aapt = (...args) => run(path.join(tools,'aapt2.exe'),args);
const apk = process.argv.includes('--preview') ? '../dist/preview/To-Mars-preview.apk' : '../To Mars.apk';
const signDir = '.signing';
const store = signDir+'/practice.p12';
const password = signDir+'/pass.txt';
for (const dir of ['build/classes','build/dex',signDir]) fs.mkdirSync(dir,{recursive:true});
// A renamed helper or anonymous class must not end up in the next dex.
for (const [dir,extension] of [['build/classes/app/quantum/practice','.class'],['build/dex','.dex']]) {
  if (!fs.existsSync(dir)) continue;
  const output = fs.realpathSync(dir);
  if (output !== path.resolve(fs.realpathSync(__dirname),dir)) throw Error('Unexpected compiler output path');
  for (const file of fs.readdirSync(output,{withFileTypes:true})) {
    if (file.isFile() && file.name.endsWith(extension)) fs.unlinkSync(path.join(output,file.name));
  }
}
const sources = fs.readdirSync('src').filter(name=>name.endsWith('.java')).sort().map(name=>path.join('src',name));
run(process.execPath,['../build-offline.cjs','--android']);
aapt('compile','--dir','res','-o','build/res.zip');
aapt('link','-I',platform,'--manifest','AndroidManifest.xml','-A','build/assets','-o','build/base.apk','build/res.zip');
run(java('javac'),['-J-Dfile.encoding=UTF-8','-encoding','UTF-8','-source','8','-target','8',
    '-bootclasspath',path.join(tools,'core-lambda-stubs.jar')+path.delimiter+platform,
    '-d','build/classes',...sources]);
run(java('jar'),['cf','build/classes.jar','-C','build/classes','.']);
run(java('java'),['-Dfile.encoding=UTF-8','-cp',path.join(tools,'lib','d8.jar'),'com.android.tools.r8.D8',
    '--release','--lib',platform,'--min-api','26','--output','build/dex','build/classes.jar']);
run(java('jar'),['uf','build/base.apk','-C','build/dex','classes.dex']);
run(path.join(tools,'zipalign.exe'),['-f','4','build/base.apk','build/aligned.apk']);

// A dedicated signing identity for local installs and subsequent updates.
if (!fs.existsSync(store)) {
  if (fs.existsSync(apk) || fs.existsSync('../To Mars.apk') || fs.existsSync('../量子力学题库.apk')) throw Error('Restore the original .signing directory before updating the APK.');
  if (!fs.existsSync(password)) fs.writeFileSync(password,crypto.randomBytes(32).toString('hex'),{flag:'wx',mode:0o600});
  run(java('keytool'),['-genkeypair','-keystore',store,'-storetype','PKCS12','-storepass:file',password,
    '-alias','practice','-keyalg','RSA','-keysize','3072','-validity','12000','-dname','CN=Quantum Practice']);
}
javaTool('apksigner','sign','--ks',store,'--ks-pass','file:'+password,'--v4-signing-enabled','false',
    '--out','build/signed.apk','build/aligned.apk');
javaTool('apksigner','verify','--verbose','build/signed.apk');
run(path.join(tools,'zipalign.exe'),['-c','4','build/signed.apk']);
fs.mkdirSync(path.dirname(apk),{recursive:true});
fs.copyFileSync('build/signed.apk',apk);
console.log(path.resolve(apk),fs.statSync(apk).size,'bytes');
