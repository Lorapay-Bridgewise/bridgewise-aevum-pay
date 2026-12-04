import { NativeModules } from 'react-native';

/**
 * The native module (android/src/main/java/io/bridgewise/mesh/reactnative/BridgewiseMeshModule.kt).
 * Bytes cross the bridge as base64. Events: "BridgewiseMeshPeers" {count},
 * "BridgewiseMeshRegistered" {nodeId}, "BridgewiseMeshBroadcast" {requestId, peers}.
 */
export type NativeConfig = {
  appKey: string;
  baseUrl: string;
  cloudPublicKey: string | null;
  cloudSigningKey: string | null;
  pinnedSigners: string[];
  notificationTitle: string | null;
  notificationText: string | null;
  notificationChannelName: string | null;
  logging: boolean;
};

export type NativeStats = { relayed: number; uploaded: number; dropped: number; peers: number; registered: boolean; nodeId: string };

export type NativeDataReply = { status: string; body: string | null; contentType: string | null; code: string | null; message: string | null };

export type NativeInstallProof = { nodeId: string; appKey: string; publicKey: string; timestampMs: number; context: string; signature: string };

export interface NativeBridgewiseMesh {
  isSupported(): boolean;
  requiredPermissions(): string[];
  missingPermissions(): Promise<string[]>;
  init(config: NativeConfig): Promise<void>;
  start(): Promise<void>;
  stop(): Promise<void>;
  isRunning(): boolean;
  setRelayInBackground(enabled: boolean): Promise<boolean>;
  peerCount(): number;
  stats(): Promise<NativeStats>;
  sendData(requestId: string, bodyBase64: string, contentType: string | null, timeoutMs: number): Promise<NativeDataReply>;
  sendFrame(requestId: string, frameBase64: string, expectSignedBy: string[], timeoutMs: number, resendEveryMs: number): Promise<string | null>;
  cancel(requestId: string): void;
  proveInstall(context: string): Promise<NativeInstallProof | null>;
  addListener(event: string): void;
  removeListeners(count: number): void;
}

/** Null where the native module isn't linked (iOS, web, a build without the SDK). */
export function nativeMesh(): NativeBridgewiseMesh | null {
  return (NativeModules.BridgewiseMesh as NativeBridgewiseMesh | undefined) ?? null;
}
