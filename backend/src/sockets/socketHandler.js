let ioInstance = null;

export function registerSocketHandler(io) {
  ioInstance = io;

  io.on('connection', (socket) => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);

    socket.on('join:call', ({ callId }) => {
      if (callId) {
        socket.join(`call:${callId}`);
      }
    });

    socket.on('disconnect', () => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });
}

export function emitCallEvent(event, payload) {
  if (!ioInstance) return;
  ioInstance.emit(event, payload);
}
