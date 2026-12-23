module.exports = ({ q, num, str, listingSQL, providerSQL, visibleListing="" }) => ({
  async listings(req) {
    const { offset = 0, limit = 48, search = '', cat = '', kind = '', loc = '', sort = '' } = req.query;
    const pageSize = num(limit, 'Хэмжээ', 1, 100);
    const start = num(offset, 'Эхлэл');
    const { min = '', max = '' } = req.query;
    const lower = min === '' ? 0 : num(min, 'Доод үнэ');
    const upper = max === '' ? null : num(max, 'Дээд үнэ', lower);
    const ids=req.query.ids?.split(',').slice(0,100).filter(x=>/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(x))??null;
    const filters = [str(search, 'Хайлт', 100, 0).split(/\s+/).filter(Boolean), String(kind), String(loc), lower, upper, ids, req.query.sale==='1'];

    const order = sort === 'low' ? 'l.price,' : sort === 'high' ? 'l.price DESC,' : '';
    const sql = listingSQL.replace(
      'l.*,',
      `l.*,(SELECT listing_id FROM market_banner)=l.id OR EXISTS(SELECT 1 FROM promotions WHERE item=l.id AND kind='banner' AND expires>now()) AS featured,
    EXISTS(SELECT 1 FROM promotions WHERE item=l.id AND kind='featured' AND expires>now()) AS sponsored,`,
    );
    const where = ` WHERE l.active AND NOT l.hidden AND NOT u.disabled${visibleListing}
      AND NOT EXISTS (SELECT 1 FROM unnest($1::text[]) AS words(term)
        WHERE strpos(lower(concat_ws(' ',l.title,u.name,l.description,c.name,l.loc)),lower(term))=0)
      AND ($6::uuid[] IS NULL OR l.id=ANY($6::uuid[]))
      AND (NOT $7::boolean OR l.details ? 'original')
      AND ($2='' OR l.kind=$2) AND ($3='' OR l.loc=$3)
      AND l.price >= $4 AND ($5::bigint IS NULL OR l.price <= $5)`;
    if(req.query.points==='1'){
      return (await q(`SELECT l.id,l.title,l.loc,l.price,jsonb_build_object('lat',l.details->'lat','lng',l.details->'lng','sampleKey',l.details->'sampleKey') details
        FROM listings l JOIN users u ON u.id=l.owner_id JOIN categories c ON c.id=l.cat `+where+
        " AND ($8='' OR l.cat::text=$8) AND (l.details ? 'lat' OR l.details ? 'sampleKey') ORDER BY l.created_at DESC,l.id", [...filters,String(cat)])).rows;
    }
    const { rows } = await q(
      sql +
        ' JOIN categories c ON c.id=l.cat' +
        where +
        " AND ($8='' OR l.cat::text=$8) ORDER BY " +
        order +
        'featured DESC NULLS LAST,sponsored DESC,l.created_at DESC,l.id LIMIT $9 OFFSET $10',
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
        "SELECT DISTINCT l.loc FROM listings l JOIN users u ON u.id=l.owner_id WHERE l.active AND NOT l.hidden AND NOT u.disabled"+visibleListing+" AND l.loc<>'' ORDER BY l.loc",
      ),
    ]);
    const counts = Object.fromEntries(groups.rows.map((g) => [g.cat, g.n]));
    const total = cat === '' ? groups.rows.reduce((n, g) => n + g.n, 0) : counts[cat] || 0;
    return { rows, total, counts, locations: places.rows.map((p) => p.loc) };
  },
  async providerDirectory() {
    return (
      await q(`WITH directory AS (${providerSQL}), totals AS (
    SELECT owner_id,count(*)::int n,array_agg(DISTINCT cat ORDER BY cat) cats,array_agg(DISTINCT loc) locs FROM listings WHERE active AND NOT hidden GROUP BY owner_id)
    SELECT d.id,d.demo,d.name,d.role,d.verified,d.completed,d.rating,d.review_count,d.minutes,d.bio,d.location,d.experience_years,d.availability,d.premium,d.sponsor,CASE WHEN d.sponsor THEN d.portfolio->0->>'title' END promoted_title,
     ARRAY(SELECT row_to_json(offer) FROM (
       SELECT id,title,price,unit,details ? 'sampleKey' AS sample FROM listings
       WHERE owner_id=d.id AND active AND NOT hidden ORDER BY created_at DESC,id LIMIT 3
     ) offer) offers,
     jsonb_build_object('logo',studio->'logo','regions',studio->'regions','dates',studio->'dates') studio,
     jsonb_array_length(portfolio) portfolio_count,coalesce(t.n,0) listing_count,coalesce(t.cats,'{}') categories,
     ARRAY(SELECT DISTINCT v FROM unnest(array_append(t.locs,d.location)) v WHERE v<>'') locations
    FROM directory d LEFT JOIN totals t ON t.owner_id=d.id ORDER BY d.sponsor DESC,d.premium DESC,d.name,d.id`)
    ).rows;
  },
});
