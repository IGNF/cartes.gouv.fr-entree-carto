<script setup lang="js">
import { useLogger } from 'vue-logger-plugin';
import { useDataStore } from "@/stores/dataStore";
import { useMapStore } from '@/stores/mapStore';
import { useControlsOptions } from '@/composables/controls';

import { Catalog, CatalogPreview } from 'geopf-extensions-openlayers';

const props = defineProps({
  mapId: {
    type: String,
    default: ''
  },
  visibility: Boolean,
  disabled: Boolean,
});

const emit = defineEmits(['ready']);

const log = useLogger();
const dataStore = useDataStore();
const mapStore = useMapStore();

const emitter = inject('emitter');
const map = inject(props.mapId);

const catalog = ref(new Catalog(useControlsOptions().catalog));

// aperçu cartographique des couches au survol des lignes du catalogue
// (le catalogue doit être instancié avant l'aperçu)
const preview = ref(new CatalogPreview({
  catalog : catalog.value,
  onEvent : (e) => log.info("catalog:preview", e)
  // basemap : "GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2", // fond de l'aperçu (par défaut)
  // hoverBridge : false // à désactiver si le Catalogue émet nativement catalog:hover:*
}));

// FIXME non utilisé ?
// abonnement sur l'ouverture du controle
emitter.addEventListener("catalog:open:clicked", () => {
  if (catalog.value) {
    var collapsed = catalog.value.getCollapsed();
    catalog.value.setCollapsed(!collapsed);
  }
});

onMounted(() => {
  emit('ready');
  if (props.visibility) {
    map.addControl(catalog.value);
    map.addControl(preview.value);
    log.info("CatalogManager mounted", catalog.value);
    var el = catalog.value.element.querySelector("button[id^=GPshowCatalogPicto-]");
    el.classList.remove('fr-btn--tertiary');
    el.classList.remove('gpf-btn--tertiary');
    el.classList.remove('gpf-btn--icon');
    el.classList.add('gpf-btn--primary');
    if (props.disabled) {
      el.setAttribute("disabled", "true");
    }
    /** abonnement au widget 
     * @fires catalog:loaded
     * @fires catalog:layer:add
     * @fires catalog:layer:remove
     */
    catalog.value.on('catalog:loaded', onCatalogLoaded);
    catalog.value.on('catalog:layer:add', onCatalogLayerAdd);
    catalog.value.on('catalog:layer:remove', onCatalogLayerRemove);
  }
})

onBeforeUpdate(() => {
  log.info("CatalogManager updated", catalog.value);
  if (!props.visibility) {
    map.removeControl(preview.value);
    map.removeControl(catalog.value);
  }
})

onUpdated(() => {
  if (props.visibility) {
    map.addControl(catalog.value);
    map.addControl(preview.value);
  log.info("CatalogManager updated", catalog.value);
    /** abonnement au widget 
     * @fires catalog:loaded
     * @fires catalog:layer:add
     * @fires catalog:layer:remove
     */
    catalog.value.on('catalog:loaded', onCatalogLoaded);
    catalog.value.on('catalog:layer:add', onCatalogLayerAdd);
    catalog.value.on('catalog:layer:remove', onCatalogLayerRemove);
  }
})
/** 
 * Gestionnaires d'evenement sur les abonnements
 * @param {Event} e 
 */
const onCatalogLoaded = (e) => {
  log.info("catalog:loaded", e);
  // TODO
  // synchroniser le catalogue avec les couches du store !
}
const onCatalogLayerAdd = (e) => {
  log.info("catalog:layer:add", e);
  var id = dataStore.getLayerIdByName(e.name, e.service);
  if (id) {
    mapStore.addLayer(id);
  }
}
const onCatalogLayerRemove = (e) => {
  log.info("catalog:layer:remove", e);
  var id = dataStore.getLayerIdByName(e.name, e.service);
  if (id) {
    mapStore.removeLayer(id);
  }
}

watch(
  () => props.visibility,
  (visible) => {
    if (visible) {
      emit('ready');
    }
  }
);

</script>

<template>
  <div />
</template>

<style lang="scss">
@use "@/assets/variables" as *;

.gpf-widget[id^="GPcatalog"] {
  button[id^=GPshowCatalogPicto-] {
    background-color: var(--background-action-high-blue-france);
    box-shadow: inset 0 0 0 $widget-btn-padding var(--background-action-high-blue-france);
  }
  button[id^=GPshowCatalogPicto-][aria-pressed=true],
  button[id^=GPshowCatalogPicto-][aria-pressed=true]:not(:disabled):hover {
    background-color: var(--hover-tint);
  }
}
// autorise une hauteur maximale disponible
// et cree un scroll sur la liste
[id^=GPcatalogPanel-] {
  overflow: auto;
}
.gpf-catalog-tabs-fixe,
.gpf-catalog-tabs-fixe-with-bar {
  --tabs-height: 100% !important;
  height: var(--tabs-height); // réapplique pour aider purgecss
}
#GPcatalogContainerTabs .fr-tabs__panel {
  height: initial;
  max-height: 100% !important;
  overflow: initial !important;
}
</style>
