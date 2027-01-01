create unique index if not exists subscriptions_transaction_id_key
  on public.subscriptions (transaction_id) where transaction_id is not null;

create or replace function public.complete_mpesa_payment(_tx_id uuid, _receipt text, _desc text)
returns text language plpgsql security definer set search_path to 'public' as $$
declare
  tx public.mpesa_transactions%rowtype;
  prior timestamptz;
  starts timestamptz;
  ends timestamptz;
  receipt text := nullif(btrim(coalesce(_receipt, '')), '');
begin
  select * into tx from public.mpesa_transactions t where t.id = _tx_id for update;
  if not found then return 'not_found'; end if;
  if tx.status = 'success' then
    if receipt is not null and tx.mpesa_receipt_number is null then
      update public.mpesa_transactions set mpesa_receipt_number = receipt where id = tx.id;
    end if;
    return 'already';
  end if;

  select p.premium_expires_at into prior from public.profiles p where p.id = tx.user_id for update;
  starts := greatest(coalesce(prior, now()), now());
  ends := starts + make_interval(days => tx.duration_days);

  insert into public.subscriptions (user_id, transaction_id, amount_ksh, starts_at, expires_at, status)
  values (tx.user_id, tx.id, tx.amount_ksh, starts, ends, 'active');

  update public.profiles set is_premium = true, premium_expires_at = ends where id = tx.user_id;

  update public.mpesa_transactions
    set status = 'success',
        result_desc = coalesce(nullif(btrim(coalesce(_desc, '')), ''), 'Payment confirmed.'),
        mpesa_receipt_number = coalesce(receipt, mpesa_receipt_number),
        verified_at = now()
    where id = tx.id;
  return 'activated';
end;
$$;

revoke all on function public.complete_mpesa_payment(uuid, text, text) from public, anon, authenticated;
grant execute on function public.complete_mpesa_payment(uuid, text, text) to service_role;