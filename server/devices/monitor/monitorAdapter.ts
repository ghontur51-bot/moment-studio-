import { DeviceStatusSummary } from '../../../shared/types';

interface ConnectedDisplay {
  socketId: string;
  lastHeartbeat: number;
  isFullscreen: boolean;
}

class MonitorAdapter {
  private displays = new Map<string, ConnectedDisplay>();
  private readonly HEARTBEAT_TIMEOUT_MS = 9000;

  public registerHeartbeat(socketId: string, isFullscreen: boolean): DeviceStatusSummary {
    return this.registerHeartbeatTracked(socketId, isFullscreen).status;
  }

  public registerHeartbeatTracked(
    socketId: string,
    isFullscreen: boolean
  ): { status: DeviceStatusSummary; changed: boolean } {
    const prev = this.displays.get(socketId);
    const changed = !prev || prev.isFullscreen !== isFullscreen;
    this.displays.set(socketId, {
      socketId,
      lastHeartbeat: Date.now(),
      isFullscreen,
    });
    return { status: this.getStatus(), changed };
  }

  public removeDisplay(socketId: string): DeviceStatusSummary {
    this.displays.delete(socketId);
    return this.getStatus();
  }

  public pruneStale(): boolean {
    const now = Date.now();
    let changed = false;
    for (const [id, entry] of this.displays.entries()) {
      if (now - entry.lastHeartbeat > this.HEARTBEAT_TIMEOUT_MS) {
        this.displays.delete(id);
        changed = true;
      }
    }
    return changed;
  }

  public getStatus(): DeviceStatusSummary {
    this.pruneStale();
    const count = this.displays.size;
    if (count === 0) {
      return {
        state: 'disconnected',
        label: 'External Display Off',
        detail: 'Open /display on your HDMI monitor window',
        updatedAt: Date.now(),
      };
    }
    const anyFullscreen = Array.from(this.displays.values()).some((d) => d.isFullscreen);
    return {
      state: 'connected',
      label: anyFullscreen ? 'Display Active (Fullscreen)' : 'Display Active (Windowed)',
      detail: `${count} active display window${count > 1 ? 's' : ''}`,
      updatedAt: Date.now(),
    };
  }
}

export const monitorAdapter = new MonitorAdapter();
