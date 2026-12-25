# CompTIA Security+

Aplicación web de estudio para la certificación **CompTIA Security+ (SY0-701)**, empaquetable para Android con Capacitor.

## Contenido
- **Dominios 1–5**: Temario completo en Markdown.
- **Resúmenes / chuletas**: Repaso rápido por dominio.
- **Tests**: Simulador interactivo con baterías en `tests/`.
- **Exportación EPUB / Impresión**: Generación directa en el navegador.

## Scripts npm
- `npm run prepare:android`: Limpia y copia los recursos web y contenidos a `www/`.
- `npm run sync:android`: Ejecuta `prepare:android` y sincroniza el proyecto Android con Capacitor (`cap sync android`).
- `npm run android:apk`: Sincroniza y compila el APK de depuración con Gradle (`./gradlew assembleDebug`). Requiere Android SDK y JDK 21+.

## Uso local (web)
Sirve la raíz del repositorio con cualquier servidor HTTP estático (por ejemplo `python3 -m http.server 8000`) y abre `http://localhost:8000`.
