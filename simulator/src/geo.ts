const EARTH_RADIUS_M = 6_371_000;

const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

export function movePosition(
  lat: number,
  lon: number,
  headingDeg: number,
  distanceM: number
) {
  const angular = distanceM / EARTH_RADIUS_M;
  const heading = toRad(headingDeg);
  const dLat = angular * Math.cos(heading);
  const dLon = (angular * Math.sin(heading)) / Math.cos(toRad(lat));
  
  return {
    lat: lat + toDeg(dLat),
    lon: lon + toDeg(dLon)
  }
}