// Cloudflare Worker (JavaScript)
export default {
  async fetch(request) {
    // Kun for POST-forespørsler fra appen
    if (request.method === 'POST') {
      const { url } = await request.json();
      
      // 1. Hent Google-annonsen via vår egen IP (anonymt)
      const adResponse = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        }
      });

      let html = await adResponse.text();

      // 2. Rense bort sporingsskript (Google Analytics, Facebook Pixel, osv.)
      //    Fjerner alle <script> tags som inneholder 'google-analytics', 'connect.facebook', etc.
      const cleanHtml = html.replace(
        /<script[^>]*(google-analytics|googletag|facebook|tracking)[^>]*>.*?<\/script>/gi, 
        ''
      );

      // 3. Legg til en advarsel i annonsen om at den er temmet
      const finalHtml = cleanHtml + 
        `<!-- Transcendence Proxy: Sporere fjernet -->`;

      // 4. Returner med riktig cache-headers (for å unngå gjenhenting)
      return new Response(finalHtml, {
        headers: {
          'Content-Type': 'text/html',
          'Cache-Control': 'public, max-age=300', // 5 minutter
          'X-Proxy-By': 'Transcendence'
        }
      });
    }

    return new Response('Method not allowed', { status: 405 });
  }
};