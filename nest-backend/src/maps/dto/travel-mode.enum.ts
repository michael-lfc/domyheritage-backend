/**
 * How the traveller moves. The values are sent to Google as-is,
 * so they must match Google's Routes API travel modes.
 *
 * Note for Nigeria: Google has good road data for DRIVE and WALK,
 * but BICYCLE and TRANSIT coverage is patchy. When Google has no
 * data the API answers 404 "No route found" for that mode.
 */
export enum TravelMode {
  DRIVE = 'DRIVE',
  WALK = 'WALK',
  BICYCLE = 'BICYCLE',
  TRANSIT = 'TRANSIT',
}