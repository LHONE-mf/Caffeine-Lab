// Build only, after the SDK and ES5 minification. Keep the final ViewModel
// expression and all property names (including serialized journal fields).
module.exports = function share(source, u) {
  const tree = u.parse(source);
  const wrapper = tree.body[0]?.body?.expression;
  if (tree.body.length !== 1 || wrapper?.body?.[0] instanceof u.AST_Directive || !(wrapper instanceof u.AST_Function) ||
      source.includes('$lite')) throw Error('Unexpected Lite wrapper');

  // The SDK repeats the same HML option and CSS object shapes many times.
  // Pass leaves in source order. Every call still creates fresh objects,
  // arrays and closures. Never cache a rendered node or a binding value.
  const groups = new Map();
  function collect(object) {
    const args = [];
    function shape(node) {
      if (node instanceof u.AST_Object && node.properties.every(p =>
        p instanceof u.AST_ObjectKeyVal && typeof p.key === 'string' && p.key !== '__proto__')) {
        return '{' + node.properties.map(p => JSON.stringify(p.key) + ':' + shape(p.value)).join(',') + '}';
      }
      if (node instanceof u.AST_Array) return '[' + node.elements.map(shape).join(',') + ']';
      args.push(node);
      return 'x' + (args.length - 1);
    }
    const code = shape(object);
    if (!groups.has(code)) groups.set(code, []);
    groups.get(code).push({object, args});
  }
  tree.walk(new u.TreeWalker(node => {
    if (node instanceof u.AST_Call && node.expression.name === '_c') collect(node.args[1]);
    if (node instanceof u.AST_ObjectKeyVal && node.key === 'classSelectors') {
      for (const style of node.value.properties) collect(style.value);
    }
  }));
  const calls = new Map();
  for (const [code, group] of groups) {
    if (group.length < 2) continue;
    const name = '$liteMake' + calls.size;
    const params = group[0].args.map((_, i) => 'x' + i);
    wrapper.body.push(u.parse('function ' + name + '(' + params + '){return ' + code + '}').body[0]);
    for (const {object, args} of group) {
      calls.set(object, new u.AST_Call({expression:new u.AST_SymbolRef({name}), args}));
    }
  }
  tree.transform(new u.TreeTransformer(node => calls.get(node)));

  // Pool frequent string literals and dot keys as local constants. Estimate
  // savings for a two-character identifier, including the declaration cost.
  const scores = new Map();
  function key(node) {
    if (node instanceof u.AST_Dot) return node.property;
    if (node instanceof u.AST_String) return node.value;
  }
  tree.walk(new u.TreeWalker(node => {
    const k = key(node);
    if (k === undefined) return;
    const size = Buffer.byteLength(k);
    scores.set(k, (scores.get(k) ?? -size - 6) + size - (node instanceof u.AST_Dot ? 3 : 0));
  }));
  const names = new Map();
  const values = [];
  for (const [k, score] of scores) {
    if (score <= 0) continue;
    const name = '$liteKey' + names.size;
    names.set(k, name);
    values.push(name + '=' + JSON.stringify(k));
  }
  tree.transform(new u.TreeTransformer(function(node, descend) {
    const name = names.get(key(node));
    if (!name) return;
    const ref = new u.AST_SymbolRef({name});
    if (node instanceof u.AST_String) return ref;
    descend(node, this);
    return new u.AST_Sub({expression:node.expression, property:ref});
  }));
  if (values.length) wrapper.body.unshift(u.parse('var ' + values.join(',') + ';').body[0]);
  const result = u.minify(tree, {compress:false, mangle:true, module:false});
  if (result.error) throw result.error;
  return Buffer.from(result.code);
};
