-- Every website already published when Premium launched gets Premium free, as thanks to the first couples. Runs once,
-- at the deploy that launches Premium (npm run deploy applies migrations first), so only sites that exist then are
-- switched on; sites published later start free. Their ShaadiTemplate footer stays (content.credit = true, as if the
-- couple had unticked "Hide the ShaadiTemplate footer"); they can tick it to hide the footer themselves.
UPDATE sites SET premium = 1, data = json_set(data, '$.content.credit', json('true')) WHERE json_valid(data);
