revoke execute on function public.has_role(uuid, public.app_role) from authenticated;
drop policy "Users can read their own roles" on public.user_roles;
create policy "Users can read their own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));