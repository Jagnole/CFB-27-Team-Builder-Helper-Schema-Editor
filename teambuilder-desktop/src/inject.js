// Sending an edited team back into the Team Builder website.
//
// The website loads a team from a plain CDN file
//   https://cdn.mcr.ea.com/<n>/bundles-users/<user>/<team>/<...>nonce-primary.json
// When a team is "sent", the sign-in window's DevTools protocol pauses that
// download once the real response arrives and swaps its body for the edited
// JSON (what the Team Builder Helper extension did with chrome.debugger). The
// website's own editor then opens the edited team, and clicking Save there
// stores it on EA's side like any change made on the site, which is how it
// reaches console and PC. Nothing is uploaded by this app.
'use strict';

const TEAM_JSON_RE = /^https:\/\/cdn\.mcr\.ea\.com\/\d+\/bundles-users\/[^/]+\/[^/]+\/[^/?#]*nonce-primary\.json(?:[?#].*)?$/i;
// DevTools Fetch pattern for the same files (glob, not regex).
const FETCH_PATTERN = 'https://cdn.mcr.ea.com/*nonce-primary.json*';

const isTeamJsonUrl = (url) => typeof url === 'string' && TEAM_JSON_RE.test(url);

// "<n>/bundles-users/<user>/<team>": stays the same for a team even when the
// file name's nonce changes, so a sent team still matches after a reload.
function assetKey(url) {
  try {
    const m = new URL(url).pathname.match(/^\/(\d+)\/bundles-users\/([^/]+)\/([^/]+)\//i);
    return m ? `${m[1]}/bundles-users/${m[2]}/${m[3]}`.toLowerCase() : '';
  } catch {
    return '';
  }
}

const matches = (injection, url) => !!(injection && isTeamJsonUrl(url) && assetKey(url) && assetKey(url) === injection.assetKey);

// Headers for the swapped response: the real response's own headers (so CORS
// and caching behave exactly as the site expects) minus the ones that describe
// the original body's bytes.
const DROP = new Set(['content-length', 'content-encoding', 'transfer-encoding', 'content-md5', 'digest', 'content-range']);
function fulfillHeaders(realHeaders) {
  const out = (realHeaders || []).filter((x) => x && x.name && !DROP.has(x.name.toLowerCase()));
  if (!out.some((x) => x.name.toLowerCase() === 'content-type')) out.push({ name: 'content-type', value: 'application/json; charset=utf-8' });
  if (!out.some((x) => x.name.toLowerCase() === 'access-control-allow-origin')) out.push({ name: 'access-control-allow-origin', value: 'https://www.ea.com' });
  return out;
}

// What a team JSON must look like before it is handed to the website.
function checkTeamText(text) {
  let payload;
  try {
    payload = JSON.parse(text);
  } catch (err) {
    return { ok: false, error: `The team is not valid JSON (${err.message}).` };
  }
  if (!payload || typeof payload !== 'object' || !payload.teamData || !payload.teamData.frostbiteData) {
    return { ok: false, error: 'That is not a Team Builder team file (no teamData).' };
  }
  return { ok: true, payload };
}

module.exports = { TEAM_JSON_RE, FETCH_PATTERN, isTeamJsonUrl, assetKey, matches, fulfillHeaders, checkTeamText };
