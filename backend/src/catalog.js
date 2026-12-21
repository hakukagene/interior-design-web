module.exports = ({ q, num, str, listingSQL, providerSQL }) => ({
  async listings(req) {
    const { offset = 0, limit = 48, search = '', cat = '', kind = '', loc = '', sort = '' } = req.query;
    const pageSize = num(limit, 'Хэмжээ', 1, 100);
    const start = num(offset, 'Эхлэл');
    const filters = [
      str(search, 'Хайлт', 100, 0),
      String(kind),
      String(loc),
      num(req.query.min || 0, 'Доод үнэ'),
      num(req.query.max || 2000000000, 'Дээд үнэ'),
    ];
    const order = sort === 'low' ? 'l.price,' : sort === 'high' ? 'l.price DESC,' : '';
    const sql = listingSQL.replace(
      'l.*,',
      `l.*,(SELECT listing_id FROM market_banner)=l.id OR EXISTS(SELECT 1 FROM promotions WHERE item=l.id AND kind='banner' AND expires>now()) AS featured,
    EXISTS(SELECT 1 FROM promotions WHERE item=l.id AND kind='featured' AND expires>now()) AS sponsored,`,
    );
    const where = ` WHERE l.active AND NOT l.hidden AND NOT u.disabled
      AND ($1='' OR to_tsvector('simple',l.title||' '||l.description||' '||l.loc) @@ plainto_tsquery('simple',$1)
       OR strpos(lower(l.title||' '||l.description||' '||u.name||' '||l.loc||' '||c.name),lower($1))>0)
      AND ($2='' OR l.kind=$2) AND ($3='' OR l.loc=$3) AND l.price BETWEEN $4 AND $5`;
    const { rows } = await q(
      sql +
        ' JOIN categories c ON c.id=l.cat' +
        where +
        " AND ($6='' OR l.cat::text=$6) ORDER BY " +
        order +
        'featured DESC NULLS LAST,sponsored DESC,l.created_at DESC,l.id LIMIT $7 OFFSET $8',
      [...filters, String(cat), pageSize, start],
    );
    if (req.query.summary !== '1') return rows;
    // Category counts ignore the selected category and include matches beyond this page.
    const [groups, places] = await Promise.all([
      q(
        'SELECT l.cat,count(*)::int AS n FROM listings l JOIN users u ON u.id=l.owner_id JOIN categories c ON c.id=l.cat' +
          where +
          ' GROUP BY l.cat',
        filters,
      ),
      q(
        "SELECT DISTINCT l.loc FROM listings l JOIN users u ON u.id=l.owner_id WHERE l.active AND NOT l.hidden AND NOT u.disabled AND l.loc<>'' ORDER BY l.loc",
      ),
    ]);
    const counts = Object.fromEntries(groups.rows.map((g) => [g.cat, g.n]));
    const total = cat === '' ? groups.rows.reduce((n, g) => n + g.n, 0) : counts[cat] || 0;
    return { rows, total, counts, locations: places.rows.map((p) => p.loc) };
  },
  async providerDirectory() {
    return (
      await q(`WITH directory AS (${providerSQL}), totals AS (
    SELECT owner_id,count(*)::int n,min(price) min_price,array_agg(DISTINCT cat ORDER BY cat) cats,array_agg(DISTINCT loc) locs FROM listings WHERE active AND NOT hidden GROUP BY owner_id)
    SELECT d.id,d.name,d.role,d.verified,d.completed,d.rating,d.review_count,d.minutes,d.bio,d.location,d.experience_years,d.availability,d.premium,d.sponsor,CASE WHEN d.sponsor THEN d.portfolio->0->>'title' END promoted_title,
     t.min_price,ARRAY(SELECT to_char(booked_day,'YYYY-MM-DD') FROM orders WHERE target_id=d.id AND booked_day IS NOT NULL AND status IN ('open','selected')) busy,
     ARRAY(SELECT DISTINCT url FROM jsonb_array_elements(d.portfolio) work
       CROSS JOIN LATERAL jsonb_array_elements_text(coalesce(work->'photos','[]') || jsonb_build_array(work->>'after',work->>'before')) url
       WHERE url<>'' LIMIT 5) gallery,
     (SELECT json_build_object('lat',details->'lat','lng',details->'lng') FROM listings
      WHERE owner_id=d.id AND active AND NOT hidden AND details ? 'lat' ORDER BY created_at DESC LIMIT 1) point,
     ARRAY(SELECT row_to_json(offer) FROM (
       SELECT id,title,price,unit FROM listings
       WHERE owner_id=d.id AND active AND NOT hidden ORDER BY created_at DESC,id LIMIT 3
     ) offer) offers,
     jsonb_build_object('logo',studio->'logo','regions',studio->'regions','dates',studio->'dates') studio,
     jsonb_array_length(portfolio) portfolio_count,coalesce(t.n,0) listing_count,coalesce(t.cats,'{}') categories,
     ARRAY(SELECT DISTINCT v FROM unnest(array_append(t.locs,d.location)) v WHERE v<>'') locations
    FROM directory d LEFT JOIN totals t ON t.owner_id=d.id ORDER BY d.sponsor DESC,d.premium DESC,d.name,d.id`)
    ).rows;
  },
});
