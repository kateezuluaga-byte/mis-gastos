# Mis gastos

Aplicación web para registrar gastos escribiendo como en un chat («almuerzo 25.000, uber 12 mil ayer»), con presupuesto por categoría e historial por año. Funciona sin conexión y se puede instalar en el celular.

**Este repositorio no contiene datos personales.** Los movimientos viven en el navegador y, si se activa la sincronización, en un repositorio privado aparte.

## Usarla

- Con datos inventados: agregar `?demo` a la dirección.
- En el celular: abrir la página y elegir «Agregar a pantalla de inicio».

## Sincronizar entre dispositivos

1. Tener un repositorio **privado** para los datos.
2. En GitHub, crear una llave *fine-grained* con acceso solo a ese repositorio y permiso **Contents: Read and write**.
3. En la app: Ajustes, escribir el repositorio y pegar la llave. Repetir en cada dispositivo.

La llave se guarda solo en ese navegador. La app se niega a sincronizar con un repositorio público.

## Desarrollo

Sin dependencias ni compilación. `npm start` la abre en local y `npm test` corre las pruebas.

Fuente: [Manrope](https://github.com/sharanda/manrope) (OFL). Íconos: [Lucide](https://lucide.dev) (ISC).
