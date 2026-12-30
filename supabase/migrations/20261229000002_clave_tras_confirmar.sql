-- Auth conserva la clave del primer registro sin confirmar, que pudo hacer otra persona con el correo del dueño.
-- Al confirmar el correo se borra, y el dueño elige la suya al crear su estudio o al recuperarla.
create function olvidar_clave_sin_confirmar() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.encrypted_password := null;
  return new;
end $$;
revoke execute on function olvidar_clave_sin_confirmar() from public, anon, authenticated;
-- Las cuentas que crea el administrador ya confirmadas no tienen confirmation_token y conservan su clave.
create trigger olvidar_clave_sin_confirmar before update on auth.users for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null and old.confirmation_token <> '')
  execute function olvidar_clave_sin_confirmar();
