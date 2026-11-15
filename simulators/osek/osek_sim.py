#!/usr/bin/env python3
"""
OSEK/VDX 2.2.3 Deterministic Scheduler & Priority Ceiling Protocol (PCP) Simulator
Command-line tool and Python engine for automotive RTOS labs.
"""

from dataclasses import dataclass, field
from typing import Dict, List, Optional
from enum import Enum

class TaskState(Enum):
    SUSPENDED = "SUSPENDED"
    READY = "READY"
    RUNNING = "RUNNING"
    WAITING = "WAITING"

class TaskType(Enum):
    BASIC = "BASIC"
    EXTENDED = "EXTENDED"

class TaskSchedule(Enum):
    FULL = "FULL"
    NON = "NON"

@dataclass
class Task:
    name: str
    base_priority: int
    task_type: TaskType = TaskType.BASIC
    schedule: TaskSchedule = TaskSchedule.FULL
    activation_limit: int = 1
    autostart: bool = False
    resources: List[str] = field(default_factory=list)
    
    # Runtime fields
    state: TaskState = TaskState.SUSPENDED
    current_priority: int = 0
    activation_count: int = 0
    held_resources: List[str] = field(default_factory=list)
    waiting_events: int = 0
    set_events: int = 0
    remaining_ticks: int = 0

    def __post_init__(self):
        self.current_priority = self.base_priority
        if self.autostart:
            self.state = TaskState.READY
            self.activation_count = 1

class OsekSimulator:
    def __init__(self, enable_pcp: bool = True):
        self.tasks: Dict[str, Task] = {}
        self.resources: Dict[str, int] = {} # res_name -> ceiling_priority
        self.running_task: Optional[str] = None
        self.enable_pcp: bool = enable_pcp
        self.current_tick: int = 0
        self.timeline: List[Dict] = []

    def declare_task(self, task: Task):
        self.tasks[task.name] = task

    def declare_resource(self, name: str):
        # Calculate ceiling statically
        ceiling = 0
        for t in self.tasks.values():
            if name in t.resources and t.base_priority > ceiling:
                ceiling = t.base_priority
        self.resources[name] = ceiling

    def reschedule(self):
        if self.running_task:
            curr = self.tasks[self.running_task]
            if curr.state == TaskState.RUNNING and curr.schedule == TaskSchedule.NON:
                return

        candidate: Optional[str] = None
        highest_prio = -1

        for name, t in self.tasks.items():
            if t.state in (TaskState.READY, TaskState.RUNNING):
                if t.current_priority > highest_prio:
                    highest_prio = t.current_priority
                    candidate = name

        if candidate and candidate != self.running_task:
            if self.running_task and self.tasks[self.running_task].state == TaskState.RUNNING:
                self.tasks[self.running_task].state = TaskState.READY
            self.tasks[candidate].state = TaskState.RUNNING
            self.running_task = candidate

    def activate_task(self, name: str, ticks: int = 1) -> str:
        if name not in self.tasks:
            return "E_OS_ID"
        t = self.tasks[name]
        if t.state != TaskState.SUSPENDED and t.activation_count >= t.activation_limit:
            return "E_OS_LIMIT"
        t.activation_count += 1
        t.remaining_ticks += ticks
        if t.state == TaskState.SUSPENDED:
            t.state = TaskState.READY
            t.current_priority = t.base_priority
        self.reschedule()
        return "E_OK"

    def get_resource(self, res_name: str) -> str:
        if not self.running_task:
            return "E_OS_CALLEVEL"
        t = self.tasks[self.running_task]
        if res_name not in self.resources or res_name not in t.resources:
            return "E_OS_ACCESS"
        
        # Check mutual exclusion
        for other in self.tasks.values():
            if res_name in other.held_resources:
                return "E_OS_ACCESS"

        t.held_resources.append(res_name)
        if self.enable_pcp:
            ceiling = self.resources[res_name]
            if ceiling > t.current_priority:
                t.current_priority = ceiling
        return "E_OK"

    def release_resource(self, res_name: str) -> str:
        if not self.running_task:
            return "E_OS_CALLEVEL"
        t = self.tasks[self.running_task]
        if not t.held_resources:
            return "E_OS_NOFUNC"
        if t.held_resources[-1] != res_name:
            return "E_OS_RESOURCE" # Strict LIFO required

        t.held_resources.pop()
        if self.enable_pcp:
            highest = t.base_priority
            for held in t.held_resources:
                c = self.resources.get(held, t.base_priority)
                if c > highest:
                    highest = c
            t.current_priority = highest

        self.reschedule()
        return "E_OK"

    def terminate_task(self) -> str:
        if not self.running_task:
            return "E_OS_CALLEVEL"
        t = self.tasks[self.running_task]
        if t.held_resources:
            return "E_OS_RESOURCE"
        t.activation_count -= 1
        if t.activation_count > 0:
            t.state = TaskState.READY
            t.current_priority = t.base_priority
        else:
            t.state = TaskState.SUSPENDED
            t.current_priority = t.base_priority
            t.remaining_ticks = 0
        self.running_task = None
        self.reschedule()
        return "E_OK"

    def step(self):
        self.current_tick += 1
        if self.running_task:
            t = self.tasks[self.running_task]
            t.remaining_ticks -= 1
            if t.remaining_ticks <= 0:
                self.terminate_task()
        self.reschedule()
        
        snapshot = {
            "tick": self.current_tick,
            "running": self.running_task,
            "prio": self.tasks[self.running_task].current_priority if self.running_task else 0
        }
        self.timeline.append(snapshot)
        return snapshot

if __name__ == "__main__":
    print("OSEK RTOS Priority Ceiling Simulator Demo:")
    sim = OsekSimulator(enable_pcp=True)
    sim.declare_task(Task(name="LowTask", base_priority=1, resources=["ResA"]))
    sim.declare_task(Task(name="MidTask", base_priority=5))
    sim.declare_task(Task(name="HighTask", base_priority=10, resources=["ResA"]))
    sim.declare_resource("ResA")
    print(f"ResA Ceiling Priority: {sim.resources['ResA']}")

    # Low task activates and grabs resource
    sim.activate_task("LowTask", ticks=4)
    sim.get_resource("ResA")
    print(f"LowTask running with dynamic priority: {sim.tasks['LowTask'].current_priority}")
    
    # Mid task attempts to preempt
    sim.activate_task("MidTask", ticks=2)
    print(f"After activating MidTask, Running is: {sim.running_task} (PCP prevented inversion!)")
