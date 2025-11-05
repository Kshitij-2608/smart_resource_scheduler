export type SchedulingAlgorithm = 'fcfs' | 'sjf' | 'priority' | 'rr' | 'ml-based';

export type ProcessStatus = 'waiting' | 'running' | 'completed';

export interface Process {
  id: string;
  name: string;
  arrivalTime: number;
  burstTime: number;
  remainingTime: number;
  priority: number;
  status: ProcessStatus;
  startTime?: number;
  endTime?: number;
}

export interface SchedulingMetrics {
  avgWaitingTime: number;
  avgTurnaroundTime: number;
  avgResponseTime: number;
  cpuUtilization: number;
  throughput: number;
}

export interface PerformanceData {
  time: number;
  processId: string | null;
  processName: string;
  isIdle: boolean;
  cpuUsage?: number;
  memoryUsage?: number;
  contextSwitches?: number;
  throughput?: number;
  timestamp?: number;
}
