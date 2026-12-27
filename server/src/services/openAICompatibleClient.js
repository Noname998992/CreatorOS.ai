function getChatCompletionsUrl(baseUrl) {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');
  return normalizedBaseUrl.endsWith('/chat/completions')
    ? normalizedBaseUrl
    : `${normalizedBaseUrl}/chat/completions`;
}

function createProviderError(response, payload) {
  const error = new Error(
    payload?.error?.message ||
      payload?.message ||
      `AI provider request failed with HTTP ${response.status}.`
  );
  error.status = response.status;

  const retryAfter = Number(response.headers.get('retry-after'));
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    error.retryAfterMs = Math.min(retryAfter * 1000, 15_000);
  }

  return error;
}

async function requestCompletion(config, messages, temperature, { json = false, stream = false } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs || 120_000);

  try {
    const response = await fetch(getChatCompletionsUrl(config.baseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature,
        stream,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw createProviderError(response, payload);
    }

    return { response, cleanup: () => clearTimeout(timeout) };
  } catch (error) {
    clearTimeout(timeout);
    if (error.status) throw error;
    if (controller.signal.aborted) {
      const timeoutError = new Error('AI provider request timed out.');
      timeoutError.code = 'AI_PROVIDER_TIMEOUT';
      throw timeoutError;
    }
    const connectionError = new Error('Could not connect to the configured AI provider.');
    connectionError.code = 'AI_PROVIDER_CONNECTION_FAILED';
    throw connectionError;
  }
}

function readMessageContent(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .filter((part) => part?.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text)
    .join('');
}

export async function generateOpenAICompatible(config, messages, temperature, options = {}) {
  const { response, cleanup } = await requestCompletion(config, messages, temperature, options);
  try {
    const payload = await response.json();
    return {
      text: readMessageContent(payload.choices?.[0]?.message?.content),
      usage: payload.usage || null,
    };
  } finally {
    cleanup();
  }
}

export async function streamOpenAICompatible(config, messages, temperature, onChunk) {
  const { response, cleanup } = await requestCompletion(config, messages, temperature, { stream: true });

  try {
    if (!response.body) {
      throw new Error('AI provider did not return a response stream.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let text = '';
    let usage = null;

    function processLine(line) {
      const trimmedLine = line.trim();
      if (!trimmedLine.startsWith('data:')) return;
      const data = trimmedLine.slice(5).trim();
      if (!data || data === '[DONE]') return;

      let payload;
      try {
        payload = JSON.parse(data);
      } catch {
        throw new Error('AI provider returned an invalid stream event.');
      }

      const delta = readMessageContent(payload.choices?.[0]?.delta?.content);
      if (delta) {
        text += delta;
        onChunk(delta);
      }
      usage = payload.usage || usage;
    }

    try {
      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';
        for (const line of lines) processLine(line);
        if (done) break;
      }
      if (buffer) processLine(buffer);
    } catch (error) {
      await reader.cancel().catch(() => {});
      throw error;
    }

    return { text, usage };
  } finally {
    cleanup();
  }
}
