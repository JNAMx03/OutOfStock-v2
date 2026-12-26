# sync/

Sincronización con el servidor: envía la cola de salida (upsert idempotente por UUID) y descarga los cambios desde la última sincronización. También el estado de conexión.
Ver `docs/ARQUITECTURA.md`. Por ahora pasan por aquí las ventas, los abonos y los fiados; lo demás necesita internet.
