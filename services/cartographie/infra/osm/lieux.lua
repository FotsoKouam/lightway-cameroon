-- Style osm2pgsql (sortie « flex ») : lieux recherchables du Cameroun (M4, Dev 2).
-- Charge les objets nommés utiles dans la table de travail import_osm.lieu_osm.
-- La fusion dans la table « Lieu » est faite ensuite par fusion-lieux.sql.
-- Correspondance OSM → TypeLieu : voir type_lieu() ci-dessous.

local lieux = osm2pgsql.define_table({
  name = 'lieu_osm',
  schema = 'import_osm',
  -- osm_type : N (nœud) ou W (chemin) ; avec osm_id, donne l'identifiant OSM du lieu
  ids = { type = 'any', type_column = 'osm_type', id_column = 'osm_id' },
  columns = {
    { column = 'nom', type = 'text', not_null = true },
    { column = 'type_lieu', type = 'text', not_null = true },
    -- Importance d'une localité (3 ville, 2 petite ville, 1 village, 0 sinon) :
    -- sert à choisir la ville de rattachement des autres lieux
    { column = 'rang', type = 'int', not_null = true },
    { column = 'adresse', type = 'text' },
    { column = 'geom', type = 'point', projection = 4326, not_null = true },
  },
})

local RANG_LOCALITE = { city = 3, town = 2, village = 1 }

-- Type de lieu d'un objet OSM, ou nil s'il n'est pas recherchable
local function type_lieu(tags)
  local amenity = tags.amenity
  if amenity == 'fuel' then return 'STATION_SERVICE' end
  if amenity == 'hospital' or amenity == 'clinic' then return 'HOPITAL' end
  if amenity == 'fire_station' or tags.emergency == 'ambulance_station' then return 'POSTE_SECOURS' end

  local tourism = tags.tourism
  if tourism == 'hotel' or tourism == 'motel' or tourism == 'guest_house' then return 'HOTEL' end

  if tags.barrier == 'toll_booth' then return 'PEAGE' end

  local highway = tags.highway
  if highway == 'rest_area' or highway == 'services' then return 'AIRE_REPOS' end

  local place = tags.place
  if RANG_LOCALITE[place] then return 'VILLE' end
  if place == 'suburb' or place == 'quarter' or place == 'neighbourhood' then return 'QUARTIER' end

  return nil
end

local function nom(tags)
  return tags['name:fr'] or tags.name
end

-- Adresse OSM (rue, ville) quand elle est renseignée ; sinon la fusion SQL ajoute la ville
-- la plus proche
local function adresse(tags)
  local parties = {}
  if tags['addr:street'] then table.insert(parties, tags['addr:street']) end
  if tags['addr:city'] then table.insert(parties, tags['addr:city']) end
  if #parties == 0 then return nil end
  return table.concat(parties, ', ')
end

local function inserer(object, geometrie)
  local type = type_lieu(object.tags)
  local n = nom(object.tags)
  if not type or not n then return end
  lieux:insert({
    nom = n,
    type_lieu = type,
    rang = (type == 'VILLE') and RANG_LOCALITE[object.tags.place] or 0,
    adresse = adresse(object.tags),
    geom = geometrie,
  })
end

function osm2pgsql.process_node(object)
  inserer(object, object:as_point())
end

-- Lieux dessinés comme surfaces (hôpital, aire de repos…) : on garde leur centre
function osm2pgsql.process_way(object)
  if not object.is_closed then return end
  inserer(object, object:as_polygon():centroid())
end
