### UC-019: Publicar, actualizar y consultar definiciones de nivel
[← Índice de casos de uso](./README.md) · [Principios y convenciones](./00-principles-and-conventions.md)
*   **ID:** UC-019
*   **Title:** Publicar, actualizar y consultar definiciones de nivel
*   **Actor(s):** Administrador (publicación/edición), Jugador / Cliente móvil (consulta)
*   **Goal:** Crear o actualizar definiciones de niveles de `hexa_fit` en el servidor y permitir a los clientes consultarlas/descargarlas para sincronizarlas en su base de datos local sin actualizar la app.
*   **Status:** Reviewed
*   **Linked Requirements:** RF-013, RF-014, RF-015, RF-028, RF-029, RNF-09, RNF-10.
*   **Endpoints HTTP:**
    - `POST /levels`: Creación de nivel (Protegido `role: ADMIN`)
    - `PUT /levels/:id`: Actualización de nivel (Protegido `role: ADMIN`)
    - `GET /levels?gameId=hexa_fit`: Consulta del catálogo de niveles (Público / Autenticado `role: PLAYER`)

---

#### Preconditions:
* Para publicar/actualizar (`POST`/`PUT`): El administrador cuenta con una sesión autenticada válida con rol `ADMIN` (UC-013).
* Para consultar (`GET`): Conexión al backend y parámetro obligatorio `gameId=hexa_fit`.

---

#### Flujo 1: Publicación o Actualización de Nivel (Admin — POST /levels / PUT /levels/:id)
**Trigger:** El administrador envía una solicitud de creación o actualización a la API.

**Main Success Scenario:**
1. El administrador envía el payload con cabecera genérica (`gameId: "hexa_fit"`, `levelNumber`, `difficulty`, `version`) y la sección específica (`config` con `figure` y `pieces`).
2. El sistema verifica el token JWT y los permisos de rol `ADMIN`.
3. El sistema valida el esquema de datos y las reglas estructurales matemáticas de `hexa_fit`:
   - La figura objetivo no está vacía y sus coordenadas axiales `(q, r)` son válidas.
   - La suma del área de todas las piezas coincide exactamente con el área total de la figura objetivo (`sum(piece.areas) == figure.area`).
4. El sistema persiste el nivel en PostgreSQL y retorna HTTP 201 Created (o 200 OK en PUT) con la entidad del nivel.
5. El nivel queda inmediatamente disponible para descarga.

**Alternate Flows:**
* Ninguna.

**Exception Flows:**
* **E1 (Paso 2 — Sin autenticación o rol insuficiente):** Token ausente/expirado retorna HTTP 401. Usuario con rol `PLAYER` retorna HTTP 403 Forbidden.
* **E2 (Paso 3 — Variante no basada en niveles):** Intento de enviar `gameId` como `hexa_lines` o `hexa_merge` retorna HTTP 400 Bad Request.
* **E3 (Paso 3 — Regla estructural matemática incumplida):** La suma de celdas de las piezas no coincide con las celdas de la figura. Retorna HTTP 400 Bad Request con mensaje descriptivo `{ "code": "INVALID_LEVEL_AREA", "message": "Sum of piece areas does not match figure area" }`.
* **E4 (Paso 4 — Número de nivel duplicado en creación):** Si ya existe un nivel con ese `levelNumber` en `hexa_fit`, retorna HTTP 409 Conflict.

---

#### Flujo 2: Consulta del Catálogo de Niveles (Cliente Móvil — GET /levels)
**Trigger:** El cliente móvil accede a la pantalla de selección de niveles (UC-002) y consulta los niveles del servidor para combinarlos con su catálogo local.

**Main Success Scenario:**
1. El cliente móvil realiza una petición `GET /levels?gameId=hexa_fit`.
2. El sistema valida que el parámetro `gameId` esté presente y sea `hexa_fit`.
3. El sistema consulta en PostgreSQL todas las definiciones activas de niveles de esa variante, ordenadas ascendentemente por `levelNumber`.
4. El sistema retorna HTTP 200 OK con el arreglo de niveles en formato JSON genérico.
5. El cliente móvil recibe los niveles y los fusiona en su almacenamiento SQLite local.

**Exception Flows:**
* **E5 (Paso 2 — gameId ausente o inválido):** Si no se envía `gameId` o se envía una variante sin niveles (ej. `hexa_lines`), retorna HTTP 400 Bad Request.

---

#### Business Rules:
* **BR-019-1:** Únicamente la variante `hexa_fit` acepta y distribuye definiciones de niveles.
* **BR-019-2:** El esquema de nivel tiene una cabecera genérica (`gameId`, `levelNumber`, `difficulty`, `version`) y un objeto específico por variante (`config`).
* **BR-019-3 (Validación de Área):** `sum(piece.areas) == figure.area` obligatoria en toda publicación.

---

#### Acceptance Criteria (Given / When / Then):
* **AC-019-1 (Publicación válida de nivel hexa_fit — Happy Path):**
  - **Given** un Administrador autenticado con rol `ADMIN`.
  - **When** envía un `POST /levels` para `hexa_fit` cuya figura tiene 10 celdas y sus piezas suman 10 celdas.
  - **Then** el servidor responde HTTP 201 Created, persiste el nivel y genera su identificador único.
* **AC-019-2 (Acceso denegado a Jugador regular — E1):**
  - **Given** un usuario autenticado con rol `PLAYER`.
  - **When** intenta enviar `POST /levels`.
  - **Then** el servidor responde HTTP 403 Forbidden y no altera la base de datos.
* **AC-019-3 (Área inconsistente en hexa_fit — E3):**
  - **Given** un Administrador autenticado.
  - **When** envía un nivel de `hexa_fit` donde la figura tiene 10 celdas pero las piezas suman 12 celdas.
  - **Then** el servidor responde HTTP 400 Bad Request indicando el desajuste de área.
* **AC-019-4 (Consulta de catálogo por el cliente móvil — GET Happy Path):**
  - **Given** un cliente móvil solicitando niveles disponibles.
  - **When** envía `GET /levels?gameId=hexa_fit`.
  - **Then** el servidor responde HTTP 200 OK con la lista completa de niveles configurados en orden ascendente por `levelNumber`.
* **AC-019-5 (Consulta sin gameId — E5):**
  - **Given** una solicitud `GET /levels` sin parámetros.
  - **When** el servidor procesa la petición.
  - **Then** retorna HTTP 400 Bad Request exigiendo el parámetro `gameId`.