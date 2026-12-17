/**
 * Lista y detalle en dos paneles para pantallas anchas (spec 7.3).
 *
 * Un módulo con `dosPaneles: true` en su ficha no cambia sus rutas: `enDosPaneles` las anida
 * bajo `/<id>` con `DosPaneles` como diseño, conservando cada `name` y cada path. Cada hija
 * declara dos vistas: la suya (`default`) y la lista (`lista`, siempre el mismo componente).
 *
 * - En < 992 px `DosPaneles` solo pinta la vista `default`: todo se ve como antes.
 * - En ≥ 992 px pinta la lista a la izquierda y la pantalla de la ruta a la derecha. El shell
 *   usa `claveDeVista` para que cambiar solo el panel derecho no vuelva a montar el diseño
 *   (ni la lista ni la transición «portal»).
 *
 * Como la lista ya no se monta en cada visita, las pantallas del panel derecho avisan de sus
 * cambios con `cambios-paneles.ts`.
 */
import type { RouteComponent, RouteLocationNormalizedLoaded, RouteRecordRaw } from "vue-router";

import type { ModuloApp } from "../../modulos/tipos";
import DosPaneles from "./DosPaneles.vue";

/** Rutas del módulo anidadas bajo `/<id>`; la ruta `/<id>` (la lista) pasa a ser la hija `""`. */
export function enDosPaneles(modulo: ModuloApp): RouteRecordRaw[] {
  const base = `/${modulo.id}`;
  const lista = modulo.rutas.find((r) => r.path === base);
  const componenteLista = lista && "component" in lista ? lista.component : undefined;
  if (!componenteLista) {
    throw new Error(`El módulo «${modulo.id}» usa dos paneles y necesita la ruta ${base}.`);
  }
  const hijas = modulo.rutas.map((ruta): RouteRecordRaw => {
    if (!("component" in ruta) || !ruta.component || ruta.children) {
      throw new Error(`La ruta «${ruta.path}» de «${modulo.id}» debe tener un solo componente.`);
    }
    const { component, props, ...resto } = ruta;
    return {
      ...resto,
      // Las hijas pueden tener path absoluto: así siguen siendo exactamente las declaradas.
      path: ruta === lista ? "" : ruta.path,
      // El mismo componente de lista en todas: al ir de un detalle a otro no se vuelve a montar.
      components: { default: component as RouteComponent, lista: componenteLista },
      ...(props === undefined ? {} : { props: { default: props } }),
    };
  });
  return [
    {
      path: base,
      component: DosPaneles,
      props: { color: modulo.color },
      meta: { dosPaneles: true },
      children: hijas,
    },
  ];
}

/**
 * Clave con la que `TransicionPortal` decide si cambió la vista. En pantallas anchas, dentro
 * de un módulo con dos paneles, es el módulo entero: cambiar de detalle no hace transición.
 */
export function claveDeVista(ruta: RouteLocationNormalizedLoaded, amplio: boolean): string {
  const raiz = ruta.matched[0];
  return amplio && raiz?.meta.dosPaneles === true ? raiz.path : ruta.path;
}
