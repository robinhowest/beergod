// generate-sitemap.js
import { SitemapStream, streamToPromise } from 'sitemap';
import { createWriteStream } from 'fs';

const sitemap = new SitemapStream({ hostname: 'https://www.beergodandshirts.com.br/' }); // Altere para seu domínio

const writeStream = createWriteStream('./dist/sitemap.xml');
sitemap.pipe(writeStream);

// Liste suas rotas aqui:
sitemap.write({ url: '/', changefreq: 'weekly', priority: 1.0 });
sitemap.write({ url: '/sobre', changefreq: 'monthly', priority: 0.8 });
sitemap.write({ url: '/contato', changefreq: 'monthly', priority: 0.7 });

sitemap.end();

streamToPromise(sitemap).then(() => {
  console.log('✅ Sitemap gerado com sucesso!');
});
