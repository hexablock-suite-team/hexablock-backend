# UC-017: Consultar clasificación global

> [← Índice de casos de uso](./README.md) · [Principios y convenciones](./00-principles-and-conventions.md)

* **ID:** UC-017  
* **Title:** Consultar clasificación global  
* **Actor(s):** Jugador  
* **Goal:** Visualizar el ranking global de una variante (y nivel, si aplica) y la posición propia del jugador.  
* **Status:** Reviewed  
* **Linked Requirements:** RF-012, RF-015, RNF-15.

**Preconditions:**

* La variante (`gameId`) es válida. El acceso de lectura al ranking es público tanto para invitados como para jugadores autenticados; se requiere una cuenta autenticada (`PlayerAccount`) únicamente para sincronizar progreso y figurar en la clasificación o recibir `currentPlayer`.

**Trigger:** El jugador abre la pantalla de Clasificación Global (Leaderboard).

**Main Success Scenario:**

1. El jugador selecciona una variante (`gameId`).  
2. Si la variante es `hexa_fit`, el jugador selecciona además el número de nivel.  
3. El sistema solicita y muestra el ranking ordenado por puntaje descendente (y en empate, por fecha de logro ascendente), indicando posición, nombre de usuario y puntaje.  
4. Si el jugador tiene una sesión autenticada válida y figura en la clasificación, el sistema destaca su fila (`currentPlayer`); si consulta como invitado, `currentPlayer` es `null`.

**Alternate Flows:**

* **A1 (Paso 3 — Sin puntuaciones registradas):** El sistema muestra un estado vacío invitando al jugador a ser el primero en clasificar.
* **A2 (Paso 1 — Modo invitado):** El jugador consulta la clasificación global o por nivel sin enviar cabecera `Authorization`. El sistema responde `200 OK` con el ranking público y `currentPlayer: null`, y puede invitar a "Iniciar sesión" (**UC-013**) o "Crear cuenta" (**UC-012**) para sincronizar progreso y aparecer en el ranking.

**Exception Flows:**

* **E1 (Paso 1 — Token Bearer inválido o expirado):** Si se envía una cabecera `Authorization` con un token Bearer malformado, inválido o expirado, el sistema rechaza la solicitud con `401 SESSION_EXPIRED_OR_INVALID` y ofrece "Iniciar sesión" (**UC-013**).  
* **E2 (Paso 3 — Sin conexión o fallo del servidor):** Si existen datos consultados previamente en el dispositivo, el sistema los muestra con un aviso de "Datos sin actualizar"; si no, muestra un mensaje de error con botón "Reintentar".

**Postconditions:**

* **Success:** Se muestra el ranking solicitado correctamente ordenado sin alterar ningún progreso.  
* **Failure:** Se muestra el aviso correspondiente (sesión inválida/expirada o sin conexión) sin alterar ningún progreso.

**Business Rules:**

* **BR-017-1:** Aplica BR-G4.  
* **BR-017-2:** En `hexa_lines` y `hexa_merge` el ranking se filtra por `gameId`; en `hexa_fit` se filtra por `gameId` y `levelNumber`.  
* **BR-017-3 (Desempate):** Ante igualdad exacta de puntaje, ocupa la posición superior el jugador cuya marca temporal de logro (`achievedAt`) sea anterior.

**Acceptance Criteria:**

* **AC-017-1 (Orden y desempate por marca temporal — Happy Path \+ BR-017-3):**  
  * **Given** en `hexa_lines` el jugador `Ana` logró `1000` puntos el `2026-12-01T10:00Z` y `Luis` logró `1000` puntos el `2026-12-01T12:00Z`, y `Carlos` logró `1500` puntos  
  * **When** un jugador (autenticado o invitado) consulta el leaderboard de `hexa_lines`  
  * **Then** el orden mostrado es: 1\. `Carlos` (1500), 2\. `Ana` (1000), 3\. `Luis` (1000).  
* **AC-017-2 (Filtro por nivel en `hexa_fit` — BR-017-2):**  
  * **Given** existen puntajes registrados en el nivel 1 y el nivel 2 de `hexa_fit`  
  * **When** el jugador consulta el leaderboard de `hexa_fit` para el nivel 2  
  * **Then** el sistema muestra únicamente los puntajes pertenecientes al nivel 2 de `hexa_fit`.  
* **AC-017-3 (Acceso de lectura para invitado y rechazo de token inválido — A2 + E1):**  
  * **Given** existen puntuaciones registradas en el leaderboard  
  * **When** un invitado consulta el leaderboard global o por nivel sin cabecera `Authorization`  
  * **Then** el sistema responde `200 OK` con las entradas del ranking y `currentPlayer: null` (requiriendo una `PlayerAccount` autenticada para sincronizar progreso y aparecer en el ranking); si en cambio se envía un token Bearer inválido o expirado, el sistema responde `401 SESSION_EXPIRED_OR_INVALID`.
