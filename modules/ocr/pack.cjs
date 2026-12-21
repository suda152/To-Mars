// Regenerate with node modules/ocr/pack.cjs tmp/stars/node_modules.
// In tmp/stars, install tesseract.js-core@6.0.0, @tesseract.js-data/eng@1.0.0
// and @tesseract.js-data/chi_sim@1.0.0 using npm install --ignore-scripts --no-save.
const fs=require('node:fs'), path=require('node:path'), zlib=require('node:zlib');
const source=path.resolve(process.argv[2]);
const read=name=>fs.readFileSync(path.join(source,name));
const core=['js','wasm'].map(ext=>zlib.gzipSync(read('tesseract.js-core/tesseract-core-lstm.'+ext),{level:9}));
const parts=[...core,...['eng','chi_sim'].map(lang=>
  read('@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz'))];
const license=read('tesseract.js-core/LICENSE').toString().replace(/\r\n/g,'\n');
const notice=`Tesseract.js Core 6.0.0, https://github.com/naptha/tesseract.js-core
Tesseract trained data (eng, chi_sim), https://github.com/naptha/tessdata
Apache License 2.0. Embedded unchanged, gzip/base64 encoded for offline use.
`;
fs.writeFileSync(path.join(__dirname,'LICENSE.txt'),notice+license.trimEnd()+'\n');
fs.writeFileSync(path.join(__dirname,'data.js'),
  '/*! '+notice+license+'*/\nwindow.MarsOCR='+JSON.stringify(parts.map(bytes=>bytes.toString('base64')))+';\n');
