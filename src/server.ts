import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extract, VehicleAdValidationError } from './extract.js';
import { ModelOutputError } from './openai.js';

const port = Number(process.env.PORT ?? 3000);
const maxBodyBytes = 64 * 1024;

class PayloadTooLargeError extends Error {
  constructor() {
    super('Corpo do pedido demasiado grande.');
    this.name = 'PayloadTooLargeError';
  }
}

function send(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status);
  response.end(JSON.stringify(body));
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;

    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBodyBytes) {
        reject(new PayloadTooLargeError());
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    request.on('error', reject);
  });
}

function isTextPayload(value: unknown): value is { text: string } {
  return typeof value === 'object' && value !== null && 'text' in value && typeof value.text === 'string';
}

async function handleExtract(request: IncomingMessage, response: ServerResponse): Promise<void> {
  let raw: string;
  try {
    raw = await readBody(request);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      send(response, 413, { message: error.message });
      return;
    }
    throw error;
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    send(response, 400, { message: 'JSON inválido.' });
    return;
  }

  const text = isTextPayload(payload) ? payload.text : undefined;
  if (text === undefined || text.trim() === '') {
    send(response, 400, { message: 'O campo text deve ser uma string não vazia.' });
    return;
  }

  try {
    send(response, 200, await extract(text));
  } catch (error) {
    if (error instanceof VehicleAdValidationError) {
      send(response, 422, { message: error.message });
      return;
    }
    if (error instanceof ModelOutputError) {
      send(response, 502, { message: error.message });
      return;
    }
    console.error(error);
    send(response, 502, { message: 'A chamada ao modelo falhou.' });
  }
}

const server = createServer(async (request, response) => {
  response.setHeader('Content-Type', 'application/json; charset=utf-8');

  try {
    if (request.method === 'GET' && request.url === '/') {
      send(response, 200, { status: 'ok', message: 'API funcionando!' });
      return;
    }

    if (request.method === 'POST' && request.url === '/extract') {
      await handleExtract(request, response);
      return;
    }

    send(response, 404, { message: 'Rota não encontrada' });
  } catch (error) {
    console.error(error);
    if (!response.headersSent) {
      send(response, 500, { message: 'Erro interno.' });
    }
  }
});

server.listen(port, () => {
  console.log(`API disponível em http://localhost:${port}`);
});
