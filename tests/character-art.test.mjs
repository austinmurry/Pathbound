import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';

const js = ts.transpileModule(readFileSync(new URL('../src/characterArt.ts', import.meta.url), 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020},
}).outputText;
const {characterArtSources} = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const revision = '03907e798b46f9eb109a1f882055cdf49ce3d374';
const portrait = 'image/character_portrait/1505.png';
const icon = 'icon/character/1505.png';
const cdn = 'https://cdn.jsdelivr.net/gh/Mar-7th/StarRailRes@' + revision + '/';
const raw = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/' + revision + '/';

test('full portrait tries the same pinned CDN and raw files before the character icon', () => {
  assert.deepEqual(characterArtSources({portrait, icon}, revision, 'portrait'), [
    {src: cdn+portrait, kind:'portrait'}, {src: raw+portrait, kind:'portrait'},
    {src: cdn+icon, kind:'icon'}, {src: raw+icon, kind:'icon'},
  ]);
});

test('roster uses only the icon and never downloads full portraits', () => {
  assert.deepEqual(characterArtSources({portrait, icon}, revision, 'icon'), [
    {src: cdn+icon, kind:'icon'}, {src: raw+icon, kind:'icon'},
  ]);
});

test('missing or invalid paths never produce unsafe requests or duplicate retry loops', () => {
  assert.deepEqual(characterArtSources({portrait:'https://evil.invalid/a.png', icon}, revision,'portrait'),
    characterArtSources({icon}, revision,'portrait'));
  assert.deepEqual(characterArtSources({portrait:'image/../a.png', icon:'icon//a.png'},revision,'portrait'),[]);
  assert.deepEqual(characterArtSources(undefined,revision,'portrait'),[]);
  assert.deepEqual(characterArtSources({portrait,icon},'main','portrait'),[]);
  assert.equal(characterArtSources({portrait:icon,icon},revision,'portrait').length,2);
});
