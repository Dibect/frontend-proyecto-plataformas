# Dumbo Frontend

Aplicación Angular 21 desplegada como imagen multi-stage (Node.js para compilar y Nginx para servir). El navegador siempre consume la API mediante rutas relativas `/api`; Nginx reenvía esas peticiones al backend configurado en runtime. No se necesitan variables `VITE_*` ni `REACT_APP_*` porque este proyecto no usa Vite ni Create React App.

## Arquitectura

- `src/app`: páginas y componentes Angular con rutas lazy-loaded.
- `src/app/core/api.models.ts` y `api.service.ts`: DTOs y cliente HTTP del backend.
- `src/app/core/auth`: sesión, autorización por rol e interceptor Bearer.
- `Dockerfile` y `nginx.conf`: build de producción, fallback SPA y proxy inverso de API.
- `.github/workflows/ci-cd.yml`: validación en PR y publicación/despliegue al integrar a `main`.

Los diagramas de mockups y las fichas REQ de los Hitos 1 y 2 no están en este repositorio (solo está el modelo ER). Por eso, la correspondencia visual y la cobertura completa de cada REQ deben cotejarse con esos artefactos durante la defensa.

## Desarrollo local

El servidor Angular reenvía `/api` a `http://localhost:5197` mediante `proxy.conf.json`. Inicia primero la API real `DumboBackendPP` y luego:

```bash
npm ci
npm start
```

La aplicación queda en `http://localhost:4200`. Ejecuta pruebas y build con:

```bash
npm test -- --watch=false
npm run build
```

## Docker Compose

La imagen contiene Angular compilado y Nginx; el backend sigue siendo un servicio separado. Nginx conserva `/api` al reenviar solicitudes, por lo que frontend y backend pueden estar en hosts distintos sin configurar CORS en el navegador.

Variables disponibles:

| Variable                          | Valor por defecto                     | Uso                                                                             |
| --------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------- |
| `APP_PORT`                        | `4200`                                | Puerto publicado en el host                                                     |
| `API_PROXY_TARGET`                | `http://dumbo_api:8080`               | Origen del backend, sin sufijo `/api`                                           |
| `DOCKER_NETWORK`                  | `dumbo_network`                       | Red Docker externa compartida si la API corre en otro contenedor del mismo host |
| `DOCKERHUB_IMAGE`                 | `frontend-proyecto-plataformas:local` | Nombre de imagen para Compose                                                   |
| `MYSQL_ROOT_PASSWORD`             | Placeholder de `.env.example`         | Contraseña raíz de la réplica en la VM frontend                                 |
| `MYSQL_REPLICATION_USER/PASSWORD` | `dumbo_repl` / secreto                | Credenciales del canal GTID entre principal y réplica                           |
| `MYSQL_EXPORTER_PASSWORD`         | Secreto                               | Usuario usado solo por `mysqld-exporter`                                        |

Para usar el backend como contenedor en el mismo host, crea o reutiliza la red compartida antes de iniciar el frontend:

```bash
docker network create dumbo_network
docker compose up -d --build
```

Para una API en otra VM, establece `API_PROXY_TARGET` a una URL alcanzable desde la VM frontend, por ejemplo `http://10.0.0.20:5000`, y configura `DOCKERHUB_IMAGE` si vas a descargar una imagen publicada. No uses `localhost` como destino desde Nginx: dentro del contenedor apunta al propio contenedor frontend.

Nginx aplica `try_files ... /index.html` para que rutas Angular como `/admin/gestion` funcionen al recargar directamente. El contenedor publica un healthcheck HTTP en `/` y tiene la etiqueta `com.dumbo.monitoring=cadvisor`.

## CI/CD en GitHub Actions

`.github/workflows/ci-cd.yml` ejecuta pruebas, build Angular y build Docker en cada Pull Request dirigido a `main`; no publica ni despliega desde un PR. Cuando el PR aprobado se integra (merge) en `main`, publica la imagen en Docker Hub con tags `latest` y `sha-<commit>` y despliega ese tag de commit en la VM frontend vía SSH. Requiere que el repositorio tenga protección de rama para exigir aprobación y el job `validate` antes del merge. Una aprobación sin merge no despliega.

Configura en `Settings → Secrets and variables → Actions`:

| Tipo     | Nombre               | Valor                                                               |
| -------- | -------------------- | ------------------------------------------------------------------- |
| Variable | `DOCKERHUB_IMAGE`    | Imagen completa en minúsculas, por ejemplo `usuario/dumbo-frontend` |
| Secret   | `DOCKERHUB_USERNAME` | Usuario Docker Hub                                                  |
| Secret   | `DOCKERHUB_TOKEN`    | Token Docker Hub con permisos de lectura/escritura                  |
| Secret   | `VM_HOST`            | IP o DNS de la VM frontend accesible desde GitHub Actions           |
| Secret   | `VM_USER`            | Usuario SSH con permiso para ejecutar Docker                        |
| Secret   | `VM_SSH_KEY`         | Clave privada SSH dedicada al deploy                                |
| Secret   | `VM_PORT`            | Opcional; `22` por defecto                                          |
| Variable | `VM_SSH_FINGERPRINT` | Opcional; fingerprint SHA256 del host SSH para validar su identidad |
| Variable | `APP_PORT`           | Opcional; `80` por defecto                                          |
| Variable | `API_PROXY_TARGET`   | Opcional; por defecto `http://dumbo_api:8080`                       |
| Variable | `DOCKER_NETWORK`     | Opcional; por defecto `dumbo_network`                               |

La VM debe tener Docker y aceptar conexiones SSH desde runners GitHub-hosted. El workflow crea la red si no existe, reemplaza solo el contenedor `dumbo_frontend` y espera su healthcheck. No reinicia ni modifica el backend o la base de datos. Para una VM detrás de VPN/firewall, configura un self-hosted runner y cambia el job `deploy` a ese runner.

## Preparación de monitoreo

El contenedor incluye healthcheck y una etiqueta útil para filtrar métricas, pero el despliegue no instala ni modifica Prometheus, Grafana, Node Exporter o cAdvisor. Para observarlo, la infraestructura de monitoreo debe ejecutar Node Exporter en la VM y cAdvisor con acceso al Docker Engine/socket; Prometheus debe tener como targets las métricas de Node Exporter y cAdvisor. En Grafana filtra las métricas de contenedor por `name="dumbo_frontend"` (el nombre/label puede variar según la versión de cAdvisor). La disponibilidad de `/` se puede consultar directamente en Docker con `docker inspect dumbo_frontend --format '{{.State.Health.Status}}'`.

## Checklist de defensa Hito 3

1. **Demo CI/CD:** en `src/app/home/home.html`, cambia el texto del titular `Tu súper, más cerca.` por otro texto visible; commit a una rama, abre PR a `main`, espera el job `validate` y la aprobación del compañero, y luego integra el PR. El workflow publica la imagen y despliega al completar el merge. La aprobación por sí sola no inicia el despliegue.
2. **Flujos contra backend:** abre la URL de la VM, confirma catálogo y categorías; inicia sesión con una cuenta real `Admin` y comprueba alta/edición/baja de producto, categorías, cambio de estado de pedido, gestión de usuarios y reportes. Con una cuenta `Cliente`, comprueba registro/inicio de sesión, carrito, checkout y pedidos. Verifica los mensajes de carga/éxito/error y confirma altas con el equipo en la base de datos réplica. Si falla, revisa `API_PROXY_TARGET`, logs de Nginx y backend y la pestaña Network del navegador.
3. **Grafana:** abre el dashboard configurado para Node Exporter y cAdvisor, selecciona el host frontend y filtra CPU, memoria, red y estado del contenedor `dumbo_frontend`. Como verificación complementaria en la VM: `docker ps`, `docker inspect dumbo_frontend` y `docker logs dumbo_frontend`. Esta visualización requiere que el stack de monitoreo tenga configurados previamente los scrape targets y dashboards.

## Contrato de API

Los tipos y métodos del frontend siguen el backend real `DumboBackendPP`: autenticación con `email/password`, roles `Admin` y `Cliente`, token Bearer, productos/categorías, carrito, pedidos, usuarios y reportes. No se implementan recuperación de contraseña ni cuentas de trabajador porque el backend no ofrece esos endpoints o roles.
