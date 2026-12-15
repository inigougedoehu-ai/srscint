# SrScint 0.2
Prototipo de TFG en euskera. Frontend estático, Google Sheets como registro privado, Google Apps Script como API. No validado por el laboratorio.

## Instalación
1. Crear un Google Sheets privado. Extensiones → Apps Script. Copiar Code.gs, guardar, ejecutar `setup` y autorizar. En el registro de ejecución se muestra la clave privada (también en las propiedades del script). No subir esa clave a GitHub.
2. Implementar → Nueva implementación → Aplicación web. Ejecutar como propietario; acceso «Cualquier persona» (si las políticas de Workspace lo permiten). Copiar la URL `/exec`. La aplicación exige una clave privada en cada POST; el Sheet NO debe compartirse públicamente. Este esquema es para un prototipo de uso personal, no para datos sensibles ni producción multiusuario. Rotar la clave en propiedades si se expone.
3. Subir `index.html` a la raíz del repositorio GitHub. Settings → Pages → Deploy from a branch → main / root. Abrir la URL publicada. `Code.gs` se ejecuta en Apps Script, no en GitHub. No hay credenciales en el repositorio.
4. En Configuración, introducir URL y clave. Verificar conexión. Crear ensayo, guardar, abrir Erregistroak y recuperar el registro. Probar también el PDF (abre el diálogo de impresión del navegador, seleccionar Guardar como PDF).

El navegador conserva solo el endpoint y, durante la sesión, la clave. Los ensayos se guardan por anexado, sin sobrescribir: cada fila incluye el JSON completo y las columnas principales, y las revisiones guardadas tienen un identificador de registro anterior. Si la petición falla, reintentar sin cambiar los datos usa el mismo UUID. El cálculo se realiza en cliente y se guarda como instantánea; el servidor no valida independientemente el resultado científico. No se ha probado aún el despliegue real ni CORS desde GitHub Pages; si el entorno restringe Apps Script, será necesario ajustar el alojamiento o la autenticación. No usar no-cors para aparentar confirmación de guardado.

## Modelo
Se han trasladado las ecuaciones del HTML anterior sin validación metrológica adicional. Se exige introducir datos válidos; el blanco BPS2641SR se carga explícitamente desde el prototipo previo y debe cotejarse con el fichero original. Se asume balance sin otras pérdidas para R y calibración de un solo isotopo. No resuelve mezclas simultáneas. Las incertidumbres relativas se consideran independientes y no incluyen todos los posibles componentes. El informe imprime datos y resultados recalculados con esta versión del modelo. Si se cambia el modelo en el futuro, conservar la versión y los resultados originales al recuperar registros. Los datos no guardados se pierden al cerrar la página.

Diseño: retícula de 12 columnas, Uniberdea #5FD790, blanco y Lurra #EEECE9, según manual EHU, pp. 51–59. Tipografías EHU Sans/Serif si están instaladas; no se distribuyen fuentes ni imagotipo oficial. La marca modular de SrScint no es el logotipo de la universidad.
