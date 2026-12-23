const TOOL_LANGS = new Set([
  'tool',
  'tools',
  'toolcall',
  'tool-call',
  'tool_call',
  'dsh-tool',
  'dsh_tool',
  'dshtool',
  'dsml',
]);

const TOOL_NAME_RE = /^[a-zA-Z][a-zA-Z0-9_.-]*$/;
const DSML_PIPE = '[|｜]';
const DSML_MARK = `(?:${DSML_PIPE}\\s*){1,2}DSML(?:\\s*${DSML_PIPE}){1,2}`;
const DSML_CALL_WORDS = '(?:calls|tool_calls|function_calls)';
const DSML_CALLS_BLOCK_RE = new RegExp(
  `<\\s*${DSML_MARK}\\s*${DSML_CALL_WORDS}\\b[^>]*>[\\s\\S]*?</\\s*${DSML_MARK}\\s*${DSML_CALL_WORDS}\\b\\s*>`,
  'gi',
);
const DSML_INVOKE_BLOCK_RE = new RegExp(
  `<\\s*${DSML_MARK}\\s*invoke\\b[^>]*>[\\s\\S]*?</\\s*${DSML_MARK}\\s*invoke\\b\\s*>`,
  'gi',
);
const DSML_INVOKE_OPEN_RE = new RegExp(`^\\s*<\\s*${DSML_MARK}\\s*invoke\\b([^>]*)>`, 'i');
const DSML_INVOKE_CLOSE_RE = new RegExp(`</\\s*${DSML_MARK}\\s*invoke\\b\\s*>\\s*$`, 'i');
const DSML_PARAM_RE = new RegExp(
  `<\\s*${DSML_MARK}\\s*parameter\\b([^>]*)>([\\s\\S]*?)</\\s*${DSML_MARK}\\s*parameter\\b\\s*>`,
  'gi',
);
const DSML_CALLS_OPEN_RE = new RegExp(`^\\s*<\\s*${DSML_MARK}\\s*${DSML_CALL_WORDS}\\b`, 'i');
const DSML_ANY_TAG_RE = new RegExp(
  `<\\s*${DSML_MARK}\\s*(?:${DSML_CALL_WORDS}|invoke|parameter)\\b`,
  'i',
);
let callSequence = 0;

function makeCallId(prefix = 'call') {
  callSequence++;
  return `${prefix}-${Date.now().toString(36)}-${callSequence.toString(36)}`;
}

function normalizeLang(lang) {
  return String(lang || '').trim().toLowerCase();
}

function isToolLang(lang) {
  return TOOL_LANGS.has(normalizeLang(lang));
}

function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
  return (
    '{' +
    Object.keys(value)
      .sort()
      .map((key) => JSON.stringify(key) + ':' + stableStringify(value[key]))
      .join(',') +
    '}'
  );
}

function shortHash(text) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
}

export function callSignature(call) {
  return shortHash(`${call.name}\u0000${stableStringify(call.args || {})}`);
}

function unwrapArgs(raw, explicit) {
  if (raw === undefined || raw === null) return { ok: true, args: {} };
  let value = raw;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return { ok: true, args: {} };
    try {
      value = JSON.parse(trimmed);
    } catch {
      return { ok: false, message: 'args 不是合法 JSON' };
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, message: 'args 必须是 JSON 对象' };
  }
  return { ok: true, args: value };
}

function makeCall(raw, meta) {
  const name = String(raw.name || '').trim();
  if (!TOOL_NAME_RE.test(name)) {
    return { error: `工具名无效: ${name || '(空)'}` };
  }
  const parsedArgs = unwrapArgs(raw.args, meta.explicit);
  if (!parsedArgs.ok) return { error: parsedArgs.message };
  return {
    call: {
      id: typeof raw.id === 'string' && raw.id ? raw.id : makeCallId(),
      name,
      args: parsedArgs.args,
      source: meta.source,
      lang: meta.lang,
      raw: meta.raw,
    },
  };
}

function parseJsonPayload(payload, { lang, raw, explicitOnly }) {
  const calls = [];
  const errors = [];
  const isExplicit = (value) =>
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    (Object.prototype.hasOwnProperty.call(value, 'tool') || Object.prototype.hasOwnProperty.call(value, 'calls'));
  const items = [];
  if (Array.isArray(payload)) {
    items.push(...payload.map((item) => ({ item, explicit: true })));
  } else if (payload && typeof payload === 'object' && Array.isArray(payload.calls)) {
    items.push(...payload.calls.map((item) => ({ item, explicit: true })));
  } else if (payload && typeof payload === 'object') {
    const explicit = isExplicit(payload);
    if (explicitOnly && !explicit) {
      return { calls, errors };
    }
    items.push({ item: payload, explicit });
  } else {
    errors.push({ message: '工具代码块必须包含 JSON 对象或数组', raw, lang });
    return { calls, errors };
  }

  for (const { item, explicit } of items) {
    const value = item && typeof item === 'object' && !Array.isArray(item) && item.call && typeof item.call === 'object' ? item.call : item;
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      errors.push({ message: '工具调用项必须是 JSON 对象', raw, lang });
      continue;
    }
    const name = value.tool || value.name || value.toolName;
    if (!name) {
      errors.push({ message: '缺少 tool 字段', raw, lang });
      continue;
    }
    const args = value.args ?? value.arguments ?? value.params ?? value.input ?? {};
    const made = makeCall(
      { id: value.id, name, args },
      { source: 'json', lang, raw, explicit: explicit || isToolLang(lang) },
    );
    if (made.error) errors.push({ message: made.error, raw, lang });
    else calls.push(made.call);
  }
  return { calls, errors };
}

function decodeXml(value) {
  const text = String(value || '').trim();
  const cdata = text.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  if (cdata) return cdata[1];
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

export function hasDsmlMarkers(text) {
  return DSML_ANY_TAG_RE.test(String(text || ''));
}

function findRegexRanges(source, regex) {
  const ranges = [];
  const re = new RegExp(regex.source, 'gi');
  let match;
  while ((match = re.exec(source))) {
    ranges.push({ start: match.index, end: match.index + match[0].length, text: match[0] });
    if (!match[0].length) re.lastIndex++;
  }
  return ranges;
}

function findDsmlInvokeRanges(text) {
  return findRegexRanges(String(text || ''), DSML_INVOKE_BLOCK_RE);
}

export function findDsmlCallRanges(text) {
  const source = String(text || '');
  const ranges = [
    ...findRegexRanges(source, DSML_CALLS_BLOCK_RE),
    ...findRegexRanges(source, DSML_INVOKE_BLOCK_RE),
  ].sort((a, b) => a.start - b.start || b.end - a.end);
  const merged = [];
  for (const range of ranges) {
    if (merged.some((existing) => range.start >= existing.start && range.end <= existing.end)) continue;
    merged.push(range);
  }
  return merged;
}

function parseDsmlAttributes(raw) {
  const attrs = {};
  for (const match of String(raw || '').matchAll(
    /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g,
  )) {
    const key = match[1].toLowerCase();
    attrs[key] = decodeXml(match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attrs;
}

function decodeDsmlValue(raw, stringFlag) {
  const text = String(raw ?? '');
  const flag = String(stringFlag ?? '').trim().toLowerCase();
  if (flag === 'false') {
    try {
      return JSON.parse(text.trim());
    } catch {
      return text.trim();
    }
  }
  const decoded = decodeXml(text);
  if (flag === 'true') return decoded;
  try {
    const parsed = JSON.parse(decoded);
    if (parsed === null || typeof parsed !== 'string') return parsed;
  } catch {}
  return decoded;
}

function parseDsmlInvoke(text, meta) {
  const block = String(text || '').trim();
  const open = block.match(DSML_INVOKE_OPEN_RE);
  if (!open) {
    return {
      calls: [],
      errors: [{ message: 'DSML 工具调用缺少 invoke 标签', raw: block.slice(0, 4000), lang: meta.lang }],
    };
  }
  const attrs = parseDsmlAttributes(open[1]);
  const name = String(attrs.name || '').trim();
  if (!name) {
    return {
      calls: [],
      errors: [{ message: 'DSML invoke 缺少 name 属性', raw: block.slice(0, 4000), lang: meta.lang }],
    };
  }
  const errors = [];
  const args = {};
  let inner = block.slice(open[0].length).replace(new RegExp(DSML_INVOKE_CLOSE_RE.source, 'i'), '');
  const paramRe = new RegExp(DSML_PARAM_RE.source, 'gi');
  let paramMatch;
  while ((paramMatch = paramRe.exec(inner))) {
    const paramAttrs = parseDsmlAttributes(paramMatch[1]);
    const paramName = String(paramAttrs.name || '').trim();
    if (!paramName) {
      errors.push({
        message: 'DSML parameter 缺少 name 属性',
        raw: paramMatch[0].slice(0, 4000),
        lang: meta.lang,
      });
      continue;
    }
    args[paramName] = decodeDsmlValue(paramMatch[2], paramAttrs.string);
  }
  const remainder = inner.replace(new RegExp(DSML_PARAM_RE.source, 'gi'), '').trim();
  if (remainder.startsWith('{')) {
    try {
      const direct = JSON.parse(remainder);
      if (direct && typeof direct === 'object' && !Array.isArray(direct)) Object.assign(args, direct);
    } catch (error) {
      errors.push({
        message: 'DSML invoke 内的 JSON 参数解析失败: ' + error.message,
        raw: block.slice(0, 4000),
        lang: meta.lang,
      });
    }
  }
  const made = makeCall(
    { id: attrs.id, name, args },
    { source: 'dsml', lang: meta.lang, raw: block.slice(0, 4000), explicit: true },
  );
  if (made.error) errors.push({ message: made.error, raw: block.slice(0, 4000), lang: meta.lang });
  else return { calls: [made.call], errors };
  return { calls: [], errors };
}

function parseDsmlBlocks(text, meta) {
  const calls = [];
  const errors = [];
  const ranges = findDsmlCallRanges(text);
  if (!ranges.length) {
    if (hasDsmlMarkers(text)) {
      errors.push({
        message: '检测到 DSML 工具调用标记，但没有完整的 calls/invoke 结构',
        raw: String(text).slice(0, 4000),
        lang: meta.lang,
      });
    }
    return { calls, errors };
  }
  for (const range of ranges) {
    const block = range.text;
    if (DSML_CALLS_OPEN_RE.test(block)) {
      const invokes = findDsmlInvokeRanges(block);
      if (!invokes.length) {
        errors.push({
          message: 'DSML calls 块中没有完整的 invoke',
          raw: block.slice(0, 4000),
          lang: meta.lang,
        });
        continue;
      }
      for (const invoke of invokes) {
        const parsed = parseDsmlInvoke(invoke.text, meta);
        calls.push(...parsed.calls);
        errors.push(...parsed.errors);
      }
    } else {
      const parsed = parseDsmlInvoke(block, meta);
      calls.push(...parsed.calls);
      errors.push(...parsed.errors);
    }
  }
  if (!calls.length && !errors.length && hasDsmlMarkers(text)) {
    errors.push({
      message: '检测到 DSML 工具调用标记，但无法解析出工具调用',
      raw: String(text).slice(0, 4000),
      lang: meta.lang,
    });
  }
  return { calls, errors };
}

function maskCdata(text) {
  const values = [];
  const masked = String(text).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, value) => {
    const token = `\u0000CDATA${values.length}\u0000`;
    values.push(value);
    return token;
  });
  return { masked, values };
}

function unmaskValue(value, values) {
  return String(value).replace(/\u0000CDATA(\d+)\u0000/g, (_, index) => values[Number(index)] ?? '');
}

export function extractXmlToolcalls(text) {
  const source = String(text || '');
  const results = [];
  let cursor = 0;
  while (cursor < source.length) {
    const startMatch = /<toolcall(?:\s[^>]*)?>/i.exec(source.slice(cursor));
    if (!startMatch) break;
    const start = cursor + startMatch.index;
    let index = start + startMatch[0].length;
    let depth = 1;
    let end = -1;
    while (index < source.length) {
      if (source.startsWith('<![CDATA[', index)) {
        const close = source.indexOf(']]>', index + 9);
        if (close < 0) break;
        index = close + 3;
        continue;
      }
      if (/^<toolcall(?:\s[^>]*)?>/i.test(source.slice(index))) {
        depth++;
        index += source.slice(index).match(/^<toolcall(?:\s[^>]*)?>/i)[0].length;
        continue;
      }
      if (/^<\/toolcall\s*>/i.test(source.slice(index))) {
        depth--;
        if (depth === 0) {
          end = index + source.slice(index).match(/^<\/toolcall\s*>/i)[0].length;
          break;
        }
        index += source.slice(index).match(/^<\/toolcall\s*>/i)[0].length;
        continue;
      }
      index++;
    }
    if (end > 0) {
      results.push(source.slice(start, end));
      cursor = end;
    } else {
      cursor = start + startMatch[0].length;
    }
  }
  return results;
}

function parseXmlBlock(xml, meta) {
  const calls = [];
  const errors = [];
  for (const block of extractXmlToolcalls(xml)) {
    const open = block.match(/^<toolcall(?:\s[^>]*)?>/i);
    const close = block.match(/<\/toolcall\s*>$/i);
    const inner = block.slice(open ? open[0].length : 0, close ? block.length - close[0].length : block.length);
    const { masked, values } = maskCdata(inner);
    const withoutOptions = masked.replace(/<options\b[^>]*>[\s\S]*?<\/options\s*>/gi, '');
    const opMatch = withoutOptions.match(/<(op|tool|name)\b[^>]*>([\s\S]*?)<\/\1\s*>/i);
    if (!opMatch) {
      errors.push({ message: 'toolcall 缺少 op 标签', raw: block, lang: meta.lang });
      continue;
    }
    const name = decodeXml(unmaskValue(opMatch[2], values).trim());
    const args = {};
    const optionBlock = masked.match(/<options\b[^>]*>([\s\S]*?)<\/options\s*>/i);
    if (optionBlock) {
      const options = [];
      for (const match of optionBlock[1].matchAll(/<option\b[^>]*>([\s\S]*?)<\/option\s*>/gi)) {
        options.push(decodeXml(unmaskValue(match[1], values).trim()));
      }
      if (options.length) args.options = options;
    }
    for (const match of withoutOptions.matchAll(/<([a-zA-Z][a-zA-Z0-9_-]*)\b[^>]*>([\s\S]*?)<\/\1\s*>/g)) {
      const tag = match[1];
      if (['op', 'tool', 'name', 'options', 'option', 'toolcall'].includes(tag.toLowerCase())) continue;
      const value = decodeXml(unmaskValue(match[2], values).trim());
      if (/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(tag)) args[tag] = value;
    }
    const made = makeCall({ name, args }, { source: 'xml', lang: meta.lang, raw: block, explicit: true });
    if (made.error) errors.push({ message: made.error, raw: block, lang: meta.lang });
    else calls.push(made.call);
  }
  return { calls, errors };
}

export function parseToolBlocks(blocks = []) {
  const calls = [];
  const errors = [];
  for (const block of blocks) {
    if (!block || typeof block.text !== 'string') continue;
    const lang = normalizeLang(block.lang);
    const text = block.text.trim();
    if (!text) continue;
    const toolLang = isToolLang(lang);
    const hasDsml = hasDsmlMarkers(text);

    if (hasDsml && (toolLang || !lang)) {
      const parsed = parseDsmlBlocks(text, { lang });
      calls.push(...parsed.calls);
      errors.push(...parsed.errors);
      continue;
    }

    if (/<toolcall(?:\s[^>]*)?>/i.test(text) && (toolLang || (!lang && text.startsWith('<toolcall')))) {
      const parsed = parseXmlBlock(text, { lang });
      calls.push(...parsed.calls);
      errors.push(...parsed.errors);
      continue;
    }

    const startsJson = text.startsWith('{') || text.startsWith('[');
    if (!startsJson) {
      if (toolLang) {
        errors.push({ message: '工具代码块不是合法 JSON，也没有找到 <toolcall> 标签', raw: text, lang });
      }
      continue;
    }
    let payload;
    try {
      payload = JSON.parse(text);
    } catch (error) {
      if (toolLang) errors.push({ message: 'JSON 解析失败: ' + error.message, raw: text, lang });
      continue;
    }
    const explicit =
      Array.isArray(payload) ||
      (payload &&
        typeof payload === 'object' &&
        (Object.prototype.hasOwnProperty.call(payload, 'tool') ||
          Object.prototype.hasOwnProperty.call(payload, 'calls')));
    if (!toolLang && !explicit) continue;
    const parsed = parseJsonPayload(payload, { lang, raw: text, explicitOnly: !toolLang });
    calls.push(...parsed.calls);
    errors.push(...parsed.errors);
  }
  return { calls, errors };
}

export function findCodeLanguage(pre) {
  const block = pre.closest('.md-code-block');
  if (!block) return '';
  const banner = block.querySelector('.md-code-block-banner') || block.querySelector('[class*="banner"]');
  if (!banner) return '';
  const candidates = [...banner.querySelectorAll('*')].filter((el) => el.children.length === 0);
  for (const el of candidates) {
    const value = (el.textContent || '').trim();
    if (/^[a-zA-Z0-9_+#.-]{1,24}$/.test(value) && !/^(copy|download|run|复制|下载|运行)$/i.test(value)) {
      return value;
    }
  }
  return '';
}

export function extractBlocksFromAssistant(contentEl, host) {
  const blocks = [];
  if (!contentEl) return blocks;
  const pres = [...contentEl.querySelectorAll('pre')];
  for (const pre of pres) {
    if (pre.closest('[data-dsh-ui]')) continue;
    blocks.push({ text: pre.textContent || '', lang: host?.codeLanguage?.(pre) || findCodeLanguage(pre) });
  }
  if (!blocks.length) {
    const raw = contentEl.innerText || '';
    for (const match of raw.matchAll(/```([^\n`]*)\n([\s\S]*?)```/g)) {
      blocks.push({ text: match[2], lang: match[1].trim() });
    }
  }
  try {
    const clone = contentEl.cloneNode(true);
    clone.querySelectorAll('pre, .md-code-block, [data-dsh-ui]').forEach((node) => node.remove());
    const loose = (clone.textContent || '').replace(/```[\s\S]*?```/g, '');
    const ranges = findDsmlCallRanges(loose);
    if (ranges.length && !loose.slice(ranges[ranges.length - 1].end).trim()) {
      blocks.push({ text: loose, lang: 'dsml' });
    }
  } catch {}
  return blocks;
}
