# Instrucciones del proyecto

- Desarrolla Firefox Job Autofill como una extensión genérica para formularios de candidatura. Usa JavaScript, HTML, CSS, Manifest V3, browser.storage.local, pnpm y web-ext. Evita frameworks, dependencias innecesarias, Docker, servicios externos y APIs de IA.
- Inspecciona el estado de Git, la estructura y las herramientas antes de cambiar archivos. El repositorio está en Windows y también es accesible desde WSL2. Firefox se ejecuta en Windows.
- Trabaja en un único paso acordado. Explica su objetivo y los archivos afectados antes de editar. Limita los cambios al paso y actualiza la documentación correspondiente.
- Muestra los comandos de validación y sus resultados. Distingue las comprobaciones automatizadas de las manuales en Firefox e indica qué quedó pendiente. Propón un mensaje de commit descriptivo en inglés y espera confirmación antes del siguiente paso.
- Pide autorización antes de hacer commit, push o usar sudo. Evita instalaciones globales y justifica cada dependencia nueva.
- Usa inglés para nombres de archivos, variables, funciones y commits. Explica las decisiones técnicas en español.
- Procesa y conserva los datos localmente. Solicita los permisos mínimos y limita el acceso a los dominios autorizados por el usuario. Trata el DOM como contenido no fiable. Evita código remoto, eval, telemetría y datos personales, credenciales o documentos privados en el repositorio y en los registros.
- Rellena únicamente tras una acción explícita del usuario. Preserva los valores existentes y omite identificaciones ambiguas, campos no editables, contraseñas, códigos de autenticación, datos bancarios, CAPTCHA y consentimientos. Nunca envíes formularios ni pulses botones de aceptación o confirmación.
- Aprende automáticamente valores introducidos por el usuario solo en páginas de candidatura que haya activado expresamente y para campos identificables. Los campos de perfil son reutilizables y las preguntas nuevas se guardan por página. Excluye los datos bancarios, las credenciales, los consentimientos y otros campos sensibles. Usa un esquema de almacenamiento versionado y conserva los datos existentes al migrar.
