# Firefox Job Autofill

Extensión para reutilizar datos de perfil en páginas de candidatura autorizadas. Usa un círculo en la barra de herramientas de Firefox.

- **Gris** en páginas sin activar o sin campos de candidatura que la extensión reconozca.
- **Rojo** cuando queda algún campo pendiente. Al pulsarlo, rellena los campos vacíos para los que hay una respuesta utilizable.
- **Verde** cuando todos los campos detectados ya tienen un valor válido o una respuesta utilizable. Pulsa el círculo para aplicar las respuestas pendientes.

## Diagrama de funcionamiento

```mermaid
flowchart TD
    Start["Abres una candidatura en Firefox"] --> Active{"¿La página está activada?"}
    Active -->|No| Gray["Círculo gris"]
    Gray --> Enable["Pulsas Activar y rellenar con lo guardado"]
    Enable --> Permission{"¿Firefox tiene permiso para el sitio?"}
    Permission -->|No| Gray
    Permission -->|Sí| Fill["Rellena los campos vacíos con respuesta guardada"]
    Active -->|Sí| Check["Detecta los campos y consulta las respuestas guardadas"]
    Fill --> Check
    Check --> Found{"¿Hay campos de candidatura detectados?"}
    Found -->|No| NoFields["Círculo gris hasta que se detecten campos"]
    Found -->|Sí| Ready{"¿Todos tienen un valor válido o una respuesta aplicable?"}
    Ready -->|No| Red["Círculo rojo"]
    Ready -->|Sí| Green["Círculo verde"]
    Red -->|Pulsas el círculo| Fill
    Green -->|Pulsas el círculo| Fill
    Red -->|Completas campos a mano| Learn["Guarda en Firefox las respuestas válidas al salir del campo"]
    Learn --> Check
```

## Desarrollo en Windows

Con Firefox 142 o posterior, Node.js 22.13 o posterior y pnpm 11.25.0, ejecuta en PowerShell desde la raíz del repositorio:

```powershell
pnpm install --frozen-lockfile
pnpm lint
pnpm build
```

El paquete se genera en `web-ext-artifacts/`. Para cargarlo temporalmente, abre `about:debugging#/runtime/this-firefox`, pulsa **Cargar complemento temporal** y elige `manifest.json`. Si ya aparece en la lista, pulsa **Recargar** y actualiza la pestaña de la candidatura. Firefox retira la instalación temporal al cerrarse.

## Prueba en una candidatura

1. Abre la página con el formulario. Desde el menú de extensiones de Firefox, fija **Firefox Job Autofill** a la barra si el círculo no aparece allí.
2. Con la candidatura en la pestaña activa, pulsa el círculo gris y elige **Activar y rellenar con lo guardado**. Acepta el permiso de Firefox si aparece. Los valores compatibles que ya estén escritos se guardan en Firefox y los campos vacíos con respuesta guardada se rellenan en ese mismo paso.
3. Si el perfil está vacío, el círculo rojo no rellena nada. Completa a mano el nombre y el correo, y sal de cada campo para guardar su valor.
4. Recarga la página y pulsa el círculo. Los datos guardados se rellenan aunque falten otras respuestas. Completa los demás campos compatibles y vuelve a comprobar el estado.
5. Si el formulario ya está rellenado, puedes guardar sus campos compatibles desde cualquier ventana con clic derecho en el círculo y **Guardar campos compatibles de esta página**. El texto al pasar el ratón por el círculo muestra cuántos campos guardó. En ese mismo menú, **Desactivar esta página de candidatura** detiene el aprendizaje y el relleno en esa página.

## Pruebas locales en Windows

Carga o recarga la extensión temporal como se indica arriba. Abre PowerShell en la carpeta del repositorio y ejecuta:

```powershell
pnpm fixture
```

Deja PowerShell abierto. Cuando muestre **Formulario de prueba en http://127.0.0.1:8765/**, abre esa dirección en una ventana normal de Firefox. Para detener el servidor al terminar, pulsa **Ctrl+C** en PowerShell. Si Firefox indica que no se puede conectar, comprueba que el servidor sigue en marcha. Si ya tenías una versión anterior del servidor abierta, detenla con **Ctrl+C** y vuelve a ejecutar el comando para cargar el formulario actual.

### Guardar y recuperar datos en dos pestañas

1. En el formulario local, pulsa el círculo y elige **Activar y rellenar con lo guardado** si aparece. Si Firefox pide acceso a `127.0.0.1`, concédelo.
2. En la primera sección, escribe un nombre y un correo ficticios, por ejemplo `Ada` y `ada@example.test`. Escribe `3` en **Años de experiencia con Kubernetes**. Pulsa **Tab** al terminar cada campo para guardarlo.
3. Abre la misma dirección en una segunda pestaña del mismo perfil de Firefox. Pulsa el círculo. Deben aparecer el nombre, el correo y los años de experiencia. Los campos para los que aún no hayas guardado datos quedan vacíos. El círculo sigue rojo mientras queden campos pendientes, incluidos los de las otras secciones de prueba.
4. En la sección **Formulario con etiquetas visibles sin asociación HTML**, comprueba que el nombre aparece en **Nombre**. El campo con dos etiquetas posibles queda pendiente. El campo de datos bancarios queda fuera del guardado y el relleno.

### Comprobaciones automáticas

`pnpm lint` valida la extensión y `pnpm build` genera el ZIP. La prueba en las dos pestañas comprueba el funcionamiento interactivo en Firefox.

## Acceso y datos

Firefox concede el permiso al sitio HTTP o HTTPS que elijas. La extensión registra y comprueba la ruta concreta autorizada por el usuario y el origen, incluido el puerto. El permiso de acceso permite que la extensión se active al volver a abrir esa ruta. El permiso temporal identifica la pestaña desde el menú y el almacenamiento local conserva el perfil.

Al terminar de editar un campo compatible, su valor válido se guarda en el perfil local de Firefox. El perfil común incluye nombre, apellidos, correo, teléfono, prefijo, país, ciudad, código postal, dirección, ubicación actual, empresa actual y URL de perfil de LinkedIn. Las preguntas nuevas con una etiqueta inequívoca se guardan por página y por campo. Solo se recuperan cuando coinciden la etiqueta, el tipo de control y su identificador, si existe. Excluye campos bancarios, credenciales, archivos y consentimientos. Los campos ambiguos requieren intervención manual. El envío del formulario siempre corresponde al usuario.
