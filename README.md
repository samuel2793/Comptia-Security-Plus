# CompTIA Security+

Aplicación web de estudio para la certificación **CompTIA Security+ (SY0-701)**, empaquetable para Android con Capacitor.

## Contenido
- **Dominios 1–5**: Temario completo en Markdown (28 temas SY0-701), listas anidadas, saltos de línea y buscador insensible a tildes y `ñ`.
- **Resúmenes**: Repaso rápido por dominio (5 chuletas) con buscador integrado.
- **Tests**: Bancos de práctica por dominio, origen y curso, más acceso al **Simulacro oficial SY0-701** (90 preguntas ponderadas / 90 min, 3–5 PBQs de los 10 tipos interactivos, conmutador **ES / EN**, *Flag* de revisión, escala orientativa 100–900 e historial).
- **Tests**: Simulador interactivo con 220 baterías (19.527 preguntas de Udemy, PirateBay y bancos `GitHub · MIT`), clasificación por dominios en `tests/domain-index.json`, filtros por origen/curso, acceso rápido `Solo SY0-701` y modo **Repasar fallos (Leitner SRS)**.
- **PBQs**: Laboratorio interactivo con 231 escenarios bilingües ES/EN en `pbqs/` (10 tipos), guía metodológica y progreso en `localStorage`.
- **Glosario / Acrónimos**: 1.123 términos (licencia MIT), tabla de 35 puertos y protocolos clave, filtros y modo **Flashcards / Quiz** bilingüe ES/EN con cajas **Leitner SRS**.
- **Trampas / Límites**: Entrenador *Boundary Drill* con 47 límites conceptuales y 338 escenarios bilingües ES/EN con contraste frente al distractor y repaso **Leitner SRS**.
- **Mi progreso**: Panel unificado de preparación ponderada por dominio oficial SY0-701, racha diaria de estudio, distribución de cajas Leitner SRS y accesos directos para reforzar tu dominio más flojo.
- **Menú de herramientas (⚙️)**: Modo oscuro / claro persistente, ayuda de atajos de teclado (`?`), **EPUB completo enriquecido** (Dominios 1–5 + Apéndice A: 5 chuletas + Apéndice B: Metodología PBQ + Apéndice C: 35 puertos clave), imprimir vista actual y exportar/importar progreso en JSON (`secplus_*`).
- **PWA offline y CI**: `manifest.webmanifest` + Service Worker (`sw.js`) para instalar y estudiar sin conexión, más workflows de GitHub Actions (`.github/workflows/ci.yml` y compilación manual de APK Android en `.github/workflows/android-apk.yml`).

## Atajos de teclado
- `1`–`4` o `A`–`D`: seleccionar opción en Tests, Simulacro MCQ, Trampas o Quiz del glosario.
- `Enter` / `→` y `←`: comprobar o navegar entre elementos.
- `F`: marcar / desmarcar *Flag* en el Simulacro oficial.
- `Espacio`: voltear flashcard en Glosario.
- `L`: alternar idioma **ES / EN** en la vista activa.
- `?`: abrir o cerrar el panel de ayuda de atajos.

## Scripts npm
- `npm run prepare:android`: Limpia y copia los recursos web y contenidos (`data/`, `pbqs/`, `tests/`, dominios y chuletas) a `www/`.
- `npm run sync:android`: Ejecuta `prepare:android` y sincroniza el proyecto Android con Capacitor (`cap sync android`).
- `npm run android:apk`: Sincroniza y compila el APK de depuración con Gradle (`./gradlew assembleDebug`). Requiere Android SDK y JDK 21+.
- `npm run classify:tests`: Regenera la clasificación de dominios `tests/domain-index.json`.
- `npm test`: Ejecuta la batería automatizada (`scripts/test-app.mjs`) con comprobación de sintaxis, HTTP 200, E2E en Chromium (escritorio y móvil), EPUB XML y verificación de `www/`.

## Uso local (web)
Sirve la raíz del repositorio con cualquier servidor HTTP estático (por ejemplo `python3 -m http.server 8000`) y abre `http://localhost:8000`.
