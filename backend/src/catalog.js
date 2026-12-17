module.exports = ({ q, num, str, listingSQL, providerSQL }) => ({
  async listings(req) {
    const { offset = 0, limit = 48, search = '', cat = '', kind = '', loc = '', sort = '' } = req.query;
    const values = [
      num(limit, 'Хэмжээ', 1, 100),
      num(offset, 'Эхлэл'),
      str(search, 'Хайлт', 100, 0),
      String(cat),
      String(kind),
      String(loc),
    ];
    const order = sort === 'low' ? 'l.price,' : sort === 'high' ? 'l.price DESC,' : '';
    const sql = listingSQL.replace(
      'l.*,',
      `l.*,(SELECT listing_id FROM market_banner)=l.id OR EXISTS(SELECT 1 FROM promotions WHERE item=l.id AND kind='banner' AND expires>now()) AS featured,
    EXISTS(SELECT 1 FROM promotions WHERE item=l.id AND kind='featured' AND expires>now()) AS sponsored,`,
    );
    return (
      await q(
        sql +
          ` WHERE l.active AND NOT l.hidden AND NOT u.disabled
   AND ($3='' OR to_tsvector('simple',l.title||' '||l.description||' '||l.loc) @@ plainto_tsquery('simple',$3)
    OR strpos(lower(l.title||' '||l.description||' '||u.name),lower($3))>0)
   AND ($4='' OR l.cat::text=$4) AND ($5='' OR l.kind=$5) AND ($6='' OR l.loc=$6)
   ORDER BY ` +
          order +
          'featured DESC NULLS LAST,sponsored DESC,l.created_at DESC,l.id LIMIT $1 OFFSET $2',
        values,
      )
    ).rows;
  },
  async providerDirectory() {
    return (
      await q(`WITH directory AS (${providerSQL}), totals AS (
    SELECT owner_id,count(*)::int n,array_agg(DISTINCT cat) cats,array_agg(DISTINCT loc) locs FROM listings WHERE active AND NOT hidden GROUP BY owner_id)
    SELECT d.id,d.name,d.role,d.verified,d.completed,d.rating,d.review_count,d.minutes,d.bio,d.location,d.experience_years,d.availability,d.premium,d.sponsor,CASE WHEN d.sponsor THEN d.portfolio->0->>'title' END promoted_title,
     jsonb_build_object('logo',studio->'logo','regions',studio->'regions','dates',studio->'dates') studio,
     jsonb_array_length(portfolio) portfolio_count,coalesce(t.n,0) listing_count,coalesce(t.cats,'{}') categories,
     ARRAY(SELECT DISTINCT v FROM unnest(array_append(t.locs,d.location)) v WHERE v<>'') locations
    FROM directory d LEFT JOIN totals t ON t.owner_id=d.id ORDER BY d.sponsor DESC,d.premium DESC,d.name,d.id`)
    ).rows;
  },
});
