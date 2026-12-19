# Personal OS en Android

La app de Android es la misma interfaz de `app/` empaquetada con Capacitor: la web va dentro
del APK (se ve sin internet) y habla con la API de Vercel. Identificador
`com.omercado.personalos`, nombre visible «Personal OS».

## Requisitos

- Node 24 y `corepack pnpm` (como el resto de `app/`).
- Android Studio, que trae el SDK de Android y su propio JDK (`jbr`). Basta con abrirlo una
  vez para que instale el SDK en `%LOCALAPPDATA%\Android\Sdk`.
- Para la terminal, dos variables (en PowerShell, ajusta las rutas si instalaste en otro
  lugar):

  ```powershell
  $env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
  $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
  ```

## Variables de la app

Vite incrusta las variables `VITE_*` al compilar. Para el APK hacen falta los valores reales,
que son públicos: copia `.env.example` a `.env.local` (una sola vez).

## Avisos (Firebase)

Los avisos necesitan `app/android/app/google-services.json`, que se descarga de la consola de
Firebase (Configuración del proyecto → Tus apps) y no se sube al repositorio. Sin ese archivo el
APK se compila igual, pero con los avisos apagados: es el caso del APK que genera GitHub.

## APK de depuración

Desde `app/`:

```powershell
corepack pnpm build            # web en dist/
corepack pnpm android:sync     # copia dist/ al proyecto Android y actualiza los plugins
cd android
.\gradlew.bat assembleDebug
```

El APK queda en `app/android/app/build/outputs/apk/debug/app-debug.apk`.

También se puede generar en GitHub: pestaña **Actions → APK → Run workflow**. Al terminar, el
APK está en el artefacto `personal-os-apk` de esa ejecución.

## APK firmado para uso diario

El APK de depuración sirve para probar, pero cada equipo lo firma con una clave distinta y no
se puede actualizar uno encima del otro. Para el teléfono de todos los días, firma con un
keystore propio.

**El keystore y sus claves nunca entran al repositorio.** Guárdalo fuera de la carpeta del
proyecto (por ejemplo, en `%USERPROFILE%\keystores\`) y haz una copia de seguridad: si lo
pierdes, la próxima versión no podrá instalarse encima y habrá que desinstalar la app (y con
ella, la sesión guardada).

1. Crear el keystore, una sola vez (el `keytool` viene con el JDK de Android Studio):

   ```powershell
   & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -v `
     -keystore "$env:USERPROFILE\keystores\personal-os.jks" `
     -alias personal-os -keyalg RSA -keysize 4096 -validity 10000
   ```

   `keytool` pide las contraseñas por teclado; así no quedan en el historial de la terminal.

2. Compilar la web y firmar el APK de release con la CLI de Capacitor:

   ```powershell
   corepack pnpm build
   # La contraseña solo vive en esta terminal: no la escribas en ningún archivo.
   $env:CLAVE_KEYSTORE = Read-Host "Contraseña del keystore"
   corepack pnpm exec cap build android `
     --androidreleasetype APK `
     --signing-type apksigner `
     --keystorepath "$env:USERPROFILE\keystores\personal-os.jks" `
     --keystorealias personal-os `
     --keystorepass $env:CLAVE_KEYSTORE `
     --keystorealiaspass $env:CLAVE_KEYSTORE
   Remove-Item Env:CLAVE_KEYSTORE
   ```

   `--signing-type apksigner` es necesario: con `jarsigner` (el valor por defecto) el APK
   lleva solo la firma v1, y Android 11 o superior rechaza instalarlo.

   El APK firmado queda en `app/android/app/build/outputs/apk/release/`.

   Alternativa sin terminal: en Android Studio, abrir `app/android` y usar **Build → Generate
   Signed App Bundle or APK → APK**, con el mismo keystore.

## Instalar en el teléfono

1. En el teléfono, permite instalar apps de origen desconocido para la app con la que vas a
   abrir el APK (Ajustes → Apps → Acceso especial → Instalar apps desconocidas).
2. Pasa el APK al teléfono (cable USB, Drive o correo propio) y ábrelo.

Con el teléfono conectado por USB y la depuración USB activada, también sirve:

```powershell
& "$env:ANDROID_HOME\platform-tools\adb.exe" install -r android\app\build\outputs\apk\release\app-release.apk
```

`-r` actualiza la app conservando sus datos, siempre que esté firmada con el mismo keystore.

## Ícono y splash

Salen de `recursos/icono.svg` (color «notas» sobre «noche»). Si cambias el SVG:

```powershell
corepack pnpm android:iconos
```

## Botón «atrás»

Lo maneja `src/ui/shell/boton-atras.ts` (el de Ionic está apagado en `main.ts` para que no se
procese dos veces): cierra el diálogo abierto, vuelve desde un detalle, sube a «Hoy» desde la
raíz de un módulo y sale de la app desde «Hoy».
