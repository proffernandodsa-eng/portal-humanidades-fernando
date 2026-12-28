-- Só e-mails já incluídos na equipe podem ter conta; qualquer outro cadastro é recusado.
create function portal_priv.so_equipe() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.portal_admins where email = lower(new.email)) then
    raise exception 'Cadastro permitido apenas por convite.';
  end if;
  return new;
end $$;
revoke all on function portal_priv.so_equipe() from public;
grant usage on schema portal_priv to supabase_auth_admin;
grant execute on function portal_priv.so_equipe() to supabase_auth_admin;
create trigger so_equipe before insert on auth.users for each row execute function portal_priv.so_equipe();
