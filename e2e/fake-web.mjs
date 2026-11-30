/**
 * A stand-in for the open web, for the keyless internet search (server/websearch.mjs):
 * a DuckDuckGo-style results page, and the result pages themselves (served at
 * /page?u=<address>). Nothing here reaches the real internet.
 */
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 4180);
const seen = [];

const RESULTS = `<!doctype html><html><body>
<div class="result results_links results_links_deep web-result">
  <h2 class="result__title"><a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Frepair.example.org%2Fmicrowave-sparking&amp;rut=x">Microwave sparking inside: causes and fixes</a></h2>
  <a class="result__snippet" href="#">Sparking is most often a burnt waveguide cover (mica sheet) or food splatter.</a>
</div>
<div class="result results_links web-result result--ad">
  <h2 class="result__title"><a class="result__a" href="https://duckduckgo.com/y.js?ad=1">Book a technician now</a></h2>
</div>
<div class="result results_links web-result">
  <h2 class="result__title"><a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fguides.example.net%2Fmicrowave-arcing">Why your microwave arcs</a></h2>
  <a class="result__snippet" href="#">Check the waveguide cover and the stirrer before the magnetron.</a>
</div>
</body></html>`;

const PAGES = {
  'https://repair.example.org/microwave-sparking': `<!doctype html><html><head><title>Microwave sparking</title><script>var x = 1;</script></head><body>
<nav>Home | Contact us | Call us on 99999 99999</nav>
<h1>Microwave sparking inside: causes and fixes</h1>
<p>Unplug the microwave before you open it, and discharge the high-voltage capacitor.</p>
<p>First, check the mica sheet (waveguide cover) on the inside wall for burn marks; replace the mica sheet if it is burnt or soaked with grease.</p>
<p>Clean the cavity walls and the roof of the microwave, because food splatter on the walls can spark.</p>
<p>Inspect the paint inside the cavity: chipped paint exposes metal and causes sparking, so repaint it with microwave-safe paint.</p>
<p>Subscribe to our newsletter for more tips.</p>
</body></html>`,
  'https://guides.example.net/microwave-arcing': `<!doctype html><html><body>
<p>If the sparking continues, test the magnetron antenna cap and check the stirrer fan for damage.</p>
</body></html>`,
};

createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`);
  if (url.pathname === '/__seen') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(seen));
    return;
  }
  seen.push(url.pathname + url.search);
  if (url.pathname === '/html/' || url.pathname === '/html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(RESULTS);
    return;
  }
  if (url.pathname === '/page') {
    const page = PAGES[url.searchParams.get('u') ?? ''];
    res.writeHead(page ? 200 : 404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(page ?? 'not found');
    return;
  }
  res.writeHead(404);
  res.end();
}).listen(PORT, '127.0.0.1');
