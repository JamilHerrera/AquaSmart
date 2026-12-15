declare module 'js-aruco2' {
  export interface Corner { x: number; y: number }
  export interface Marker { id: number; corners: Corner[]; hammingDistance: number }
  export interface Dictionary { codeList: string[]; markSize: number; generateSVG(id: number): string }
  const library: { AR: { Detector: new (options: { dictionaryName: string; maxHammingDistance: number }) => {
    dictionary: Dictionary; detect(image: { width: number; height: number; data: Uint8ClampedArray }): Marker[]
  } } }
  export default library
}
declare module 'js-aruco2/src/posit1.js' {
  const library: { POS: { Posit: new (size: number, focal: number) => {
    pose(corners: { x: number; y: number }[]): { bestError: number; bestRotation: number[][]; bestTranslation: number[]; alternativeError: number; alternativeRotation: number[][]; alternativeTranslation: number[] }
  } } }
  export default library
}
