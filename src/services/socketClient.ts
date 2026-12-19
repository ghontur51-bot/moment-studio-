import { io, Socket } from 'socket.io-client';
import { BoothMode, DeviceRole, SOCKET_EVENTS } from '../../shared/types';

let socketInstance: Socket | null = null;
let lastConnectHandler: (() => void) | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io({
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 4000,
    });
  }
  return socketInstance;
}

export function registerClientRole(
  role: DeviceRole,
  isFullscreen = false,
  boothMode?: BoothMode
): Socket {
  const socket = getSocket();
  const emitRegister = () => {
    socket.emit(SOCKET_EVENTS.CLIENT_REGISTER, {
      role,
      isFullscreen,
      ...(boothMode ? { boothMode } : {}),
    });
  };
  if (lastConnectHandler) {
    socket.off('connect', lastConnectHandler);
  }
  lastConnectHandler = emitRegister;
  if (socket.connected) {
    emitRegister();
  }
  socket.on('connect', emitRegister);
  return socket;
}
