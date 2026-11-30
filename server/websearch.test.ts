import { describe, expect, it } from 'vitest';
import { createWebSearch, parseBing, parseDuckDuckGo, parseDuckDuckGoLite, pickSteps, plainText, searchQuery, webSearchSettings } from './websearch.mjs';

/*
 * The internet with no API and no key: a public search page, the result pages,
 * and the sentences on them that say what to check. Tested here against saved
 * pages; nothing reaches the network.
 */
const REQUEST = { lang: 'hinglish', machine: 'microwave', brand: 'IFB', fault: 'sparking', ruledOut: [], turns: [] };

const DDG = `<div class="result results_links web-result">
<h2 class="result__title"><a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Frepair.example.org%2Fsparking&amp;rut=1">Microwave sparking: causes</a></h2>
<a class="result__snippet" href="#">Sparking is often a burnt mica sheet.</a></div>
<div class="result results_links web-result result--ad"><h2><a class="result__a" href="https://duckduckgo.com/y.js?ad=1">Ad</a></h2></div>
<div class="result results_links web-result"><h2><a class="result__a" href="https://www.youtube.com/watch?v=1">A video</a></h2></div>`;
const BING = `<ol><li class="b_algo"><h2><a href="https://fix.example.com/arcing">Arcing in a microwave</a></h2><div class="b_caption"><p>Check the waveguide cover for burns.</p></div></li></ol>`;
const LITE = `<table><tr><td><a rel="nofollow" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Flite.example.org%2Fa" class="result-link">Lite result</a></td></tr><tr><td class="result-snippet">Inspect the cavity paint.</td></tr></table>`;
const PAGE = `<html><head><script>bad()</script></head><body><nav>Call us now</nav>
<p>Unplug it first and discharge the high-voltage capacitor.</p>
<p>First, check the mica sheet on the side wall for burn marks; replace the mica sheet if it is burnt.</p>
<p>Clean food splatter from the cavity walls of the microwave, because it can spark.</p>
<p>Buy now for ₹499 and get free delivery on parts today.</p></body></html>`;

const page = (body: string, status = 200, type = 'text/html') => new Response(body, { status, headers: { 'content-type': type } });

describe('reading search pages', () => {
  it('DuckDuckGo: real addresses, no adverts, no video sites', () => {
    expect(parseDuckDuckGo(DDG)).toEqual([{ title: 'Microwave sparking: causes', url: 'https://repair.example.org/sparking', snippet: 'Sparking is often a burnt mica sheet.' }]);
  });
  it('DuckDuckGo Lite and Bing, the fallbacks', () => {
    expect(parseDuckDuckGoLite(LITE)[0]).toMatchObject({ url: 'https://lite.example.org/a', snippet: 'Inspect the cavity paint.' });
    expect(parseBing(BING)[0]).toMatchObject({ title: 'Arcing in a microwave', url: 'https://fix.example.com/arcing' });
  });
  it('a changed or empty page gives no results, not an error', () => {
    expect(parseDuckDuckGo('<html>captcha</html>')).toEqual([]);
    expect(parseBing('')).toEqual([]);
  });
  it('plain text: no scripts, entities decoded', () => {
    expect(plainText('<script>x()</script><p>Tom &amp; Jerry&#39;s &nbsp;oven</p>')).toBe("Tom & Jerry's oven");
  });
});

describe('picking the steps', () => {
  it('keeps sentences that say what to check or do for this machine and fault, best first; never adverts', () => {
    const steps = pickSteps([plainText(PAGE)], REQUEST);
    expect(steps.join(' ')).toMatch(/check the mica sheet/);
    expect(steps.join(' ')).toMatch(/Clean food splatter from the cavity walls/);
    // The bare safety line is left to the app, which always says the machine's own safety first.
    expect(steps.join(' ')).not.toMatch(/^Unplug it first/);
    expect(steps.join(' ')).not.toMatch(/Buy now|Call us/);
  });
  it('a part the technician already checked is not suggested again', () => {
    const steps = pickSteps([plainText(PAGE)], { ...REQUEST, ruledOut: ['replace:mica_sheet'] });
    expect(steps.join(' ')).not.toMatch(/mica sheet/i);
  });
  it('the query is the brand, machine, fault and code, in English', () => {
    expect(searchQuery({ ...REQUEST, code: 'E4' })).toBe('IFB microwave sparking error code E4 troubleshooting repair');
    expect(searchQuery({ ...REQUEST, fault: 'not clear (see his words)' })).toBe('IFB microwave troubleshooting repair');
  });
});

describe('the lookup, end to end with saved pages', () => {
  const settings = webSearchSettings({});

  it('search page, then the result page: numbered steps quoted from the page, with the page as the source', async () => {
    const fetchImpl = async (url: string) => (String(url).includes('duckduckgo') ? page(DDG) : page(PAGE));
    const result = await createWebSearch({ settings, fetchImpl: fetchImpl as typeof fetch })(REQUEST);
    expect(result.status).toBe('found');
    expect(result.text).toMatch(/^1\) /);
    expect(result.text).toMatch(/mica sheet/);
    expect(result.sources).toEqual([{ title: 'Microwave sparking: causes', url: 'https://repair.example.org/sparking' }]);
  });

  it('DuckDuckGo blocked: Bing is used', async () => {
    const fetchImpl = async (url: string) => (String(url).includes('duckduckgo') ? page('blocked', 403) : String(url).includes('bing') ? page(BING) : page(PAGE));
    const result = await createWebSearch({ settings, fetchImpl: fetchImpl as typeof fetch })(REQUEST);
    expect(result.status).toBe('found');
    expect(result.sources[0].url).toBe('https://fix.example.com/arcing');
  });

  it('the result page cannot be read: the snippets are used, still with sources', async () => {
    const fetchImpl = async (url: string) => (String(url).includes('duckduckgo.com/html') ? page(DDG.replace('Sparking is often a burnt mica sheet.', 'First check the mica sheet of the microwave for sparking burns.')) : page('gone', 404));
    const result = await createWebSearch({ settings, fetchImpl: fetchImpl as typeof fetch })(REQUEST);
    expect(result.status).toBe('found');
    expect(result.text).toMatch(/check the mica sheet/);
  });

  it('nothing reachable: a clear "unreachable", never a crash', async () => {
    const fetchImpl = async () => {
      throw new TypeError('fetch failed');
    };
    await expect(createWebSearch({ settings, fetchImpl: fetchImpl as typeof fetch })(REQUEST)).rejects.toMatchObject({ reason: 'unreachable' });
  });

  it('pages with no useful steps: "not found"', async () => {
    const fetchImpl = async (url: string) => (String(url).includes('duckduckgo') ? page(DDG) : page('<p>Welcome to our website.</p>'));
    const result = await createWebSearch({ settings, fetchImpl: fetchImpl as typeof fetch })({ ...REQUEST, machine: 'tv', fault: 'no sound' });
    expect(result.status).toBe('not_found');
  });

  it('the same question again is answered from the cache, with no new requests', async () => {
    let calls = 0;
    const fetchImpl = async (url: string) => {
      calls += 1;
      return String(url).includes('duckduckgo') ? page(DDG) : page(PAGE);
    };
    const search = createWebSearch({ settings, fetchImpl: fetchImpl as typeof fetch });
    await search(REQUEST);
    const before = calls;
    await search(REQUEST);
    expect(calls).toBe(before);
  });

  it('settings: on by default; WEB_SEARCH=off turns it off; only a local stand-in may replace the web', () => {
    expect(webSearchSettings({}).enabled).toBe(true);
    expect(webSearchSettings({ WEB_SEARCH: 'off' }).enabled).toBe(false);
    expect(webSearchSettings({ WEB_SEARCH_BASE_URL: 'https://evil.example.com' }).baseURL).toBe('');
    expect(webSearchSettings({ WEB_SEARCH_BASE_URL: 'http://127.0.0.1:4180' }).baseURL).toBe('http://127.0.0.1:4180');
  });
});
