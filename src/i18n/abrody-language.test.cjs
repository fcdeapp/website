const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const moduleObject = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync(`${__dirname}/abrody-language.ts`, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { module: moduleObject, exports: moduleObject.exports });
const language = moduleObject.exports;
test('Korean browser or Seoul timezone supplies Korean when country lookup fails', () => {
  assert.equal(language.browserLanguage(['ko-KR', 'en'], 'UTC'), 'ko');
  assert.equal(language.browserLanguage(['en-US'], 'Asia/Seoul'), 'ko');
  assert.equal(language.countryLanguage('', 'ko'), 'ko');
});
test('Korean IP selects Korean even with an English browser', () => {
  assert.equal(language.countryLanguage('KR', 'en'), 'ko');
  assert.equal(language.countryLanguage('US', 'en'), 'en');
});
test('explicit overrides are validated and other service paths are excluded', () => {
  assert.equal(language.explicitLanguage('ko'), 'ko');
  assert.equal(language.explicitLanguage('en'), 'en');
  assert.equal(language.explicitLanguage('invalid'), undefined);
  for (const path of ['/daewanggorae', '/daewanggorae/quiz', '/mdeet', '/mdeet/textbook']) {
    assert.equal(language.isAbrodyPath(path), false);
  }
  assert.equal(language.isAbrodyPath('/about'), true);
});
