import { detectRegions, type DetectOptions } from './detect';

export interface WorkerRequest {
  gray: Uint8Array;
  width: number;
  height: number;
  options?: DetectOptions;
}

self.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const { gray, width, height, options } = ev.data;
  const map = detectRegions(gray, width, height, options);
  (self as unknown as Worker).postMessage(map, [
    map.labels.buffer,
    map.bounds.buffer,
    map.areas.buffer,
  ] as Transferable[]);
};
