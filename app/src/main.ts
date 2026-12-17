// Arranque mínimo de la app. La Tarea 5 lo reemplaza con el router, el registro de
// módulos y la inyección de dependencias.
import { IonicVue } from "@ionic/vue";
import { createApp } from "vue";

import App from "./App.vue";

/* CSS base de Ionic (requerido) */
import "@ionic/vue/css/core.css";
import "@ionic/vue/css/normalize.css";
import "@ionic/vue/css/structure.css";
import "@ionic/vue/css/typography.css";

/* Tema «Órbita»: fuentes, tokens y el puente con las variables de Ionic */
import "./ui/tema/fuentes";
import "./ui/tema/tokens.css";
import "./ui/tema/ionic.css";

createApp(App).use(IonicVue, { mode: "md" }).mount("#app");
