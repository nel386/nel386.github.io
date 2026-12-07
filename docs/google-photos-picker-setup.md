# Activar el importador de Google Fotos

Esta guía activa la ruta `/sorpresa-tania/importar/` en el sitio estático. El importador abre Google Fotos, descarga en el navegador solo las fotos elegidas y genera un ZIP local. No necesita un servidor ni una clave secreta en el código.

## 1. Crear las credenciales de Google

1. Abre [Google Cloud Console](https://console.cloud.google.com/) y selecciona o crea un proyecto.
2. En **APIs y servicios → Biblioteca**, habilita **Google Photos Picker API**.
3. En **Pantalla de consentimiento de OAuth**, configura el nombre y el correo de soporte de la aplicación.
4. Si la aplicación permanece en modo de prueba, añade la cuenta de Google Fotos como usuario de prueba.
5. En **Credenciales**, crea un **ID de cliente de OAuth → Aplicación web**.
6. Añade estos orígenes autorizados de JavaScript:
   - `https://nel386.github.io`
   - `http://localhost:3000` (solo para pruebas locales)
7. Copia el **ID de cliente**. No crees ni compartas un secreto de cliente: la aplicación web no lo utiliza.

## 2. Guardar el ID en GitHub Actions

En el repositorio `nel386/nel386.github.io`:

1. Ve a **Settings → Secrets and variables → Actions → Variables**.
2. Pulsa **New repository variable**.
3. Nombre: `NEXT_PUBLIC_GOOGLE_PHOTOS_CLIENT_ID`.
4. Valor: pega el ID de cliente OAuth terminado en `.apps.googleusercontent.com`.

Es una variable pública incluida en el JavaScript del navegador, no una contraseña. No pongas aquí una clave secreta.

## 3. Probar y publicar

La rama de trabajo es `feature/tania-photo-intake`; el despliegue actual solo se ejecuta con cambios en `main`. Por eso, configurar la variable todavía no publica ni activa la página. Cuando revises y apruebes los cambios, al integrar la rama en `main` se generará la ruta junto con el sitio.

Para probar desde un ordenador, configura el mismo ID como variable local `NEXT_PUBLIC_GOOGLE_PHOTOS_CLIENT_ID`, inicia el servidor de desarrollo y usa `http://localhost:3000/sorpresa-tania/importar/`. El origen local debe estar añadido en Google Cloud.

## 4. Recoger las fotos

1. Abre la ruta de importación en un navegador con la sesión de Google iniciada.
2. En móvil, empieza con 50 fotos por tanda; fotos grandes consumen bastante memoria del navegador. En ordenador puedes probar con una tanda mayor.
3. Pulsa **Conectar y elegir fotos**, autoriza el permiso de solo lectura y pulsa **Abrir Google Fotos**.
4. Marca las imágenes, vuelve a la página y pulsa **Ya he terminado de elegir**.
5. Descarga el ZIP y adjúntalo a esta conversación con el botón **+**.
6. Cuando terminemos de usar la copia, borra el ZIP descargado y pulsa **Revocar acceso y borrar copia**. Los originales de Google Fotos no se modifican.

## Privacidad y límites

- La ruta no aparece enlazada desde el portfolio y pide a los buscadores que no la indexen. Aun así, GitHub Pages es público: conocer la URL basta para abrirla; la ruta no tiene contraseña ni control de acceso.
- El sitio no recibe las fotos en un servidor. La descarga y el ZIP se hacen en el navegador. El permiso de Google se conserva solo en memoria hasta que lo revoques o cierres la pestaña.
- Google permite hasta 2.000 elementos por sesión de Picker. En móvil conviene usar tandas pequeñas por el consumo de memoria.
- Una aplicación OAuth en modo de prueba solo está disponible para las cuentas añadidas como usuarias de prueba. Google puede exigir verificación si se cambia la publicación o se ofrece a otros usuarios.

Documentación oficial: [Google Photos Picker API](https://developers.google.com/photos/picker), [configurar OAuth para aplicaciones web](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid).
