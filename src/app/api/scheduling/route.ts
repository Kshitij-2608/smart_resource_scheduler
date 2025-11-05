import { NextRequest, NextResponse } from 'next/server'
// Removed external ML SDK; using local heuristic for ML-based scheduling

interface Process {
  id: string
  name: string
  arrivalTime: number
  burstTime: number
  priority: number
  remainingTime: number
  status: 'waiting' | 'running' | 'completed'
  startTime?: number
  endTime?: number
}

interface SchedulingDecision {
  processId: string
  confidence: number
  reasoning: string
}

interface SchedulingMetrics {
  avgWaitingTime: number
  avgTurnaroundTime: number
  avgResponseTime: number
  cpuUtilization: number
  throughput: number
}

export async function POST(request: NextRequest) {
  try {
    const { processes, currentTime, algorithm, timeQuantum = 2 } = await request.json()

    if (!processes || !Array.isArray(processes)) {
      return NextResponse.json({ error: 'Invalid processes data' }, { status: 400 })
    }

    // Get waiting processes that have arrived and are not completed
    const waitingProcesses = processes.filter((p: Process) => 
      p.arrivalTime <= currentTime && p.status === 'waiting'
    )

    // Also check if there are any running processes that should continue
    const runningProcesses = processes.filter((p: Process) => 
      p.arrivalTime <= currentTime && p.status === 'running'
    )

    // If no processes available for scheduling
    if (waitingProcesses.length === 0 && runningProcesses.length === 0) {
      return NextResponse.json({
        selectedProcess: null,
        metrics: calculateMetrics(processes, currentTime),
        reasoning: 'No processes available for scheduling'
      })
    }

    let selectedProcess: Process | null = null
    let reasoning = ''

    switch (algorithm) {
      case 'fcfs':
        selectedProcess = waitingProcesses.reduce((earliest, current) => 
          current.arrivalTime < earliest.arrivalTime ? current : earliest
        )
        reasoning = `Selected ${selectedProcess.name} using FCFS (earliest arrival time: ${selectedProcess.arrivalTime})`
        break

      case 'sjf':
        selectedProcess = waitingProcesses.reduce((shortest, current) => 
          current.burstTime < shortest.burstTime ? current : shortest
        )
        reasoning = `Selected ${selectedProcess.name} using SJF (shortest burst time: ${selectedProcess.burstTime})`
        break

      case 'priority':
        selectedProcess = waitingProcesses.reduce((highest, current) => 
          current.priority < highest.priority ? current : highest
        )
        reasoning = `Selected ${selectedProcess.name} using Priority (highest priority: ${selectedProcess.priority})`
        break

      case 'rr':
        // Simple Round Robin - select the first waiting process
        selectedProcess = waitingProcesses[0]
        reasoning = `Selected ${selectedProcess.name} using Round Robin (time quantum: ${timeQuantum}, cyclic scheduling)`
        break

      case 'ml-based': {
        const decision = makeLocalMLDecision(waitingProcesses, currentTime)
        selectedProcess = decision.selected
        reasoning = decision.reasoning
        break
      }

      default:
        selectedProcess = waitingProcesses[0]
        reasoning = `Selected ${selectedProcess.name} using default scheduling`
    }

    const metrics = calculateMetrics(processes, currentTime)

    return NextResponse.json({
      selectedProcess,
      metrics,
      reasoning,
      algorithm
    })

  } catch (error) {
    console.error('Scheduling API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

function makeLocalMLDecision(processes: Process[], currentTime: number): { selected: Process, reasoning: string } {
  // Weighted scoring: lower is better
  const selected = processes.reduce((best, current) => {
    const currentScore = (current.priority * 0.4) +
      (current.remainingTime * 0.3) +
      ((currentTime - current.arrivalTime) * 0.3)
    const bestScore = (best.priority * 0.4) +
      (best.remainingTime * 0.3) +
      ((currentTime - best.arrivalTime) * 0.3)
    return currentScore < bestScore ? current : best
  })

  const reasoning = `Selected ${selected.name} using ML-proxy heuristic (priority, remaining, waiting weighted)`
  return { selected, reasoning }
}

function calculateMetrics(processes: Process[], currentTime: number): SchedulingMetrics {
  const completedProcesses = processes.filter(p => p.status === 'completed')
  
  if (completedProcesses.length === 0) {
    return {
      avgWaitingTime: 0,
      avgTurnaroundTime: 0,
      avgResponseTime: 0,
      cpuUtilization: 0,
      throughput: 0
    }
  }

  const totalWaitingTime = completedProcesses.reduce((sum, p) => 
    sum + ((p.startTime || 0) - p.arrivalTime), 0
  )
  
  const totalTurnaroundTime = completedProcesses.reduce((sum, p) => 
    sum + ((p.endTime || 0) - p.arrivalTime), 0
  )
  
  const avgWaitingTime = totalWaitingTime / completedProcesses.length
  const avgTurnaroundTime = totalTurnaroundTime / completedProcesses.length
  const avgResponseTime = avgWaitingTime // Simplified
  const throughput = completedProcesses.length / Math.max(currentTime, 1)
  
  // Calculate CPU utilization (simplified)
  const runningProcess = processes.find(p => p.status === 'running')
  const cpuUtilization = runningProcess ? 100 : 0

  return {
    avgWaitingTime,
    avgTurnaroundTime,
    avgResponseTime,
    cpuUtilization,
    throughput
  }
}