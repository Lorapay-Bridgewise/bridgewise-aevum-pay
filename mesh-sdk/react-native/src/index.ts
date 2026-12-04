/**
 * Bridgewise Mesh React Native SDK Wrapper.
 *
 * This module provides the TypeScript interface and NativeModule bridge for the
 * Bridgewise Mesh SDK. The actual BLE mesh relay logic is contained in the
 * prebuilt, obfuscated AAR located in ../prebuilt/.
 *
 * This protects proprietary IP while allowing the app to function fully offline.
 */

import { NativeModules, Platform, NativeEventEmitter } from 'react-native';

const LINKING_ERROR =
  `The package '@bridgewise/mesh-react-native' doesn't seem to be linked. Make sure: \n\n` +
  Platform.select({ ios: "- You have run 'pod install'\n", default: '' }) +
  '- You rebuilt the app after installing the package\n' +
  '- You are not using Expo Go\n';

const BridgewiseMeshModule = NativeModules.BridgewiseMesh
  ? NativeModules.BridgewiseMesh
  : new Proxy(
      {},
      {
        get() {
          throw new Error(LINKING_ERROR);
        },
      }
    );

export type MeshConfig = {
  appKey: string;
  baseUrl: string;
  cloudPublicKey?: string;
  cloudSigningKey?: string;
  pinnedSigners?: (string | Uint8Array)[];
  notification?: { title?: string; text?: string; channelName?: string };
  logging?: boolean;
};

export type StartErrorCode =
  | 'unsupported'
  | 'permission_denied'
  | 'bluetooth_off'
  | 'location_off'
  | 'not_initialised'
  | 'failed';

export class MeshStartError extends Error {
  constructor(
    readonly code: StartErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'MeshStartError';
  }
}

export type MeshStats = {
  relayed: number;
  uploaded: number;
  dropped: number;
  peers: number;
  registered: boolean;
  nodeId: string;
};

export type DataReply = {
  status: 'delivered' | 'failed' | 'timeout';
  body: Uint8Array | null;
  contentType: string | null;
  code: string | null;
  message: string | null;
};

export type InstallProof = {
  nodeId: string;
  appKey: string;
  publicKey: string;
  timestampMs: number;
  context: string;
  signature: string;
};

export type SendOptions = {
  timeoutMs?: number;
  resendEveryMs?: number;
  maxBytes?: number;
};

export type SendFrameOptions = SendOptions & {
  frameType?: number;
};

export interface Mesh {
  isSupported(): boolean;
  init(config: MeshConfig): Promise<void>;
  requiredPermissions(): string[];
  missingPermissions(): Promise<string[]>;
  requestPermissions(): Promise<boolean>;
  start(): Promise<void>;
  stop(): Promise<void>;
  isRunning(): boolean;
  setRelayInBackground(enabled: boolean): Promise<boolean>;
  peerCount(): number;
  stats(): Promise<MeshStats>;
  sendData(body: Uint8Array | string, options?: SendOptions & { contentType?: string }): Promise<DataReply>;
  sendFrame(frame: Uint8Array, options?: SendFrameOptions): Promise<Uint8Array | null>;
  proveInstall(context: string): Promise<InstallProof | null>;
  onPeersChanged(listener: (count: number) => void): () => void;
  onRegistered(listener: (nodeId: string) => void): () => void;
}

class NativeMesh implements Mesh {
  private emitter: NativeEventEmitter;

  constructor() {
    this.emitter = new NativeEventEmitter(BridgewiseMeshModule);
  }

  isSupported(): boolean {
    return BridgewiseMeshModule.isSupported();
  }

  async init(config: MeshConfig): Promise<void> {
    return BridgewiseMeshModule.init(config);
  }

  requiredPermissions(): string[] {
    return BridgewiseMeshModule.requiredPermissions();
  }

  async missingPermissions(): Promise<string[]> {
    return BridgewiseMeshModule.missingPermissions();
  }

  async requestPermissions(): Promise<boolean> {
    return BridgewiseMeshModule.requestPermissions();
  }

  async start(): Promise<void> {
    try {
      await BridgewiseMeshModule.start();
    } catch (e: any) {
      const code = e?.code ?? 'failed';
      throw new MeshStartError(code, e?.message ?? 'Mesh start failed');
    }
  }

  async stop(): Promise<void> {
    return BridgewiseMeshModule.stop();
  }

  isRunning(): boolean {
    return BridgewiseMeshModule.isRunning();
  }

  async setRelayInBackground(enabled: boolean): Promise<boolean> {
    return BridgewiseMeshModule.setRelayInBackground(enabled);
  }

  peerCount(): number {
    return BridgewiseMeshModule.peerCount();
  }

  async stats(): Promise<MeshStats> {
    return BridgewiseMeshModule.stats();
  }

  async sendData(body: Uint8Array | string, options: SendOptions & { contentType?: string } = {}): Promise<DataReply> {
    const payload = typeof body === 'string' ? body : Array.from(body);
    return BridgewiseMeshModule.sendData(payload, options);
  }

  async sendFrame(frame: Uint8Array, options: SendFrameOptions = {}): Promise<Uint8Array | null> {
    const payload = Array.from(frame);
    const result = await BridgewiseMeshModule.sendFrame(payload, options);
    return result ? new Uint8Array(result) : null;
  }

  async proveInstall(context: string): Promise<InstallProof | null> {
    return BridgewiseMeshModule.proveInstall(context);
  }

  onPeersChanged(listener: (count: number) => void): () => void {
    const subscription = this.emitter.addListener('onPeersChanged', listener);
    return () => subscription.remove();
  }

  onRegistered(listener: (nodeId: string) => void): () => void {
    const subscription = this.emitter.addListener('onRegistered', listener);
    return () => subscription.remove();
  }
}

export const BridgewiseMesh: Mesh = new NativeMesh();
