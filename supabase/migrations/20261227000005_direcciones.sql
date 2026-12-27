-- Reserva las direcciones nuevas del sitio para que ningún estudio las tape.
alter table estudios add constraint estudios_slug_reservado
  check (slug not in ('eliminar-cuenta', 'capturas', 'fotos'));
