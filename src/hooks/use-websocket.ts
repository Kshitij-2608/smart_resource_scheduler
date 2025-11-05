'use client'

import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'

interface UseWebSocketOptions {
  url?: string
  roomId?: string
  onMessage?: (data: any) => void
  onConnect?: () => void
  onDisconnect?: () => void
  autoConnect?: boolean
}

interface WebSocketMessage {
  type: string
  data: any
  timestamp: string
}

export function useWebSocket(options: UseWebSocketOptions = {}) {
  const {
    roomId,
    onMessage,
    onConnect,
    onDisconnect,
    autoConnect = true
  } = options

  const [isConnected, setIsConnected] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected')
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null)
  const [error, setError] = useState<string | null>(null)

  const socketRef = useRef<Socket | null>(null)

  const connect = () => {
    try {
      setConnectionStatus('connecting')
      setError(null)

      socketRef.current = io({
        path: '/api/socketio',
      })

      socketRef.current.on('connect', () => {
        setIsConnected(true)
        setConnectionStatus('connected')
        onConnect?.()

        // Join room if roomId is provided
        if (roomId) {
          sendMessage('join-scheduling-room', roomId)
        }
      })

      // Listen for all message types
      socketRef.current.onAny((eventName, ...args) => {
        const message = {
          type: eventName,
          data: args[0],
          timestamp: new Date().toISOString()
        }
        setLastMessage(message)
        onMessage?.(message)
      })

      socketRef.current.on('disconnect', () => {
        setIsConnected(false)
        setConnectionStatus('disconnected')
        onDisconnect?.()
      })

      socketRef.current.on('connect_error', (err) => {
        console.error('Socket.IO connection error:', err)
        setError('Socket.IO connection error')
        setConnectionStatus('disconnected')
      })
    } catch (err) {
      console.error('Error creating Socket.IO connection:', err)
      setError('Failed to create Socket.IO connection')
      setConnectionStatus('disconnected')
    }
  }

  const disconnect = () => {
    if (socketRef.current) {
      socketRef.current.disconnect()
      socketRef.current = null
    }

    setIsConnected(false)
    setConnectionStatus('disconnected')
  }

  const sendMessage = (type: string, data: any) => {
    if (socketRef.current && socketRef.current.connected) {
      socketRef.current.emit(type, data)
    } else {
      console.warn('Socket.IO is not connected. Cannot send message.')
    }
  }

  // Scheduling-specific helper methods
  const joinSchedulingRoom = (roomId: string) => {
    sendMessage('join-scheduling-room', roomId)
  }

  const sendSchedulingUpdate = (update: any) => {
    sendMessage('scheduling-update', update)
  }

  const sendProcessStateChange = (processId: string, newState: string, timestamp: number) => {
    sendMessage('process-state-change', {
      processId,
      newState,
      timestamp
    })
  }

  const sendMetricsUpdate = (metrics: any) => {
    sendMessage('metrics-update', metrics)
  }

  const sendSimulationStart = (roomId: string, algorithm: string) => {
    sendMessage('simulation-start', { roomId, algorithm })
  }

  const sendSimulationStop = (roomId: string) => {
    sendMessage('simulation-stop', roomId)
  }

  const sendSimulationReset = (roomId: string) => {
    sendMessage('simulation-reset', roomId)
  }

  const sendProcessCreated = (roomId: string, process: any) => {
    sendMessage('process-created', { roomId, process })
  }

  const sendAlgorithmChanged = (roomId: string, algorithm: string) => {
    sendMessage('algorithm-changed', { roomId, algorithm })
  }

  const requestPerformanceData = (roomId: string) => {
    sendMessage('request-performance-data', roomId)
  }

  const stopPerformanceData = () => {
    sendMessage('stop-performance-data', null)
  }

  // Auto-connect on mount
  useEffect(() => {
    if (autoConnect) {
      connect()
    }

    return () => {
      disconnect()
    }
  }, [autoConnect])

  return {
    isConnected,
    connectionStatus,
    lastMessage,
    error,
    connect,
    disconnect,
    sendMessage,
    // Scheduling-specific methods
    joinSchedulingRoom,
    sendSchedulingUpdate,
    sendProcessStateChange,
    sendMetricsUpdate,
    sendSimulationStart,
    sendSimulationStop,
    sendSimulationReset,
    sendProcessCreated,
    sendAlgorithmChanged,
    requestPerformanceData,
    stopPerformanceData
  }
}