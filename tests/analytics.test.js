import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source = readFileSync(new URL('../public/analytics.js', import.meta.url), 'utf8');
function page({protocol = 'https:', embedded = false} = {}) {
  const scripts = [];
  const window = {};
  window.parent = embedded ? {} : window;
  const context = vm.createContext({window, URL, location: {protocol}, document: {
    createElement: () => ({}), head: {appendChild: script => scripts.push(script)},
  }});
  vm.runInContext(source, context);
  return {window, scripts, context};
}

test('analytics removes query strings and fragments before sending a pageview', () => {
  const {window, scripts} = page();
  const [name, beforeSend] = window.vaq[0];
  assert.equal(name, 'beforeSend');
  const event = {type:'pageview', url:'https://example.test/family?child=Avery&token=secret#private'};
  assert.equal(beforeSend(event).url, 'https://example.test/family');
  assert.equal(event.url.includes('secret'), true, 'the original event is not mutated');
  assert.equal(beforeSend({type:'event', name:'private-form', data:{name:'Avery'}}), null);
  assert.equal(beforeSend({type:'pageview', url:'not a URL'}), null);
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, '/_vercel/insights/script.js');
  assert.equal(scripts[0].defer, true);
});

test('analytics stays off in local and embedded previews and loads once on HTTPS', () => {
  assert.equal(page({protocol:'http:'}).scripts.length, 0);
  assert.equal(page({protocol:'file:'}).scripts.length, 0);
  assert.equal(page({embedded:true}).scripts.length, 0);
  const {scripts, context} = page();
  vm.runInContext(source, context);
  assert.equal(scripts.length, 1);
});
