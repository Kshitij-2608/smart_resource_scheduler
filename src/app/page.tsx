'use client'

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useWebSocket } from '@/hooks/use-websocket';
import { Process, SchedulingAlgorithm, SchedulingMetrics, PerformanceData } from '@/types/scheduler';

const useSchedulerWebSocket = (roomId: string, messageHandler: (message: any) => void) => {
  const [isConnected, setIsConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');

  const handleWebSocketConnect = useCallback(() => {
    console.log('WebSocket connected');
    setIsConnected(true);
    setConnectionStatus('connected');
  }, []);

  const handleWebSocketDisconnect = useCallback(() => {
    console.log('WebSocket disconnected');
    setIsConnected(false);
    setConnectionStatus('disconnected');
  }, []);

  const webSocket = useWebSocket({
    roomId,
    onMessage: messageHandler,
    onConnect: handleWebSocketConnect,
    onDisconnect: handleWebSocketDisconnect
  });

  const sendProcessCreated = useCallback((roomId: string, process: Process) => {
    webSocket.sendMessage('process-created', { roomId, process });
  }, [webSocket]);

  const sendAlgorithmChanged = useCallback((roomId: string, algorithm: string) => {
    webSocket.sendMessage('algorithm-changed', { roomId, algorithm });
  }, [webSocket]);

  const sendSimulationStart = useCallback((roomId: string, algorithm: string) => {
    webSocket.sendMessage('simulation-start', { roomId, algorithm });
  }, [webSocket]);

  const sendSimulationStop = useCallback((roomId: string) => {
    webSocket.sendMessage('simulation-stop', { roomId });
  }, [webSocket]);

  const sendSimulationReset = useCallback((roomId: string) => {
    webSocket.sendMessage('simulation-reset', { roomId });
  }, [webSocket]);

  return {
    isConnected,
    connectionStatus,
    sendProcessCreated,
    sendAlgorithmChanged,
    sendSimulationStart,
    sendSimulationStop,
    sendSimulationReset
  };
};

export default function SmartResourceScheduler() {
  // Core state
  const [processes, setProcesses] = useState<Process[]>([]);
  const [currentProcess, setCurrentProcess] = useState<Process | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [algorithm, setAlgorithm] = useState<SchedulingAlgorithm>('fcfs');
  const [timeIdle, setTimeIdle] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<SchedulingMetrics>({
    avgWaitingTime: 0,
    avgTurnaroundTime: 0,
    avgResponseTime: 0,
    cpuUtilization: 0,
    throughput: 0
  });
  
  // Simulation state
  const [timeQuantum, setTimeQuantum] = useState(4);
  const [timeSliceRemaining, setTimeSliceRemaining] = useState(0);
  const [currentRunningProcess, setCurrentRunningProcess] = useState<Process | null>(null);
  const [simulationSpeed, setSimulationSpeed] = useState(500);
  const [roomId] = useState('default-room');
  const [performanceData, setPerformanceData] = useState<PerformanceData[]>([]);
  const [mlWeights, setMlWeights] = useState<{ priority: number; remaining: number; waiting: number }>({
    priority: 0.4,
    remaining: 0.3,
    waiting: 0.3
  });
  
  // WebSocket message handler
  const handleWebSocketMessage = useCallback((message: any) => {
    try {
      console.log('Received message:', message);
      
      switch (message.type) {
        case 'process-state-changed':
          setProcesses(prev => prev.map(p => 
            p.id === message.data.processId 
              ? { ...p, status: message.data.newState }
              : p
          ));
          break;
          
        case 'metrics-updated':
          setMetrics(message.data);
          break;
          
        case 'simulation-started':
          setIsRunning(true);
          setAlgorithm(message.data.algorithm);
          setError(null);
          break;
          
        case 'simulation-stopped':
          setIsRunning(false);
          break;
          
        case 'simulation-reset':
          setIsRunning(false);
          setCurrentTime(0);
          setCurrentProcess(null);
          setProcesses(prev => prev.map(p => ({
            ...p,
            remainingTime: p.burstTime,
            status: 'waiting',
            startTime: undefined,
            endTime: undefined
          })));
          setError(null);
          break;
          
        case 'process-added':
          setProcesses(prev => [...prev, message.data.process]);
          break;
          
        case 'algorithm-updated':
          setAlgorithm(message.data.algorithm);
          setError(null);
          break;
          
        case 'performance-data':
          setPerformanceData(message.data);
          break;
          
        case 'connection-established':
          console.log('WebSocket connection established:', message.data);
          setError(null);
          break;
          
        case 'error':
          console.error('WebSocket error:', message.data);
          setError(message.data?.message || 'An error occurred');
          break;
          
        default:
          console.log('Unhandled message type:', message.type);
      }
    } catch (err) {
      console.error('Error processing WebSocket message:', err);
      setError('Error processing message');
    }
  }, []);
  
  // Initialize WebSocket connection
  const {
    isConnected,
    connectionStatus,
    sendProcessCreated,
    sendAlgorithmChanged,
    sendSimulationStart,
    sendSimulationStop,
    sendSimulationReset
  } = useSchedulerWebSocket(roomId, handleWebSocketMessage);

  // Start simulation
  const startSimulation = useCallback(() => {
    if (!isConnected || processes.length === 0) return;
    setIsRunning(true);
    sendSimulationStart(roomId, algorithm);
  }, [isConnected, processes.length, roomId, algorithm, sendSimulationStart]);

  // Stop simulation
  const stopSimulation = useCallback(() => {
    setIsRunning(false);
    sendSimulationStop(roomId);
  }, [roomId, sendSimulationStop]);

  // Reset simulation
  const resetSimulation = useCallback(() => {
    setIsRunning(false);
    setCurrentTime(0);
    setCurrentProcess(null);
    setProcesses(prev => prev.map(p => ({
      ...p,
      remainingTime: p.burstTime,
      status: 'waiting',
      startTime: undefined,
      endTime: undefined
    })));
    setPerformanceData([]);
    sendSimulationReset(roomId);
  }, [roomId, sendSimulationReset]);

  // Add process
  const addProcess = useCallback((process: Omit<Process, 'id' | 'status' | 'remainingTime' | 'startTime' | 'endTime'>) => {
    const newProcess: Process = {
      ...process,
      id: `process-${Date.now()}`,
      status: 'waiting',
      remainingTime: process.burstTime,
      startTime: undefined,
      endTime: undefined
    };

    setProcesses(prev => [...prev, newProcess]);
    sendProcessCreated(roomId, newProcess);
    return newProcess;
  }, [roomId, sendProcessCreated]);

  // Handle algorithm change
  const handleAlgorithmChange = useCallback((newAlgorithm: SchedulingAlgorithm) => {
    setAlgorithm(newAlgorithm);
    sendAlgorithmChanged(roomId, newAlgorithm);
  }, [roomId, sendAlgorithmChanged]);

  // Track process execution
  useEffect(() => {
    if (!isRunning) return;
    
    const processData: PerformanceData = {
      time: currentTime,
      processId: currentRunningProcess?.id || null,
      processName: currentRunningProcess?.name || 'Idle',
      isIdle: !currentRunningProcess,
      timestamp: Date.now()
    };
    
    setPerformanceData(prev => [...prev, processData].slice(-100)); // Keep last 100 data points
  }, [currentTime, currentRunningProcess, isRunning]);

  // Calculate metrics helper function
  const calculateMetrics = useCallback(() => {
    const completedProcesses = processes.filter(p => p.status === 'completed');
    if (completedProcesses.length === 0) return;

    const totalWaitingTime = completedProcesses.reduce((sum, p) => {
      if (p.startTime !== undefined && p.endTime !== undefined) {
        return sum + (p.startTime - p.arrivalTime);
      }
      return sum;
    }, 0);

    const totalTurnaroundTime = completedProcesses.reduce((sum, p) => {
      if (p.endTime !== undefined) {
        return sum + (p.endTime - p.arrivalTime);
      }
      return sum;
    }, 0);

    const totalResponseTime = completedProcesses.reduce((sum, p) => {
      if (p.startTime !== undefined) {
        return sum + (p.startTime - p.arrivalTime);
      }
      return sum;
    }, 0);

    const avgWaitingTime = totalWaitingTime / completedProcesses.length;
    const avgTurnaroundTime = totalTurnaroundTime / completedProcesses.length;
    const avgResponseTime = totalResponseTime / completedProcesses.length;

    setMetrics({
      avgWaitingTime,
      avgTurnaroundTime,
      avgResponseTime,
      throughput: completedProcesses.length / (currentTime || 1),
      cpuUtilization: (currentTime - (timeIdle || 0)) / (currentTime || 1) * 100
    });
  }, [processes, currentTime, timeIdle]);

  const [newProcess, setNewProcess] = useState<Omit<Process, 'id' | 'status' | 'remainingTime' | 'startTime' | 'endTime'>>({
    name: '',
    arrivalTime: 0,
    burstTime: 5,
    priority: 1
  });

  const deleteProcess = (processId: string) => {
    const updatedProcesses = processes.filter(p => p.id !== processId)
    setProcesses(updatedProcesses)
    
    // If the deleted process was running, clear current process
    if (currentProcess?.id === processId) {
      setCurrentProcess(null)
    }
  }

  const generateRandomProcess = () => {
    const randomNames = [
      'WebServer', 'Database', 'FileTransfer', 'VideoEncoder', 'DataAnalyzer',
      'ImageProcessor', 'BackupService', 'LogProcessor', 'CacheManager', 'LoadBalancer',
      'Authenticator', 'Compression', 'Indexer', 'Scheduler', 'Monitor'
    ]
    
    const randomName = randomNames[Math.floor(Math.random() * randomNames.length)]
    
    // If this is the first process, ensure arrival time is 0
    const isFirstProcess = processes.length === 0
    const randomArrival = isFirstProcess ? 0 : Math.floor(Math.random() * 15)
    const randomBurst = Math.floor(Math.random() * 15) + 1 // 1-15
    const randomPriority = Math.floor(Math.random() * 10) + 1 // 1-10

    const process: Process = {
      id: `P${processes.length + 1}`,
      name: `${randomName}_${Math.floor(Math.random() * 1000)}`,
      arrivalTime: randomArrival,
      burstTime: randomBurst,
      priority: randomPriority,
      remainingTime: randomBurst,
      status: 'waiting'
    }

    const updatedProcesses = [...processes, process]
    setProcesses(updatedProcesses)

    // Broadcast via WebSocket
    sendProcessCreated(roomId, process)
  }

  const generateMultipleRandomProcesses = (count: number = 5) => {
    for (let i = 0; i < count; i++) {
      setTimeout(() => generateRandomProcess(), i * 100) // Stagger generation for visual effect
    }
  }

  const generateTestCase = () => {
    // Clear existing processes first
    const testProcesses: Process[] = [
      {
        id: 'P1',
        name: 'Process_A',
        arrivalTime: 0,
        burstTime: 5,
        priority: 1,
        remainingTime: 5,
        status: 'waiting' as const,
        startTime: undefined,
        endTime: undefined
      },
      {
        id: 'P2',
        name: 'Process_B',
        arrivalTime: 1,
        burstTime: 3,
        priority: 2,
        remainingTime: 3,
        status: 'waiting' as const,
        startTime: undefined,
        endTime: undefined
      },
      {
        id: 'P3',
        name: 'Process_C',
        arrivalTime: 2,
        burstTime: 7,
        priority: 3,
        remainingTime: 7,
        status: 'waiting' as const,
        startTime: undefined,
        endTime: undefined
      },
      {
        id: 'P4',
        name: 'Process_D',
        arrivalTime: 3,
        burstTime: 3,
        priority: 2,
        remainingTime: 3,
        status: 'waiting'
      }
    ]

    setProcesses(testProcesses)
  }

  const getExpectedOutcomes = () => {
    return {
      fcfs: {
        order: ['P1', 'P2', 'P3', 'P4'],
        completionTimes: [6, 14, 21, 24],
        waitingTimes: [0, 5, 12, 18],
        turnaroundTimes: [6, 13, 19, 21],
        avgWaitingTime: 8.75,
        avgTurnaroundTime: 14.75
      },
      sjf: {
        order: ['P1', 'P4', 'P2', 'P3'],
        completionTimes: [6, 9, 17, 24],
        waitingTimes: [0, 3, 8, 15],
        turnaroundTimes: [6, 6, 9, 17],
        avgWaitingTime: 6.5,
        avgTurnaroundTime: 9.5
      },
      priority: {
        order: ['P2', 'P1', 'P4', 'P3'],
        completionTimes: [8, 14, 17, 24],
        waitingTimes: [0, 6, 11, 17],
        turnaroundTimes: [7, 13, 14, 22],
        avgWaitingTime: 8.5,
        avgTurnaroundTime: 14.0
      },
      rr: {
        order: ['P1', 'P2', 'P3', 'P4', 'P1', 'P2', 'P3', 'P1', 'P2', 'P3', 'P2', 'P3'],
        completionTimes: [21, 23, 24, 18, 21, 23, 24, 21, 23, 24, 23, 24],
        waitingTimes: [15, 14, 15, 15, 15, 14, 15, 15, 14, 15, 14, 15],
        turnaroundTimes: [21, 22, 22, 15, 21, 22, 22, 21, 22, 22, 22, 22],
        avgWaitingTime: 14.75,
        avgTurnaroundTime: 21.0
      }
    }
  }

  // Illustrative proxy for ML-based expected behavior on the test case.
  // Uses a simple weighted score similar to the API fallback: lower is better.
  const getExpectedMLOutcome = () => {
    const testProcesses = processes.filter(p => ['P1', 'P2', 'P3', 'P4'].includes(p.id))
    if (testProcesses.length === 0) return { order: [] as string[] }

    const scored = [...testProcesses]
      .map(p => ({
        id: p.id,
        name: p.name,
        score: (p.priority * mlWeights.priority) + (p.burstTime * mlWeights.remaining) + ((p.remainingTime ?? p.burstTime) * mlWeights.waiting)
      }))
      .sort((a, b) => a.score - b.score)

    return { order: scored.map(s => s.id) }
  }

  // Compute expected metrics for the ML-based proxy order on the static test case
  const getExpectedMLOutcomeMetrics = () => {
    const testProcesses = processes.filter(p => ['P1', 'P2', 'P3', 'P4'].includes(p.id))
    const order = getExpectedMLOutcome().order
    if (testProcesses.length === 0 || order.length === 0) return null

    const byId = new Map(testProcesses.map(p => [p.id, p]))
    let time = 0
    const completionTimes: number[] = []
    const waitingTimes: number[] = []
    const turnaroundTimes: number[] = []

    for (const id of order) {
      const p = byId.get(id)
      if (!p) continue
      const start = Math.max(time, p.arrivalTime)
      const end = start + p.burstTime
      completionTimes.push(end)
      waitingTimes.push(start - p.arrivalTime)
      turnaroundTimes.push(end - p.arrivalTime)
      time = end
    }

    const avg = (arr: number[]) => (arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length) : 0)

    return {
      order,
      completionTimes,
      waitingTimes,
      turnaroundTimes,
      avgWaitingTime: Number(avg(waitingTimes).toFixed(2)),
      avgTurnaroundTime: Number(avg(turnaroundTimes).toFixed(2))
    }
  }

  const clearAllProcesses = useCallback(() => {
    setProcesses([]);
    sendSimulationReset(roomId);
  }, [roomId, sendSimulationReset]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Any cleanup for WebSocket will be handled by the useSchedulerWebSocket hook
    };
  }, []);

  // Persist ML weights in localStorage so behavior improves per-user on free tier
  useEffect(() => {
    try {
      const saved = typeof window !== 'undefined' ? localStorage.getItem('mlWeights') : null;
      if (saved) {
        const parsed = JSON.parse(saved);
        if (
          typeof parsed?.priority === 'number' &&
          typeof parsed?.remaining === 'number' &&
          typeof parsed?.waiting === 'number'
        ) {
          setMlWeights(parsed);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('mlWeights', JSON.stringify(mlWeights));
      }
    } catch {}
  }, [mlWeights]);

  // Simulation effect
  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      setCurrentTime(prevTime => {
      const newTime = prevTime + 1;
      let updatedProcesses = [...processes];
      
      // Update the current running process
      if (currentRunningProcess) {
        updatedProcesses = updatedProcesses.map(p => {
          if (p.id === currentRunningProcess.id) {
            const newRemainingTime = p.remainingTime - 1;
            const isCompleted = newRemainingTime <= 0;
            
            return {
              ...p,
              remainingTime: newRemainingTime,
              status: isCompleted ? 'completed' : 'running',
              endTime: isCompleted ? newTime : p.endTime
            };
          }
          return p;
        });
      }

      // Update processes that have arrived
      updatedProcesses = updatedProcesses.map(p => {
        if (p.arrivalTime === newTime && p.status !== 'completed') {
          return { ...p, status: 'waiting' };
        }
        return p;
      });

      // Find processes that are ready to run (arrived and not completed)
      const readyProcesses = updatedProcesses.filter(
        p => p.arrivalTime <= newTime && p.status !== 'completed'
      );

      // If current process is done or time quantum expired, schedule a new one
      const currentProcessDone = currentRunningProcess && 
        (updatedProcesses.find(p => p.id === currentRunningProcess.id)?.status === 'completed' || 
         timeSliceRemaining <= 1);

      if (currentProcessDone || !currentRunningProcess) {
        let nextProcess: Process | null = null;
        let newTimeSlice = timeQuantum;
        
        // Reset the status of the current process if it was running
        if (currentRunningProcess) {
          const currentProcess = updatedProcesses.find(p => p.id === currentRunningProcess.id);
          if (currentProcess && currentProcess.status !== 'completed') {
            updatedProcesses = updatedProcesses.map(p => 
              p.id === currentProcess.id ? { ...p, status: 'waiting' } : p
            );
          }
        }

        // Select next process based on scheduling algorithm
        if (readyProcesses.length > 0) {
          switch (algorithm) {
            case 'fcfs':
              nextProcess = [...readyProcesses].sort((a, b) => a.arrivalTime - b.arrivalTime)[0];
              break;
              
            case 'sjf':
              nextProcess = [...readyProcesses].sort((a, b) => 
                a.remainingTime !== b.remainingTime 
                  ? a.remainingTime - b.remainingTime 
                  : a.arrivalTime - b.arrivalTime
              )[0];
              break;
              
            case 'priority':
              nextProcess = [...readyProcesses].sort((a, b) => 
                a.priority !== b.priority 
                  ? a.priority - b.priority 
                  : a.arrivalTime - b.arrivalTime
              )[0];
              break;
              
            case 'rr':
              // Find the next process in the ready queue (round-robin)
              const readyProcessIds = readyProcesses.map(p => p.id);
              let nextIndex = 0;
              
              if (currentRunningProcess) {
                const currentIndex = readyProcessIds.indexOf(currentRunningProcess.id);
                nextIndex = (currentIndex + 1) % readyProcesses.length;
              }
              
              nextProcess = readyProcesses[nextIndex];
              newTimeSlice = timeQuantum;
              break;

            case 'ml-based': {
              const eps = 1e-6
              const waits = readyProcesses.map(p => Math.max(0, newTime - p.arrivalTime))
              const remains = readyProcesses.map(p => p.remainingTime)
              const prios = readyProcesses.map(p => p.priority)
              const wMin = Math.min(...waits), wMax = Math.max(...waits)
              const rMin = Math.min(...remains), rMax = Math.max(...remains)
              const pMin = Math.min(...prios), pMax = Math.max(...prios)

              const normalize = (v: number, min: number, max: number) => (v - min) / Math.max(max - min, eps)

              const scored = readyProcesses
                .map(p => {
                  const waiting = Math.max(0, newTime - p.arrivalTime)
                  const nPriority = normalize(p.priority, pMin, pMax)
                  const nRemaining = normalize(p.remainingTime, rMin, rMax)
                  const nWaiting = normalize(waiting, wMin, wMax)
                  // Aging: boost score reduction for long-waiting processes
                  const agingBoost = 0.15 * nWaiting
                  const score = (nPriority * mlWeights.priority) +
                                (nRemaining * mlWeights.remaining) +
                                ((1 - nWaiting) * mlWeights.waiting) - agingBoost
                  return { p, score }
                })
                .sort((a, b) => a.score - b.score)

              nextProcess = scored[0]?.p || readyProcesses[0]
              break;
            }
              
            default:
              nextProcess = readyProcesses[0];
          }

          // Update the next process status and set as current
          if (nextProcess) {
            updatedProcesses = updatedProcesses.map(p => 
              p.id === nextProcess!.id 
                ? { 
                    ...p, 
                    status: 'running',
                    startTime: p.startTime === undefined ? newTime : p.startTime
                  } 
                : p
            );
            
            setCurrentRunningProcess({ ...nextProcess, status: 'running' });
            setTimeSliceRemaining(newTimeSlice - 1);
          } else {
            setCurrentRunningProcess(null);
          }
        } else {
          setCurrentRunningProcess(null);
        }
      } else {
        // Continue running the current process
        setTimeSliceRemaining(prev => prev - 1);
      }

      // Update processes state
      setProcesses(updatedProcesses);
      
      // Check if all processes are completed
      const allCompleted = updatedProcesses.length > 0 && updatedProcesses.every(p => p.status === 'completed');
      if (allCompleted) {
        setIsRunning(false);
        setCurrentRunningProcess(null);
        calculateMetrics();
        return newTime;
      }
      
      // Calculate metrics
      if (newTime % 5 === 0) { // Update metrics every 5 time units for performance
        calculateMetrics();
      }
      
      return newTime;
    });
  }, simulationSpeed);

  return () => clearInterval(interval);
  }, [isRunning, processes, algorithm, simulationSpeed, timeQuantum, currentRunningProcess, timeSliceRemaining, calculateMetrics]);

  const getStatusColor = useCallback((status: 'waiting' | 'running' | 'completed') => {
    switch (status) {
      case 'running': return 'bg-green-500';
      case 'completed': return 'bg-blue-500';
      default: return 'bg-gray-400';
    }
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 p-4">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold text-slate-800 dark:text-slate-100">
            Smart Resource Scheduler
          </h1>
          <p className="text-lg text-slate-600 dark:text-slate-300">
            AI-Enhanced CPU Process Scheduling Simulator
          </p>
        </div>

        <Tabs defaultValue="dashboard" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="dashboard">Dashboard & Process Manager</TabsTrigger>
            <TabsTrigger value="visualization">Visualization</TabsTrigger>
            <TabsTrigger value="comparison">Algorithm Comparison</TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Current Time */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Current Time</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{currentTime}</div>
                  <p className="text-xs text-muted-foreground">Time units</p>
                </CardContent>
              </Card>

              {/* Active Processes */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Active Processes</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {processes.filter(p => p.status === 'running').length}
                  </div>
                  <p className="text-xs text-muted-foreground">Currently running</p>
                </CardContent>
              </Card>

              {/* Completed Processes */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Completed</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {processes.filter(p => p.status === 'completed').length}
                  </div>
                  <p className="text-xs text-muted-foreground">Out of {processes.length}</p>
                </CardContent>
              </Card>

              {/* CPU Utilization */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">CPU Utilization</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics.cpuUtilization.toFixed(1)}%</div>
                  <Progress value={metrics.cpuUtilization} className="mt-2" />
                </CardContent>
              </Card>
            </div>

            {/* Timeline Summary */}
            <Card>
              <CardHeader>
                <CardTitle>Execution Timeline</CardTitle>
                <CardDescription>Summary of process execution and system status</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {/* Calculate timeline metrics */}
                  {(() => {
                    const completedProcesses = processes.filter(p => p.status === 'completed')
                    const totalBurstTime = processes.reduce((sum, p) => sum + p.burstTime, 0)
                    const maxCompletionTime = Math.max(...completedProcesses.map(p => p.endTime || 0), totalBurstTime)
                    const cpuBusyTime = completedProcesses.reduce((sum, p) => sum + p.burstTime, 0)
                    const cpuUtilization = maxCompletionTime > 0 ? (cpuBusyTime / maxCompletionTime) * 100 : 0
                    
                    return (
                      <>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div className="text-center">
                            <div className="text-2xl font-bold">{currentTime}</div>
                            <div className="text-xs text-muted-foreground">Current Time</div>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold">{maxCompletionTime}</div>
                            <div className="text-xs text-muted-foreground">Makespan</div>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold">{cpuUtilization.toFixed(1)}%</div>
                            <div className="text-xs text-muted-foreground">CPU Utilization</div>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold">{completedProcesses.length}/{processes.length}</div>
                            <div className="text-xs text-muted-foreground">Completed</div>
                          </div>
                        </div>

                        {/* Progress bar for timeline */}
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span>Timeline Progress</span>
                            <span>{currentTime} / {maxCompletionTime}</span>
                          </div>
                          <Progress 
                            value={maxCompletionTime > 0 ? (currentTime / maxCompletionTime) * 100 : 0} 
                            className="h-2"
                          />
                        </div>

                        {/* Mini timeline visualization */}
                        <div className="border rounded-lg p-3 bg-slate-50 dark:bg-slate-900">
                          <div className="text-sm font-medium mb-2">Timeline Overview:</div>
                          <div className="flex space-x-1 overflow-x-auto min-h-8">
                            {Array.from({ length: Math.max(maxCompletionTime + 1, 20) }).map((_, time) => {
                              const processAtTime = processes.find(p => 
                                p.startTime === time || (p.startTime! <= time && p.endTime! >= time)
                              )
                              
                              let bgColor = 'bg-gray-200 dark:bg-slate-600'
                              if (processAtTime) bgColor = 'bg-blue-500'
                              else if (processes.some(p => p.arrivalTime === time)) bgColor = 'bg-green-500'
                              else if (processes.some(p => p.endTime === time)) bgColor = 'bg-red-500'
                              
                              return (
                                <div
                                  key={time}
                                  className={`w-6 h-6 border border-gray-300 dark:border-gray-600 ${bgColor} flex-shrink-0`}
                                  title={`t=${time}${processAtTime ? `: ${processAtTime.name}` : ''}`}
                                />
                              )
                            })}
                          </div>
                        </div>
                      </>
                    )
                  })()}
                </div>
              </CardContent>
            </Card>

            {/* Controls */}
            <Card>
              <CardHeader>
                <CardTitle>Simulation Controls</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-4">
                  <Button 
                    onClick={startSimulation} 
                    disabled={isRunning || processes.length === 0}
                    className="flex-1"
                  >
                    Start Simulation
                  </Button>
                  <Button 
                    onClick={stopSimulation} 
                    disabled={!isRunning}
                    variant="outline"
                    className="flex-1"
                  >
                    Stop
                  </Button>
                  <Button 
                    onClick={resetSimulation} 
                    variant="outline"
                    className="flex-1"
                  >
                    Reset
                  </Button>
                </div>

                <div className="space-y-2">
                  <Label>Simulation Speed</Label>
                  <Slider
                    value={[simulationSpeed]}
                    onValueChange={(value) => setSimulationSpeed(value[0])}
                    max={2000}
                    min={100}
                    step={100}
                    className="w-full"
                  />
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Fast</span>
                    <span>{simulationSpeed}ms</span>
                    <span>Slow</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Scheduling Algorithm</Label>
                  <Select value={algorithm} onValueChange={handleAlgorithmChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fcfs">First Come First Serve (FCFS)</SelectItem>
                      <SelectItem value="sjf">Shortest Job First (SJF)</SelectItem>
                      <SelectItem value="priority">Priority Scheduling</SelectItem>
                      <SelectItem value="rr">Round Robin (RR)</SelectItem>
                      <SelectItem value="ml-based">ML-Based (AI Enhanced)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {algorithm === 'ml-based' && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label>Weight: Priority ({mlWeights.priority.toFixed(2)})</Label>
                      <Slider
                        value={[mlWeights.priority]}
                        onValueChange={(v) => setMlWeights(w => ({ ...w, priority: v[0] }))}
                        max={1}
                        min={0}
                        step={0.05}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Weight: Remaining ({mlWeights.remaining.toFixed(2)})</Label>
                      <Slider
                        value={[mlWeights.remaining]}
                        onValueChange={(v) => setMlWeights(w => ({ ...w, remaining: v[0] }))}
                        max={1}
                        min={0}
                        step={0.05}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Weight: Waiting ({mlWeights.waiting.toFixed(2)})</Label>
                      <Slider
                        value={[mlWeights.waiting]}
                        onValueChange={(v) => setMlWeights(w => ({ ...w, waiting: v[0] }))}
                        max={1}
                        min={0}
                        step={0.05}
                      />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Process Manager Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Add Process Form */}
              <Card>
                <CardHeader>
                  <CardTitle>Add New Process</CardTitle>
                  <CardDescription>Create a new process to add to the scheduling queue</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="processName">Process Name</Label>
                    <Input
                      id="processName"
                      value={newProcess.name}
                      onChange={(e) => setNewProcess({...newProcess, name: e.target.value})}
                      placeholder="Enter process name"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Arrival Time: {newProcess.arrivalTime}</Label>
                    <Slider
                      value={[newProcess.arrivalTime]}
                      onValueChange={(value) => setNewProcess({...newProcess, arrivalTime: value[0]})}
                      max={20}
                      min={0}
                      step={1}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Burst Time: {newProcess.burstTime}</Label>
                    <Slider
                      value={[newProcess.burstTime]}
                      onValueChange={(value) => setNewProcess({...newProcess, burstTime: value[0]})}
                      max={20}
                      min={1}
                      step={1}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Priority: {newProcess.priority}</Label>
                    <Slider
                      value={[newProcess.priority]}
                      onValueChange={(value) => setNewProcess({...newProcess, priority: value[0]})}
                      max={10}
                      min={1}
                      step={1}
                    />
                  </div>

                  <Button onClick={addProcess} className="w-full">
                    Add Process
                  </Button>
                </CardContent>
              </Card>

              {/* Process Queue */}
              <Card>
                <CardHeader>
                  <CardTitle>Process Queue</CardTitle>
                  <CardDescription>
                    {processes.length} processes in the system
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {/* Auto-generation controls */}
                  <div className="flex flex-wrap gap-2 mb-4 p-3 bg-slate-50 dark:bg-slate-900 rounded-lg">
                    <Button 
                      onClick={generateRandomProcess} 
                      variant="outline"
                      size="sm"
                      className="flex-1"
                    >
                      Generate Random Process
                    </Button>
                    {processes.length > 0 && (
                      <Button 
                        onClick={clearAllProcesses} 
                        variant="destructive"
                        size="sm"
                        className="flex-1"
                      >
                        Clear All
                      </Button>
                    )}
                  </div>

                  {/* Test case controls */}
                  <div className="flex flex-wrap gap-2 mb-4 p-3 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
                    <Button 
                      onClick={generateTestCase} 
                      variant="default"
                      size="sm"
                      className="flex-1 bg-blue-600 hover:bg-blue-700"
                    >
                      🧪 Generate Test Case
                    </Button>
                    <div className="flex-1 text-xs text-blue-600 dark:text-blue-400 flex items-center justify-center">
                      Standardized process queue for algorithm comparison
                    </div>
                  </div>

                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {processes.length === 0 ? (
                      <div className="text-center text-muted-foreground py-8">
                        No processes added yet. Use the form or auto-generate some processes!
                      </div>
                    ) : (
                      processes.map((process) => (
                        <div key={process.id} className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors">
                          <div className={`w-3 h-3 rounded-full ${getStatusColor(process.status)}`} />
                          <div className="flex-1">
                            <div className="flex justify-between items-center">
                              <span className="font-medium">{process.name}</span>
                              <div className="flex items-center space-x-2">
                                <Badge variant="secondary">{process.id}</Badge>
                                <Button 
                                  onClick={() => deleteProcess(process.id)}
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 w-6 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                                  disabled={isRunning}
                                >
                                  ×
                                </Button>
                              </div>
                            </div>
                            <div className="text-sm text-muted-foreground">
                              Arrival: {process.arrivalTime} | Burst: {process.burstTime} | 
                              Priority: {process.priority}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              Status: {process.status}
                              {process.status === 'completed' && process.startTime && (
                                <span> | Scheduled at: {process.startTime}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="visualization" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Scheduling Decisions</CardTitle>
                <CardDescription>Real-time visualization of scheduling algorithm choices</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Current Time: {currentTime}</span>
                    <span>Algorithm: {algorithm.toUpperCase()}</span>
                  </div>
                  
                  <div className="border rounded-lg p-4 bg-slate-50 dark:bg-slate-900">
                    <div className="space-y-2">
                      <h3 className="font-medium">Scheduling Order:</h3>
                      <div className="space-y-1">
                        {processes
                          .filter(p => p.status === 'completed')
                          .sort((a, b) => (a.startTime || 0) - (b.startTime || 0))
                          .map((process, index) => (
                            <div key={process.id} className="flex items-center space-x-2 text-sm">
                              <div className="w-2 h-2 bg-green-500 rounded-full" />
                              <span>{index + 1}. {process.name} ({process.id})</span>
                              <span className="text-muted-foreground">
                                at t={process.startTime}
                              </span>
                            </div>
                          ))
                        }
                        
                        {processes.filter(p => p.status === 'completed').length === 0 && (
                          <div className="text-muted-foreground text-center py-4">
                            Start simulation to see scheduling decisions
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {currentProcess && (
                    <div className="border rounded-lg p-4 bg-blue-50 dark:bg-blue-950">
                      <div className="flex items-center space-x-2">
                        <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse" />
                        <span className="font-medium">Next to execute:</span>
                        <span>{currentProcess.name} ({currentProcess.id})</span>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Gantt Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Gantt Chart</CardTitle>
                <CardDescription>Timeline visualization of process execution and scheduling</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {/* Calculate total timeline */}
                  {(() => {
                    const completedProcesses = processes.filter(p => p.status === 'completed')
                    const maxTime = Math.max(
                      currentTime,
                      ...completedProcesses.map(p => p.endTime || 0),
                      ...processes.map(p => p.arrivalTime + p.burstTime)
                    )
                    
                    // Generate timeline data
                    const timelineData = []
                    for (let t = 0; t <= Math.max(maxTime, 20); t++) {
                      const processAtTime = processes.find(p => 
                        p.startTime === t || (p.startTime! <= t && p.endTime! >= t)
                      )
                      timelineData.push({
                        time: t,
                        processId: processAtTime?.id || 'Idle',
                        processName: processAtTime?.name || 'CPU Idle',
                        isIdle: !processAtTime
                      })
                    }
                    
                    return (
                      <>
                        <div className="flex justify-between text-sm text-muted-foreground">
                          <span>Timeline: 0 to {Math.max(maxTime, 20)}</span>
                          <span>Total Processes: {completedProcesses.length}/{processes.length}</span>
                        </div>
                        
                        <div className="border rounded-lg p-4 bg-white dark:bg-slate-800 overflow-x-auto">
                          {/* Gantt Chart Header */}
                          <div className="flex mb-2 min-w-max">
                            <div className="w-24 font-medium text-sm">Process</div>
                            <div className="flex">
                              {timelineData.map((slot, index) => (
                                <div 
                                  key={index} 
                                  className="w-8 text-xs text-center text-muted-foreground border-r"
                                >
                                  {slot.time}
                                </div>
                              ))}
                            </div>
                          </div>
                          
                          {/* Process Rows */}
                          <div className="space-y-2">
                            {processes.map((process) => {
                              const processSlots = timelineData.map(slot => ({
                                ...slot,
                                isActive: slot.processId === process.id,
                                isArrival: slot.time === process.arrivalTime,
                                isCompletion: slot.time === (process.endTime || 0)
                              }))
                              
                              return (
                                <div key={process.id} className="flex items-center min-w-max">
                                  <div className="w-24 text-sm font-medium pr-2">
                                    {process.name} ({process.id})
                                  </div>
                                  <div className="flex">
                                    {processSlots.map((slot, index) => {
                                      let bgColor = 'bg-gray-100 dark:bg-slate-700'
                                      let textColor = 'text-gray-600 dark:text-gray-400'
                                      
                                      if (slot.isActive) {
                                        bgColor = 'bg-blue-500'
                                        textColor = 'text-white'
                                      } else if (slot.isArrival) {
                                        bgColor = 'bg-green-500'
                                        textColor = 'text-white'
                                      } else if (slot.isCompletion) {
                                        bgColor = 'bg-red-500'
                                        textColor = 'text-white'
                                      }
                                      
                                      return (
                                        <div
                                          key={index}
                                          className={`w-8 h-8 border-r border-gray-300 dark:border-gray-600 flex items-center justify-center text-xs ${bgColor} ${textColor}`}
                                          title={`${process.name} at t=${slot.time}`}
                                        >
                                          {slot.isActive ? '●' : slot.isArrival ? '↓' : slot.isCompletion ? '↑' : ''}
                                        </div>
                                      )
                                    })}
                                  </div>
                                </div>
                              )
                            })}
                            
                            {/* CPU Utilization Row */}
                            <div className="flex items-center min-w-max pt-2 border-t">
                              <div className="w-24 text-sm font-medium pr-2">
                                CPU Usage
                              </div>
                              <div className="flex">
                                {timelineData.map((slot, index) => {
                                  const isUsed = !slot.isIdle
                                  const bgColor = isUsed ? 'bg-green-500' : 'bg-gray-200 dark:bg-slate-600'
                                  
                                  return (
                                    <div
                                      key={index}
                                      className={`w-8 h-6 border-r border-gray-300 dark:border-gray-600 ${bgColor}`}
                                      title={`CPU ${isUsed ? 'Busy' : 'Idle'} at t=${slot.time}`}
                                    />
                                  )
                                })}
                              </div>
                            </div>
                          </div>
                          
                          {/* Legend */}
                          <div className="mt-4 flex flex-wrap gap-4 text-xs">
                            <div className="flex items-center space-x-2">
                              <div className="w-4 h-4 bg-blue-500"></div>
                              <span>Executing</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <div className="w-4 h-4 bg-green-500"></div>
                              <span>Process Arrival</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <div className="w-4 h-4 bg-red-500"></div>
                              <span>Process Completion</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <div className="w-4 h-4 bg-gray-200 dark:bg-slate-600"></div>
                              <span>CPU Idle</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <div className="w-4 h-4 bg-green-500"></div>
                              <span>CPU Busy</span>
                            </div>
                          </div>
                        </div>
                      </>
                    )
                  })()}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="comparison" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Last Execution Outcomes</CardTitle>
                <CardDescription>Live results from your most recent run</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-lg">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <div className="text-sm text-muted-foreground">Algorithm</div>
                        <div className="text-base font-medium uppercase">{algorithm}</div>
                      </div>
                      <div>
                        <div className="text-sm text-muted-foreground">Completed</div>
                        <div className="text-base font-medium">{processes.filter(p => p.status === 'completed').length}/{processes.length}</div>
                      </div>
                      <div>
                        <div className="text-sm text-muted-foreground">CPU Utilization</div>
                        <div className="text-base font-medium">{metrics.cpuUtilization.toFixed(1)}%</div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg">Execution Order</CardTitle>
                        <CardDescription>Based on actual start times</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="text-sm text-muted-foreground space-y-1">
                          {processes
                            .filter(p => p.status === 'completed' && typeof p.startTime === 'number')
                            .sort((a, b) => (a.startTime! - b.startTime!))
                            .map((p, i) => (
                              <div key={p.id}>
                                {i + 1}. {p.name} ({p.id}) at t={p.startTime}
                              </div>
                            ))}
                          {processes.filter(p => p.status === 'completed').length === 0 && (
                            <div className="text-center py-4">Run a simulation to see results</div>
                          )}
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg">Completion Times</CardTitle>
                        <CardDescription>Per process from the last run</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="text-sm text-muted-foreground space-y-1">
                          {processes
                            .filter(p => p.status === 'completed' && typeof p.endTime === 'number')
                            .sort((a, b) => (a.endTime! - b.endTime!))
                            .map(p => (
                              <div key={p.id}>{p.id}: t={p.endTime}</div>
                            ))}
                          {processes.filter(p => p.status === 'completed').length === 0 && (
                            <div className="text-center py-4">Run a simulation to see results</div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Performance Metrics</CardTitle>
                      <CardDescription>From the last execution</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <div className="text-sm text-muted-foreground">Avg Waiting Time</div>
                          <div className="text-xl font-bold text-blue-600">{metrics.avgWaitingTime.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">Avg Turnaround Time</div>
                          <div className="text-xl font-bold text-green-600">{metrics.avgTurnaroundTime.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">Avg Response Time</div>
                          <div className="text-xl font-bold">{metrics.avgResponseTime.toFixed(2)}</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {algorithm === 'ml-based' && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg">ML Heuristic Settings</CardTitle>
                        <CardDescription>Current weights (per-user, persisted)</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="text-sm text-muted-foreground">
                          Priority: {mlWeights.priority.toFixed(2)}, Remaining: {mlWeights.remaining.toFixed(2)}, Waiting: {mlWeights.waiting.toFixed(2)}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
