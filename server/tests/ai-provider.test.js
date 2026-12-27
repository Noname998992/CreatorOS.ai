import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  generateOpenAICompatible,
  streamOpenAICompatible,
} from '../src/services/openAICompatibleClient.js';

async function startMockProvider(handler) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}/v1` };
}

test('OpenAI-compatible JSON generation sends model, system context, and JSON mode', async (t) => {
  let receivedRequest;
  const { server, baseUrl } = await startMockProvider(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    receivedRequest = {
      path: req.url,
      authorization: req.headers.authorization,
      body: JSON.parse(Buffer.concat(chunks).toString('utf8')),
    };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      choices: [{ message: { content: '{"answer":"ready"}' } }],
      usage: { total_tokens: 4 },
    }));
  });
  t.after(() => server.close());

  const result = await generateOpenAICompatible(
    { baseUrl, apiKey: 'test-only-key', model: 'test-model' },
    [{ role: 'system', content: 'Be helpful.' }, { role: 'user', content: 'Reply in JSON.' }],
    0.2,
    { json: true }
  );

  assert.equal(receivedRequest.path, '/v1/chat/completions');
  assert.equal(receivedRequest.authorization, 'Bearer test-only-key');
  assert.equal(receivedRequest.body.model, 'test-model');
  assert.deepEqual(receivedRequest.body.response_format, { type: 'json_object' });
  assert.equal(result.text, '{"answer":"ready"}');
  assert.deepEqual(result.usage, { total_tokens: 4 });
});

test('OpenAI-compatible chat stream joins content deltas', async (t) => {
  const { server, baseUrl } = await startMockProvider((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.write('data: {"choices":[{"delta":{"content":"hello "}}]}\n\n');
    res.end('data: {"choices":[{"delta":{"content":"world"}}]}\n\ndata: [DONE]\n\n');
  });
  t.after(() => server.close());

  const chunks = [];
  const result = await streamOpenAICompatible(
    { baseUrl, model: 'test-model' },
    [{ role: 'user', content: 'Say hello.' }],
    0.7,
    (chunk) => chunks.push(chunk)
  );

  assert.deepEqual(chunks, ['hello ', 'world']);
  assert.equal(result.text, 'hello world');
});

test('OpenAI-compatible provider preserves HTTP status and Retry-After', async (t) => {
  const { server, baseUrl } = await startMockProvider((_req, res) => {
    res.writeHead(429, {
      'Content-Type': 'application/json',
      'Retry-After': '2',
    });
    res.end(JSON.stringify({ error: { message: 'rate limit reached' } }));
  });
  t.after(() => server.close());

  await assert.rejects(
    generateOpenAICompatible({ baseUrl, model: 'test-model' }, [], 0.5),
    (error) => {
      assert.equal(error.status, 429);
      assert.equal(error.retryAfterMs, 2000);
      assert.match(error.message, /rate limit reached/);
      return true;
    }
  );
});

test('AI service routes structured, chat, and streaming generation to the configured provider', async (t) => {
  const receivedBodies = [];
  const { server, baseUrl } = await startMockProvider(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    receivedBodies.push(body);

    if (body.stream) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.end('data: {"choices":[{"delta":{"content":"streamed reply"}}]}\n\ndata: [DONE]\n\n');
      return;
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      choices: [{ message: { content: body.response_format ? '{"ok":true}' : 'chat reply' } }],
    }));
  });
  t.after(() => server.close());

  process.env.AI_PROVIDER = 'openai-compatible';
  process.env.AI_BASE_URL = baseUrl;
  process.env.AI_API_KEY = 'test-only-key';
  process.env.AI_MODEL = 'test-model';
  const { generateStructuredJson, generateChatResponse, generateChatStream } =
    await import('../src/services/geminiService.js');

  const structured = await generateStructuredJson('Return JSON.');
  const chat = await generateChatResponse([{ role: 'user', content: 'previous' }], 'latest');
  const chunks = [];
  const streamed = await generateChatStream([], 'stream this', (chunk) => chunks.push(chunk));

  assert.deepEqual(structured.parsed, { ok: true });
  assert.equal(chat.text, 'chat reply');
  assert.equal(streamed.text, 'streamed reply');
  assert.deepEqual(chunks, ['streamed reply']);
  assert.equal(receivedBodies.length, 3);
  assert.equal(receivedBodies[1].messages.at(-1).content, 'latest');
  assert.equal(receivedBodies[1].messages[1].role, 'user');
});
