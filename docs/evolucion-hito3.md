# Evolución del proyecto Dumbo - Hito 3

## Cambios respecto de hitos anteriores

- El backend efectivo cambió de ASP.NET Core/SQL Server a Node.js 22/Express 5/MySQL 8.4. El proyecto `DumboBackend/` conserva código legado y no participa en Docker Compose ni CI/CD.
- Se agregaron roles reales `Admin` y `Cliente`. Las vistas antiguas de `Trabajador`, recuperación de contraseña y restablecimiento de contraseña no se conservan porque el backend no expone esos flujos.
- El despliegue pasó a dos VMs: VM backend para API, principal y monitoreo central; VM frontend para Nginx, réplica MySQL y exportadores.
- Se incorporaron replicación GTID, healthchecks, Prometheus, Grafana, Node Exporter y cAdvisor.

## Stakeholders

- Clientes: navegar, registrarse, comprar y consultar pedidos.
- Administradores: administrar catálogo, categorías, usuarios, pedidos y reportes.
- Equipo docente/evaluadores: comprobar cada REQ en la VM y revisar trazabilidad.
- Compañeros responsables de PR: revisar y aprobar el cambio antes del merge.
- Equipo de plataforma: operar Docker, redes privadas, secretos, backups y monitoreo.

## Riesgos del proyecto

| Riesgo                                       | Probabilidad | Impacto | Mitigación                                             |
| -------------------------------------------- | ------------ | ------- | ------------------------------------------------------ |
| Retrasos por integración frontend/backend    | Media        | Alto    | Contratos tipados, pruebas HTTP y build automático     |
| Cambios de alcance o requerimientos ambiguos | Media        | Medio   | Congelar endpoints y roles del backend para la defensa |
| Bloqueos por coordinación del equipo         | Media        | Medio   | PR pequeños, revisión cruzada y responsable por VM     |
| Documentación o diagramas desalineados       | Alta         | Alto    | Evidencia desde código/Compose y revisión previa       |

## Riesgos de ejecución

| Riesgo                                   | Probabilidad | Impacto | Mitigación                                                          |
| ---------------------------------------- | ------------ | ------- | ------------------------------------------------------------------- |
| Secretos mal configurados                | Media        | Alto    | `.env` fuera de Git y `.env.example` sin valores reales             |
| Conectividad entre VMs o firewall        | Media        | Alto    | Validar IP privada, puertos y `curl` antes de la defensa            |
| Replicación detenida                     | Media        | Alto    | Healthcheck y `SHOW REPLICA STATUS\G` antes de presentar            |
| Fallo de GitHub a VM por SSH             | Media        | Alto    | Clave dedicada, known_hosts y runner self-hosted si hay red cerrada |
| Pérdida de datos al recrear contenedores | Baja         | Crítico | Volúmenes nombrados, nunca `docker compose down -v`                 |
| Métricas sin datos                       | Media        | Medio   | Targets 15 s, túnel SSH y prueba de tráfico antes de mostrar        |

## Incidentes conocidos a documentar

Los incidentes finales deben registrarse con fecha, commit/PR, causa, síntoma y corrección. Entre los incidentes observados o previstos durante la migración están:

- Backend inicialmente planificado como ASP.NET/SQL Server y sustituido por Node.js/MySQL.
- Workflows antiguos desplegaban desde `dev`; se alinearon a la integración mediante PR hacia `main`.
- Docker Compose del frontend mezclaba un despliegue local y una réplica distribuida; se separaron responsabilidades y se documentaron las IP privadas.
- Los nombres antiguos de trabajador/administrador no coinciden con los roles reales.

No se debe afirmar que un incidente fue real sin evidencia de logs, commit, issue o PR.
