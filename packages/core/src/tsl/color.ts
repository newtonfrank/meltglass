import { sRGBTransferEOTF, sRGBTransferOETF } from 'three/tsl';
import type { Node } from 'three/webgpu';

// three types both helpers as a bare Node, which loses the swizzles.
export const encodeSRGB = (linear: Node<'vec3'>) => sRGBTransferOETF(linear) as Node<'vec3'>;
export const decodeSRGB = (encoded: Node<'vec3'>) => sRGBTransferEOTF(encoded) as Node<'vec3'>;
