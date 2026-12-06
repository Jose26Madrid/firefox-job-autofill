import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const page = await readFile(new URL('./fixtures/application.html', import.meta.url));
createServer((request, response) => {
  if (request.method !== 'GET' || request.url !== '/') {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page);
}).listen(8765, '127.0.0.1', () => {
  console.log('Formulario de prueba en http://127.0.0.1:8765/');
});
