import * as fs from "fs";
import * as path from "path";

const STATE_DIR = path.join(process.cwd(), "state");
const STATE_FILE = path.join(STATE_DIR, "transfer-state.json");

export interface TransferState {
  spotifyPlaylistId: string;
  spotifyPlaylistName: string;
  youtubePlaylistId: string;
  youtubePlaylistName: string;
  totalTracks: number;
  processedTracks: {
    index: number;
    title: string;
    artist: string;
    status: "success" | "failed" | "not_found";
    youtubeVideoId?: string;
  }[];
  lastUpdated: string;
}

export class StateManager {
  static ensureStateDir(): void {
    if (!fs.existsSync(STATE_DIR)) {
      fs.mkdirSync(STATE_DIR, { recursive: true });
    }
  }

  static saveState(state: TransferState): void {
    this.ensureStateDir();
    state.lastUpdated = new Date().toISOString();
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  }

  static loadState(): TransferState | null {
    if (!fs.existsSync(STATE_FILE)) {
      return null;
    }

    try {
      const data = fs.readFileSync(STATE_FILE, "utf-8");
      return JSON.parse(data);
    } catch (error) {
      console.error("Failed to load state:", error);
      return null;
    }
  }

  static clearState(): void {
    if (fs.existsSync(STATE_FILE)) {
      fs.unlinkSync(STATE_FILE);
    }
  }

  static hasState(): boolean {
    return fs.existsSync(STATE_FILE);
  }

  static getProgress(state: TransferState): {
    completed: number;
    failed: number;
    remaining: number;
    successRate: number;
  } {
    const completed = state.processedTracks.filter(
      (t) => t.status === "success",
    ).length;
    const failed = state.processedTracks.filter(
      (t) => t.status === "failed" || t.status === "not_found",
    ).length;
    const remaining = state.totalTracks - state.processedTracks.length;
    const successRate =
      state.processedTracks.length > 0
        ? (completed / state.processedTracks.length) * 100
        : 0;

    return { completed, failed, remaining, successRate };
  }
}
