import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reverseName, hostLines, ptrLines } from '../../assets/js/notfound/net/hostlogic.js';

function answer(records) {
  return { Status: 0, Answer: records };
}

test('an IPv4 address has a reverse name', function () {
  assert.equal(reverseName('1.2.3.4'), '4.3.2.1.in-addr.arpa');
});

test('host prints aliases once, then IPv4, IPv6 and mail, like host(1)', function () {
  var cname = { name: 'www.github.com.', type: 5, data: 'github.com.' };
  var out = hostLines('www.github.com', {
    A: answer([cname, { name: 'github.com.', type: 1, data: '140.82.121.4' }]),
    AAAA: answer([cname]),
    MX: answer([cname, { name: 'github.com.', type: 15, data: '1 aspmx.l.google.com.' }])
  });
  assert.deepEqual(out, {
    status: 0,
    lines: [
      'www.github.com is an alias for github.com.',
      'github.com has address 140.82.121.4',
      'github.com mail is handled by 1 aspmx.l.google.com.'
    ]
  });
});

test('host prints every address, IPv6 included', function () {
  var out = hostLines('example.com', {
    A: answer([{ name: 'example.com.', type: 1, data: '1.1.1.1' }, { name: 'example.com.', type: 1, data: '2.2.2.2' }]),
    AAAA: answer([{ name: 'example.com.', type: 28, data: '2606::1' }]),
    MX: answer([])
  });
  assert.deepEqual(out.lines, [
    'example.com has address 1.1.1.1',
    'example.com has address 2.2.2.2',
    'example.com has IPv6 address 2606::1'
  ]);
});

test('an unknown name is NXDOMAIN, status 1', function () {
  var nx = { Status: 3 };
  assert.deepEqual(hostLines('nope.invalid', { A: nx, AAAA: nx, MX: nx }), {
    status: 1,
    lines: ['Host nope.invalid not found: 3(NXDOMAIN)']
  });
  assert.deepEqual(hostLines('x', { A: { Status: 2 }, AAAA: null, MX: null }).lines, ['Host x not found: 2(SERVFAIL)']);
});

test('no answer at all means no server could be reached', function () {
  assert.deepEqual(hostLines('github.com', { A: null, AAAA: null, MX: null }), {
    status: 1,
    lines: [';; connection timed out; no servers could be reached']
  });
});

test('a reverse lookup names the pointer, or says NXDOMAIN', function () {
  assert.deepEqual(ptrLines('1.1.1.1', answer([{ name: '1.1.1.1.in-addr.arpa.', type: 12, data: 'one.one.one.one.' }])), {
    status: 0,
    lines: ['1.1.1.1.in-addr.arpa domain name pointer one.one.one.one.']
  });
  assert.deepEqual(ptrLines('10.255.255.1', { Status: 3 }), {
    status: 1,
    lines: ['Host 1.255.255.10.in-addr.arpa. not found: 3(NXDOMAIN)']
  });
  assert.equal(ptrLines('1.1.1.1', null).status, 1);
});
