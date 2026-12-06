# Firefox Job Autofill

Extensión para reutilizar datos de perfil en páginas de candidatura autorizadas. Usa un círculo en la barra de herramientas de Firefox.

- **Gris** en páginas sin activar o sin campos de candidatura que la extensión reconozca.
- **Rojo** cuando queda algún campo pendiente. Al pulsarlo, rellena los campos vacíos para los que hay una respuesta utilizable.
- **Verde** cuando todos los campos detectados ya tienen un valor válido o una respuesta utilizable. Pulsa el círculo para aplicar las respuestas pendientes.

## Desarrollo en Windows

Con Firefox 142 o posterior, Node.js 20 o posterior y pnpm 11.25.0, ejecuta en PowerShell desde la raíz del repositorio:

```powershell
pnpm install --frozen-lockfile
pnpm lint
pnpm build
```

El paquete se genera en `web-ext-artifacts/`. Para cargarlo temporalmente, abre `about:debugging#/runtime/this-firefox`, pulsa **Cargar complemento temporal** y elige `manifest.json`. Si ya aparece en la lista, pulsa **Recargar** y actualiza la pestaña de la candidatura. Firefox retira la instalación temporal al cerrarse.

## Prueba en una candidatura

1. Abre la página con el formulario. Desde el menú de extensiones de Firefox, fija **Firefox Job Autofill** a la barra si el círculo no aparece allí.
2. Con la candidatura en la pestaña activa, pulsa el círculo gris y elige **Activar y rellenar con lo guardado**. Acepta el permiso de Firefox si aparece. Los valores compatibles que ya estén escritos se guardan en Firefox y los campos vacíos con respuesta guardada se rellenan en ese mismo paso.
3. Pulsa el círculo rojo con el perfil vacío. Completa a mano el nombre y el correo, y sal de cada campo para confirmar su valor.
4. Recarga la página y pulsa el círculo. Los datos guardados se rellenan aunque falten otras respuestas. Completa los demás campos compatibles y vuelve a comprobar el estado.
5. Si el formulario ya está rellenado, puedes guardar sus campos compatibles desde cualquier ventana con clic derecho en el círculo y **Guardar campos compatibles de esta página**. El texto al pasar el ratón por el círculo muestra cuántos campos guardó. En ese mismo menú, **Desactivar esta página de candidatura** detiene el aprendizaje y el relleno en esa página.

Para reproducir el flujo con valores ficticios, ejecuta `pnpm fixture` y abre `http://127.0.0.1:8765/` antes de activar la página. El formulario incluye una nota de texto libre para probar el aprendizaje de una pregunta nueva.

## Acceso y datos

Firefox concede el permiso al sitio HTTP o HTTPS que elijas. La extensión registra y comprueba la ruta concreta autorizada por el usuario y el origen, incluido el puerto. El permiso de acceso permite que la extensión se active al volver a abrir esa ruta. El permiso temporal identifica la pestaña desde el menú y el almacenamiento local conserva el perfil.

Al terminar de editar un campo compatible, su valor válido se guarda en el perfil local de Firefox. El perfil común incluye nombre, apellidos, correo, teléfono, prefijo, país, ciudad, código postal, dirección y URL de perfil de LinkedIn. Las preguntas nuevas con una etiqueta inequívoca se guardan por página y por campo. Solo se recuperan cuando coinciden la etiqueta, el tipo de control y su identificador, si existe. Excluye campos bancarios, credenciales, archivos y consentimientos. Los campos ambiguos requieren intervención manual. El envío del formulario siempre corresponde al usuario.
