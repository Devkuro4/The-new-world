import {restoreBandwidth,flushBandwidth} from './bandwidth.ts';
import crypto from 'node:crypto';
import { autoResumeBaileysIfSaved, pauseBaileysForStandby } from './baileysManager.ts';
import { restoreCloudState, flushStateNow } from './botEngine.ts';
import { cloudEnabled, flushBotSnapshot, readCloud, writeCloud } from './supabaseStore.ts';

const CONTROL_KEY = 'runtime-control-v1';
const POLL_MS = Math.max(3000, Number(process.env.INSTANCE_POLL_MS) || 5000);
const instanceId = process.env.INSTANCE_ID?.trim() || 'primary';
const instanceLabel = process.env.INSTANCE_LABEL?.trim() || instanceId;
const peerInstanceId = process.env.PEER_INSTANCE_ID?.trim() || '';
const peerInstanceLabel = process.env.PEER_INSTANCE_LABEL?.trim() || peerInstanceId;
const peerBaseUrl = process.env.PEER_BASE_URL?.trim().replace(/\/+$/, '') || '';
const defaultActiveInstance = process.env.DEFAULT_ACTIVE_INSTANCE?.trim() || instanceId;
const SWITCH_STALE_MS = Math.max(20_000, POLL_MS * 3);

interface ControlRecord {
  activeInstance: string | null;
  targetInstance?: string | null;
  phase: 'active' | 'switching';
  switchId?: string;
  updatedAt: string;
}

export interface RuntimeStatus {
  configured: boolean;
  instanceId: string;
  instanceLabel: string;
  peerInstanceId: string | null;
  peerInstanceLabel: string | null;
  peerBaseUrl: string | null;
  activeInstance: string | null;
  targetInstance: string | null;
  phase: 'active' | 'switching';
  isActive: boolean;
  lastCheckedAt: string | null;
  lastError: string | null;
}

const configured = cloudEnabled && Boolean(process.env.INSTANCE_ID?.trim() && peerInstanceId && peerBaseUrl);
let record: ControlRecord = {
  activeInstance: configured ? null : instanceId,
  phase: 'active',
  updatedAt: new Date().toISOString(),
};
let lastCheckedAt: string | null = null;
let lastError: string | null = null;
let pollTimer: NodeJS.Timeout | null = null;
let transition: Promise<void> = Promise.resolve();
let connectionMode: 'unknown' | 'active' | 'standby' = 'unknown';

function validRecord(value: unknown): value is ControlRecord {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<ControlRecord>;
  return (row.activeInstance === null || typeof row.activeInstance === 'string')
    && (row.phase === 'active' || row.phase === 'switching')
    && typeof row.updatedAt === 'string';
}

function setConnectionForRecord(next: ControlRecord): Promise<void> {
  transition = transition.then(async () => {
    if (next.phase === 'active' && next.activeInstance === instanceId) {
      if (connectionMode === 'active') return;
      // A warm standby may have an old in-memory snapshot. Reload the newest
      // shared progress before it accepts any WhatsApp commands.
      await restoreCloudState();
      await restoreBandwidth();
      await autoResumeBaileysIfSaved();
      connectionMode = 'active';
    } else {
      if (connectionMode === 'standby') return;
      await pauseBaileysForStandby();
      // Let an in-flight command finish, then force its newest snapshot to
      // Supabase before the replacement instance reloads it.
      if (connectionMode === 'active') {
        await new Promise(resolve => setTimeout(resolve, 1000));
        flushStateNow();
        await Promise.all([flushBotSnapshot(),flushBandwidth()]);
      }
      connectionMode = 'standby';
    }
  }).catch(error => {
    lastError = error instanceof Error ? error.message : 'Unable to change WhatsApp server state.';
  });
  return transition;
}

async function saveControl(next: ControlRecord): Promise<void> {
  await writeCloud(CONTROL_KEY, JSON.stringify(next));
  record = next;
  lastCheckedAt = new Date().toISOString();
  await setConnectionForRecord(next);
}

export function getRuntimeStatus(): RuntimeStatus {
  return {
    configured,
    instanceId,
    instanceLabel,
    peerInstanceId: peerInstanceId || null,
    peerInstanceLabel: peerInstanceLabel || null,
    peerBaseUrl: peerBaseUrl || null,
    activeInstance: record.activeInstance,
    targetInstance: record.targetInstance || null,
    phase: record.phase,
    isActive: record.phase === 'active' && record.activeInstance === instanceId,
    lastCheckedAt,
    lastError,
  };
}

export async function refreshRuntimeControl(): Promise<RuntimeStatus> {
  if (!configured) return getRuntimeStatus();
  try {
    const raw = await readCloud(CONTROL_KEY);
    if (!raw) {
      await saveControl({
        activeInstance: defaultActiveInstance,
        phase: 'active',
        updatedAt: new Date().toISOString(),
      });
    } else {
      const parsed: unknown = JSON.parse(raw);
      if (!validRecord(parsed)) throw new Error('The shared runtime control record is invalid.');
      const age = Date.now() - Date.parse(parsed.updatedAt);
      if (parsed.phase === 'switching' && parsed.targetInstance && age > SWITCH_STALE_MS) {
        await saveControl({
          activeInstance: parsed.targetInstance,
          targetInstance: null,
          phase: 'active',
          updatedAt: new Date().toISOString(),
        });
        lastError = null;
        return getRuntimeStatus();
      }
      record = parsed;
      lastCheckedAt = new Date().toISOString();
      lastError = null;
      await setConnectionForRecord(record);
    }
  } catch (error) {
    lastError = error instanceof Error ? error.message : 'Unable to read shared runtime control.';
  }
  return getRuntimeStatus();
}

async function wakePeer(): Promise<void> {
  const deadline = Date.now() + 90_000;
  let errorMessage = 'The other server did not respond.';
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${peerBaseUrl}/api/health`, { signal: AbortSignal.timeout(15_000) });
      if (response.ok) {
        const health = await response.json() as { runtime?: { instanceId?: string } };
        if (!health.runtime?.instanceId || health.runtime.instanceId === peerInstanceId) return;
        errorMessage = `The peer URL belongs to ${health.runtime.instanceId}, not ${peerInstanceId}.`;
        break;
      }
      errorMessage = `The other server returned HTTP ${response.status}.`;
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : errorMessage;
    }
    await new Promise(resolve => setTimeout(resolve, 2500));
  }
  throw new Error(`Could not wake the other server: ${errorMessage}`);
}

export async function switchRuntime(targetInstance: string): Promise<RuntimeStatus> {
  if (!configured) throw new Error('Configure INSTANCE_ID, PEER_INSTANCE_ID and PEER_BASE_URL on both servers first.');
  if (targetInstance !== instanceId && targetInstance !== peerInstanceId) throw new Error('Unknown target server.');
  if (targetInstance === peerInstanceId) await wakePeer();

  const switchId = crypto.randomUUID();
  const switching: ControlRecord = {
    activeInstance: null,
    targetInstance,
    phase: 'switching',
    switchId,
    updatedAt: new Date().toISOString(),
  };
  await saveControl(switching);

  // Give the previously active process enough time to observe the shared
  // standby state and close its socket before the target connects.
  await new Promise(resolve => setTimeout(resolve, POLL_MS + 1500));
  const latestRaw = await readCloud(CONTROL_KEY);
  const latest = latestRaw ? JSON.parse(latestRaw) as Partial<ControlRecord> : null;
  if (latest?.switchId !== switchId) throw new Error('Another server switch replaced this request. Refresh and try again.');

  await saveControl({
    activeInstance: targetInstance,
    targetInstance: null,
    phase: 'active',
    updatedAt: new Date().toISOString(),
  });
  lastError = null;
  return getRuntimeStatus();
}

export async function startRuntimeControl(): Promise<RuntimeStatus> {
  if (!configured) {
    await autoResumeBaileysIfSaved();
    connectionMode = 'active';
    return getRuntimeStatus();
  }
  const status = await refreshRuntimeControl();
  if (configured && !pollTimer) {
    pollTimer = setInterval(() => { void refreshRuntimeControl(); }, POLL_MS);
    pollTimer.unref();
  }
  return status;
}
