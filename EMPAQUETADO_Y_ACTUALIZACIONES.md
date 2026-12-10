# Empaquetado Productivo y Sistema de Actualizaciones — Cimenta POS

Esta guía describe cómo generar el instalador productivo para instalar **Cimenta** en cualquier computadora con Windows (64 bits) sin necesidad de instalar Node.js, XAMPP ni herramientas de desarrollo, y cómo distribuir futuras actualizaciones conservando intacta la base de datos del negocio.

---

## 1. Generar el Instalador Productivo (`Cimenta-Setup.exe`)

Ejecuta en la carpeta del proyecto:

```powershell
$env:Path = "C:\Program Files\nodejs;" + $env:Path
npm run dist:win
```

Este comando ejecuta automáticamente:
1. `scripts/generate-icon.mjs` — Genera el icono multi-resolución oficial (`build/icon.ico` y `build/icon.png`).
2. `prisma generate && next build` — Compila la aplicación Next.js en modo **standalone**.
3. `scripts/prepare-standalone.mjs` — Prepara `.next/standalone` con estáticos, motor Prisma SQLite, binarios de `@ngrok/ngrok`, `.env` productivo limpio (sin rutas de desarrollo) y genera la plantilla inicial limpia `prisma/template/cimenta-seed.db` (conservando el catálogo de productos y sin notas/ventas de prueba).
4. `electron-builder --win --x64 --publish never` — Empaqueta todo en la carpeta `dist/`:
   - `dist/Cimenta-Setup.exe` — **Instalador listo para copiar a otra PC (USB, red o nube) e instalar en modo productivo.**
   - `dist/Cimenta-Setup.exe.blockmap` — Mapa diferencial para actualizaciones rápidas (solo descarga los cambios).
   - `dist/latest.yml` — Manifiesto de versión leído por `electron-updater`.

---

## 2. Qué ocurre al instalar en la otra PC en Modo Productivo

- No requiere Node.js, Git, XAMPP ni Prisma instalados en la PC destino.
- Crea accesos directos en el **Escritorio** y **Menú Inicio** con el icono oficial de **Cimenta**.
- La primera vez que abre la aplicación en la PC productiva:
  - Crea automáticamente la carpeta persistente en `%AppData%\Cimenta\`:
    - `%AppData%\Cimenta\data\cimenta.db` (base de datos SQLite productiva).
    - `%AppData%\Cimenta\data\config-empresa.json`, `marcas-inventario.json`, `unidades-productos.json`.
    - `%AppData%\Cimenta\uploads\` (evidencias fotográficas, logos de marcas y comprobantes SPEI).
  - La ventana **no** está atada a la carpeta de instalación (`Program Files`), por lo que reinstalar o actualizar nunca borra ni sobrescribe datos (`deleteAppDataOnUninstall: false`).

---

## 3. Cómo Publicar y Recibir Actualizaciones (`electron-updater`)

### Paso 1: Subir el número de versión
Antes de compilar una nueva versión (ej. de `1.0.0` a `1.0.1` o `1.1.0`):

```powershell
npm run version:bump -- 1.0.1
```

Esto sincroniza automáticamente `package.json` y `src/config/app.config.ts`.

### Paso 2: Generar o publicar la nueva versión

Tienes **dos opciones** configuradas y listas para recibir actualizaciones en la PC productiva:

1. **Opción A — Servidor Propio / Hosting / Red Local HTTP(S):**
   - Ejecuta `npm run dist:win`.
   - Sube a una carpeta pública en tu servidor (o carpeta compartida HTTP) los 3 archivos generados en `dist/`:
     - `latest.yml`
     - `Cimenta-Setup.exe`
     - `Cimenta-Setup.exe.blockmap`
   - En la PC productiva, abre **Configuración → 4. Actualizaciones del Sistema**, pega la URL de esa carpeta (ej. `https://tu-dominio.com/cimenta-updates/`) y presiona **Buscar Actualizaciones Ahora**.

2. **Opción B — GitHub Releases (`ja-digital-software/cimenta-pos`):**
   - Configura `GH_TOKEN` en tu entorno y ejecuta:
     ```powershell
     npm run dist:win:publish
     ```
   - Al iniciar Cimenta (o al hacer clic en **Buscar Actualizaciones Ahora**), la app consulta automáticamente el release, descarga el parche, muestra la barra de progreso y solicita reiniciar para aplicar la actualización.

### Protección Automática de Datos al Actualizar
- Al arrancar la nueva versión, `electron/db-init.js` detecta `cimenta.db` existente, crea un respaldo preventivo (`cimenta.backup.db`) y ejecuta `electron/db-migrate.js` usando `@prisma/client` empaquetado para asegurar que cualquier tabla o columna nueva exista sin perder ningún cliente, producto, nota ni fotografía.
