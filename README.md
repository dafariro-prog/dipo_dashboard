# Monitoreo digital · CNP / PAI / DIPO — SHIFT

Dashboard público de **escucha digital** del caso de acusaciones de privatización del
PAI (Programa de Abastecimiento Institucional) tras la inclusión de la empresa **DIPO**
como operador logístico del CNP en Costa Rica.

- **URL fija:** `https://<usuario>.github.io/dipo_dashboard/` (GitHub Pages, sirve `/docs`).
  La URL **no cambia** entre actualizaciones.
- **Branding:** SHIFT LATAM · Porter Novelli (verde `#0E7C5A`).

## Flujo diario (cargar nuevas menciones)

1. Deja el nuevo export de monitoreo (Meltwater `.xlsx`) en la carpeta **`input/`**.
   Puedes usar cualquier nombre; se procesan **todos** los archivos de esa carpeta.
2. Regenera los datos:
   ```
   node scripts/build.mjs
   ```
   El script **acumula** el histórico: deduplica por *ID de documento*, así no se
   pierden menciones de días anteriores aunque cada export sea solo del día.
3. Publica:
   ```
   git add docs/data.json input/
   git commit -m "Datos: <fecha>"
   git push
   ```
   GitHub Pages actualiza el dashboard en ~1 min, en la **misma URL**.

> Si un día **no hay menciones**, simplemente no agregas archivo: el dashboard
> mantiene lo último cargado.

## Estructura

- `input/` — Excels de monitoreo que cargas (fuente de verdad).
- `scripts/build.mjs` — procesa los Excel → `docs/data.json`.
- `docs/index.html` — dashboard estático (lee `data.json`).
- `docs/logo-shift.png` — logo de marca.

## Columnas que usa del Excel

`Fecha`, `Hora`, `URL`, `Palabras claves`, `Tipo de medio`, `Nombre de fuente`,
`Dominio`, `Portada` (titular), `Introducción`, `Nombre de autor`, `Tonalidad`,
`Alcance`, `VPE`, métricas de engagement. Hoja esperada: `Export` (o la primera).
