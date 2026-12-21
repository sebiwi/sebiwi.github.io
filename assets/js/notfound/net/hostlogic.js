// What host says, without the network: dns-json answers
// (application/dns-json, as DNS-over-HTTPS gives them) turned into
// host(1)'s lines. host asks for A, AAAA and MX, prints each alias once,
// then the addresses and the mail servers, in that order.

var RCODES = { 1: 'FORMERR', 2: 'SERVFAIL', 3: 'NXDOMAIN', 4: 'NOTIMP', 5: 'REFUSED' };
var NO_SERVER = ';; connection timed out; no servers could be reached';

function bare(name) {
  return String(name).replace(/\.$/, '');
}

function notFound(name, json) {
  return { status: 1, lines: ['Host ' + name + ' not found: ' + json.Status + '(' + (RCODES[json.Status] || 'UNKNOWN') + ')'] };
}

export function reverseName(ip) {
  return ip.split('.').reverse().join('.') + '.in-addr.arpa';
}

// answers: { A, AAAA, MX }, each a dns-json answer or null when the lookup
// itself failed.
export function hostLines(name, answers) {
  var order = ['A', 'AAAA', 'MX'];
  var first = null;
  for (var i = 0; i < order.length; i++) {
    if (answers[order[i]]) {
      first = answers[order[i]];
      break;
    }
  }
  if (!first) return { status: 1, lines: [NO_SERVER] };
  if (first.Status !== 0) return notFound(name, first);

  var aliases = [];
  var seen = {};
  var rest = [];
  var say = { 1: ' has address ', 28: ' has IPv6 address ', 15: ' mail is handled by ' };
  for (var q = 0; q < order.length; q++) {
    var json = answers[order[q]];
    var records = json && json.Status === 0 && json.Answer ? json.Answer : [];
    for (var r = 0; r < records.length; r++) {
      var rec = records[r];
      if (rec.type === 5) {
        var line = bare(rec.name) + ' is an alias for ' + rec.data;
        if (!seen[line]) aliases.push(line);
        seen[line] = true;
      } else if (say[rec.type]) {
        rest.push(bare(rec.name) + say[rec.type] + rec.data);
      }
    }
  }
  return { status: 0, lines: aliases.concat(rest) };
}

// A reverse lookup of an IPv4 address: its PTR answer, or null.
export function ptrLines(ip, json) {
  var name = reverseName(ip);
  if (!json) return { status: 1, lines: [NO_SERVER] };
  if (json.Status !== 0) return notFound(name + '.', json);
  var lines = [];
  var records = json.Answer || [];
  for (var i = 0; i < records.length; i++) {
    if (records[i].type === 12) lines.push(bare(records[i].name) + ' domain name pointer ' + records[i].data);
  }
  if (!lines.length) return { status: 1, lines: ['Host ' + name + '. not found: 3(NXDOMAIN)'] };
  return { status: 0, lines: lines };
}
