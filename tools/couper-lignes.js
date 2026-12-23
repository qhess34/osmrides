#!/usr/bin/env node
'use strict';
/* Coupe les lignes trop longues entre deux instructions, propriétés ou éléments de liste, sans changer le code.
   La preuve est faite à chaque fichier : l'arbre syntaxique avant et après doit être identique, sinon rien n'est écrit.
     node tools/couper-lignes.js [--max=170] fichier.js …   (acorn pris dans les modules globaux de node) */
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const acorn = (() => { for (const d of ['', execSync('npm root -g').toString().trim(), '/opt/node-tools/node_modules']) try { return require(d ? path.join(d, 'acorn') : 'acorn'); } catch (e) { } throw new Error('acorn introuvable : npm i -g acorn'); })();
const args = process.argv.slice(2), MAX = +((args.find(a => a.startsWith('--max=')) || '').slice(6) || 170);
const parse = s => acorn.parse(s, { ecmaVersion: 'latest', allowHashBang: true });
const forme = s => JSON.stringify(parse(s), (k, v) => k === 'start' || k === 'end' || k === 'raw' ? undefined : typeof v === 'bigint' ? String(v) : v);
// positions où un saut de ligne est possible : début d'instruction, de propriété, d'élément (avec son rang : on coupe d'abord au plus haut niveau)
function coupes(src) {
  const P = new Map(), add = (n, rang) => { if (n && (!P.has(n.start) || P.get(n.start) > rang)) P.set(n.start, rang); };
  (function walk(n, depth, par) {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'BlockStatement' || n.type === 'Program') n.body.forEach(s => add(s, depth));
    if (n.type === 'SwitchCase') n.consequent.forEach(s => add(s, depth));
    if (n.type === 'ObjectExpression') n.properties.forEach((p, i) => i && add(p, depth + .5));
    if (n.type === 'ArrayExpression') n.elements.forEach((p, i) => i && add(p, depth + .6));
    if (n.type === 'CallExpression') n.arguments.forEach((p, i) => i && add(p, depth + .7));
    if (n.type === 'VariableDeclaration') n.declarations.forEach((p, i) => i && add(p, depth + .4));
    if (n.type === 'LogicalExpression') add(n.right, depth + .8);
    if (n.type === 'ConditionalExpression') { add(n.consequent, depth + .85); add(n.alternate, depth + .85); }
    for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(c => walk(c, depth + 1, n)); else if (v && typeof v.type === 'string') walk(v, depth + 1, n); }
  })(parse(src), 0);
  return P;
}
for (const f of args.filter(a => !a.startsWith('--'))) {
  const src = fs.readFileSync(f, 'utf8'), P = coupes(src), out = [];
  let off = 0, n = 0;
  for (const line of src.split('\n')) {
    const indent = /^ */.exec(line)[0];
    let from = 0, cur = '';
    while (cur.length + line.length - from > MAX) {
      // meilleure coupe entre from et from+MAX : rang le plus haut, puis la plus à droite
      let best = null;
      for (let c = from + 40; c <= from + MAX - cur.length; c++) { const r = P.get(off + c); if (r !== undefined && (!best || Math.floor(r) < Math.floor(best.r) || (Math.floor(r) === Math.floor(best.r) && c > best.c))) best = { c, r }; }
      if (!best) { for (let c = from + MAX - cur.length + 1; c < line.length; c++) if (P.has(off + c)) { best = { c }; break; } }
      if (!best) break;
      out.push((cur + line.slice(from, best.c)).replace(/[ \t]+$/, '')); n++; from = best.c; cur = indent + '  ';
    }
    out.push(cur + line.slice(from)); off += line.length + 1;
  }
  const res = out.join('\n');
  if (forme(res) !== forme(src)) { console.error('NON ÉCRIT (le code changerait) : ' + f); process.exitCode = 1; continue; }
  if (n) fs.writeFileSync(f, res);
  console.log(f + ' : ' + n + ' coupes, ' + res.split('\n').length + ' lignes');
}
