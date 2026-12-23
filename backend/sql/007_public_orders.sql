CREATE VIEW live_orders AS
 SELECT o.* FROM orders o JOIN users buyer ON buyer.id=o.owner_id
 WHERE NOT buyer.is_demo AND buyer.email NOT LIKE '%@demo.invalid';
