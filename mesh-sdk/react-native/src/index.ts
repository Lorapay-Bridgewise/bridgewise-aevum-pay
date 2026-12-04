import { NativeEventEmitter, PermissionsAndroid, type EmitterSubscription, type Permission } from 'react-native';
import { fromBase64, publicKeyText, toBase64, utf8 } from './bytes';
import { nativeMesh, type NativeBridgewiseMesh, type NativeConfig } from './native';

/**
 * Bridgewise Mesh for React Native (Android). The mesh runs natively: it keeps relaying for
 * nearby phones, and uploading for them when this phone is online, with no JavaScript running
 * (also in the background, with setRelayInBackground). JavaScript configures it and sends.
 *
 * ```ts
 * import { BridgewiseMesh } from '@bridgewise/mesh-react-native';
 * await BridgewiseMesh.init({ appKey: 'mk_live_…', baseUrl: '<from the portal>' });
 * if (await BridgewiseMesh.requestPermissions()) await BridgewiseMesh.start();
 * const reply = await BridgewiseMesh.sendData(JSON.stringify({ order: 42 }), { contentType: 'application/json' });
 * ```
 */

export type MeshConfig = {
  /** Your app key from the Bridgewise Mesh portal (mk_test_… or mk_live_…). */
  appKey: string;
  /** The Bridgewise Mesh Cloud URL from the portal. */
  baseUrl: string;
  /** The Cloud's keys (PEM or base64 SPKI), trusted before the first registration. Default: built in. */
  cloudPublicKey?: string;
  cloudSigningKey?: string;
  /** Frame-mode organisations: your own keys, whose replies this app expects before it has ever been online. */
  pinnedSigners?: (string | Uint8Array)[];
  /** The notification shown while relaying in the background. */
  notification?: { title?: string; text?: string; channelName?: string };
  /** Mesh events to Logcat (tag BridgewiseMesh). Never logs keys or message contents. */
  logging?: boolean;
};

/** Why the mesh can't start: tell the person what to do. */
export type StartErrorCode = 'unsupported' | 'permission_denied' | 'bluetooth_off' | 'location_off' | 'not_initialised' | 'failed';

export class MeshStartError extends Error {
  constructor(
    readonly code: StartErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'MeshStartError';
  }
}

export type MeshStats = { relayed: number; uploaded: number; dropped: number; peers: number; registered: boolean; nodeId: string };

/** status: "delivered" (body = your backend's answer), "failed" (see code) or "timeout". */
export type DataReply = { status: 'delivered' | 'failed' | 'timeout'; body: Uint8Array | null; contentType: string | null; code: string | null; message: string | null };

/**
 * Proof for your own backend that this phone is mesh install `nodeId` (see the README, "Rewarding
 * your users"). Signed by the install's key over
 * "bwmesh-install-proof-v1\n{appKey}\n{nodeId}\n{timestampMs}\n{context}".
 */
export type InstallProof = { nodeId: string; appKey: string; publicKey: string; timestampMs: number; context: string; signature: string };

export type SendOptions = {
  timeoutMs?: number;
  /** Stop waiting; the promise resolves as if it timed out. */
  signal?: AbortSignal;
};

export type SendFrameOptions = SendOptions & {
  /** Only a reply signed by one of these keys counts (raw point, PEM or base64 SPKI). Default: any key this phone trusts. */
  expectSignedBy?: (string | Uint8Array)[];
  /** How often to send again while no reply has come. Default 15 s. */
  resendEveryMs?: number;
  /** Each time the frame goes out, with the number of nearby phones it reached. */
  onBroadcast?: (peers: number) => void;
};

/** What apps use; FakeMesh (`@bridgewise/mesh-react-native/testing`) implements it for tests. */
export interface Mesh {
  /** Whether this build and phone can run the mesh (the native module is linked and there's Bluetooth LE). */
  isSupported(): boolean;
  init(config: MeshConfig): Promise<void>;
  /** Android 12+: "Nearby devices"; older: location (BLE scans need it; the SDK never reads it). */
  requiredPermissions(): string[];
  missingPermissions(): Promise<string[]>;
  /** Asks for the missing permissions. Resolves whether all are granted. */
  requestPermissions(): Promise<boolean>;
  /** Starts relaying. Never asks for anything. Rejects with MeshStartError. */
  start(): Promise<void>;
  stop(): Promise<void>;
  isRunning(): boolean;
  /** Keep relaying with the app in the background (a quiet notification). Resolves whether it is on. */
  setRelayInBackground(enabled: boolean): Promise<boolean>;
  peerCount(): number;
  stats(): Promise<MeshStats>;
  /** Your app's data (≤ 2048 bytes) to your backend's webhook through nearby phones, and its answer back. */
  sendData(body: Uint8Array | string, options?: SendOptions & { contentType?: string }): Promise<DataReply>;
  /** A request frame your app built and signed (frame-mode organisations). Resolves with the reply frame, or null. */
  sendFrame(frame: Uint8Array, options?: SendFrameOptions): Promise<Uint8Array | null>;
  /** Null until this install has registered with the Cloud (once, online). */
  proveInstall(context: string): Promise<InstallProof | null>;
  onPeersChanged(listener: (count: number) => void): () => void;
  onRegistered(listener: (nodeId: string) => void): () => void;
}

export const DEFAULT_TIMEOUT_MS = 90_000;
export const DEFAULT_RESEND_EVERY_MS = 15_000;
export const MAX_DATA_BYTES = 2048;

const START_CODES: StartErrorCode[] = ['unsupported', 'permission_denied', 'bluetooth_off', 'location_off', 'not_initialised'];

function startError(e: unknown): MeshStartError {
  const code = (e as { code?: string } | null)?.code;
  const known = START_CODES.find(c => c === code) ?? 'failed';
  const message = e instanceof Error ? e.message : 'The mesh could not start.';
  return new MeshStartError(known, message);
}

let nextId = 0;
function requestId(): string {
  nextId += 1;
  return `r${Date.now().toString(36)}${nextId.toString(36)}`;
}

/** The real mesh, over the native module. */
export class NativeMesh implements Mesh {
  private emitter: NativeEventEmitter | null = null;

  constructor(private readonly native: NativeBridgewiseMesh | null) {}

  private requireNative(): NativeBridgewiseMesh {
    if (!this.native) {
      throw new MeshStartError('unsupported', 'Bridgewise Mesh is not available in this build (Android only).');
    }
    return this.native;
  }

  private events(): NativeEventEmitter {
    this.emitter ??= new NativeEventEmitter(this.requireNative() as never);
    return this.emitter;
  }

  isSupported(): boolean {
    try {
      return !!this.native && this.native.isSupported();
    } catch {
      return false;
    }
  }

  async init(config: MeshConfig): Promise<void> {
    const native: NativeConfig = {
      appKey: config.appKey,
      baseUrl: config.baseUrl,
      cloudPublicKey: config.cloudPublicKey ?? null,
      cloudSigningKey: config.cloudSigningKey ?? null,
      pinnedSigners: (config.pinnedSigners ?? []).map(publicKeyText),
      notificationTitle: config.notification?.title ?? null,
      notificationText: config.notification?.text ?? null,
      notificationChannelName: config.notification?.channelName ?? null,
      logging: config.logging ?? false,
    };
    await this.requireNative().init(native);
  }

  requiredPermissions(): string[] {
    return this.native ? this.native.requiredPermissions() : [];
  }

  async missingPermissions(): Promise<string[]> {
    return this.native ? this.native.missingPermissions() : [];
  }

  async requestPermissions(): Promise<boolean> {
    const missing = await this.missingPermissions();
    if (missing.length === 0) {
      return true;
    }
    const result = await PermissionsAndroid.requestMultiple(missing as Permission[]);
    return missing.every(p => result[p as Permission] === PermissionsAndroid.RESULTS.GRANTED);
  }

  async start(): Promise<void> {
    try {
      await this.requireNative().start();
    } catch (e) {
      throw e instanceof MeshStartError ? e : startError(e);
    }
  }

  async stop(): Promise<void> {
    await this.native?.stop();
  }

  isRunning(): boolean {
    return !!this.native && this.native.isRunning();
  }

  async setRelayInBackground(enabled: boolean): Promise<boolean> {
    return this.native ? this.native.setRelayInBackground(enabled) : false;
  }

  peerCount(): number {
    return this.native ? this.native.peerCount() : 0;
  }

  async stats(): Promise<MeshStats> {
    return this.requireNative().stats();
  }

  async sendData(body: Uint8Array | string, options: SendOptions & { contentType?: string } = {}): Promise<DataReply> {
    const bytes = typeof body === 'string' ? utf8(body) : body;
    if (bytes.length > MAX_DATA_BYTES) {
      return { status: 'failed', body: null, contentType: null, code: 'body_too_large', message: `At most ${MAX_DATA_BYTES} bytes can be sent through the mesh.` };
    }
    const native = this.requireNative();
    const id = requestId();
    const cancel = this.whenAborted(options.signal, id);
    try {
      const r = await native.sendData(id, toBase64(bytes), options.contentType ?? null, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
      return {
        status: r.status === 'delivered' || r.status === 'timeout' ? r.status : 'failed',
        body: r.body ? fromBase64(r.body) : null,
        contentType: r.contentType,
        code: r.code,
        message: r.message,
      };
    } finally {
      cancel();
    }
  }

  async sendFrame(frame: Uint8Array, options: SendFrameOptions = {}): Promise<Uint8Array | null> {
    const native = this.requireNative();
    const id = requestId();
    const signers = (options.expectSignedBy ?? []).map(publicKeyText);
    let broadcasts: EmitterSubscription | null = null;
    if (options.onBroadcast) {
      const cb = options.onBroadcast;
      broadcasts = this.events().addListener('BridgewiseMeshBroadcast', raw => {
        const e = raw as { requestId: string; peers: number };
        if (e.requestId === id) {
          cb(e.peers);
        }
      });
    }
    const cancel = this.whenAborted(options.signal, id);
    try {
      const reply = await native.sendFrame(id, toBase64(frame), signers, options.timeoutMs ?? DEFAULT_TIMEOUT_MS, options.resendEveryMs ?? DEFAULT_RESEND_EVERY_MS);
      return reply ? fromBase64(reply) : null;
    } finally {
      cancel();
      broadcasts?.remove();
    }
  }

  async proveInstall(context: string): Promise<InstallProof | null> {
    return this.requireNative().proveInstall(context);
  }

  onPeersChanged(listener: (count: number) => void): () => void {
    if (!this.native) {
      return () => undefined;
    }
    const sub = this.events().addListener('BridgewiseMeshPeers', raw => listener((raw as { count: number }).count));
    return () => sub.remove();
  }

  onRegistered(listener: (nodeId: string) => void): () => void {
    if (!this.native) {
      return () => undefined;
    }
    const sub = this.events().addListener('BridgewiseMeshRegistered', raw => listener((raw as { nodeId: string }).nodeId));
    return () => sub.remove();
  }

  /** Cancels the native request when `signal` aborts; returns a function that stops listening. */
  private whenAborted(signal: AbortSignal | undefined, id: string): () => void {
    if (!signal) {
      return () => undefined;
    }
    const onAbort = () => this.native?.cancel(id);
    if (signal.aborted) {
      onAbort();
      return () => undefined;
    }
    signal.addEventListener('abort', onAbort);
    return () => signal.removeEventListener('abort', onAbort);
  }
}

export const BridgewiseMesh: Mesh = new NativeMesh(nativeMesh());

export { fromBase64, publicKeyText, toBase64 } from './bytes';
