/**
 * Capacitor: empaqueta la web de `dist/` como app de Android. La interfaz va dentro del APK
 * (se ve sin internet) y habla con la API de Vercel, que acepta el origen `https://localhost`
 * del WebView en su lista de CORS.
 */
import type { CapacitorConfig } from "@capacitor/cli";

/** `--noche` de los tokens «Órbita»: fondo del splash y de la barra de estado. */
const NOCHE = "#070B1C";

const config: CapacitorConfig = {
  appId: "com.omercado.personalos",
  appName: "Personal OS",
  webDir: "dist",
  // Fondo del WebView mientras carga, para que no destelle en blanco antes del CSS.
  backgroundColor: NOCHE,
  android: {
    // La API va por HTTPS; ninguna petición en claro desde la app.
    allowMixedContent: false,
  },
  plugins: {
    // Con la app abierta el aviso también se ve en la barra de notificaciones.
    PushNotifications: {
      presentationOptions: ["alert", "sound"],
    },
    SplashScreen: {
      backgroundColor: NOCHE,
      launchShowDuration: 1000,
      showSpinner: false,
    },
    StatusBar: {
      // «DARK» = contenido claro, pensado para fondos oscuros como `--noche`.
      style: "DARK",
      backgroundColor: NOCHE,
      overlaysWebView: false,
    },
  },
};

export default config;
