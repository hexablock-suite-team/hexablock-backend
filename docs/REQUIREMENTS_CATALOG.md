# Catálogo de Requisitos Clasificados (FR, NFR, C)

> Nota de alcance backend ([ADR-0005](adr/0005-5-zone-modular-hexagonal-architecture.md), [ADR-0006](adr/0006-postgresql-16-only-and-typeorm-migrations.md), [ADR-0007](adr/0007-progress-leaderboard-levels-contracts-and-concurrency.md)): este repositorio (`hexablock-backend`) implementa exclusivamente los requisitos de servidor REST API sobre **NestJS + PostgreSQL 16** para las tres variantes activas (`hexa_lines`, `hexa_fit`, `hexa_merge`). El almacenamiento local offline del dispositivo pertenece exclusivamente al cliente Flutter (`hexablock-game`). La variante `hexa_sort` está fuera de alcance.

## Requerimientos Funcionales

**Cliente (`hexablock-game`)**

| ID | Descripción |
| :---: | ----- |
| RF-001 | Pantalla de iniciar sesión, crear cuenta o jugar como invitado |
| RF-002 | Pantalla de crear cuenta |
| RF-003 | Pantalla de inicio de sesión |
| RF-004 | Pantalla de inicio con nombre, ajustes. |
| RF-005 | Selección de niveles (Fit) con indicador de progreso y niveles bloqueados. |
| RF-006 | Pantalla de victoria (puntaje, siguiente nivel o nueva partida) y de derrota (reintentar). |
| RF-007 | Persistencia local del progreso por variante en el cliente móvil: niveles, estrellas y puntajes. |
| RF-008 | Efectos de sonido y música de fondo, con opción de silenciar. |
| RF-009 | Al menos dos idiomas: español e inglés. |

**Backend (`hexablock-backend`)**

| ID | Descripción | Criterio de aceptación |
| :---: | ----- | ----- |
| RF-010 | Registro e inicio de sesión con JWT (`24h` por defecto via `JWT_EXPIRES_IN`). | Contraseñas con hash `bcryptjs`, unicidad insensible a mayúsculas en correo y usuario (`409 DUPLICATE_ACCOUNT`), error uniforme `401 INVALID_CREDENTIALS`. |
| RF-011 | Sincronización monotónica de progreso con `gameId` obligatorio (una entrada por usuario y variante). | Fusión monotónica (`BR-G3`), serialización transaccional `SELECT ... FOR UPDATE` en PostgreSQL 16 y instantáneas en estado cero al hidratar. |
| RF-012 | Leaderboard por `gameId` y, en variantes por niveles, por nivel (`levelNumber`). | Derivado estrictamente del progreso sincronizado (`score > 0`, `BR-G4`) con desempate determinista `score DESC, achievedAt ASC, userId ASC` y proyección `currentPlayer`. |
| RF-013 | Obtener, publicar y actualizar niveles de `hexa_fit` desde el servidor con esquema canónico `{ gameId, levelNumber, difficulty, version, config }`. | Validación geométrica exacta (`sum(piece.cells.length) === figure.cells.length`), `>= 15` niveles válidos sembrados y soporte `ETag` (`304 Not Modified`). |
| RF-014 | Documentación Swagger/OpenAPI en `/api/docs`. | Esquemas de DTO, autenticación Bearer JWT y respuestas de error documentados. |
| RF-015 | Errores HTTP y respuestas consistentes. | Envoltorio uniforme `{ statusCode, code, message, details?, timestamp, path }` con catálogo cerrado de códigos `SCREAMING_SNAKE_CASE` sin filtrar trazas ni detalles internos de PostgreSQL. |

### Generales (Motor y ciclo de vida — Cliente)

| ID | Descripción |
| :---: | ----- |
| RF-016 | La aplicación debe proveer una pantalla inicial con selector para inicializar cualquiera de las variantes activas (Hexa Lines, Hexa Fit, Hexa Merge) utilizando un único orquestador |
| RF-017 | El motor debe ejecutar la secuencia de turno de forma agnóstica a la variante: recibir movimiento, validar según IGameRules, aplicar cambio de estado, ejecutar resolución, acumular puntaje y evaluar condiciones de fin de partida. |
| RF-018 | El motor debe modelar la topología del tablero (`HexBoard<TCell>`) mediante coordenadas axiales `(q, r)`, calculando de forma pura la vecindad en 6 direcciones, recorridos por ejes y rotación sin acoplamiento a componentes visuales |
| RF-019 | La generación aleatoria debe ser **inyectable y reproducible** (semilla) para poder probar el juego de forma determinista. |
| RF-020 | Colocación de las piezas libre sin gravedad. En HexaMerge el deslizamiento de las piezas |
| RF-021 | Poder salir y que se guarde el progreso |

### Variante A — Hexa Lines (partida sin fin)

| ID | Descripción |
| :---: | ----- |
| RF-022 | Operar sobre un tablero hexagonal regular de radio 4 (61 celdas) en modo de partida continua con registro de puntuación máxima. |
| RF-023 | Generar y desplegar una bandeja con 3 piezas compuestas por agrupaciones de hexágonos para colocar en el tablero |
| RF-024 | Detectar y eliminar automáticamente líneas completas de celdas ocupadas en cualquiera de los 3 ejes hexagonales tras la colocación de una pieza. |
| RF-025 | Calcular el puntaje sumando los hexágonos colocados y aplicando bonificaciones por eliminación simultánea de múltiples líneas o rachas consecutivas. |
| RF-026 | Declarar el fin de partida cuando ninguna de las piezas disponibles en la bandeja pueda ser ubicada en las casillas libres del tablero. |
| RF-027 | Al utilizar todas las piezas se genere una nueva bandeja aleatoria. |

### Variante B — Hexa Fit (encaje exacto)

| ID | Descripción |
| :---: | ----- |
| RF-028 | Presentar un menú de selección de al menos 15 niveles progresivos con tableros de figuras delimitadas cargados desde archivos de configuración JSON. |
| RF-029 | El motor debe encargarse de construir a partir de los archivos el tablero y las piezas del nivel seleccionado |
| RF-030 | Permitir al jugador colocar piezas en el tablero, retirarlas hacia la bandeja y rotarlas en ángulos de 60°. |
| RF-031 | Registrar cada acción en una pila de comandos (Command) para permitir revertir y rehacer movimientos de forma ilimitada dentro del nivel. |
| RF-032 | Evaluar la condición de victoria únicamente cuando todas las casillas del tablero delimitado estén cubiertas exactamente sin huecos ni piezas sobrantes. |
| RF-033 | Asignar de 1 a 3 estrellas al completar el nivel evaluando métricas como el tiempo transcurrido y el número de movimientos requeridos. |
| RF-034 | Permitir al jugador poner el nivel en pausa (por el tiempo) |

### Variante C — Hexa Sort [DEPRECATED — FUERA DE ALCANCE]

| ID | Descripción |
| :---: | ----- |
| RF-035–RF-042 | Variante descartada del alcance del proyecto; no implementar modelos, seeds, endpoints ni pruebas de `hexa_sort`. |

### Variante D — Hexa Merge (fusión numérica en 6 direcciones)

| ID | Descripción |
| :---: | ----- |
| RF-043 | Operar sobre un tablero hexagonal regular de radio 2 en modo de partida continua con registro de puntuación máxima. |
| RF-044 | Generar piezas aleatorias (potencias de 2) y posiciones para iniciar la partida |
| RF-045 | Permitir deslizar todas las fichas numéricas (potencias de 2) simultáneamente en cualquiera de las 6 direcciones axiales hasta alcanzar el borde o chocar con otra ficha. |
| RF-046 | Fusionar en una sola ficha de valor doble ($2x$) dos fichas de igual valor ($x$) que colisionen durante el desplazamiento en la misma dirección. |
| RF-047 | Generar automáticamente una nueva ficha con valor 2 o 4 en una casilla vacía aleatoria tras cada movimiento válido que modifique el estado del tablero. |
| RF-048 | Permitir revertir únicamente el último movimiento ejecutado para restaurar el estado anterior del tablero. |
| RF-049 | Declarar victoria al generar la ficha objetivo (ej. 2048) y derrota cuando no existan movimientos posibles que alteren el tablero. |

## Requerimientos No Funcionales

| ID | Cualidad | Requisito | Verificación |
| ----- | ----- | ----- | ----- |
| RNF-01 | Extensibilidad | Agregar una nueva variante solo exige clases/descriptores o configuración nuevos, sin tocar casos de uso genéricos, controladores ni tablas | `docs/EXTENSIBILITY.md` y prueba oral en la defensa |
| RNF-02 | Mantenibilidad | Arquitectura Hexagonal Modular de 5 zonas con dependencias apuntando exclusivamente hacia `core/domain` | Diagrama de capas y `python tool/check_architecture.py` en CI |
| RNF-03 | Mantenibilidad | SOLID aplicado, con un ejemplo concreto por principio en el README | Revisión del README |
| RNF-04 | Testabilidad | Lógica de dominio pura probada sin dependencias de infraestructura ni mocks | Suite `test/domain/` |
| RNF-05 | Testabilidad | Pruebas con patrón AAA (`// Given`, `// When`, `// Then`) y nombres `should_<expected_result>_when_<condition>`, arquitectura de 3 niveles (`*TestingApi` + `*Mother` + fakes in-memory) | Suite `test/application/` |
| RNF-06 | Testabilidad | Pruebas de integración extremo a extremo (endpoints HTTP con filtro por `gameId`, migraciones y concurrencia) contra PostgreSQL 16 real | Suite `test/integration/` |
| RNF-07 | Interoperabilidad | Pruebas de contrato cliente-backend mediante fixtures JSON/OpenAPI compartidos | Suite `test/contracts/` en CI |
| RNF-08 | Observabilidad | Aspectos transversales (manejo de errores, logging con redacción de secretos, métricas y auditoría) implementados con decoradores sobre `IUseCase` sin librerías AOP | Documentado en README y verificado en `test/application/` |
| RNF-09 | Seguridad | JWT stateless, sin credenciales ni claves en el repositorio ni en los prompts de IA | Revisión del repositorio |
| RNF-10 | Seguridad | Contraseñas con hash `bcryptjs`, rate limiting y validación estricta de DTOs en la API | Pruebas de integración |
| RNF-11 | Instalabilidad | Ejecutable móvil funcional en el repositorio cliente publicado como Release | Release en GitHub |
| RNF-12 | Deployability | Pruebas automáticas en cada pull request con GitHub Actions y contenedor `postgres:16-alpine` | Pipeline CI en verde |
| RNF-14 | Rendimiento | Respuestas rápidas e índices compuestos en PostgreSQL 16 para leaderboards y sincronización | Pruebas de integración |
| RNF-15 | Disponibilidad offline | Juego offline en cliente móvil con sincronización monotónica posterior contra el backend | `UC-016` y pruebas de sincronización |
| RNF-16 | Localización | Catálogo cerrado de códigos de error `SCREAMING_SNAKE_CASE` para localización ES/EN en cliente | `DomainExceptionFilter` y contratos |
| RNF-17 | Documentación | README en inglés, ADRs inmutables (`docs/adr/`), diagramas con imagen y fuente editable, `AI_USAGE.md` | Lista de entregables |
| RNF-18 | Trazabilidad | Commits frecuentes con Conventional Commits validados por `commitlint` | Historial de Git |

## Restricciones

| ID | Descripción |
| :---: | ----- |
| C-001 | Flutter con Dart 3.3+ para el repositorio cliente (`hexablock-game`). |
| C-002 | NestJS con **PostgreSQL 16** en el repositorio backend (`hexablock-backend` en Docker local, CI y producción según `ADR-0006`) y almacenamiento local embebido exclusivamente en el repositorio cliente móvil. |
| C-003 | Arquitectura Hexagonal / Clean Architecture y TypeScript estricto con genéricos acotados. |
| C-004 | Trabajo en equipo, con aportes de todos los integrantes. |
| C-005 | Uso de IA permitido solo con documentación en `AI_USAGE.md`; todo el código debe poder explicarse en la defensa. |
| C-006 | Fecha de entrega: lunes 14 de diciembre de 2026. |