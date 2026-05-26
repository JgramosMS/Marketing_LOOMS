# Mkt BI IA v7 — Dashboard Netlify

Interfaz **HTML + JavaScript** (estática) para visualizar los datos que produce el workflow **Mkt_BI_IA_v7** en n8n: KPIs, alertas, acciones y los 4 narradores (Ejecutivo, Manager, Analista, Operaciones).

> **Nota:** Netlify no ejecuta PHP. Este proyecto usa solo archivos estáticos, que es lo que el propio workflow ya prepara para publicar en GitHub/Netlify.

## Estructura esperada (igual que n8n)

```
public/
  data/dashboard_payload.json    ← DashboardPayloadBuilder
  reports/
    reporte_executive.html
    reporte_manager.html
    reporte_analyst.html
    reporte_operations.html      ← DocumentGenerator
  index.html
```

## Despliegue en Netlify

### Opción A — Arrastrar carpeta

1. Comprime la carpeta `public` o el proyecto completo.
2. En [Netlify](https://app.netlify.com) → **Add new site** → **Deploy manually**.
3. **Publish directory:** `public`

### Opción B — GitHub (recomendado con tu workflow)

1. Sube este contenido al repo `Gerion9/Marketing_LOOMS` (rama `main`).
2. En Netlify: **Import from Git** → selecciona el repo.
3. **Build command:** (vacío)  
   **Publish directory:** `public`
4. Cada ejecución de n8n que hace commit actualizará datos y reportes automáticamente.

### Opción C — CLI

```bash
cd "c:\Users\Usuario General\Downloads\Mkt_BI_Netlify"
npx netlify deploy --prod --dir=public
```

## Conectar con n8n

El nodo `PrepareGitHubTree` ya publica:

- `public/data/dashboard_payload.json`
- `public/reports/reporte_{executive|manager|analyst|operations}.html`

Asegúrate de que el workflow termine sin errores en los nodos GitHub (`GH_*`).

## Probar sin ejecutar n8n

1. Abre `public/index.html` con un servidor local (evita `file://` por CORS):

   ```bash
   npx serve public
   ```

2. O usa **Cargar JSON** en el dashboard con la salida de `DashboardPayloadBuilder`.

## Archivo que compartiste

`Mkt_BI_IA_v7 (1).json` es la **definición del workflow n8n**, no los datos del dashboard. Los datos viven en `dashboard_payload.json` después de cada corrida.
