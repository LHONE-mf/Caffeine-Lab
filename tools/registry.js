import assert from 'node:assert/strict';

export function verify(rows,sources) {
  const ids = new Set();
  for (const row of rows) {
    const {id,group,market,source,unit,size,mg,lo,hi,names} = row;
    assert.match(id,/^[a-z][a-z0-9-]+$/);
    assert(!ids.has(id));
    ids.add(id);
    assert(['coffee','tea','energy','cola','sport','other'].includes(group));
    const ref = sources[source];
    assert(ref && Object.hasOwn(sources,source));
    assert.match(ref.url,/^https:\/\/[^/]+\/.+/);
    assert.match(ref.checked,/^\d{4}-\d{2}-\d{2}$/);
    assert.equal(new Date(ref.checked).toISOString().slice(0,10),ref.checked);
    assert(['manufacturer','reference'].includes(ref.kind));
    assert(['ml','g','packet','fl oz US'].includes(unit));
    assert(Number.isFinite(size) && size>0 && Number.isFinite(mg) && mg>=0);
    assert(lo===null || (Number.isFinite(lo) && lo>=0 && lo<=mg));
    assert(hi===null || (Number.isFinite(hi) && hi>=mg));
    assert.equal(market,ref.market);
    for (const field of [market,ref.license,ref.reason,row.basis,names.ru,names.en,names.zh]) {
      assert(typeof field==='string' && field.trim());
    }
  }
  assert(ids.size);
}
