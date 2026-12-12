import { generateChunkData, GeneratedChunkResult } from './chunkGenerator';
import {
  BuiltChunkMeshBuffers,
  ChunkMeshInput,
  buildChunkMeshBuffers,
  collectMeshTransferables,
} from './chunkMesher';

export type ChunkWorkerRequest =
  | {
      type: 'genChunk';
      jobId: number;
      cx: number;
      cz: number;
      seed: number;
      spentAltars: string[];
      chunkMods: [number, number][];
    }
  | {
      type: 'buildMesh';
      jobId: number;
      buildVersion: number;
      input: ChunkMeshInput;
    };

export type ChunkWorkerResponse =
  | {
      type: 'genChunkResult';
      jobId: number;
      result: GeneratedChunkResult;
    }
  | {
      type: 'buildMeshResult';
      jobId: number;
      buildVersion: number;
      built: BuiltChunkMeshBuffers;
    };

interface WorkerGlobalScopeLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(type: 'message', listener: (ev: MessageEvent<ChunkWorkerRequest>) => void): void;
}

const workerSelf = self as unknown as WorkerGlobalScopeLike;
const rawTerrainHeightCache = new Map<string, number>();

workerSelf.addEventListener('message', (ev: MessageEvent<ChunkWorkerRequest>) => {
  const msg = ev.data;
  if (msg.type === 'genChunk') {
    if (rawTerrainHeightCache.size > 4096) rawTerrainHeightCache.clear();
    const spentSet = new Set(msg.spentAltars);
    const result = generateChunkData(
      msg.cx,
      msg.cz,
      msg.seed,
      spentSet,
      msg.chunkMods,
      rawTerrainHeightCache,
    );
    const res: ChunkWorkerResponse = {
      type: 'genChunkResult',
      jobId: msg.jobId,
      result,
    };
    workerSelf.postMessage(res, [
      result.blocks.buffer,
      result.waterLevels.buffer,
      result.topSkyBlock.buffer,
      result.surfaceTop.buffer,
    ]);
  } else if (msg.type === 'buildMesh') {
    const built = buildChunkMeshBuffers(msg.input);
    const res: ChunkWorkerResponse = {
      type: 'buildMeshResult',
      jobId: msg.jobId,
      buildVersion: msg.buildVersion,
      built,
    };
    workerSelf.postMessage(res, collectMeshTransferables(built));
  }
});
