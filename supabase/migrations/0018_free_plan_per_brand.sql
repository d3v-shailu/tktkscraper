-- 0018: free plan = 3 brands, 10 TikTok profiles per brand.
-- max_profiles is now enforced per brand (per account), not per organization.
-- Pro/Business raised so paid plans stay clearly above free.
update public.plans set max_accounts = 3,  max_profiles = 10 where id = 'free';
update public.plans set max_accounts = 10, max_profiles = 25 where id = 'pro';
update public.plans set max_accounts = 50, max_profiles = 50 where id = 'business';
