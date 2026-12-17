/**
 * Arranque: arma las dependencias con las variables `VITE_*`, el router con el registro de
 * módulos y la guardia de sesión, y monta la app cuando la primera ruta ya está resuelta
 * (así la guardia decide antes de pintar y no parpadea una pantalla protegida).
 */
import { IonicVue } from "@ionic/vue";
import { createApp } from "vue";

import App from "./App.vue";
import { CLAVE_DEPENDENCIAS, crearDependencias } from "./dependencias";
import { MODULOS } from "./modulos/registro";
import { conectarExpiracion, crearRouter } from "./router";
import { CLAVE_AUTH } from "./ui/acceso/claves";
import { crearGuardiaSesion } from "./ui/acceso/guardia";
import { configurarAnimaciones } from "./ui/animacion/preferencia";

/* CSS base de Ionic (requerido) */
import "@ionic/vue/css/core.css";
import "@ionic/vue/css/normalize.css";
import "@ionic/vue/css/structure.css";
import "@ionic/vue/css/typography.css";

/* Tema «Órbita»: fuentes, tokens y el puente con las variables de Ionic */
import "./ui/tema/fuentes";
import "./ui/tema/tokens.css";
import "./ui/tema/ionic.css";

function arrancar(): void {
  const deps = crearDependencias({
    apiUrl: import.meta.env.VITE_API_URL,
    supabaseUrl: import.meta.env.VITE_SUPABASE_URL,
    supabaseClave: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  });

  // La preferencia «Animaciones» se guarda en el mismo almacén que el resto (Preferences).
  configurarAnimaciones({
    almacen: {
      leer: (clave) => deps.almacen.getItem(clave),
      guardar: (clave, valor) => deps.almacen.setItem(clave, valor),
    },
  });

  const router = crearRouter(MODULOS, crearGuardiaSesion(deps.auth));
  conectarExpiracion(deps.auth, router);

  const app = createApp(App).use(IonicVue, { mode: "md" }).use(router);
  app.provide(CLAVE_DEPENDENCIAS, deps);
  app.provide(CLAVE_AUTH, deps.auth);

  void router.isReady().then(() => app.mount("#app"));
}

try {
  arrancar();
} catch (error) {
  // Sin variables o con un registro de módulos mal armado no hay app que montar: mejor un
  // mensaje que una pantalla negra.
  console.error(error);
  const raiz = document.getElementById("app");
  if (raiz) {
    raiz.textContent = "No se pudo iniciar Personal OS. Revisa la consola para más detalles.";
  }
}
