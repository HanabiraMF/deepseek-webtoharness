import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  parseToolBlocks,
  extractXmlToolcalls,
  callSignature,
  extractBlocksFromAssistant,
  findDsmlCallRanges,
} from '../src/client/protocol.js';

const block = (text, lang = 'tool') => [{ text, lang }];

test('parses one JSON tool call', () => {
  const result = parseToolBlocks(block('{"tool":"fs.read","args":{"path":"README.md"}}'));
  assert.equal(result.errors.length, 0);
  assert.equal(result.calls.length, 1);
  assert.equal(result.calls[0].name, 'fs.read');
  assert.equal(result.calls[0].args.path, 'README.md');
});

test('accepts name as a tool key when the block is marked as tool', () => {
  const result = parseToolBlocks(block('{"name":"fs.list","arguments":{"path":"src"}}'));
  assert.equal(result.calls[0].name, 'fs.list');
  assert.deepEqual(result.calls[0].args, { path: 'src' });
});

test('parses multiple calls in an array and calls wrapper', () => {
  const array = parseToolBlocks(block('[{"tool":"fs.read","args":{"path":"a"}},{"tool":"fs.stat","args":{"path":"b"}}]'));
  assert.equal(array.calls.length, 2);
  const wrapped = parseToolBlocks(block('{"calls":[{"tool":"fs.read","args":{"path":"a"}}]}'));
  assert.equal(wrapped.calls.length, 1);
});

test('ignores ordinary untagged JSON and reports malformed tool JSON', () => {
  assert.equal(parseToolBlocks(block('{"name":"Alice","args":{"age":30}}', 'json')).calls.length, 0);
  const invalid = parseToolBlocks(block('{"tool":', 'tool'));
  assert.equal(invalid.calls.length, 0);
  assert.match(invalid.errors[0].message, /JSON 解析失败/);
});

test('rejects missing and invalid tool names', () => {
  const result = parseToolBlocks(block('{"calls":[{"args":{}},{"tool":"bad name","args":{}}]}'));
  assert.equal(result.calls.length, 0);
  assert.equal(result.errors.length, 2);
});

test('parses legacy toolcall XML with CDATA, multiple calls and options', () => {
  const xml = `<toolcall>
    <op>fs.write</op>
    <path>src/a.js</path>
    <content><![CDATA[const x = "<tag>";]]></content>
  </toolcall>
  <toolcall><op>ui.ask</op><question>Pick</question><options><option>A</option><option>B</option></options></toolcall>`;
  const result = parseToolBlocks(block(xml, 'tool'));
  assert.equal(result.errors.length, 0);
  assert.equal(result.calls.length, 2);
  assert.equal(result.calls[0].args.content, 'const x = "<tag>";');
  assert.deepEqual(result.calls[1].args.options, ['A', 'B']);
});

test('nested CDATA and quote characters do not break the XML scanner', () => {
  const text = `<toolcall><op>fs.write</op><path>x.txt</path><content><![CDATA[a <toolcall> b </toolcall> c]]></content></toolcall>`;
  assert.equal(extractXmlToolcalls(text).length, 1);
  const result = parseToolBlocks(block(text, 'tool'));
  assert.equal(result.calls[0].args.content, 'a <toolcall> b </toolcall> c');
});

test('bare XML is rejected, but bare XML is accepted when explicitly tagged', () => {
  const xml = '<toolcall><op>fs.stat</op><path>.</path></toolcall>';
  assert.equal(parseToolBlocks(block(xml, 'text')).calls.length, 0);
  assert.equal(parseToolBlocks(block(xml, 'tool')).calls.length, 1);
});

test('signature is stable for object key order', () => {
  const left = parseToolBlocks(block('{"tool":"fs.write","args":{"path":"a","content":"x"}}')).calls[0];
  const right = parseToolBlocks(block('{"tool":"fs.write","args":{"content":"x","path":"a"}}')).calls[0];
  assert.equal(callSignature(left), callSignature(right));
});

test('parses DeepSeek DSML calls with leading-space V4.1 tags', () => {
  const text = `<｜DSML｜ calls>
<｜DSML｜ invoke name="fs.backups">
<｜DSML｜ parameter name="path" string="true">sandbox</｜DSML｜ parameter>
<｜DSML｜ parameter name="limit" string="false">20</｜DSML｜ parameter>
</｜DSML｜ invoke>
</｜DSML｜ calls>`;
  const result = parseToolBlocks(block(text, 'dsml'));
  assert.equal(result.errors.length, 0);
  assert.equal(result.calls.length, 1);
  assert.equal(result.calls[0].name, 'fs.backups');
  assert.deepEqual(result.calls[0].args, { path: 'sandbox', limit: 20 });
  assert.equal(result.calls[0].source, 'dsml');
});

test('parses mangled doubled fullwidth DSML markers and typed values', () => {
  const text = `< | | DSML | | calls>
< | | DSML | | invoke name="ui.ask">
< | | DSML | | parameter name="question" string="true">Pick one</｜｜DSML｜｜ parameter>
< | | DSML | | parameter name="options" string="false">["A","B"]</｜｜DSML｜｜ parameter>
</ | | DSML | | invoke>
</ | | DSML | | calls>`;
  assert.equal(findDsmlCallRanges(text).length, 1);
  const result = parseToolBlocks(block(text, 'dsml'));
  assert.equal(result.errors.length, 0);
  assert.equal(result.calls.length, 1);
  assert.deepEqual(result.calls[0].args, { question: 'Pick one', options: ['A', 'B'] });
});

test('parses V4 tool_calls, V3.2 function_calls and direct JSON invoke args', () => {
  const v4 = `<｜DSML｜tool_calls>
<｜DSML｜invoke name="fs.write">
<｜DSML｜parameter name="path" string="true">a.txt</｜DSML｜parameter>
{"content":"line1\\nline2","append":false}
</｜DSML｜invoke>
</｜DSML｜tool_calls>`;
  const result = parseToolBlocks(block(v4, 'tool'));
  assert.equal(result.errors.length, 0);
  assert.deepEqual(result.calls[0].args, { path: 'a.txt', content: 'line1\nline2', append: false });

  const v32 = `<｜DSML｜function_calls>
<｜DSML｜invoke name="fs.stat">
<｜DSML｜parameter name="path" string="true">.</｜DSML｜parameter>
</｜DSML｜invoke>
</｜DSML｜function_calls>`;
  const legacy = parseToolBlocks(block(v32, 'tool'));
  assert.equal(legacy.errors.length, 0);
  assert.equal(legacy.calls[0].name, 'fs.stat');
});

test('DSML malformed markers become parse errors instead of a silent final answer', () => {
  const result = parseToolBlocks(block('text <｜DSML｜ calls> <｜DSML｜ invoke name="fs.list">', 'dsml'));
  assert.equal(result.calls.length, 0);
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0].message, /DSML/);
});

test('bare DSML outside code blocks is extracted from assistant content', () => {
  const raw = `说明文字
<｜DSML｜ calls>
<｜DSML｜ invoke name="fs.backups">
<｜DSML｜ parameter name="path" string="true">sandbox</｜DSML｜ parameter>
</｜DSML｜ invoke>
</｜DSML｜ calls>`;
  const content = {
    querySelectorAll: () => [],
    innerText: raw,
    cloneNode: () => ({ querySelectorAll: () => [], textContent: raw }),
  };
  const blocks = extractBlocksFromAssistant(content, {});
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].lang, 'dsml');
  const result = parseToolBlocks(blocks);
  assert.equal(result.errors.length, 0);
  assert.equal(result.calls.length, 1);
  assert.equal(result.calls[0].name, 'fs.backups');
});

test('DSML is not executed merely because it appears in an ordinary labeled code block', () => {
  const text = `<｜DSML｜ calls>
<｜DSML｜ invoke name="fs.list">
</｜DSML｜ invoke>
</｜DSML｜ calls>`;
  assert.equal(parseToolBlocks(block(text, 'xml')).calls.length, 0);
  assert.equal(parseToolBlocks(block(text, 'markdown')).calls.length, 0);
  assert.equal(parseToolBlocks(block(text, '')).calls.length, 1);
});

test('bare DSML followed by an explanation is not treated as the final tool call', () => {
  const raw = `<｜DSML｜ calls>
<｜DSML｜ invoke name="fs.list">
</｜DSML｜ invoke>
</｜DSML｜ calls>
这只是格式示例。`;
  const content = {
    querySelectorAll: () => [],
    innerText: raw,
    cloneNode: () => ({ querySelectorAll: () => [], textContent: raw }),
  };
  const blocks = extractBlocksFromAssistant(content, {});
  assert.equal(blocks.length, 0);
});
