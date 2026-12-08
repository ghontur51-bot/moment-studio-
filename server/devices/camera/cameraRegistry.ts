import { CameraCapabilitiesInfo, DeviceStatusSummary } from '../../../shared/types';

class CameraRegistry {
  private status: DeviceStatusSummary = {
    state: 'initialising',
    label: 'Waiting for PC camera',
    detail: 'Open the PC console to initialize the webcam',
    updatedAt: Date.now(),
  };

  private capabilities: CameraCapabilitiesInfo | null = null;
  private hostSocketId: string | null = null;

  public updateStatus(
    socketId: string,
    status: Omit<DeviceStatusSummary, 'updatedAt'>,
    capabilities?: CameraCapabilitiesInfo | null
  ): DeviceStatusSummary {
    this.hostSocketId = socketId;
    this.status = {
      ...status,
      updatedAt: Date.now(),
    };
    if (capabilities !== undefined) {
      this.capabilities = capabilities;
    }
    return this.status;
  }

  public handleSocketDisconnected(socketId: string): boolean {
    if (this.hostSocketId === socketId) {
      this.hostSocketId = null;
      this.status = {
        state: 'disconnected',
        label: 'PC Host Disconnected',
        detail: 'Reconnect the PC window to restore camera feed',
        updatedAt: Date.now(),
      };
      return true;
    }
    return false;
  }

  public getStatus(): DeviceStatusSummary {
    return this.status;
  }

  public getCapabilities(): CameraCapabilitiesInfo | null {
    return this.capabilities;
  }
}

export const cameraRegistry = new CameraRegistry();
