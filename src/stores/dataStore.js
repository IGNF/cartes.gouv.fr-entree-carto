import {
  defineStore
} from 'pinia';
import { shallowRef } from 'vue';
import { useCacheBuster } from '@/composables/cacheBuster';

/**
 * @description
 * Store des données
 * - les couches : layers filtrées ex. par type de service et projection
 * - les options générales
 * - tileMatrixSets
 * - contacts
 * - territoires : zones géographiques
 * - featured : c'est la mise en avant de certaines couches
 * - alertes
 * - topics : thématiques / producteurs
 */
export const useDataStore = defineStore('data', () => {
  const m_layers = shallowRef({});
  const m_generalOptions = ref({});
  const m_tileMatrixSets = shallowRef({});
  const m_contacts = ref({});
  const m_territories = ref([]);
  const m_featured = shallowRef([]);
  const m_alerts = ref([]);
  const m_topics = shallowRef([]);
  const isLoaded = ref(false);
  const error = ref("");
  const filterServices = "WMTS,WMS,TMS";
  const filterProjections = "IGNF:LAMB93,EPSG:2154";

  const themes = ref([])
  const producers = ref([])

  const m_thematics = computed(() => {
    let ret = []
    ret = [...new Set(Object.values(m_layers.value)
                .flatMap(layer => layer?.thematic || [])
                .filter(thematic => typeof thematic === 'string'))
          ].sort((a, b) => {
            if (a === 'Autres') return 1; // 'Autres' vient après b
            if (b === 'Autres') return -1; // a vient avant 'Autres'
            return a.localeCompare(b, 'fr', { sensitivity: 'base' })
          });
    // Structure : [["thematic1", [{layer1}, {layer2}, ...]], ...]
    ret = ret.map((thematic) => {
      return [thematic, getLayersByThematic(thematic)]
    })
    return ret
  });

  const m_producers = computed(() => {
    let ret = []
    ret = [...new Set(Object.values(m_layers.value)
                    .flatMap(layer => layer?.producer || [])
                    .filter(producer => typeof producer === 'string'))
          ].sort((a, b) => {
            if (a === 'Autres') return 1; // 'Autres' vient après b
            if (b === 'Autres') return -1; // a vient avant 'Autres'
            return a.localeCompare(b, 'fr', { sensitivity: 'base' })
          });
    // Structure : [["thematic1", [{layer1}, {layer2}, ...]], ...]
    return ret.map((producer) => {
      return [producer, getLayersByProducer(producer)]
    })
  });

  async function fetchJson(url, force = false, options = {}) {
    const { cache, bustCache = false } = options;
    const requestUrl = bustCache ? useCacheBuster(url) : url;
    const fetchOptions = cache ? { cache } : undefined;
    const response = await fetch(requestUrl, fetchOptions);
    if (!response.ok) {
      throw new Error(`Erreur HTTP (${response.status})`);
    }

    if (!force) {
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Format de réponse inattendu');
      }
    }

    return response.json();
  }

  async function loadTerritories() {
    const territoriesConfURL = import.meta.env.VITE_GPF_CONF_TERRITORIES;

    try {
      const response = await fetchJson(territoriesConfURL);
      if (!response || !Array.isArray(response.territories)) {
        throw new Error('Format des territoires invalide');
      }
      if (response.territories.length === 0) {
        throw new Error('Aucun territoire trouvé');
      }
      return response.territories;
    } catch {
      return null;
    }
  }

  async function loadAlertsWithFallback() {
    const alertsConfURL = import.meta.env.VITE_GPF_CONF_ALERTS;

    try {
      const alerts = await fetchJson(alertsConfURL, false, { cache: 'no-store', bustCache: true });
      if (!Array.isArray(alerts)) {
        throw new Error('Format des alertes invalide');
      }
      return alerts;
    } catch {
      // HACK : en attendant une source d'alertes dynamique, 
      // on retourne une liste vide pour éviter de planter l'app !
      // const fallbackAlerts = await fetchJson('data/alerts.json');
      // if (!Array.isArray(fallbackAlerts)) {
      //   throw new Error('Format des alertes invalide (fallback)');
      // }
      // return fallbackAlerts;
      return [];
    }
  }

  async function loadEntreeCartoWithFallback() {
    const isValidEntreeCartoConfig = (conf) => {
      return !!conf
        && typeof conf === 'object'
        && !Array.isArray(conf)
        && !!conf.layers
        && typeof conf.layers === 'object'
        && !!conf.generalOptions
        && typeof conf.generalOptions === 'object'
        && !!conf.tileMatrixSets
        && typeof conf.tileMatrixSets === 'object';
    }
    const entreeCartoConfURL = import.meta.env.VITE_GPF_CONF_ENTREE_CARTO;

    try {
      const entreeCarto = await fetchJson(entreeCartoConfURL, true);
      if (!isValidEntreeCartoConfig(entreeCarto)) {
        throw new Error('Format des données d\'entrée carto invalide');
      }
      return entreeCarto;
    } catch {
      const fallbackEntreeCarto = await fetchJson('data/entreeCarto.json', true);
      if (!isValidEntreeCartoConfig(fallbackEntreeCarto)) {
        throw new Error('Format des données d\'entrée carto invalide (fallback)');
      }
      return fallbackEntreeCarto;
    }
  }

  /**
   * @todo utiliser l'implementation officielle @link{https://vueuse.org/core/useFetch/}
   */
  async function fetchData() {
    try {
      const alerts = await loadAlertsWithFallback();
      m_alerts.value = alerts;

      const conf = await loadEntreeCartoWithFallback();
      m_territories.value = await loadTerritories() || conf.territories; // fallback to conf territories if fetch fails
      m_contacts.value = conf.contacts;
      m_featured.value = conf.featured || [];
      m_layers.value = conf.layers;
      m_generalOptions.value.apiKeys = {
        ...conf.generalOptions.apiKeys
      }
      m_tileMatrixSets.value = conf.tileMatrixSets;
      m_topics.value = conf.topics || [];

      isLoaded.value = true;
      return conf.layers;

    } catch (err) {
      console.error(err);
      isLoaded.value = false;
      error.value = err.message;
    }
  }

  function getTerritories() {
    return m_territories.value;
  }

  function getContacts() {
    return m_contacts.value;
  }

  function getAlerts() {
    return m_alerts.value.filter((alert) => alert.visibility.map);
  }

  function getThematics() {
    return m_thematics.value;
  }
  function getLayersByThematic(thematic) {
    const layersById = new Map(Object.entries(m_layers.value || {}));
    return Array.from(layersById.entries())
      .filter(([, layer]) => layer?.thematic?.includes(thematic))
      .map(([layerId]) => { return layerId })
  }

  function getProducers() {
    return m_producers.value;
  }

  function getLayersByProducer(producer) {
    const layersById = new Map(Object.entries(m_layers.value || {}));
    return Array.from(layersById.entries())
      .filter(([, layer]) => layer?.producer?.includes(producer))
      .map(layerID => { return layerID })
  }

  function getFeatured() {
    return m_featured.value;
  }

  function getLayers() {
    return m_layers.value;
  }

  function getLayersSignatures() {
    return Object.fromEntries(
      Object.entries(m_layers.value)
        .map(([, val]) => [val.name, val.serviceParams.id.split(":")[1]])
    );
  }

  function getLayerIdByName(name, service) {
    // Ex. OCSGE.COUVERTURE.2011$GEOPORTAIL:OGC:WMS
    // ID : {name}$GEOPORTAIL:(OGC|GPP):(WMTS|WMS|TMS|WFS)
    for (const key in m_layers.value) {
      if (Object.hasOwnProperty.call(m_layers.value, key)) {
        const l = m_layers.value[key];
        if (l.name === name && l.serviceParams.id.split(":")[1] === service) {
          const id = l.name + "$GEOPORTAIL:" + l.serviceParams.id
          return id;
        }
      }
    }
  }

  function getLayerByName(name, service) {
    const id = this.getLayerIdByName(name, service);
    return this.getLayerByID(id);
  }

  function getLayerByID(id) {
    const layersById = new Map(Object.entries(m_layers.value || {}));
    return layersById.get(id);
  }

  function getLayerByTitle(title) {
    return Object.values(m_layers.value).filter((layer) => {
      if (title && layer.title === title) {
        return layer;
      }
    })
  }

  function getLayerKeysByID(id) {
    var layerKeys = [];
    var resourcesByKey = m_generalOptions.value.apiKeys;
    for (var key in resourcesByKey) {
      var resourcesArray = resourcesByKey[key];
      resourcesArray.forEach(function (layerId) {
        if (layerId === id) {
          layerKeys.push(key);
        }
      });
    }
    return layerKeys;
  }

  function getLayerParamsByName(name, service) {
    var params = null;
    if ((service === "WMS" || Object.keys(this.getTileMatrixSets()).length !== 0) && Object.keys(this.getLayers()).length !== 0) {
      var id = this.getLayerIdByName(name, service);
      params = this.getLayerParamsByID(id);
    }
    return params;
  }

  function getLayerParamsByID(id) {
    const getCurrentOrFirst = (items) => {
      if (!items || items.length === 0) {
          return;
      }

      for (var i = 0; i < items.length; i++) {
          if (items[i].current === true) {
              return items[i];
          }
      }
      return items[0];
    }
    
    var params = null;
    if (id) {
      params = {};
      // get the layer Conf Object
      var l = this.getLayerByID(id);

      var keys = this.getLayerKeysByID(id);
      if (keys.length === 0) {
        return;
      }

      // get services params
      for (var i = 0; i < keys.length; i++) {
        // only one serverUrl is saved in Gp.Config : with multiKeys, we have to retrieve the key used in the serverUrl property
        const serverUrlByKey = new Map(Object.entries(l.serviceParams.serverUrl || {}));
        const serverUrl = serverUrlByKey.get(keys[i]);
        if (serverUrl) {
          params.url = serverUrl;
        }
      }

      var defaultStyle = getCurrentOrFirst(l.styles);
      params.styles = defaultStyle ? defaultStyle.name : "";

      params.version = l.serviceParams.version;
      var defaultFormat = getCurrentOrFirst(l.formats);
      params.format = defaultFormat ? defaultFormat.name : "";
      params.projection = l.defaultProjection;

      // get layer info and constraints
      params.minScale = l.globalConstraint.minScaleDenominator;
      params.maxScale = l.globalConstraint.maxScaleDenominator;
      params.extent = l.globalConstraint.bbox;
      params.legends = l.legends;
      params.title = l.title;
      params.description = l.description;

      // FIXME : Informations  non disponibles avec les getCap
      // params.metadata = l.getMetadata();
      // params.originators = l.getOriginators();
      // params.quicklookUrl = l.getQuicklookUrl();

      // WMTS : get the tileMatrixSetLimits
      if (l.wmtsOptions) {
        params.tileMatrixSetLimits = l.wmtsOptions.tileMatrixSetLimits;
        var TMSLink = l.wmtsOptions.tileMatrixSetLink;
        if (TMSLink) {
          params.TMSLink = TMSLink;
          var tmsConf = this.getTileMatrixSetByID(TMSLink);
          // TODO : Get matrix origin : Gp.Point = Object{x:Float, y:Float}
          // params.matrixOrigin = tmsConf.getTopLeftCorner();
          params.matrixIds = Object.keys(tmsConf.tileMatrices);
          params.tileMatrices = tmsConf.tileMatrices;
          // FIXME : pseudo mercator resolutions by default ? Mauvaise idée...
          params.nativeResolutions = tmsConf.nativeResolutions;
        }
      }
    }
    return params;
  }

  function getGlobalConstraintsByID(id) {
    var params = null;

    if (id) {
      // get layer configuration object
      var l = this.getLayerByID(id);
      params = {};
      // par défaut, les projections devraient être en Geographique
      // sauf si renseignée
      params.projection = l.globalConstraint.crs; 
      params.minScale = l.globalConstraint.minScaleDenominator;
      params.maxScale = l.globalConstraint.maxScaleDenominator;
      params.extent = l.globalConstraint.bbox;
    }

    return params;
  }

  function getGlobalConstraintsByName(name, service) {
    var id = this.getLayerIdByName(name, service);
    return this.getGlobalConstraintsByID(id);
  }

  function getTileMatrixSets() {
    return m_tileMatrixSets.value;
  }

  function getTileMatrixSetByID(id) {
    const tileMatrixSets = m_tileMatrixSets.value;
    for (const [key, value] of Object.entries(tileMatrixSets)) {
      if (!key.localeCompare(id)) {
        return value;
      }
    }
    return null;
  }

  function getTopics() {
    return m_topics.value;
  }

  return {
    error,
    isLoaded,
    filterProjections,
    filterServices,
    producers,
    themes,
    fetchData,
    getTerritories,
    getContacts,
    getAlerts,
    getLayersByThematic,
    getThematics,
    getLayersByProducer,
    getProducers,
    getFeatured,
    getLayers,
    getLayersSignatures,
    getLayerKeysByID,
    getLayerIdByName,
    getLayerByName,
    getLayerByID,
    getLayerByTitle,
    getTileMatrixSets,
    getTileMatrixSetByID,
    getLayerParamsByName,
    getLayerParamsByID,
    getGlobalConstraintsByID,
    getGlobalConstraintsByName,
    getTopics
  }
})
