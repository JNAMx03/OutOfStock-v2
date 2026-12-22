# db/

Base de datos local del celular (IndexedDB): esquema, lectura local y la cola de salida (*outbox*).
Toda escritura (venta, compra, abono, cierre de caja) se guarda aquí primero, con un UUID creado en el celular.
Ver `docs/ARQUITECTURA.md`. Se llena en la Fase 3.
