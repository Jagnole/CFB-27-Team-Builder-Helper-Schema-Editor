const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const Inject = require('../src/inject.js');

const URL1 = 'https://cdn.mcr.ea.com/3/bundles-users/AbC123/team-77/9f8e7d-nonce-primary.json';

test('team file addresses are recognized and keyed by team, not by nonce', () => {
  assert.ok(Inject.isTeamJsonUrl(URL1));
  assert.ok(Inject.isTeamJsonUrl(URL1 + '?v=2'));
  assert.ok(!Inject.isTeamJsonUrl('https://cdn.mcr.ea.com/3/bundles-users/AbC123/team-77/logo.png'));
  assert.ok(!Inject.isTeamJsonUrl('https://evil.example/3/bundles-users/a/b/x-nonce-primary.json'));
  assert.equal(Inject.assetKey(URL1), '3/bundles-users/abc123/team-77');
  const sent = { assetKey: Inject.assetKey(URL1) };
  assert.ok(Inject.matches(sent, URL1.replace('9f8e7d', '000111')), 'same team, new nonce');
  assert.ok(!Inject.matches(sent, URL1.replace('team-77', 'team-78')), 'a different team is left alone');
  assert.ok(!Inject.matches(null, URL1));
});

test('the swapped response keeps the real headers except the ones about the old body', () => {
  const real = [
    { name: 'Content-Type', value: 'application/json' },
    { name: 'Content-Length', value: '1234' },
    { name: 'Content-Encoding', value: 'gzip' },
    { name: 'Access-Control-Allow-Origin', value: 'https://www.ea.com' },
    { name: 'Cache-Control', value: 'max-age=60' },
  ];
  assert.deepEqual(Inject.fulfillHeaders(real).map((x) => x.name), ['Content-Type', 'Access-Control-Allow-Origin', 'Cache-Control']);
  const bare = Inject.fulfillHeaders([]).map((x) => x.name);
  assert.deepEqual(bare, ['content-type', 'access-control-allow-origin']);
});

test('only real team JSON is sent', () => {
  const sample = fs.readFileSync(path.join(__dirname, 'fixtures/sample-team.json'), 'utf8');
  assert.equal(Inject.checkTeamText(sample).ok, true);
  assert.match(Inject.checkTeamText('{"a":1}').error, /not a Team Builder team/);
  assert.match(Inject.checkTeamText('{oops').error, /not valid JSON/);
});
