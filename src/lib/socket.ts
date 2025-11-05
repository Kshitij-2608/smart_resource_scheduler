import { Server } from 'socket.io';

interface Process {
  id: string;
  name: string;
  arrivalTime: number;
  burstTime: number;
  priority: number;
  remainingTime: number;
  status: 'waiting' | 'running' | 'completed';
  startTime?: number;
  endTime?: number;
}

interface SchedulingMetrics {
  avgWaitingTime: number;
  avgTurnaroundTime: number;
  avgResponseTime: number;
  cpuUtilization: number;
  throughput: number;
}

interface SchedulingUpdate {
  currentTime: number;
  currentProcess: Process | null;
  processes: Process[];
  metrics: SchedulingMetrics;
  algorithm: string;
  reasoning: string;
}

export const setupSocket = (io: Server) => {
  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    
    // Handle scheduling simulation events
    socket.on('join-scheduling-room', (roomId: string) => {
      socket.join(roomId);
      console.log(`Client ${socket.id} joined scheduling room: ${roomId}`);
      
      socket.emit('room-joined', {
        roomId,
        message: 'Successfully joined scheduling room'
      });
    });

    // Handle scheduling updates from clients
    socket.on('scheduling-update', (update: SchedulingUpdate) => {
      // Broadcast the update to all clients in the same room
      const rooms = Array.from(socket.rooms);
      const schedulingRoom = rooms.find(room => room !== socket.id);
      
      if (schedulingRoom) {
        socket.to(schedulingRoom).emit('scheduling-broadcast', update);
      }
    });

    // Handle process state changes
    socket.on('process-state-change', (data: {
      processId: string;
      newState: 'waiting' | 'running' | 'completed';
      timestamp: number;
    }) => {
      const rooms = Array.from(socket.rooms);
      const schedulingRoom = rooms.find(room => room !== socket.id);
      
      if (schedulingRoom) {
        socket.to(schedulingRoom).emit('process-state-changed', data);
      }
    });

    // Handle metrics updates
    socket.on('metrics-update', (metrics: SchedulingMetrics) => {
      const rooms = Array.from(socket.rooms);
      const schedulingRoom = rooms.find(room => room !== socket.id);
      
      if (schedulingRoom) {
        socket.to(schedulingRoom).emit('metrics-updated', metrics);
      }
    });

    // Handle simulation control events
    socket.on('simulation-start', (data: { roomId: string; algorithm: string }) => {
      socket.to(data.roomId).emit('simulation-started', {
        algorithm: data.algorithm,
        timestamp: new Date().toISOString()
      });
    });

    socket.on('simulation-stop', (roomId: string) => {
      socket.to(roomId).emit('simulation-stopped', {
        timestamp: new Date().toISOString()
      });
    });

    socket.on('simulation-reset', (roomId: string) => {
      socket.to(roomId).emit('simulation-reset', {
        timestamp: new Date().toISOString()
      });
    });

    // Handle process creation events
    socket.on('process-created', (data: {
      roomId: string;
      process: Process;
    }) => {
      socket.to(data.roomId).emit('process-added', {
        process: data.process,
        timestamp: new Date().toISOString()
      });
    });

    // Handle algorithm changes
    socket.on('algorithm-changed', (data: {
      roomId: string;
      algorithm: string;
    }) => {
      socket.to(data.roomId).emit('algorithm-updated', {
        algorithm: data.algorithm,
        timestamp: new Date().toISOString()
      });
    });

    // Handle real-time performance data streaming
    socket.on('request-performance-data', (roomId: string) => {
      // Simulate sending performance data updates
      const performanceInterval = setInterval(() => {
        if (!socket.connected) {
          clearInterval(performanceInterval);
          return;
        }

        const mockPerformanceData = {
          cpuUsage: Math.random() * 100,
          memoryUsage: Math.random() * 100,
          contextSwitches: Math.floor(Math.random() * 1000),
          throughput: Math.random() * 10,
          timestamp: new Date().toISOString()
        };

        socket.emit('performance-data', mockPerformanceData);
      }, 1000);

      // Store interval ID for cleanup
      socket.data.performanceInterval = performanceInterval;
    });

    // Handle stop performance data streaming
    socket.on('stop-performance-data', () => {
      if (socket.data.performanceInterval) {
        clearInterval(socket.data.performanceInterval);
        delete socket.data.performanceInterval;
      }
    });

    // Handle messages (legacy support)
    socket.on('message', (msg: { text: string; senderId: string }) => {
      // Echo: broadcast message only the client who send the message
      socket.emit('message', {
        text: `Echo: ${msg.text}`,
        senderId: 'system',
        timestamp: new Date().toISOString(),
      });
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
      
      // Clean up any intervals
      if (socket.data.performanceInterval) {
        clearInterval(socket.data.performanceInterval);
      }
    });

    // Send welcome message
    socket.emit('message', {
      text: 'Welcome to Smart Resource Scheduler WebSocket!',
      senderId: 'system',
      timestamp: new Date().toISOString(),
    });

    // Send initial connection info
    socket.emit('connection-established', {
      socketId: socket.id,
      timestamp: new Date().toISOString(),
      features: [
        'Real-time scheduling updates',
        'Process state synchronization',
        'Performance metrics streaming',
        'Multi-client collaboration'
      ]
    });
  });
};