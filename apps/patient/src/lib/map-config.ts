export const DEFAULT_MAP_TILE_URL =
  'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

export const DEFAULT_MAP_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export const DEFAULT_MAP_CENTER: [number, number] = [39.8283, -98.5795];
export const DEFAULT_MAP_ZOOM = 4;
export const CLINIC_FOCUS_ZOOM = 13;

export interface MapTileConfig {
  tileUrl: string;
  attribution: string;
  defaultCenter: [number, number];
  defaultZoom: number;
}

export function getMapTileConfig(): MapTileConfig {
  const tileUrl =
    process.env.NEXT_PUBLIC_MAP_TILE_URL?.trim() || DEFAULT_MAP_TILE_URL;
  const attribution =
    process.env.NEXT_PUBLIC_MAP_ATTRIBUTION?.trim() || DEFAULT_MAP_ATTRIBUTION;

  return {
    tileUrl,
    attribution,
    defaultCenter: DEFAULT_MAP_CENTER,
    defaultZoom: DEFAULT_MAP_ZOOM,
  };
}
