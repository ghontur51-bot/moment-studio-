import { io, Socket } from 'socket.io-client';
import { DeviceRole, SOCKET_EVENTS } from '../../shared/types';

let socketInstance: Socket | null = null;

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

export function registerClientRole(role: DeviceRole, isFullscreen = false): Socket {
  const socket = getSocket();
  const emitRegister = () => {
    socket.emit(SOCKET_EVENTS.CLIENT_REGISTER, { role, isFullscreen });
  };
  if (socket.connected) {
    emitRegister();
  }
  socket.off('connect', emitRegister);
  socket.on('connect', emitRegister);
  return socket;
}
