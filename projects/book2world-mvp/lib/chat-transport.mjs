import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const connectionFailed = (error) => /fetch failed|terminated|UND_ERR_SOCKET|UND_ERR_CONNECT_TIMEOUT|ECONNRESET|ETIMEDOUT|ENOTFOUND|连接中断/i.test(`${error?.message || error} ${error?.cause?.code || ''}`);

// Generic JSON and multipart AI requests. Read the entire response here so a
// connection lost during a large image response can also use the fallback.
export async function fetchAIResponse(url, init) {
  const maximumBytes = 64_000_000;
  if (process.env.DIANJING_AI_TRANSPORT === 'curl') return retryCurlRequest(url, init, maximumBytes);
  try {
    const response = await fetch(url, init);
    if (!response.body) return response;
    const reader = response.body.getReader();
    const chunks = [];
    let bytes = 0;
    try {
      while (true) {
        const result = await reader.read();
        if (result.done) break;
        bytes += result.value.length;
        if (bytes > maximumBytes) throw new Error('生成响应过长');
        chunks.push(result.value);
      }
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
    const headers = new Headers(response.headers);
    headers.delete('content-encoding');
    headers.delete('content-length');
    headers.delete('transfer-encoding');
    return new Response(Buffer.concat(chunks), { status: response.status, headers });
  } catch (error) {
    if (init.signal?.aborted || !connectionFailed(error)) throw error;
    return retryCurlRequest(url, init, maximumBytes);
  }
}

// Consume streaming completions on the server so long reasoning requests keep
// the proxy connection active. Callers still receive a normal JSON Response.
export async function fetchChatCompletion(url, init) {
  const body = JSON.parse(String(init.body));
  // Hosted search requires Responses; Astra also avoids the hanging chat adapter.
  const nativeResponses = body.model === 'gpt-6-astra' || body.tools?.some(tool => tool.type === 'web_search');
  const payload = nativeResponses ? {
    model: body.model,
    input: body.messages.map(message => ({ ...message, content: Array.isArray(message.content)
      ? message.content.map(part => part.type === 'text' ? { type: 'input_text', text: part.text }
        : part.type === 'image_url' ? { type: 'input_image', image_url: part.image_url.url, detail: part.image_url.detail || 'auto' } : part)
      : message.content })),
    reasoning: { effort: body.reasoning_effort || 'medium' },
    ...(body.tools ? { tools: body.tools, tool_choice: body.tool_choice || 'auto', include: body.include || [] } : {}),
    ...(body.max_completion_tokens ? { max_output_tokens: body.max_completion_tokens } : {}),
    ...(body.response_format?.type === 'json_schema' ? { text: { format: { type: 'json_schema', ...body.response_format.json_schema } } } : {}),
    store: false, stream: true,
  } : { ...body, stream: true };
  if (nativeResponses) url = url.replace(/\/chat\/completions\/?$/, '/responses');
  const streamed = { ...init, body: JSON.stringify(payload) };
  if (process.env.DIANJING_AI_TRANSPORT === 'curl') return retryCurlRequest(url, streamed, 16_000_000, assembleCompletion);
  try {
    return await assembleCompletion(await fetch(url, streamed));
  } catch (error) {
    // Some deployments resolve the upstream differently in Node and curl.
    // Retry only connection failures, including an interrupted SSE stream.
    // The original deadline also owns the fallback process.
    if (init.signal?.aborted || !connectionFailed(error)) throw error;
    return retryCurlRequest(url, streamed, 16_000_000, assembleCompletion);
  }
}

async function retryCurlRequest(url, init, maximumBytes, consume = (response) => response) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await consume(await fetchWithCurl(url, init, maximumBytes, consume === assembleCompletion));
    } catch (error) {
      const transient = connectionFailed(error) || /生成服务网络超时/.test(String(error?.message || error));
      if (attempt === 2 || init.signal?.aborted || !transient) throw error;
      await new Promise((resolve, reject) => {
        const onAbort = () => { clearTimeout(timer); init.signal?.removeEventListener('abort', onAbort); reject(init.signal.reason); };
        const timer = setTimeout(() => { init.signal?.removeEventListener('abort', onAbort); resolve(); }, 1200 * (attempt + 1));
        init.signal?.addEventListener('abort', onAbort, { once: true });
        if (init.signal?.aborted) onAbort();
      });
    }
  }
}

function completionEnd(output) {
  for (const event of output.matchAll(/([\s\S]*?)\r?\n\r?\n/g)) {
    const data = event[1].split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n').trim();
    if (data === '[DONE]') return event.index + event[0].length;
    try {
      const chunk = JSON.parse(data);
      if (chunk.error || chunk.choices?.[0]?.finish_reason || ['error', 'response.completed', 'response.failed', 'response.incomplete'].includes(chunk.type)) return event.index + event[0].length;
    } catch { /* Keep waiting for a complete protocol event. */ }
  }
  return -1;
}

async function fetchWithCurl(url, init, maximumBytes = 16_000_000, stopOnCompletion = false) {
  if (init.signal?.aborted) throw init.signal.reason;
  const request = new Request(url, init);
  const headers = new Headers(request.headers);
  headers.delete('content-length');
  let temporaryDirectory;
  try {
    let requestData;
    if (request.body) {
      const serialized = typeof init.body === 'string' ? Buffer.from(init.body) : Buffer.from(await request.arrayBuffer());
      if (serialized.length > 64_000_000) throw new Error('生成请求内容过大');
      if (init.signal?.aborted) throw init.signal.reason;
      temporaryDirectory = await fs.mkdtemp(join(tmpdir(), 'dianjing-ai-'));
      const path = join(temporaryDirectory, 'request.bin');
      await fs.writeFile(path, serialized, { mode: 0o600 });
      requestData = { option: 'data-binary', value: `@${path}` };
    }
    if (stopOnCompletion && !temporaryDirectory) temporaryDirectory = await fs.mkdtemp(join(tmpdir(), 'dianjing-ai-'));
    const responseHeaderPath = stopOnCompletion ? join(temporaryDirectory, 'response.headers') : undefined;
    return await new Promise((resolve, reject) => {
    if (init.signal?.aborted) { reject(init.signal.reason); return; }
    const quote = (value) => `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r/g, '\\r').replace(/\n/g, '\\n')}"`;
    const marker = '__DIANJING_CURL_RESPONSE__';
    const configuration = [
      `url = ${quote(url)}`,
      `request = ${quote(request.method)}`,
      ...(responseHeaderPath ? [`dump-header = ${quote(responseHeaderPath)}`] : []),
      ...[...headers].map(([name, value]) => `header = ${quote(`${name}: ${value}`)}`),
      ...(requestData ? [`${requestData.option} = ${quote(requestData.value)}`] : []),
      `write-out = ${quote(`\n${marker} %{http_code} %{content_type}`)}`,
    ].join('\n');
    // Credentials go through stdin; the body is a private temporary file.
    // Neither credentials nor user content appear in command-line arguments.
    const child = spawn('curl', ['--silent', '--show-error', '--no-buffer', '--connect-timeout', '12', ...(init.signal ? [] : ['--max-time', '300']), '--config', '-'], { stdio: ['pipe', 'pipe', 'pipe'] });
    const chunks = [];
    let bytes = 0, settled = false, completionSeen = false, terminalHintSeen = false, tail = '';
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      init.signal?.removeEventListener('abort', onAbort);
      if (error) reject(error); else resolve(result);
    };
    const onAbort = () => { child.kill('SIGKILL'); finish(init.signal.reason || new Error('生成请求已取消')); };
    init.signal?.addEventListener('abort', onAbort, { once: true });
    if (init.signal?.aborted) onAbort();
    child.stdin.on('error', () => {});
    child.stdout.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > maximumBytes) { child.kill('SIGKILL'); finish(new Error('生成响应过长')); }
      else {
        chunks.push(chunk);
        if (stopOnCompletion && !completionSeen) {
          tail = (tail + chunk.toString('utf8')).slice(-8192);
          terminalHintSeen ||= /\[DONE\]|"finish_reason"\s*:\s*"|"error"\s*:\s*\{|"type"\s*:\s*"error"|response\.(?:completed|failed|incomplete)/.test(tail);
          if (terminalHintSeen) {
            const completeOutput = Buffer.concat(chunks).toString('utf8');
            const completionBoundary = completionEnd(completeOutput);
            if (completionBoundary < 0) return;
            completionSeen = true;
            void (async () => {
              try {
                const rawHeaders = await fs.readFile(responseHeaderPath, 'utf8');
                const block = rawHeaders.split(/\r?\n\r?\n/).filter(value => /^HTTP\//.test(value)).at(-1) || '';
                const status = Number(block.match(/^HTTP\/\S+\s+(\d{3})/)?.[1]);
                const contentType = block.match(/^content-type:[ \t]*(.+)$/im)?.[1]?.trim() || '';
                if (status < 200 || status >= 300 || !contentType.includes('text/event-stream')) return;
                if (settled) return;
                finish(undefined, new Response(completeOutput.slice(0, completionBoundary), { status, headers: { 'content-type': contentType } }));
                child.kill('SIGTERM');
              } catch { /* Normal HTTP completion remains available below. */ }
            })();
          }
        }
      }
    });
    // curl diagnostics can contain URLs; never include them in app errors/logs.
    child.stderr.resume();
    child.on('error', () => finish(new Error('生成服务网络后备通道不可用')));
    child.on('close', (code) => {
      if (settled) return;
      if (code !== 0) { finish(new Error(code === 28 ? '生成服务网络超时，请重试' : '生成服务连接中断，请重试')); return; }
      const output = Buffer.concat(chunks).toString('utf8');
      const boundary = output.lastIndexOf(`\n${marker} `);
      const metadata = boundary >= 0 ? output.slice(boundary + marker.length + 2).match(/^(\d{3}) (.*)$/) : undefined;
      const status = Number(metadata?.[1]);
      if (!metadata || status < 200 || status > 599) { finish(new Error('生成服务没有返回有效响应')); return; }
      try {
        finish(undefined, new Response([204, 205, 304].includes(status) ? null : output.slice(0, boundary), { status, headers: { 'content-type': metadata[2] || 'application/json' } }));
      } catch {
        finish(new Error('生成服务没有返回有效响应'));
      }
    });
    child.stdin.end(configuration);
    });
  } finally {
    if (temporaryDirectory) await fs.rm(temporaryDirectory, { recursive: true, force: true });
  }
}

async function assembleCompletion(response) {
  if (!response.ok || !response.headers.get('content-type')?.includes('text/event-stream')) return response;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = '', content = '', refusal = '', finishReason, usage, id, model, output, completed = false;
  let bytes = 0;
  const consume = (event) => {
    const data = event.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n').trim();
    if (!data) return;
    if (data === '[DONE]') { completed = true; return; }
    const chunk = JSON.parse(data);
    if (chunk.error) throw new Error(chunk.error.message || '生成服务返回流错误');
    if (chunk.type === 'error') throw new Error(chunk.message || '生成服务返回流错误');
    if (chunk.type?.startsWith('response.')) {
      if (chunk.type === 'response.output_text.delta') content += chunk.delta || '';
      if (chunk.type === 'response.refusal.delta') refusal += chunk.delta || '';
      if (chunk.type === 'response.failed') throw new Error(chunk.response?.error?.message || '生成服务返回失败');
      if (chunk.type === 'response.incomplete') throw new Error('生成内容未完成，请重试');
      if (chunk.type === 'response.completed') {
        const result = chunk.response || {};
        id = result.id; model = result.model; usage = result.usage;
        output = result.output;
        const parts = (result.output || []).filter(item => item.type === 'message').flatMap(item => item.content || []);
        content = parts.filter(part => part.type === 'output_text').map(part => part.text || '').join('') || content;
        refusal = parts.filter(part => part.type === 'refusal').map(part => part.refusal || '').join('') || refusal;
        finishReason = 'stop'; completed = true;
      }
      return;
    }
    id ||= chunk.id;
    model ||= chunk.model;
    usage = chunk.usage || usage;
    const choice = chunk.choices?.[0];
    content += choice?.delta?.content || '';
    refusal += choice?.delta?.refusal || '';
    if (choice?.finish_reason) { finishReason = choice.finish_reason; completed = true; }
  };
  try {
    while (!completed) {
      const result = await reader.read();
      if (result.done) break;
      bytes += result.value.length;
      if (bytes > 16_000_000) throw new Error('生成响应过长');
      pending += decoder.decode(result.value, { stream: true }).replace(/\r/g, '');
      let boundary;
      while ((boundary = pending.indexOf('\n\n')) >= 0) {
        consume(pending.slice(0, boundary));
        pending = pending.slice(boundary + 2);
        if (completed) { pending = ''; break; }
      }
    }
    pending += decoder.decode();
    if (!completed && pending.trim()) consume(pending);
    if (!completed && !finishReason) throw new Error('生成连接中断，请重试');
    if (finishReason === 'length') throw new Error('生成内容超出长度限制，请重试');
    return Response.json({ id, model, choices: [{ message: { role: 'assistant', content, ...(refusal ? { refusal } : {}) }, finish_reason: finishReason }], usage, ...(output ? { output } : {}) });
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
