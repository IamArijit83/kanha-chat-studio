const Parser = require('./js/parser.js');
const Timeline = require('./js/timeline.js');
const TestsCore = require('./tests-core.js');

const results = TestsCore.runTests(Parser, Timeline);

let passCount = 0;
results.forEach(r => {
  if (r.pass) {
    passCount++;
    console.log('  PASS  ' + r.name);
  } else {
    console.log('  FAIL  ' + r.name);
    console.log('        ' + r.error);
  }
});

console.log('');
console.log(passCount + ' / ' + results.length + ' tests passed');

if (passCount !== results.length) {
  process.exit(1);
}
