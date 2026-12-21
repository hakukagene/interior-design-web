// The same deadline can be processed by multiple API workers without duplicate notices.
module.exports = (q) =>
  q(`WITH due AS (
 SELECT id,owner_id,deadline FROM orders WHERE type='tender' AND status='open'
 AND deadline>now() AND deadline<=now()+interval '24 hours'
), recipients AS (
 SELECT owner_id uid,id,deadline FROM due UNION
 SELECT q.provider_id,d.id,d.deadline FROM due d JOIN quotes q ON q.order_id=d.id UNION
 SELECT w.uid,d.id,d.deadline FROM due d JOIN watches w ON w.job=d.id
), fresh AS (
 INSERT INTO closing_reminders SELECT * FROM recipients ON CONFLICT DO NOTHING RETURNING uid,job
) INSERT INTO notices(uid,body,href)
 SELECT uid,'Тендер хаагдахад 24 цагаас бага хугацаа үлдлээ.','/tenders/'||job FROM fresh`);
