import { publicKeyText, utf8 } from './bytes';
export type { DataReply, InstallProof, Mesh, MeshConfig, MeshStats, SendFrameOptions, SendOptions, StartErrorCode } from './index';
import { DEFAULT_TIMEOUT_MS, MAX_DATA_BYTES, MeshStartError, type DataReply, type InstallProof, type Mesh, type MeshConfig, type MeshStats, type SendFrameOptions, type SendOptions, type StartErrorCode } from './index';

/** In-memory Mesh used by app tests when the Android native module is unavailable. */
export class FakeMesh implements Mesh {
  config: MeshConfig | null = null;
  running = false;
  background = false;
  supported = true;
  peers = 1;
  registered = true;
  nodeId = '0102030405060708';
  missing: string[] = [];
  denyPermissions = false;
  failStartWith: StartErrorCode | null = null;
  instantTimeouts = true;
  readonly sentFrames: { frame: Uint8Array; expectSignedBy: string[] }[] = [];
  readonly sentData: { body: Uint8Array; contentType: string | null }[] = [];
  readonly stats_ = { relayed: 0, uploaded: 0, dropped: 0 };
  private frameHandler: (frame: Uint8Array) => Promise<Uint8Array | null> | Uint8Array | null = () => null;
  private dataHandler: (body: Uint8Array, contentType: string | null) => Promise<DataReply | null> | DataReply | null = () => null;
  private peerListeners = new Set<(count: number) => void>();
  private registeredListeners = new Set<(nodeId: string) => void>();
  answerFrames(handler: (frame: Uint8Array) => Promise<Uint8Array | null> | Uint8Array | null): this { this.frameHandler = handler; return this; }
  answerData(handler: (body: Uint8Array, contentType: string | null) => Promise<DataReply | null> | DataReply | null): this { this.dataHandler = handler; return this; }
  setPeers(count: number): void { this.peers = count; this.peerListeners.forEach(l => l(count)); }
  register(nodeId = this.nodeId): void { this.registered = true; this.nodeId = nodeId; this.registeredListeners.forEach(l => l(nodeId)); }
  isSupported(): boolean { return this.supported; }
  async init(config: MeshConfig): Promise<void> { this.config = config; }
  requiredPermissions(): string[] { return ['android.permission.BLUETOOTH_SCAN', 'android.permission.BLUETOOTH_ADVERTISE', 'android.permission.BLUETOOTH_CONNECT']; }
  async missingPermissions(): Promise<string[]> { return [...this.missing]; }
  async requestPermissions(): Promise<boolean> { if (!this.denyPermissions) this.missing = []; return this.missing.length === 0; }
  async start(): Promise<void> {
    if (!this.config) throw new MeshStartError('not_initialised', 'Call init() first.');
    if (!this.supported) throw new MeshStartError('unsupported', 'This device has no Bluetooth Low Energy.');
    if (this.missing.length > 0) throw new MeshStartError('permission_denied', 'Bluetooth permission is not granted.');
    const code = this.failStartWith; if (code) { this.failStartWith = null; throw new MeshStartError(code, `Fake start failure: ${code}`); }
    this.running = true;
  }
  async stop(): Promise<void> { this.running = false; this.background = false; }
  isRunning(): boolean { return this.running; }
  async setRelayInBackground(enabled: boolean): Promise<boolean> { this.background = enabled && this.running; return this.background; }
  peerCount(): number { return this.running ? this.peers : 0; }
  async stats(): Promise<MeshStats> { return { ...this.stats_, peers: this.peerCount(), registered: this.registered, nodeId: this.nodeId }; }
  async sendData(body: Uint8Array | string, options: SendOptions & { contentType?: string } = {}): Promise<DataReply> {
    const bytes = typeof body === 'string' ? utf8(body) : body;
    if (bytes.length > MAX_DATA_BYTES) return { status: 'failed', body: null, contentType: null, code: 'body_too_large', message: 'Too large.' };
    if (!this.registered) return { status: 'failed', body: null, contentType: null, code: 'not_registered', message: 'Not registered.' };
    this.sentData.push({ body: bytes, contentType: options.contentType ?? null });
    const reply = this.running ? await this.dataHandler(bytes, options.contentType ?? null) : null;
    if (reply) return reply;
    await this.waitOut(options);
    return { status: 'timeout', body: null, contentType: null, code: 'timeout', message: 'No answer through nearby devices in time.' };
  }
  async sendFrame(frame: Uint8Array, options: SendFrameOptions = {}): Promise<Uint8Array | null> {
    this.sentFrames.push({ frame, expectSignedBy: (options.expectSignedBy ?? []).map(publicKeyText) });
    if (!this.running) return null;
    options.onBroadcast?.(this.peers);
    if (options.signal?.aborted) return null;
    const reply = await this.frameHandler(frame);
    if (reply && !options.signal?.aborted) return reply;
    await this.waitOut(options); return null;
  }
  async proveInstall(context: string): Promise<InstallProof | null> {
    if (!this.registered) return null;
    return { nodeId: this.nodeId, appKey: this.config?.appKey ?? '', publicKey: 'fake-key', timestampMs: Date.now(), context, signature: 'fake-signature' };
  }
  onPeersChanged(listener: (count: number) => void): () => void { this.peerListeners.add(listener); return () => this.peerListeners.delete(listener); }
  onRegistered(listener: (nodeId: string) => void): () => void { this.registeredListeners.add(listener); return () => this.registeredListeners.delete(listener); }
  private waitOut(options: SendOptions): Promise<void> {
    if (this.instantTimeouts || options.signal?.aborted) return Promise.resolve();
    return new Promise(resolve => { const timer = setTimeout(resolve, options.timeoutMs ?? DEFAULT_TIMEOUT_MS); options.signal?.addEventListener('abort', () => { clearTimeout(timer); resolve(); }); });
  }
}
